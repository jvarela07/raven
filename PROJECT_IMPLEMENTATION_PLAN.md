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

## Phase 8: Hardening & Polish

**Goal:** Production confidence. Security audit, load testing, documentation.

### Tasks

#### 8.1 — Security Hardening
- [ ] OWASP checklist pass: SQL injection (parameterized), XSS (no HTML rendering), credential exposure
- [ ] Rate limiting tuned per endpoint category
- [ ] Input size limits on email bodies, attachment refs, template strings
- [ ] TLS enforcement for all IMAP and outbound HTTP connections

#### 8.2 — Error Resilience
- [ ] Circuit breaker on outbound HTTP dispatches (prevent cascade failures)
- [ ] Connection pool recovery on DB failures
- [ ] IMAP reconnection on socket drops

#### 8.3 — Performance
- [ ] DB query analysis: add missing indexes based on query patterns
- [ ] Connection pooling tuning (DB, HTTP)
- [ ] Batch email fetching (process N messages per poll, not unbounded)

#### 8.4 — CI/CD Pipeline
- [ ] GitHub Actions (or equivalent):
  - Lint + typecheck + unit tests on every PR
  - Integration tests with Testcontainers
  - Build Docker image
- [ ] Dockerfile: multi-stage build, non-root user, health check

#### 8.5 — API Documentation
- [ ] OpenAPI/Swagger spec generated from Zod schemas + Fastify
- [ ] Serve Swagger UI at `/docs` in development

**Exit criteria:** System hardened, CI green, Docker-ready, API documented.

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
       Phase 8 ─── Hardening (final pass)
```

**Parallelization opportunity:** Phases 2-4 (IMAP pipeline) and Phase 5 (categories/access) are largely independent and can be developed in parallel by different contributors.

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
| 8 — Hardening | 5-10 | 15-20 | Security audit thoroughness |
