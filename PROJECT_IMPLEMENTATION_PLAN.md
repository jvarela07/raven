# Raven — Project Implementation Plan

> Phased breakdown from foundation to production-ready system.
> Each phase builds on the previous one and is independently testable.

---

## Phase 0: Foundation (COMPLETE)

**Status:** Done

**What was built:**
- Project scaffolding: TypeScript strict mode, ESLint, Prettier, Vitest
- Domain entities: ImapAccount, ChildEmail, IngestedEmail, Category, ExternalEntity, RoutingRule, RuleDispatchLog, CategoryEntityAccess
- Value objects: EmailAddress, MatchCriteria, AccessStatus, ConnectionConfig
- Repository interfaces (ports): 7 repository contracts
- Application ports: ImapClient, EmailParser, HttpDispatcher, EncryptionService, TemplateRenderer
- Domain services: MatchStrategy (rule evaluation), AccessResolver (release/hold logic)
- Shared modules: Branded types, Result<T,E>, custom error hierarchy, structured logger, config loader
- Domain events: EmailIngested, AccessStatusChanged + EventBus interface
- In-process event bus implementation
- 21 passing unit tests

---

## Phase 1: Database & Persistence Layer (COMPLETE)

**Status:** Done

**What was built:**
- Drizzle schema definitions for all 9 tables in `infrastructure/persistence/schema/`: `imap_accounts`, `child_emails`, `ingested_emails`, `categories`, `child_email_categories`, `external_entities`, `category_entity_access`, `routing_rules`, `rule_dispatch_logs`
- 5 PostgreSQL enums: `polling_strategy`, `fetch_strategy`, `connection_state`, `access_status`, `dispatch_status`
- 9 database indexes including unique indexes on `message_id` and `address`, plus indexes on `child_email_id`, `date_received`, `imap_account_id`, `priority`, `is_active`, dispatch log FKs
- Drizzle Kit configuration (`drizzle.config.ts`) and initial SQL migration generated
- `docker-compose.yml` with PostgreSQL 16 for local dev
- Database connection module (`db.ts`) with connection pooling, `Database`/`DbClient`/`TransactionContext` types for caller-managed transactions
- All 7 repository implementations mapping DB rows ↔ domain entities: `PostgresImapAccountRepository`, `PostgresChildEmailRepository` (with `findOrCreateByAddress`), `PostgresIngestedEmailRepository` (with dynamic search/filter), `PostgresCategoryRepository` (with many-to-many join operations), `PostgresExternalEntityRepository` (with `setCategoryAccess` upsert), `PostgresRoutingRuleRepository` (ordered by priority), `PostgresDispatchLogRepository`
- 3 new error types: `ImapAccountNotFoundError`, `RoutingRuleNotFoundError`, `IngestedEmailNotFoundError`
- 78 integration tests across 7 test files with test factories, shared setup (supports Testcontainers or direct `TEST_DATABASE_URL`)
- Updated `package.json` scripts: `db:generate`, `db:migrate`, `db:studio` (via tsx), `test:integration`
- All 21 Phase 0 unit tests still passing, typecheck clean, lint clean

**Key design decisions:**
- `connectionConfig` and `health` flattened into columns (not JSONB) for column-level constraints
- `matchCriteria`, `targetEndpoint`, `recipients`, `headers`, `attachmentsRef` stored as JSONB
- UUID v7 for time-ordered primary keys
- Routing rule scope FKs use `onDelete: 'set null'` (rules preserved when scope is deleted)
- Repositories accept optional `tx?: DbClient` for transaction support without changing domain interfaces

---

## Phase 2: Encryption & Configuration Security (COMPLETE)

**Status:** Done

**What was built:**
- `AesEncryptionService` implementing `EncryptionService` interface: AES-256-GCM with random 12-byte IV, 16-byte auth tag, format `base64(iv):base64(authTag):base64(ciphertext)`
- `HmacApiKeyHashService` implementing `ApiKeyHashService` interface: HMAC-SHA256 one-way hashing with configurable salt, timing-safe comparison
- API key generation: `raven_` prefixed 32-byte random keys, plaintext returned once on creation, only hash stored
- Structured log scrubbing: automatic redaction of `password`, `encryptedPassword`, `apiKey`, `apiKeyHash`, `secret`, `token`, `authorization`, `credential` fields
- Zod-validated configuration with fail-fast on missing/invalid `ENCRYPTION_KEY` (must be 64+ hex characters)
- 28 unit tests across encryption service and API key hash service

**Key design decisions:**
- Two separate concerns: symmetric encryption (reversible, for IMAP passwords) and HMAC hashing (one-way, for API keys)
- Encryption key validated at construction time — invalid key length throws `EncryptionError` immediately
- Log scrubber applied at the logger wrapper level, covering all log output automatically

---

## Phase 3: IMAP Connection Manager & Email Ingestion (COMPLETE)

**Status:** Done

**What was built:**
- `ImapflowClient` implementing `ImapClient` interface using `imapflow` library in `infrastructure/imap/`: `connect()` (authenticate + select INBOX via mailbox lock), `fetchUnseenMessages()` (async iterator with `{ seen: false }`), `fetchAllMessages()` (async iterator with `1:*`), `deleteMessage(uid)` (flag + expunge via `messageDelete`), `testConnection()` (ephemeral connect + list mailboxes + disconnect)
- `ImapflowClientFactory` implementing `ImapClientFactory` — creates fresh client instances per invocation
- `MailparserEmailParser` implementing `EmailParser` interface using `mailparser.simpleParser()`: extracts Message-ID, Subject, From, To/Cc, Date, plain text, HTML, attachments; generates fallback Message-ID when missing; maps `html: false` to `null`
- `detectForwardedEmail()` pure function for forwarded email detection: header-based (Resent-From, X-Forwarded-To, X-Forwarded-For, X-Original-To) with body-based fallback (Gmail/Outlook/Apple Mail patterns); headers always take precedence
- 6 `.eml` fixture files: `simple-plain`, `simple-html`, `multipart-mixed`, `forwarded-inline`, `forwarded-header`, `forwarded-mime-attached`
- `EmailIngestionService` in `application/services/`: orchestrates fetch → parse → resolve child email (prefer `originalRecipients` for forwarded) → deduplicate on Message-ID → persist → publish `EmailIngestedEvent` → delete from IMAP (only after persist succeeds); partial failure handling per message; returns `IngestionResult` with counts
- `ImapConnectionManager` in `application/services/`: maintains registry of active pollers per IMAP account; supports interval-based and IMAP IDLE polling strategies; exponential backoff on failures (`min(maxDelay, baseDelay * multiplier^(errors-1))`); configurable alert threshold with `log.error`; health tracking via `ImapAccountRepository.updateHealth()`; `startAll()`/`stopAll()` for lifecycle; abortable sleep via `AbortController`
- Updated `main.ts` with full Phase 3 wiring: DB connection → encryption → repositories → event bus → IMAP client factory → email parser → ingestion service → connection manager → `startAll()` + graceful shutdown
- 66 new unit tests across 5 test files (forwarded detector: 16, email parser: 11, IMAP client: 7, ingestion service: 13, connection manager: 19)
- All 132 unit tests passing, typecheck clean, lint clean

**Key design decisions:**
- IDLE mode uses a separate long-lived `ImapFlow` connection (not through `ImapClient` port) since IDLE and FETCH can't run on the same connection simultaneously; on `exists` event, triggers ingestion via `EmailIngestionService` which creates its own short-lived client
- `getConnectedClient()` type guard pattern eliminates non-null assertions in `ImapflowClient`
- Recipient resolution for child email lookup: `originalRecipients[0]` (forwarded) takes priority over `recipients[0]`; handles invalid addresses gracefully with sender fallback
- `PollerState` tracks `lastSuccessfulPoll` locally to avoid overwriting with null on error health updates
- `stopPolling()`/`stopAll()` are synchronous (signal abort only); the async loop detects the signal and cleans up

---

## Phase 4: Routing Rules Engine (COMPLETE)

**Status:** Done

**What was built:**
- `HandlebarsTemplateRenderer` implementing `TemplateRenderer` interface in `infrastructure/template/`: compiles Handlebars templates with `{ email, metadata }` context, HTML-escaped by default (triple-stache `{{{...}}}` for raw), wraps compile errors in `RoutingRuleError`
- `FetchHttpDispatcher` implementing `HttpDispatcher` interface in `infrastructure/http-client/`: native `fetch` with `AbortSignal.timeout()`, latency measurement via `performance.now()`, response body truncation at 2048 chars (matches DB column), returns all HTTP responses as `Result` success (caller decides retryability)
- `RoutingRuleEvaluationService` in `application/services/`: subscribes to `EmailIngestedEvent` via `EventBus.subscribe()`, loads active rules sorted by priority, filters by scope (global, IMAP account, category membership via `CategoryRepository.getChildEmailIds()`), evaluates match criteria using domain `evaluateMatchCriteria()`, renders payload template, dispatches via HTTP, logs all attempts to `DispatchLogRepository`
- Retry logic: exponential backoff (`1s, 2s, 4s...` capped at 30s) on 5xx/network errors, max retries from `rule.targetEndpoint.maxRetries`, 4xx fails immediately (no retry)
- Dead-letter: after max retries exhausted, logs as `DEAD_LETTERED` status with error context
- All-matching mode: all matching rules fire (not just first match)
- Updated `main.ts` with full Phase 4 wiring: repositories, template renderer, HTTP dispatcher, evaluation service initialized before IMAP polling starts
- 31 new unit tests across 3 test files (template renderer: 9, HTTP dispatcher: 7, evaluation service: 15)
- All 163 unit tests passing, typecheck clean, lint clean

**Key design decisions:**
- All-matching mode by default — every matching rule fires, not just the first
- `HttpDispatcher` returns all HTTP responses (including 4xx/5xx) as `Success` — the evaluation service decides what's retryable based on status code ranges
- Retries happen inline within the event handler using `setTimeout`-based sleep — acceptable for in-process event bus since IMAP polling is the only producer
- Scope filtering queries `CategoryRepository.getChildEmailIds()` to check category membership — simple and correct, can be optimized later
- Response body and error messages capped at 2048 chars to match `varchar(2048)` DB column constraints

---

## Phase 5: Category & Access Control Management (COMPLETE)

**Status:** Done

**What was built:**
- `AuditLog` domain entity + `AuditLogRepository` interface (append-only: create, findById, findByResource, findByActor)
- `AuditLogId` branded type + factory function
- `audit_logs` Drizzle schema with indexes on `(resource_type, resource_id)`, `actor`, and `timestamp`; SQL migration generated
- `PostgresAuditLogRepository` implementation with UUID v7, optional transaction support, timestamp DESC ordering
- `ApiKeyHashService` interface extracted from infrastructure to `application/ports/` (layered architecture fix)
- `ChildEmailRepository.findAll()` added to domain interface + Postgres implementation
- `EmailSearchCriteria.childEmailIds` added for multi-child-email scoped queries; `PostgresIngestedEmailRepository.search()` updated with `inArray` support
- `CategoryService` in `application/services/`: full CRUD, single/bulk child email assignment, bulk operations by IMAP account/domain pattern/address pattern (glob matching with `*` wildcard), list child emails in category, list categories for child email
- `ExternalEntityService` in `application/services/`: full CRUD with API key generation (plaintext returned once, only hash stored via `ApiKeyHashService`), `setCategoryAccess` with validation, audit logging on every call, `AccessStatusChangedEvent` published only on actual status change
- `ScopedEmailAccessService` in `application/services/`: resolves accessible child emails via `AccessResolver` (respects ANY/ALL mode), scoped email search using `childEmailIds` filter, single email access check with `AccessDeniedError`, entity active check
- Updated `main.ts` with full Phase 5 wiring: `PostgresExternalEntityRepository`, `PostgresAuditLogRepository`, `HmacApiKeyHashService`, `AccessResolver`, `CategoryService`, `ExternalEntityService`, `ScopedEmailAccessService`
- 46 new unit tests across 4 test files (AccessResolver: 8, CategoryService: 15, ExternalEntityService: 12, ScopedEmailAccessService: 11)
- 7 new integration tests for `PostgresAuditLogRepository` (CRUD, findByResource, findByActor, ordering, JSONB round-trip, null handling)
- All 209 unit tests passing, typecheck clean, no new lint errors

**Key design decisions:**
- Audit logs are append-only — no update or delete methods; retention/purge deferred to Phase 7
- `ApiKeyHashService` interface lives in `application/ports/` to maintain correct dependency direction (application must not import from infrastructure)
- Glob-style pattern matching (`*` → `.*` regex) implemented in `CategoryService` application layer, not in SQL — keeps repositories database-agnostic
- `ScopedEmailAccessService` delegates to `AccessResolver.canAccess()` for authoritative access checks — consistent ANY/ALL mode behavior
- Inactive entities are denied access with `AccessDeniedError` even if they have released categories
- Audit log always records the `setCategoryAccess` attempt; `AccessStatusChangedEvent` only fires when status actually changes

---

## Phase 6: REST API Layer (COMPLETE)

**Status:** Done

**What was built:**
- Fastify server factory in `api/server.ts` with `@fastify/cors`, `@fastify/helmet`, `@fastify/rate-limit` (100 req/min)
- Global error handler mapping `RavenError` subclasses to HTTP status codes (400/403/404/409/502/500)
- Request context plugin: correlation ID (`x-request-id` header or auto-generated UUID), request/response logging
- `GET /health` endpoint (no auth): returns status, timestamp, active poller count, uptime
- Admin authentication middleware: `Bearer <key>` validated against pre-hashed admin keys from `ADMIN_API_KEYS` env var via `ApiKeyHashService.verifyApiKey()`
- External entity authentication middleware: key hashed and looked up via `ExternalEntityRepository.findByApiKeyHash()`, inactive entities → 403
- Zod request validation middleware factory: `validate({ body?, params?, querystring? })` — field-level 400 errors with details array
- FastifyRequest type augmentation with `correlationId` and `authContext` (admin or entity)
- `ADMIN_API_KEYS` added to app config (comma-separated env var)
- 8 Zod schema files for all request bodies, query params, and path params
- 9 DTO transform functions that strip secrets (`encryptedPassword`, `apiKeyHash`, `rawSource`), convert `Date` → ISO string, convert `EmailAddress` → string
- Admin routes (all under `/api` prefix with admin auth):
  - **IMAP Accounts** — `POST/GET/GET:id/PUT:id/DELETE:id /api/imap-accounts`, `POST :id/test`, `POST :id/poll`; encrypts password on create/update
  - **Emails** — `GET /api/emails` (search with childEmailId, categoryId, dateFrom, dateTo, keyword, limit, offset), `GET /api/emails/:id`; resolves categoryId → childEmailIds via `CategoryRepository`
  - **Child Emails** — `GET/GET:id /api/child-emails`, `POST /api/child-emails/bulk-assign`
  - **Categories** — `POST/GET/GET:id/PUT:id/DELETE:id /api/categories`, `GET/POST/DELETE :id/members`
  - **Routing Rules** — `POST/GET/GET:id/PUT:id/DELETE:id /api/routing-rules`, `POST :id/test` (evaluates `matchCriteria` against sample email), `GET :id/dispatch-log`
  - **External Entities** — `POST/GET/GET:id/PUT:id/DELETE:id /api/external-entities`, `PUT :id/categories/:categoryId/access`
- External entity scoped routes (under `/api/external` prefix with entity auth):
  - `GET /api/external/emails` — scoped search via `ScopedEmailAccessService`
  - `GET /api/external/emails/:id` — scoped get with access check
  - `GET /api/external/child-emails` — list accessible child emails
- Updated `main.ts` with full server wiring: `createServer(deps)` → `server.listen()` → graceful shutdown (`server.close()` before `closeDb()`)
- Response envelope: `{ data }` for single items, `{ data, meta: { limit, offset } }` for lists, `{ error: { code, message, details? } }` for errors
- 60 new unit tests across 11 test files (health: 3, admin-auth: 5, entity-auth: 5, imap-accounts: 8, emails: 5, child-emails: 4, categories: 7, routing-rules: 7, external-entities: 6, external-scoped: 6, validation: 5)
- All tests use Fastify's `.inject()` (in-process, no TCP)
- All 269 unit tests passing, typecheck clean, lint clean

**Key design decisions:**
- Route-based Fastify plugins — each resource is one file exporting a plugin function; handlers are thin arrow functions delegating to services
- No `fastify-plugin` dependency — error handler and request context hooks registered directly on root instance
- Zod validation via preHandler hook — zero new dependencies, full Zod power with coercion
- Admin keys pre-hashed at server startup (captured in closure) for constant-time comparison on every request
- `POST /api/external-entities` returns `{ entity, apiKey }` — the only time the plaintext API key is exposed
- DTO transforms enforce security at the API boundary — sensitive fields never leave the server

---

## Phase 7: Observability & Operational Readiness (COMPLETE)

**Status:** Done

**What was built:**
- `PrometheusMetricsCollector` implementing `MetricsCollector` interface using `prom-client`: custom Registry, counters (`raven_emails_ingested_total`, `raven_rule_matches_total`, `raven_dispatch_success_total`/`failure`/`dead_lettered`), histograms (`raven_imap_poll_duration_ms`, `raven_api_request_duration_ms`), gauge (`raven_active_imap_connections`), `collectDefaultMetrics()` for process-level metrics
- `NoopMetricsCollector` for tests (all methods empty)
- `GET /metrics` endpoint (no auth) returning Prometheus text format
- Fastify `onResponse` hook recording API request latency per route/method/status
- Metrics integrated into `EmailIngestionService`, `ImapConnectionManager`, and `RoutingRuleEvaluationService`
- `GET /health/ready` (no auth): checks DB connectivity + active poller count, returns 200 or 503
- `GET /health/detailed` (admin auth): per-IMAP-account health status, database status, active pollers, uptime
- `DatabaseHealthCheck` port interface + implementation via `SELECT 1` with 5s timeout in `createDatabaseConnection()`
- `EmailRetentionService`: iterates all IMAP accounts, computes per-account cutoff date (`account.retentionTtlDays ?? globalTtlDays`), calls `deleteExpiredEmails()`, returns `PurgeResult` with `totalDeleted` and per-account results
- `SchedulerService`: `setInterval`-based task scheduler with `.unref()` for non-blocking timers, error isolation per task, `stopAll()` for shutdown
- `retentionTtlDays` nullable column on `imap_accounts` (migration 0002), per-account TTL override or global default
- `deleteExpiredEmails()` on `IngestedEmailRepository` with `NOT IN` subquery protecting emails with `RETRYING` dispatch status
- `POST /api/retention/purge` (admin only): manual purge trigger returning detailed results
- `AlertingService` with 3 checks: IMAP consecutive failures, dead letter rate per minute, ingestion canary (zero ingestion for N minutes)
- Alerting subscribes to `EMAIL_INGESTED` event to reset ingestion canary timer
- Webhook-based alerting dispatching JSON payloads to all configured URLs via `HttpDispatcher`
- Configurable alerting thresholds via env vars (`ALERTING_ENABLED`, `ALERTING_WEBHOOK_URLS`, `ALERTING_CHECK_INTERVAL_MS`, etc.)
- Configurable retention via env vars (`RETENTION_GLOBAL_TTL_DAYS`, `RETENTION_PURGE_INTERVAL_MS`)
- Graceful shutdown in `main.ts`: double-shutdown guard, 30s timeout, ordered teardown (HTTP server → IMAP pollers → in-flight dispatch drain → scheduler → DB pool), structured logging at each step
- In-flight dispatch tracking in `RoutingRuleEvaluationService` with `waitForDrain(timeoutMs)` for shutdown coordination
- 36 new unit tests across 8 test files (metrics collector: 4, metrics endpoint: 1, health enhanced: 4, retention service: 5, scheduler service: 4, retention endpoint: 3, alerting service: 8, routing rule eval updated tests: 7)
- All 305 unit tests passing, typecheck clean, lint clean

**Key design decisions:**
- Prometheus via `prom-client` with custom Registry (avoids global state conflicts in tests)
- Route pattern (`request.routeOptions.url`) used for API latency labels to avoid cardinality explosion from parameterized paths
- Retention purge protects emails with in-flight retries via `NOT IN` subquery on `RETRYING` dispatch logs
- Alerting disabled by default (`ALERTING_ENABLED=false`); webhook failures logged but never throw (fire-and-forget)
- Scheduler uses `setInterval` with `.unref()` — timers don't prevent Node.js process exit
- Graceful shutdown drains in-flight dispatches with a 5s timeout before closing DB connections

---

## Phase 8: Hardening & Polish (COMPLETE)

**Status:** Done

**Goal:** Production confidence. Security audit, load testing, documentation.

**What was built:**

#### 8.1 — Security Hardening
- [x] OWASP checklist pass: SQL injection (parameterized via Drizzle), XSS (no HTML rendering), credential exposure (log scrubbing)
- [x] Rate limiting tuned per endpoint category: write routes (30/min), poll (10/min), test (20/min), purge (5/min), health (500/min), global (200/min)
- [x] Input size limits on all Zod schemas: `value` (10K), `headerName` (255), `payloadTemplate` (64K), headers (8192), priority (10K), keywords (500), metadata (16KB JSON), IMAP host/username (255), password (1024)
- [x] ReDoS protection: `regex-validator.ts` with nested quantifier detection + 1000-char limit, integrated into `matchConditionSchema` `.refine()` and `match-strategy.ts`
- [x] TLS enforcement: configurable `SECURITY_ENFORCE_TLS` — blocks non-TLS IMAP connections and non-HTTPS webhook URLs (allows localhost/127.0.0.1)
- [x] Body limit: explicit 1MB `bodyLimit` on Fastify server

#### 8.2 — Error Resilience
- [x] Circuit breaker on outbound HTTP dispatches: `CircuitBreakerRegistry` port + `InMemoryCircuitBreakerRegistry` implementation with CLOSED/OPEN/HALF_OPEN states (5 failures → open, 30s reset timeout), integrated into `RoutingRuleEvaluationService` dispatch path, `raven_circuit_breaker_trips_total` Prometheus counter
- [x] Connection pool recovery: configurable pool params (`DATABASE_MAX_CONNECTIONS`, `DATABASE_IDLE_TIMEOUT`, `DATABASE_CONNECT_TIMEOUT`), 5s health check timeout via `Promise.race`, `onclose` debug logging
- [x] IMAP reconnection jitter: +-25% random jitter added to `calculateBackoffDelay()` to prevent thundering herd on reconnection storms

#### 8.3 — Performance
- [x] 5 composite database indexes: `routing_rules_active_priority_idx` (isActive, priority), `ingested_emails_account_date_idx` (imapAccountId, dateReceived), `rule_dispatch_logs_rule_status_idx` (routingRuleId, status), `child_email_categories_category_id_idx` (categoryId), `category_entity_access_entity_status_idx` (externalEntityId, status). Migration `0003_short_ricochet.sql` generated
- [x] Connection pooling tuning: configurable via env vars with sensible defaults (20 max connections, 30s idle timeout, 10s connect timeout)
- [x] Batch email fetching: configurable `INGESTION_BATCH_SIZE` (default 100, max 1000) — slices fetched messages per poll cycle with warning log when truncated

#### 8.4 — CI/CD Pipeline
- [x] GitHub Actions `.github/workflows/ci.yml`: 5-job pipeline — lint+typecheck, unit tests, integration tests (PostgreSQL 16 service container), build, Docker build
- [x] `Dockerfile`: multi-stage build (builder + production), `node:20-alpine`, non-root `raven` user, `npm ci --omit=dev`, health check via `wget`, migrations copied
- [x] `.dockerignore`: excludes node_modules, dist, .git, test files, config files, markdown

#### 8.5 — API Documentation
- [x] OpenAPI/Swagger spec via `@fastify/swagger` with `zod-to-json-schema` converting Zod schemas to OpenAPI 3.0
- [x] Swagger UI at `/docs` in non-production environments via `@fastify/swagger-ui`
- [x] Schema annotations on all 41 routes across 10 route files with tags, descriptions, body/params/querystring schemas, and security requirements

**New files:** `src/application/ports/circuit-breaker.ts`, `src/infrastructure/http-client/circuit-breaker.ts`, `src/infrastructure/http-client/circuit-breaker.test.ts`, `src/domain/services/regex-validator.ts`, `src/domain/services/regex-validator.test.ts`, `src/api/schemas/openapi-helpers.ts`, `.github/workflows/ci.yml`, `Dockerfile`, `.dockerignore`, `.claudeignore`

**Key design decisions:**
- Circuit breaker keyed by target hostname — one breaker shared across all rules dispatching to the same host
- TLS enforcement is configurable (not hardcoded) to allow dev/test flexibility with `SECURITY_ENFORCE_TLS=false`
- ReDoS detection uses a lightweight nested quantifier regex pattern rather than a full regex complexity analyzer
- Batch processing implemented by slicing the fetched array (not limiting the IMAP fetch) to keep the change minimal and avoid data loss
- OpenAPI schemas generated at route registration time from the same Zod schemas used for validation — single source of truth
- All 324 unit tests passing, typecheck clean, lint clean

**Exit criteria:** System hardened, CI green, Docker-ready, API documented. All met.

---

## Phase 9: Web UI — Nuxt 4 Admin Dashboard

**Status:** Planned

**Goal:** A modern, intuitive web dashboard that enables non-technical users to manage all aspects of the Raven system — IMAP accounts, emails, categories, routing rules, external entities, and observability — without needing to interact with the API directly.

**Tech Stack:**
- **Framework:** Nuxt 4 (Vue 3 Composition API, server routes, auto-imports)
- **Language:** TypeScript (strict mode, shared tsconfig standards with backend)
- **Styling:** Tailwind CSS 4 + shadcn-vue component library (accessible, composable primitives built on Radix Vue)
- **State & Data Fetching:** `useFetch` / `useAsyncData` (Nuxt built-in SSR-aware data fetching), Pinia for client-side state, VeeValidate + Zod for form validation (reuse backend Zod schemas where possible)
- **Auth:** Server-side session via `Secure + HttpOnly + SameSite=Strict` cookies (HTTPS-only transmission); admin API key exchanged for a signed session token on login; CSRF protection via double-submit cookie
- **Transport:** HTTPS enforced in production (redirect HTTP → HTTPS); `Strict-Transport-Security` (HSTS) header with `max-age=31536000; includeSubDomains`
- **Testing:** Vitest + Vue Test Utils (unit/component), Playwright (E2E critical paths)
- **Linting/Formatting:** ESLint (via `@nuxt/eslint` + accessibility rules), Prettier (shared config with backend)

**Color Palette — Arctic Frost (Light Mode, Modern Minimalist):**

| Role | Hex | Usage |
|---|---|---|
| BG | `#ffffff` | Page background |
| Surface | `#f9fafb` | Sidebar, table headers, secondary areas |
| Card | `#f3f4f6` | Card backgrounds, hover states |
| Border | `#e5e7eb` | Dividers, card borders, input borders |
| Text | `#111827` | Primary text, headings |
| Muted | `#6b7280` | Secondary text, labels, placeholders |
| Primary | `#2563eb` | Buttons, active nav, links |
| Primary Dark | `#1d4ed8` | Primary hover/pressed states |
| Success | `#16a34a` | Connected status, positive metrics |
| Warning | `#d97706` | Retrying status, caution indicators |
| Danger | `#dc2626` | Error status, destructive actions, dead letters |

---

### 9.1 — Project Scaffolding & Layout Shell

**What to build:**
- Nuxt 4 app inside `ui/` directory (monorepo structure, separate `package.json`)
- Tailwind CSS 4 + shadcn-vue setup with a custom theme (consistent color palette, typography, spacing)
- Nuxt layout: default layout (`layouts/default.vue`) with sidebar navigation, top bar with user/session info, breadcrumb system via `useRoute()`
- Sidebar navigation: collapsible, icon + label for each section (IMAP Accounts, Emails, Child Emails, Categories, Routing Rules, External Entities, System Health)
- Dark mode / light mode toggle via `useColorMode()` composable (system preference detection + manual override, persisted automatically)
- Responsive design: sidebar collapses to hamburger on mobile/tablet breakpoints
- Loading skeletons and `<NuxtErrorBoundary>` components (reusable)
- Toast notification system for success/error feedback on all mutations
- Login page: API key input → Nuxt server route (`server/api/auth/login.post.ts`) validates against backend `/health` with `Authorization` header → sets `Secure + HttpOnly` session cookie via `setCookie()`
- Logout: server route clears session cookie, `navigateTo('/login')`
- Nuxt route middleware (`middleware/auth.ts`): all `/dashboard/**` routes require valid session
- API composable (`composables/useApi.ts`): typed wrapper around `useFetch` pointing to the Raven backend, attaches session token, handles 401 → redirect to login, standardized error parsing
- Runtime config: `NUXT_PUBLIC_API_URL` (must be HTTPS in production), `NUXT_SESSION_SECRET` (for cookie signing), `NUXT_ENFORCE_HTTPS` (default `true` in production)

**Tests:**
- Component tests: sidebar rendering, navigation active state, dark mode toggle, responsive collapse
- API client: request/response handling, 401 redirect, error parsing
- Auth flow: login success/failure, session cookie set/cleared, protected route redirect

---

### 9.2 — IMAP Account Management

**What to build:**
- **List view** (`/dashboard/imap-accounts`): data table with columns — name/host, email address, polling strategy, connection state (color-coded badge: green/yellow/red), last successful poll (relative time), error count. Sortable by name, state, last poll. Search/filter bar.
- **Detail view** (`/dashboard/imap-accounts/[id]`): read-only summary card, connection health timeline, recent ingestion activity count, linked child emails count
- **Create/Edit form** (`/dashboard/imap-accounts/new`, `/dashboard/imap-accounts/[id]/edit`): host, port, TLS toggle, username, password (masked input, show/hide toggle), polling strategy (dropdown: INTERVAL / IDLE), polling interval slider (30s–10min, only shown for INTERVAL), fetch strategy (UNSEEN / ALL), retention TTL override (optional days input). Zod validation with inline field errors.
- **Actions:** Test Connection button (calls `POST /api/imap-accounts/:id/test`, shows spinner → success/failure toast), Trigger Poll button (calls `POST /api/imap-accounts/:id/poll`), Delete with confirmation dialog
- **Empty state:** Friendly illustration + "Add your first IMAP account" CTA when no accounts exist

**Tests:**
- Table rendering, sorting, filtering, empty state
- Form validation (required fields, port range, interval bounds)
- Test connection flow (loading, success, error states)
- Create/edit/delete mutations

---

### 9.3 — Email Browser

**What to build:**
- **Search & filter panel** (`/dashboard/emails`): multi-criteria filter bar — child email (searchable dropdown), category (multi-select dropdown), date range picker (preset ranges: today, 7d, 30d, custom), keyword search (debounced, searches subject + body). Filters persist in URL query params for shareability/bookmarking.
- **Results list:** card-based layout showing sender, recipient (child email), subject (truncated), date (relative + absolute on hover), snippet (first 120 chars of body text). Pagination with page size selector (25/50/100). Total count displayed.
- **Detail view** (`/dashboard/emails/[id]`): full email render — metadata header (from, to, cc, date, message-id), plain text body with option to toggle to HTML render (sandboxed via `<iframe srcdoc>` with CSP), attachments list (filename, size, download link). Breadcrumb back to search results preserving filters.
- **No results state:** Helpful message with suggestions to adjust filters

**Tests:**
- Filter interactions (apply, clear, URL sync)
- Search debouncing
- Email detail rendering (plain text, HTML toggle, attachments)
- Pagination controls

---

### 9.4 — Child Email & Category Management

**What to build:**
- **Child Emails list** (`/dashboard/child-emails`): data table — address, display name, category tags (colored pills), email count, created date, active status. Filter by category, search by address/name.
- **Child Email detail** (`/dashboard/child-emails/[id]`): summary card, category memberships (add/remove inline), recent emails list, edit display name/notes/active status
- **Categories list** (`/dashboard/categories`): card grid or table — name, description, member count, linked entity count. Search by name.
- **Category detail** (`/dashboard/categories/[id]`): description, member child emails table with remove button, "Add Members" action
- **Category create/edit form:** name, description, metadata (JSON editor with syntax highlighting or key-value pairs UI for non-technical users)
- **Bulk assignment dialog:** triggered from child emails list (multi-select checkboxes) or category detail. Options: assign by selection, by IMAP account (dropdown), by domain pattern (e.g. `*@example.com`), by address pattern. Preview count before confirming.
- **Visual relationship view:** simple tag-based display showing which child emails belong to which categories (no complex graph — clarity over complexity)

**Tests:**
- Child email table, filtering by category, search
- Category CRUD forms
- Bulk assignment dialog (selection modes, preview, confirm)
- Category membership add/remove

---

### 9.5 — Routing Rules Management

**What to build:**
- **Rules list** (`/dashboard/routing-rules`): ordered table (drag-to-reorder via priority) — name, active toggle (inline switch), scope badge (global / account / category), match summary (truncated criteria), target URL (truncated), last dispatch status. Filter by active/inactive, scope.
- **Rule create/edit form** (`/dashboard/routing-rules/new`, `/dashboard/routing-rules/[id]/edit`):
  - **Match criteria builder:** visual condition builder (no raw JSON for non-technical users) — field selector (sender, recipient, subject, body, header), operator (equals, contains, regex, starts with), value input. Add/remove conditions. AND/OR toggle between conditions. Regex inputs show validation feedback (safe/unsafe per ReDoS validator).
  - **Payload template editor:** code editor (Monaco or CodeMirror, with Handlebars syntax highlighting), live preview panel showing rendered output against a sample email
  - **Target endpoint config:** URL input, HTTP method dropdown (POST/PUT), headers key-value editor, timeout slider (1–60s), max retries (0–5)
  - **Scope selector:** global (default), or scoped to IMAP account (dropdown) / category (dropdown)
  - **Priority:** number input with current position context
- **Test rule action** (`/dashboard/routing-rules/[id]`): paste or select a sample email → "Test Match" button → shows match result (matched/not matched) with highlighted criteria that matched
- **Dispatch log viewer** (`/dashboard/routing-rules/[id]/dispatch-log`): table — timestamp, email subject, status badge (SUCCESS / FAILED / RETRYING / DEAD_LETTERED), HTTP status code, latency, response summary (expandable). Filter by status.

**Tests:**
- Match criteria builder (add/remove conditions, AND/OR toggle, regex validation feedback)
- Template editor preview
- Rule create/edit form validation
- Dispatch log table rendering and filtering
- Test rule flow

---

### 9.6 — External Entity Management

**What to build:**
- **Entities list** (`/dashboard/external-entities`): data table — name, active status badge, category access count, contact info. Search by name.
- **Entity create form:** name, contact info, webhook URL (optional). On submit → success modal showing the **one-time API key** with copy-to-clipboard button and warning that it won't be shown again.
- **Entity detail/edit** (`/dashboard/external-entities/[id]`): edit name/contact/webhook/active status. Regenerate API key action (confirmation dialog warning about invalidating the old key).
- **Category access matrix** (on entity detail page): table of all categories — name, current status (Released / Held) shown as toggle switch or dropdown with color indicator (green = Released, gray = Held). Bulk release / bulk hold buttons for multi-select. Change confirmation dialog for release actions (since it grants access). Audit log trail shown inline (last 10 status changes with timestamp and actor).
- **Access summary panel:** visual summary — "This entity can access N child emails across M categories"

**Tests:**
- Entity CRUD, API key display modal
- Access matrix toggle (release/hold), bulk operations
- Audit log rendering
- Access summary calculation

---

### 9.7 — System Health & Observability Dashboard

**What to build:**
- **Overview dashboard** (`/dashboard`): at-a-glance system status
  - System health badge (healthy / degraded / unhealthy) based on `/health/ready`
  - IMAP accounts status cards: mini cards per account showing connection state + last poll time + error count (click → navigate to account detail)
  - Key stats: total emails ingested (24h), active routing rules, active external entities, dead-lettered dispatches (24h)
  - Recent activity feed: last 10 ingested emails (timestamp, subject, child email) — auto-refresh every 30s via `useAsyncData` with `watch` + `setInterval` polling
- **Detailed health** (`/dashboard/health`): full output of `/health/detailed` — per-account health, database connectivity, active pollers, uptime, memory usage
- **Retention management:** current global TTL display, per-account overrides list, "Run Purge Now" button (calls `POST /api/retention/purge`) with result summary (N emails deleted across M accounts)
- **Alert configuration display:** current alerting config (enabled/disabled, webhook URLs, thresholds) — read-only display of server-side config (editing requires env var changes, noted in UI)

**Tests:**
- Dashboard rendering with mock data
- Health status badge logic (healthy/degraded/unhealthy)
- Auto-refresh behavior
- Purge action flow

---

### 9.8 — Accessibility, Polish & Production Readiness

**What to build:**

#### Accessibility (WCAG 2.1 AA)
- Keyboard navigation: all interactive elements focusable and operable via keyboard, visible focus rings, skip-to-content link
- Screen reader support: proper ARIA labels, roles, and live regions for dynamic content (toasts, loading states, table updates)
- Color contrast: all text meets 4.5:1 ratio (normal) / 3:1 (large), status indicators use icon + color (not color alone)
- Form accessibility: labels linked to inputs, error messages announced, required field indicators

#### Performance
- Route-based code splitting (automatic via Nuxt file-based routing)
- Image optimization via `<NuxtImg>` (Nuxt Image module) where applicable
- `useFetch` / `useAsyncData` cache tuning: `key`-based deduplication, `watch` for reactive refetching, `transform` for response shaping
- Bundle analysis via `nuxt analyze` and tree-shaking audit

#### Security
- HTTPS enforced in production: HTTP → HTTPS redirect middleware, `Strict-Transport-Security: max-age=31536000; includeSubDomains` (HSTS)
- Content Security Policy headers via `nuxt.config.ts` (Nuxt Security module)
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`
- Session timeout (configurable, default 8h) with "session expiring" warning toast
- API key never stored in `localStorage` — only in `Secure + HttpOnly` signed cookie (HTTPS-only, no JavaScript access)
- HTML email rendering sandboxed in CSP-restricted iframe (no scripts, no external resources)
- All external links use `rel="noopener noreferrer"`

#### UX Polish
- Confirmation dialogs on all destructive actions (delete, regenerate key, release access, purge)
- Undo support on bulk operations where feasible (soft undo via re-assignment)
- Contextual help tooltips on complex fields (match criteria, payload template, retention TTL)
- Empty states with helpful onboarding guidance for each section
- Consistent loading patterns (skeleton screens, not spinners)

#### E2E Tests (Playwright)
- Login → navigate dashboard → verify health display
- Full IMAP account CRUD lifecycle
- Email search with filters → view detail
- Category create → bulk assign child emails → verify membership
- Routing rule create with match criteria builder → test against sample
- External entity create → copy API key → set category access → verify scoped email access
- Responsive layout tests (desktop, tablet, mobile viewports)

**Tests:**
- Accessibility audit (axe-core integration in component tests)
- E2E test suite (Playwright, 7+ scenarios)
- Lighthouse CI score targets: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95

---

### Phase 9 — Key Design Decisions

- **Nuxt 4 (Vue 3)** over plain Vue SPA — server-side rendering for initial load performance, file-based routing, auto-imports, built-in server routes for session management, `useFetch`/`useAsyncData` with SSR-aware caching
- **Vue 3 Composition API** over Options API — better TypeScript inference, composable logic extraction, cleaner separation of concerns, tree-shakeable
- **shadcn-vue** over full component libraries (Vuetify, PrimeVue, Element Plus) — copy-paste ownership model, no version lock-in, Tailwind-native, built on Radix Vue accessibility primitives, easy to customize without fighting a library
- **Pinia + `useFetch`** over Vuex or TanStack Vue Query — Pinia is the official Vue store (type-safe, devtools integration, SSR-ready), `useFetch` handles server state natively in Nuxt without extra dependencies
- **Server-side session** over JWT in localStorage — eliminates XSS token theft vector, `Secure + HttpOnly` cookie not accessible to JavaScript and only transmitted over HTTPS, server can revoke sessions
- **Visual condition builder** for routing rules over raw JSON editing — critical for non-technical users, validates in real-time, prevents syntax errors
- **URL-persisted filters** on email search via `useRoute().query` — shareable, bookmarkable, survives page refresh, reactive via Vue's `watch`, follows web conventions non-technical users already understand
- **Monorepo structure** (`ui/` directory) over separate repo — shared TypeScript types, shared Zod schemas, atomic commits across frontend + backend changes
- **Progressive disclosure** throughout — simple defaults shown first, advanced options behind expandable sections (e.g., "Advanced" accordion on IMAP form for retention TTL, fetch strategy)

---

## Dependency Graph

```
Phase 0 (Done)
    │
    ▼
Phase 1 (Done) ─── Database & Persistence
    │
    ├──▶ Phase 2 (Done) ─── Encryption
    │        │
    │        ▼
    │   Phase 3 (Done) ─── IMAP & Ingestion
    │        │
    │        ▼
    │   Phase 4 (Done) ─── Routing Rules
    │
    ├──▶ Phase 5 (Done) ─── Categories & Access Control
    │
    └───────┬───────┘
            ▼
       Phase 6 (Done) ─── REST API
            │
            ▼
       Phase 7 (Done) ─── Observability
            │
            ▼
       Phase 8 (Done) ─── Hardening (final pass)
            │
            ▼
       Phase 9 (Planned) ── Web UI (Nuxt 4 Dashboard)
```

**Parallelization opportunity:** Phases 2-4 (IMAP pipeline) and Phase 5 (categories/access) are largely independent and can be developed in parallel by different contributors. Within Phase 9, sub-phases 9.2–9.6 (resource management pages) can be developed in parallel once 9.1 (scaffolding) is complete.

---

## Estimated Scope Per Phase

| Phase | New Files (approx) | Tests (approx) | Key Risk |
|---|---|---|---|
| 1 — Database (Done) | 28 files | 78 integration tests | Schema design decisions, migration tooling |
| 2 — Encryption (Done) | 4 files | 21 unit tests | Key management, no plaintext leaks |
| 3 — IMAP & Ingestion (Done) | 20 files | 66 unit tests | Forwarded email parsing edge cases, IMAP server quirks |
| 4 — Routing Rules (Done) | 7 files | 31 unit tests | Template injection safety, retry/dead-letter correctness |
| 5 — Categories & Access (Done) | 12 new + 14 modified | 46 unit + 7 integration tests | Bulk operations performance, access resolution edge cases |
| 6 — REST API (Done) | 28 new + 2 modified | 60 unit tests | Auth correctness, consistent error responses, scoping |
| 7 — Observability (Done) | 18 new + 17 modified | 36 unit tests | Metric cardinality, retention job correctness |
| 8 — Hardening (Done) | 10 new + 25 modified | 19 unit tests (circuit breaker: 10, regex validator: 9) | Security audit thoroughness |
| 9 — Web UI (Planned) | ~60 files (components, pages, hooks, utils) | ~40 component + 7 E2E tests | Auth security, accessibility compliance, API contract drift |
