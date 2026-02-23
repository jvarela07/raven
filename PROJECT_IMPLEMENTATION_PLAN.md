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

## Phase 2: Encryption & Configuration Security

**Goal:** Credentials never stored in plaintext. System fails fast on misconfiguration.

**Spec coverage:** §3.1 (encrypted credentials), §6 (Security)

### Tasks

#### 2.1 — AES-256-GCM Encryption Service
- [ ] Implement `EncryptionService` interface in `infrastructure/encryption/`:
  - `encrypt(plaintext)` → `iv:authTag:ciphertext` (base64-encoded)
  - `decrypt(ciphertext)` → plaintext
  - Key derived from `ENCRYPTION_KEY` env var
- [ ] Unit tests: round-trip encrypt/decrypt, invalid key handling, tamper detection (auth tag failure)

#### 2.2 — Secure Credential Storage
- [ ] IMAP account passwords encrypted before DB write, decrypted on read (only when needed for connection)
- [ ] API keys for external entities: stored as salted hashes (bcrypt or HMAC-SHA256), never reversible
- [ ] Verify credentials never appear in logs (test with log output assertions)

**Exit criteria:** Passwords encrypted in DB, decryptable only with correct key. API keys hashed one-way. Log scrubbing verified.

---

## Phase 3: IMAP Connection Manager & Email Ingestion

**Goal:** Connect to real IMAP servers, fetch emails, parse them, persist them.

**Spec coverage:** §3.1 (IMAP Connection Manager), §3.2 (Email Ingestion Pipeline)

### Tasks

#### 3.1 — IMAP Client Implementation
- [ ] Implement `ImapClient` interface using `imapflow` in `infrastructure/imap/`:
  - `connect()` — authenticate, select INBOX
  - `fetchUnseenMessages()` — IMAP SEARCH UNSEEN, FETCH full message source
  - `fetchAllMessages()` — FETCH all messages
  - `deleteMessage(uid)` — mark \Deleted + EXPUNGE
  - `testConnection()` — connect, list mailboxes, disconnect
- [ ] Implement `ImapClientFactory` — creates fresh client instances

#### 3.2 — Email Parser Implementation
- [ ] Implement `EmailParser` interface in `infrastructure/imap/`:
  - Parse raw MIME source (use `mailparser` or built-in imapflow parsing)
  - Extract: Message-ID, Subject, From, To, Date, plain text, HTML, attachments
  - Handle forwarded email detection: extract original sender/recipients from forwarded headers (`X-Forwarded-To`, `Resent-From`, or body parsing)
- [ ] Unit tests with sample `.eml` files (normal, forwarded, multipart, attachments)

#### 3.3 — Email Ingestion Pipeline (Application Service)
- [ ] Create `EmailIngestionService` in `application/services/`:
  - Orchestrates the full pipeline per spec §3.2:
    1. Fetch messages from IMAP
    2. Parse each message
    3. Resolve child email (findOrCreate by original recipient)
    4. Deduplicate on Message-ID
    5. Persist to DB
    6. Publish `EmailIngested` event
    7. Delete from IMAP (only after persist succeeds)
  - Accept a `CorrelationId` for tracing
  - Log each step with structured context
- [ ] Handle partial failures: if one email fails, continue processing others, log the failure

#### 3.4 — IMAP Connection Manager (Application Service)
- [ ] Create `ImapConnectionManager` in `application/services/`:
  - Maintain a registry of active IMAP account connections
  - `startPolling(accountId)` — begin poll loop based on account config
  - `stopPolling(accountId)` — graceful stop
  - Health tracking: update `ImapAccountHealth` on each poll (success/failure, timestamps)
  - Exponential backoff on consecutive failures (configurable base/max/multiplier)
  - Alert (log.error) after N consecutive failures (configurable threshold)
- [ ] Support both polling strategies: interval-based and IMAP IDLE

#### 3.5 — Integration Tests
- [ ] Test ingestion pipeline against a test IMAP server (GreenMail or similar via Testcontainers)
- [ ] Test deduplication: send same message twice, only one persisted
- [ ] Test failure recovery: simulate DB failure mid-persist, verify IMAP message NOT deleted

**Exit criteria:** System can connect to an IMAP account, fetch emails, parse forwarded messages, persist to DB, and delete from IMAP. Deduplication and failure safety verified.

---

## Phase 4: Routing Rules Engine

**Goal:** Evaluate rules against ingested emails and dispatch payloads to external APIs.

**Spec coverage:** §3.3 (Routing Rules Engine)

### Tasks

#### 4.1 — Template Renderer Implementation
- [ ] Implement `TemplateRenderer` interface using Handlebars in `infrastructure/`:
  - Render payload templates with email data as context
  - Support accessing: `{{email.subject}}`, `{{email.sender}}`, `{{email.bodyText}}`, `{{email.headers.x-custom}}`
  - Sanitize output to prevent injection in generated payloads
- [ ] Unit tests with various template patterns

#### 4.2 — HTTP Dispatcher Implementation
- [ ] Implement `HttpDispatcher` interface in `infrastructure/http-client/`:
  - Send HTTP requests to target endpoints (POST/PUT/PATCH)
  - Set custom headers (including auth tokens from rule config)
  - Respect timeout from rule config
  - Return `Result<DispatchResponse, DispatchError>` with status code, body, latency
- [ ] Unit tests with mocked HTTP server

#### 4.3 — Routing Rules Evaluation Service (Application Service)
- [ ] Create `RoutingRuleEvaluationService` in `application/services/`:
  - Subscribe to `EmailIngested` events
  - Load active rules (sorted by priority)
  - Filter rules by scope (global, IMAP account, category)
  - Evaluate match criteria using domain `evaluateMatchCriteria()`
  - On match: render payload template, dispatch via HTTP
  - Log dispatch attempt to `RuleDispatchLog` (success or failure)
  - Support configurable mode: first-match-only vs. all-matching
- [ ] Retry logic: exponential backoff on 5xx/timeout, max retries per rule config
- [ ] Dead-letter: after max retries, log as `DEAD_LETTERED` status

#### 4.4 — Tests
- [ ] Unit tests for rule evaluation with various criteria combinations
- [ ] Integration test: ingest email → rule matches → payload dispatched → log written
- [ ] Test dead-letter path: target endpoint always fails → verify DEAD_LETTERED status

**Exit criteria:** Rules evaluated against emails, payloads dispatched, all attempts logged. Retry and dead-letter working.

---

## Phase 5: Category & Access Control Management

**Goal:** Organize child emails into categories, control external entity access via release/hold.

**Spec coverage:** §3.4 (Child Email & Category Management), §3.5 (External Entity Management)

### Tasks

#### 5.1 — Category Application Service
- [ ] Create `CategoryService` in `application/services/`:
  - CRUD for categories
  - Assign/remove child emails to/from categories (single and bulk)
  - Bulk operations: by IMAP account, by domain pattern, by address pattern
  - List child emails in a category, list categories for a child email

#### 5.2 — External Entity Application Service
- [ ] Create `ExternalEntityService` in `application/services/`:
  - CRUD for external entities
  - Generate API key on creation (return plaintext once, store hash)
  - Set category access status (release/hold) with audit logging
  - Publish `AccessStatusChanged` event on status change

#### 5.3 — Scoped Email Access Service
- [ ] Create `ScopedEmailAccessService` in `application/services/`:
  - Given an external entity, resolve which child emails are accessible (using `AccessResolver`)
  - Query emails filtered to accessible child emails only
  - Support search/filter within accessible scope (date range, keyword, child email)

#### 5.4 — Audit Logging
- [ ] Create `AuditLogRepository` and `audit_logs` table:
  - Fields: id, actor, action, resource_type, resource_id, previous_value, new_value, timestamp
  - Log all access status changes, entity permission changes
- [ ] Wire audit logging into ExternalEntityService

#### 5.5 — Tests
- [ ] Unit tests for AccessResolver (ANY vs ALL mode)
- [ ] Integration tests for bulk category assignment
- [ ] Test scoped access: entity can only see emails in released categories

**Exit criteria:** Categories and access control fully functional. External entities can only access released emails. All access changes audited.

---

## Phase 6: REST API Layer

**Goal:** Full HTTP API matching spec §5.

**Spec coverage:** §5 (API Surface), §6 (Security — auth, rate limiting)

### Tasks

#### 6.1 — Fastify Server Setup
- [ ] Create server factory in `api/`:
  - Register plugins: CORS, Helmet, rate-limit
  - Global error handler: map `RavenError` subclasses to HTTP status codes
  - Request ID middleware (correlation ID)
  - Request logging middleware
- [ ] Health check endpoint: `GET /health` — DB connectivity, active poller count

#### 6.2 — Authentication & Authorization Middleware
- [ ] Admin authentication: API key in `Authorization` header (configurable admin keys)
- [ ] External entity authentication: API key → lookup entity by hash → attach to request context
- [ ] Role-based route guards: Admin-only vs. External Entity scoped routes
- [ ] Zod request validation middleware (body, params, query)

#### 6.3 — Admin API Routes
- [ ] **IMAP Accounts** — `POST/GET/GET:id/PUT:id/DELETE:id /api/imap-accounts`
  - `POST /api/imap-accounts/:id/test` — test connection
  - `POST /api/imap-accounts/:id/poll` — trigger manual poll
- [ ] **Emails** — `GET /api/emails` (search), `GET /api/emails/:id`
  - Query params: childEmailId, categoryId, dateFrom, dateTo, keyword, limit, offset
- [ ] **Child Emails** — `GET /api/child-emails`, `GET /api/child-emails/:id`
  - `POST /api/child-emails/bulk-assign` — assign to categories
- [ ] **Categories** — `POST/GET/GET:id/PUT:id/DELETE:id /api/categories`
  - `GET /api/categories/:id/members` — list child emails
  - `POST /api/categories/:id/members` — add child emails
  - `DELETE /api/categories/:id/members` — remove child emails
- [ ] **Routing Rules** — `POST/GET/GET:id/PUT:id/DELETE:id /api/routing-rules`
  - `POST /api/routing-rules/:id/test` — test rule against sample email payload
  - `GET /api/routing-rules/:id/dispatch-log` — view dispatch history
- [ ] **External Entities** — `POST/GET/GET:id/PUT:id/DELETE:id /api/external-entities`
  - `PUT /api/external-entities/:id/categories/:categoryId/access` — set release/hold

#### 6.4 — External Entity Scoped API
- [ ] `GET /api/external/emails` — list emails scoped to entity's released categories
- [ ] `GET /api/external/emails/:id` — get email (only if in released scope)
- [ ] `GET /api/external/child-emails` — list accessible child emails
- [ ] All routes enforced through `ScopedEmailAccessService`

#### 6.5 — Request/Response Schemas
- [ ] Zod schemas for all request bodies, query params, and path params in `api/schemas/`
- [ ] Response DTOs: never expose internal IDs, encrypted fields, or raw DB columns directly

#### 6.6 — Tests
- [ ] Integration tests for each route group (use Fastify's `.inject()` for in-process testing)
- [ ] Auth tests: missing key → 401, wrong role → 403, valid → 200
- [ ] Validation tests: invalid body → 400 with field-level errors

**Exit criteria:** All spec §5 endpoints working, authenticated, validated, rate-limited. External entities scoped correctly.

---

## Phase 7: Observability & Operational Readiness

**Goal:** Production-grade monitoring, metrics, and operational tooling.

**Spec coverage:** §6 (Observability, Reliability, Retention)

### Tasks

#### 7.1 — Metrics Collection
- [ ] Track and expose metrics (via `/metrics` endpoint or structured log output):
  - Emails ingested per minute (counter)
  - Rule match rate (counter per rule)
  - Dispatch success/failure counts (counter per endpoint)
  - IMAP poll duration (histogram)
  - Active IMAP connections (gauge)
  - API request latency (histogram by route)
- [ ] Choose approach: Prometheus client (`prom-client`) or structured log aggregation

#### 7.2 — Health Check Enhancements
- [ ] `GET /health` — basic liveness
- [ ] `GET /health/ready` — readiness (DB connected, at least one poller active)
- [ ] `GET /health/detailed` — per-IMAP-account connection status (admin only)

#### 7.3 — Email Retention Policy
- [ ] Configurable TTL per IMAP account or global
- [ ] Scheduled job: purge ingested emails older than TTL
- [ ] Manual purge API endpoint (admin only)
- [ ] Retention policy respects dispatch logs — don't purge emails with `RETRYING` dispatches

#### 7.4 — Alerting Integration
- [ ] Configurable alert thresholds:
  - N consecutive IMAP failures → log.error with alert context
  - Dispatch dead-letter rate exceeds threshold
  - Email ingestion rate drops to zero (canary)
- [ ] Webhook-based alerting (reuse HttpDispatcher to POST to Slack/PagerDuty/etc.)

#### 7.5 — Graceful Shutdown
- [ ] Complete the `main.ts` shutdown handler:
  - Stop all IMAP pollers (finish current cycle)
  - Drain in-flight HTTP dispatches
  - Close DB connection pool
  - Stop Fastify server (with request drain timeout)
  - Exit cleanly

**Exit criteria:** Metrics exposed, health checks comprehensive, retention policy enforced, shutdown is graceful.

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
    ├──▶ Phase 2 ─── Encryption (needs DB for credential storage)
    │        │
    │        ▼
    │   Phase 3 ─── IMAP & Ingestion (needs encryption for passwords, DB for persist)
    │        │
    │        ▼
    │   Phase 4 ─── Routing Rules (needs ingestion events, DB for rules/logs)
    │
    ├──▶ Phase 5 ─── Categories & Access Control (needs DB, can parallel with 3/4)
    │
    └───────┬───────┘
            ▼
       Phase 6 ─── REST API (needs all services from 1-5)
            │
            ▼
       Phase 7 ─── Observability (needs running system)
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
| 2 — Encryption | 3-5 | 10-15 | Key management, no plaintext leaks |
| 3 — IMAP & Ingestion | 10-15 | 25-35 | Forwarded email parsing edge cases, IMAP server quirks |
| 4 — Routing Rules | 8-12 | 20-30 | Template injection safety, retry/dead-letter correctness |
| 5 — Categories & Access | 8-10 | 20-25 | Bulk operations performance, access resolution edge cases |
| 6 — REST API | 20-25 | 40-50 | Auth correctness, consistent error responses, scoping |
| 7 — Observability | 8-10 | 10-15 | Metric cardinality, retention job correctness |
| 8 — Hardening | 5-10 | 15-20 | Security audit thoroughness |
