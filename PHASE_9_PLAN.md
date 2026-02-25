# Phase 9: Web UI — Nuxt 4 Admin Dashboard

> Broken into 9 implementable sub-phases with clear boundaries, ordered steps, and acceptance criteria.
> Each phase is a standalone unit of work that can be committed and verified independently.

---

## Status: In Progress (Phase 9.6 complete)

**Goal:** A modern, intuitive web dashboard that enables non-technical users to manage all aspects of the Raven system — IMAP accounts, emails, categories, routing rules, external entities, and observability — without needing to interact with the API directly.

**Prerequisites:** Phases 0–8 complete (324 unit tests passing, all infrastructure in place).

---

## Tech Stack

- **Framework:** Nuxt 4 (Vue 3 Composition API, server routes, auto-imports)
- **Language:** TypeScript (strict mode, shared tsconfig standards with backend)
- **Styling:** Tailwind CSS 4 + shadcn-vue component library (accessible, composable primitives built on Radix Vue)
- **State & Data Fetching:** `useFetch` / `useAsyncData` (Nuxt built-in SSR-aware data fetching), Pinia for client-side state, VeeValidate + Zod for form validation (reuse backend Zod schemas where possible)
- **Auth:** Username/password login with bcrypt, DB-backed sessions via `Secure + HttpOnly + SameSite=Strict` cookies (HTTPS-only); CSRF protection via double-submit cookie
- **Transport:** HTTPS enforced in production (redirect HTTP → HTTPS); `Strict-Transport-Security` (HSTS) header with `max-age=31536000; includeSubDomains`
- **Testing:** Vitest + Vue Test Utils (unit/component), Playwright (E2E critical paths)
- **Linting/Formatting:** ESLint (via `@nuxt/eslint` + accessibility rules), Prettier (shared config with backend)

---

## Color Palette — Arctic Frost (Light Mode, Modern Minimalist)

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

## Dependency Graph

```
Phase 9.0 — Backend Auth System (MUST complete first)
    │
    ▼
Phase 9.1 — Scaffolding & Layout Shell (login, navigation, auth middleware)
    │
    ├──▶ Phase 9.2 — IMAP Account Management ──┐
    ├──▶ Phase 9.3 — Email Browser              │
    ├──▶ Phase 9.4 — Child Email & Categories   ├──▶ Phase 9.8 — Polish & Production
    ├──▶ Phase 9.5 — Routing Rules Management   │
    ├──▶ Phase 9.6 — External Entity Management │
    └──▶ Phase 9.7 — Health & Observability  ───┘
```

**Parallelization:** Sub-phases 9.2–9.7 are independent and can be developed in any order once 9.1 is complete. Phase 9.8 is a final pass across all pages.

---

## Estimated Scope

| Sub-Phase | New Files (approx) | Tests (approx) | Key Risk |
|---|---|---|---|
| 9.0 — Backend Auth | ~15 new + ~10 modified | ~35 unit tests | Password security, session management correctness, backward compat |
| 9.1 — Scaffolding | ~15 files | ~10 component tests | Auth flow integration, cookie handling cross-origin in dev |
| 9.2 — IMAP Accounts | ~8 files | ~6 component tests | Form complexity (polling strategy conditional fields) |
| 9.3 — Email Browser | ~8 files | ~6 component tests | HTML email sandboxing, search performance |
| 9.4 — Child Emails & Categories | ~10 files | ~8 component tests | Bulk assignment UX, many-to-many relationship display |
| 9.5 — Routing Rules | ~10 files | ~8 component tests | Match criteria builder complexity, template editor |
| 9.6 — External Entities | ~8 files | ~6 component tests | One-time API key display, access matrix UX |
| 9.7 — Health & Observability | ~8 files | ~5 component tests | Real-time refresh, metric display |
| 9.8 — Polish | ~5 files | ~8 E2E tests | Accessibility audit, cross-browser testing |
| **Total** | **~85 files** | **~90 tests** | |

---
---

# PHASE 9.0 — Backend Authentication System

**Status:** Complete
**Depends on:** Phases 0–8 complete
**Blocks:** All subsequent Phase 9 sub-phases

**Goal:** Replace the identity-less API-key admin auth with a full username/password system supporting multiple admin users with roles, DB-backed sessions for the web UI, while preserving the existing Bearer token API-key auth as a backward-compatible fallback for scripts and automation.

**New Backend Dependencies:**
- `bcryptjs` + `@types/bcryptjs` — pure JS bcrypt (avoids Alpine/Docker native build issues)
- `@fastify/cookie` — cookie parsing for session tokens

---

### Session Strategy Decision

**Decision: Database-backed opaque session tokens stored in HttpOnly cookies.**

Rationale:
- JWTs cannot be revoked server-side without a blacklist (which is effectively a session store anyway)
- The project already has Drizzle + Postgres; adding an `admin_sessions` table is trivial
- Opaque tokens (crypto.randomBytes) are simple, revocable, and do not leak claims to the client
- HttpOnly + Secure + SameSite=Strict cookies are the safest mechanism for browser-based UIs
- Session expiry is a simple row TTL check (no clock-skew issues like JWT)
- A scheduled task can reuse the existing `SchedulerService` to purge expired sessions

---

### Implementation Steps

#### Step 1: Install dependencies

```bash
npm install bcryptjs @fastify/cookie
npm install -D @types/bcryptjs
```

#### Step 2: Domain Layer (types, entities, interfaces)

**2a. Branded types** — modify `src/shared/types/branded.ts`:
- Add `AdminUserId`, `AdminSessionId` branded types + factory functions (`createAdminUserId`, `createAdminSessionId`)

**2b. Admin role value object** — new file `src/domain/value-objects/admin-role.ts`:
- `AdminRole` enum with `SUPER_ADMIN` and `VIEWER` values
- Following the same pattern as `AccessStatus` in `src/domain/value-objects/access-status.ts`

**2c. Admin user entity** — new file `src/domain/entities/admin-user.ts`:
```typescript
interface AdminUser {
  readonly id: AdminUserId;
  readonly username: string;
  readonly passwordHash: string;
  readonly role: AdminRole;
  readonly isActive: boolean;
  readonly lastLoginAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

interface CreateAdminUserInput {
  readonly username: string;
  readonly role: AdminRole;
}

interface UpdateAdminUserInput {
  readonly username?: string;
  readonly role?: AdminRole;
  readonly isActive?: boolean;
}
```

**2d. Admin session entity** — new file `src/domain/entities/admin-session.ts`:
```typescript
interface AdminSession {
  readonly id: AdminSessionId;
  readonly adminUserId: AdminUserId;
  readonly tokenHash: string;
  readonly expiresAt: Date;
  readonly createdAt: Date;
  readonly lastAccessedAt: Date;
  readonly ipAddress: string | null;
  readonly userAgent: string | null;
}
```

**2e. Repository interfaces** — two new files in `src/domain/repositories/`:

`admin-user-repository.ts`:
- `findById(id)`, `findByUsername(username)`, `findAll()`, `create(input)`, `update(id, input)`, `updatePassword(id, passwordHash)`, `updateLastLogin(id)`, `delete(id)`, `count()`

`admin-session-repository.ts`:
- `findByTokenHash(tokenHash)`, `create(input)`, `updateLastAccessed(id)`, `delete(id)`, `deleteByUserId(userId)`, `deleteExpired()`

**2f. Error classes** — modify `src/shared/errors/domain-errors.ts`:
- `AdminUserNotFoundError` (code: `ADMIN_USER_NOT_FOUND`)
- `InvalidCredentialsError` (code: `INVALID_CREDENTIALS`) — generic message, no distinction between "user not found" and "wrong password"
- `InsufficientPermissionsError` (code: `INSUFFICIENT_PERMISSIONS`)
- `SessionExpiredError` (code: `SESSION_EXPIRED`)

**2g. Update barrel exports** — update all relevant `index.ts` files to export new types/entities/repos.

#### Step 3: Infrastructure Layer (hashing, schema, repositories)

**3a. Password hashing port** — new file `src/application/ports/password-hash-service.ts`:
```typescript
interface PasswordHashService {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}
```

Kept separate from `ApiKeyHashService` because:
- bcrypt is async (CPU-intensive, thread pool) while HMAC is sync
- bcrypt has its own per-hash salt; HMAC uses a global salt
- Fundamentally different use cases (password storage vs. API-key lookup)

**3b. BcryptPasswordHashService** — new file `src/infrastructure/encryption/bcrypt-password-hash-service.ts`:
- Uses `bcryptjs` with cost factor 12
- Implements `PasswordHashService` interface

**3c. Database schema** — two new files in `src/infrastructure/persistence/schema/`:

`admin-users.ts`:
- `admin_role` pgEnum (`SUPER_ADMIN`, `VIEWER`)
- `admin_users` table: `id` (UUID PK), `username` (varchar 255, unique), `password_hash` (varchar 512), `role` (admin_role enum, default VIEWER), `is_active` (boolean, default true), `last_login_at` (timestamp nullable), `created_at`, `updated_at`
- Index on `username`

`admin-sessions.ts`:
- `admin_sessions` table: `id` (UUID PK), `admin_user_id` (UUID FK → admin_users, cascade delete), `token_hash` (varchar 512, unique), `expires_at` (timestamp), `created_at`, `last_accessed_at`, `ip_address` (varchar 45), `user_agent` (varchar 512)
- Indexes on `token_hash`, `admin_user_id`, `expires_at`

**3d. Generate migration:** Run `npm run db:generate` to produce SQL migration 0004.

**3e. Repository implementations** — two new files in `src/infrastructure/persistence/repositories/`:

`postgres-admin-user-repository.ts`:
- Follows the exact pattern from `postgres-external-entity-repository.ts`
- Constructor `(db: Database, logger: Logger)`, UUIDv7 IDs, `toDomain()` mapper, optional `tx?: DbClient`

`postgres-admin-session-repository.ts`:
- Same pattern; `deleteExpired()` uses `lt(adminSessions.expiresAt, new Date())`

#### Step 4: Application Service

**AdminUserService** — new file `src/application/services/admin-user-service.ts`:

Constructor dependencies: `adminUserRepository`, `adminSessionRepository`, `auditLogRepository`, `passwordHashService`, `apiKeyHashService`, `sessionConfig`, `logger`

**User CRUD methods** (all with audit logging):
- `createUser(input, plainPassword, actorUsername)` — validate password (min 12 chars), bcrypt hash, persist, audit log
- `getUser(id)`, `listUsers()`, `updateUser(id, input, actorUsername)`, `deleteUser(id, actorUsername)`
- `changePassword(id, newPassword, actorUsername)` — bcrypt hash, update, invalidate all sessions for the user, audit log

**Authentication methods:**
- `login(username, password, ipAddress?, userAgent?)`:
  1. Find user by username → throw `InvalidCredentialsError` if not found or inactive
  2. Verify password with bcrypt → throw `InvalidCredentialsError` if wrong
  3. Generate 32-byte random session token
  4. Hash token with HMAC (via `apiKeyHashService.hashApiKey()`) for DB storage — HMAC is fast for O(1) lookup, unlike bcrypt
  5. Store session in DB with expiry (`Date.now() + ttlHours * 3600000`)
  6. Update `lastLoginAt` on user
  7. Audit log the login
  8. Return `{ token, user }` — plaintext token goes into the HttpOnly cookie

- `validateSession(token)`:
  1. Hash token with HMAC → query `findByTokenHash()`
  2. If not found → throw `InvalidCredentialsError`
  3. If expired → delete session, throw `SessionExpiredError`
  4. Find user by `adminUserId` → if not found or inactive → throw `InvalidCredentialsError`
  5. Touch `lastAccessedAt` (fire and forget)
  6. Return `{ user, session }`

- `logout(token)` — delete session by token hash

**Maintenance methods:**
- `purgeExpiredSessions()` — calls `adminSessionRepository.deleteExpired()`, registered with `SchedulerService`
- `ensureDefaultAdminExists(username, password)` — only if `adminUserRepository.count() === 0`, creates a `SUPER_ADMIN` user, logs a warning to change password immediately

**Key design**: Session tokens hashed with HMAC (fast, for DB lookup by indexed unique column). Passwords hashed with bcrypt (slow, for security). Two different hashing strategies for two different security needs.

#### Step 5: Configuration

**Modify** `src/config/app-config.ts`:

Add to Zod schema:
```
session.ttlHours         — SESSION_TTL_HOURS (default 24, range 1–720)
session.cookieName        — SESSION_COOKIE_NAME (default 'raven_session')
session.cookieSecure      — SESSION_COOKIE_SECURE (default true)
session.purgeIntervalMs   — SESSION_PURGE_INTERVAL_MS (default 3600000 = 1hr)
adminSeed.username        — ADMIN_SEED_USERNAME (default 'admin')
adminSeed.password        — ADMIN_SEED_PASSWORD (default '' = no seed)
```

Make `adminApiKeys` optional (default empty array) so the system can start with session auth only. Currently it requires at least one key — change `z.string().min(1)` to `z.string().default('').transform(...)`.

#### Step 6: API Layer

**6a. Fastify type augmentation** — modify `src/api/types/fastify.d.ts`:
```typescript
authContext?:
  | {
      type: 'admin';
      userId: AdminUserId | null;  // null for API-key auth (no identity)
      username: string;            // 'api-key' for API-key auth
      role: AdminRole;             // SUPER_ADMIN for API-key auth
    }
  | { type: 'entity'; entity: ExternalEntity };
```

**6b. Cookie plugin** — modify `src/api/server.ts`:
- Register `@fastify/cookie` with signing secret derived from encryption key
- Add `credentials: true` to CORS config for cross-origin cookie sending

**6c. Admin auth middleware rewrite** — modify `src/api/middleware/admin-auth.ts`:

Dual-strategy authentication:
1. **Session cookie first** (for web UI): extract cookie by name → `adminUserService.validateSession()` → set authContext with identity and role
2. **Bearer token fallback** (for scripts/automation): existing HMAC hash comparison → set authContext with `userId: null`, `username: 'api-key'`, `role: SUPER_ADMIN`
3. Both fail → 401

Changes from sync `done()` callback to async (Fastify supports both).

**6d. Role authorization middleware** — new file `src/api/middleware/require-role.ts`:
- `requireRole(minimumRole: AdminRole)` preHandler hook
- Role hierarchy: `SUPER_ADMIN` (100) > `VIEWER` (10)
- Returns 403 if user's role level < required level
- Usage: write routes get `requireRole(SUPER_ADMIN)`, read routes work for any admin

**6e. Error handler mapping** — modify `src/api/plugins/error-handler.ts`:
- `ADMIN_USER_NOT_FOUND` → 404
- `INVALID_CREDENTIALS` → 401
- `INSUFFICIENT_PERMISSIONS` → 403
- `SESSION_EXPIRED` → 401

**6f. Zod schemas** — new file `src/api/schemas/admin-users.ts`:
- `createAdminUserSchema`: username (3–255 chars, alphanumeric + `_.-`), password (12–128 chars), role enum
- `updateAdminUserSchema`: all fields optional
- `changePasswordSchema`: newPassword (12–128 chars)

**6g. Auth routes** — new file `src/api/routes/auth.ts` (prefix `/api/auth`, NO admin auth):

| Method | Path | Description | Rate Limit |
|---|---|---|---|
| `POST` | `/api/auth/login` | Validate credentials, set HttpOnly session cookie, return user info | 10/min |
| `POST` | `/api/auth/logout` | Clear session + cookie | - |
| `GET` | `/api/auth/me` | Validate session, return current user (for Nuxt page load check) | - |

Login response sets cookie:
```
Set-Cookie: raven_session=<token>; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400
```

**6h. Admin user management routes** — new file `src/api/routes/admin-users.ts` (prefix `/api/admin-users`, admin auth + `SUPER_ADMIN` role):

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/admin-users` | Create admin user (returns user without password) |
| `GET` | `/api/admin-users` | List all admin users |
| `GET` | `/api/admin-users/:id` | Get admin user |
| `PUT` | `/api/admin-users/:id` | Update username/role/isActive |
| `DELETE` | `/api/admin-users/:id` | Delete admin user |
| `PUT` | `/api/admin-users/:id/password` | Change password (super_admin or self) |

**6i. Route registration** — modify `src/api/routes/index.ts`:
- Register auth routes at `/api/auth` (no admin auth)
- Register admin-user routes at `/api/admin-users` under admin-auth scope
- Pass `adminUserService` to `createAdminAuth()`

**6j. Actor identity fix** — modify all existing admin routes that pass hardcoded `'admin'` as actor:
- Use `request.authContext.username` instead
- Specifically `src/api/routes/external-entities.ts` and any others

#### Step 7: DI Wiring

**Modify** `src/main.ts`:
1. Instantiate `BcryptPasswordHashService`
2. Instantiate `PostgresAdminUserRepository(db, logger)`
3. Instantiate `PostgresAdminSessionRepository(db, logger)`
4. Instantiate `AdminUserService(adminUserRepo, adminSessionRepo, auditLogRepo, passwordHashService, apiKeyHashService, sessionConfig, logger)`
5. If `ADMIN_SEED_PASSWORD` is set → call `ensureDefaultAdminExists()`
6. Register `'admin-session-purge'` task with `SchedulerService`
7. Pass `adminUserService` + repos to `createServer()`

**Modify** `src/api/server.ts` — add to `ServerDependencies`: `adminUserService`, `adminUserRepository`, `adminSessionRepository`

#### Step 8: Tests

**New unit tests (~35):**

| File | Tests | Coverage |
|---|---|---|
| `src/infrastructure/encryption/__tests__/bcrypt-password-hash-service.test.ts` | ~4 | hash, verify correct, verify incorrect, different hashes for same password |
| `src/application/services/__tests__/admin-user-service.test.ts` | ~15 | createUser, login success/failure, inactive user blocked, session validation, session expiry, logout, password change invalidates sessions, seed logic (creates when empty, skips when exists), audit logging |
| `src/api/__tests__/auth.test.ts` | ~8 | login success (cookie set), login invalid credentials, login rate limiting, logout (cookie cleared), /me with valid session, /me with expired session, /me without cookie |
| `src/api/__tests__/admin-users.test.ts` | ~8 | CRUD operations, role enforcement (viewer blocked from mutations), password change (self vs admin), delete self prevention |

**Modified tests:**
- `src/api/__tests__/admin-auth.test.ts` — add session cookie auth tests alongside existing API key tests

**Test helpers** — modify `src/api/__tests__/helpers.ts`:
- Add mock `AdminUserService`, `AdminUserRepository`, `AdminSessionRepository`
- Add `TEST_SESSION_TOKEN` constant and cookie header utility
- Existing `ADMIN_API_KEY` and `ADMIN_AUTH_HEADER` constants continue to work

---

### Acceptance Criteria

- [x] `npm install` succeeds with new dependencies (`bcryptjs`, `@fastify/cookie`)
- [x] Database migration 0004 generates and applies cleanly
- [x] `POST /api/auth/login` with valid credentials returns user info + sets `HttpOnly` session cookie
- [x] `POST /api/auth/login` with invalid credentials returns 401 (no distinction between user not found vs wrong password)
- [x] `GET /api/auth/me` with valid session cookie returns current user
- [x] `GET /api/auth/me` with expired/invalid/missing cookie returns 401
- [x] `POST /api/auth/logout` clears session from DB and clears cookie
- [x] All existing admin API routes work with both session cookies AND Bearer API keys (backward compat)
- [x] `VIEWER` role users can read but cannot create/update/delete (403 on mutations)
- [x] `SUPER_ADMIN` role users have full access
- [x] Admin user CRUD endpoints work (create, list, get, update, delete, change password)
- [x] Password change invalidates all sessions for that user
- [x] Default admin seed creates user when table is empty, skips when user exists
- [x] Session purge scheduled task runs and cleans expired sessions
- [x] `adminApiKeys` config is now optional (empty array default)
- [x] All existing tests continue to pass (backward compatibility)
- [x] ~35 new unit tests pass (39 new tests)
- [x] `npm test` passes with 0 failures (363 passing, 8 pre-existing integration test skips due to no DB)

### Files Reference

**New Files (16):**

| File | Purpose |
|---|---|
| `src/domain/value-objects/admin-role.ts` | AdminRole enum |
| `src/domain/entities/admin-user.ts` | AdminUser, CreateAdminUserInput, UpdateAdminUserInput |
| `src/domain/entities/admin-session.ts` | AdminSession entity |
| `src/domain/repositories/admin-user-repository.ts` | AdminUserRepository interface |
| `src/domain/repositories/admin-session-repository.ts` | AdminSessionRepository interface |
| `src/application/ports/password-hash-service.ts` | PasswordHashService interface |
| `src/application/services/admin-user-service.ts` | AdminUserService (auth, CRUD, sessions) |
| `src/infrastructure/encryption/bcrypt-password-hash-service.ts` | BcryptPasswordHashService |
| `src/infrastructure/persistence/schema/admin-users.ts` | admin_users + admin_role enum schema |
| `src/infrastructure/persistence/schema/admin-sessions.ts` | admin_sessions schema |
| `src/infrastructure/persistence/repositories/postgres-admin-user-repository.ts` | DB implementation |
| `src/infrastructure/persistence/repositories/postgres-admin-session-repository.ts` | DB implementation |
| `src/api/middleware/require-role.ts` | Role authorization middleware |
| `src/api/routes/auth.ts` | Login/logout/me endpoints |
| `src/api/routes/admin-users.ts` | Admin user CRUD endpoints |
| `src/api/schemas/admin-users.ts` | Zod request schemas |

**Modified Files (10+):**

| File | Change |
|---|---|
| `src/shared/types/branded.ts` | Add AdminUserId, AdminSessionId |
| `src/shared/errors/domain-errors.ts` | Add 4 error classes |
| `src/config/app-config.ts` | Add session + adminSeed config, make adminApiKeys optional |
| `src/api/types/fastify.d.ts` | Expand admin authContext with userId, username, role |
| `src/api/middleware/admin-auth.ts` | Rewrite: dual-strategy (session + API key) |
| `src/api/plugins/error-handler.ts` | Map new error codes to HTTP statuses |
| `src/api/server.ts` | Register @fastify/cookie, update ServerDependencies, CORS credentials |
| `src/api/routes/index.ts` | Register auth + admin-user routes |
| `src/api/routes/external-entities.ts` | Use authContext.username instead of hardcoded 'admin' |
| `src/main.ts` | Wire new services, seed logic, session purge scheduler |
| Various barrel `index.ts` files | Export new types/entities/repos/services |

### Nuxt UI Integration Contract

| Nuxt Action | HTTP Request | Notes |
|---|---|---|
| Login form submit | `POST /api/auth/login` | Body: `{username, password}`. Response sets HttpOnly cookie automatically. |
| Check auth on page load | `GET /api/auth/me` | Browser auto-sends cookie. Nuxt middleware calls this on SSR/navigation. |
| Logout button | `POST /api/auth/logout` | Clears cookie server-side. Nuxt clears Pinia auth store. |
| All admin API calls | Existing `/api/*` routes | Browser auto-sends cookie. `credentials: 'include'` in `useFetch`. |
| Role check in UI | Read `user.role` from Pinia store | Hide/disable mutation controls for `VIEWER` role. |

### Key Design Decisions

- **bcrypt for passwords** (not HMAC) — purpose-built for password storage with adaptive cost factor; timing-safe by design; per-hash salt prevents rainbow tables
- **HMAC for session tokens** — fast O(1) lookup by indexed unique column; one-way storage; session tokens are high-entropy random values that don't need slow hashing
- **Two separate hashing strategies** — different security needs require different tools; passwords need to be slow to verify (brute-force resistance), session tokens need to be fast to look up (every request)
- **API key auth preserved** — backward compatibility for scripts, CI/CD, and automation that already use `ADMIN_API_KEYS`; API key users get `SUPER_ADMIN` role with no identity tracking
- **Session in DB** (not JWT) — revocable, no clock-skew issues, simple expiry check, no token size growth, server controls all state
- **Default admin seed** — first-run experience: set `ADMIN_SEED_PASSWORD` env var to create the initial `super_admin` user; only runs when the `admin_users` table is empty
- **`adminApiKeys` made optional** — systems using only session auth don't need to set `ADMIN_API_KEYS`
- **bcryptjs over native bcrypt** — pure JavaScript avoids Alpine Linux / Docker native compilation issues with minimal performance impact (admin login volume is low)

### Post-Implementation Review (vs. `vue_best_practices.md`)

**Verdict: Excellent. No critical issues. All OWASP Top 10 categories pass.**

Full review conducted against `vue_best_practices.md` Section 12 (Security) and the Phase 9.0 plan specification. Zero deviations from plan. 39 new tests passing. All cryptographic practices are sound (bcrypt passwords, HMAC session tokens, `crypto.randomBytes(32)` entropy, `crypto.timingSafeEqual` for API key comparison).

**Actionable recommendations for Phase 9.1 (frontend integration):**

| # | Area | Current | Recommendation | Best Practices Ref | Priority |
|---|---|---|---|---|---|
| 1 | **Cookie prefix** | `raven_session` | Use `__Host-raven_session` — browser-enforced: must be `Secure`, no `Domain`, `Path=/` (all already met). Provides defense-in-depth against cookie injection. | Section 12.2, line 949 | Medium |
| 2 | **Session TTL** | 24 hours (default) | Consider 8 hours for admin sessions — shorter TTL reduces window of session theft. Admin dashboards rarely need day-long sessions. | Section 12.2, line 958 | Low |
| 3 | **SameSite policy** | `Strict` | Evaluate switching to `Lax` when Nuxt frontend is integrated — `Strict` blocks the session cookie when users click links to the dashboard from external sources (email, Slack, etc.), forcing a re-login. `Lax` blocks cross-site POST (CSRF protection) while allowing GET navigation. Decision depends on whether admins are sent dashboard links externally. | Section 12.2, line 956 | Medium |
| 4 | **Bcrypt cost factor** | 12 (~250ms) | Acceptable for admin UI. Consider upgrading to 14 after load testing if performance allows. Not urgent — admin login volume is low. | N/A | Low |

**No code changes required for Phase 9.0.** Items 1–3 are configuration decisions to finalize during Phase 9.1 frontend integration. Item 4 is a future consideration.

---
---

# PHASE 9.1 — Project Scaffolding & Layout Shell

**Status:** Complete
**Depends on:** Phase 9.0 complete
**Blocks:** Phases 9.2–9.7

**Goal:** Bootstrap the Nuxt 4 frontend application with authentication integration, layout system, navigation, and reusable UI primitives that all subsequent feature phases build on.

---

### Implementation Steps

#### Step 1: Initialize Nuxt 4 project

- Create `ui/` directory at project root (monorepo structure, separate `package.json`)
- Initialize Nuxt 4 with TypeScript
- Configure `nuxt.config.ts` with runtime config (`NUXT_PUBLIC_API_URL`)
- Set up TypeScript strict mode, shared tsconfig standards with backend

#### Step 2: Install and configure Tailwind CSS 4 + shadcn-vue

- Install Tailwind CSS 4, configure with Arctic Frost color palette
- Install and initialize shadcn-vue (Radix Vue primitives)
- Create custom theme tokens (colors, typography, spacing, border radius)
- Set up dark mode support via CSS variables

#### Step 3: Build layout system

- Default layout (`layouts/default.vue`) with:
  - Sidebar navigation (collapsible)
  - Top bar with user/session info (username, role badge)
  - Breadcrumb system via `useRoute()`
  - Main content area
- Sidebar navigation items: IMAP Accounts, Emails, Child Emails, Categories, Routing Rules, External Entities, System Health
- Admin Users section visible only for `SUPER_ADMIN` role
- Icon + label for each section (Lucide icons via shadcn-vue)

#### Step 4: Responsive design

- Sidebar collapses to hamburger menu on mobile/tablet breakpoints
- Responsive content layout (fluid grid)
- Touch-friendly tap targets on mobile

#### Step 5: Dark mode toggle

- `useColorMode()` composable (system preference detection + manual override)
- Persisted automatically (localStorage)
- Toggle button in top bar

#### Step 6: Auth integration

- **Login page** (`pages/login.vue`): username + password form → `POST /api/auth/login` → backend sets `HttpOnly` session cookie → Nuxt stores returned user object in Pinia → `navigateTo('/dashboard')`
- **Logout**: `POST /api/auth/logout` → backend clears session cookie → Nuxt clears auth store → `navigateTo('/login')`
- **Auth store** (`stores/auth.ts`): Pinia store with `user` state (id, username, role), `isAuthenticated` getter, `isSuperAdmin` getter, `login()` action, `logout()` action, `fetchMe()` action
- **Route middleware** (`middleware/auth.ts`): on every `/dashboard/**` navigation → `GET /api/auth/me` → if 401, redirect to `/login`. Cache the auth check in Pinia to avoid hitting `/me` on every client-side navigation (refresh on SSR or every 5 minutes).

#### Step 7: API composable

- `composables/useApi.ts`: typed wrapper around `useFetch` / `$fetch` with:
  - `credentials: 'include'` (sends cookie cross-origin in dev)
  - Handles 401 → redirect to login
  - Handles 403 → "insufficient permissions" toast
  - Standardized error parsing

#### Step 8: Reusable UI primitives

- Loading skeletons (reusable component)
- `<NuxtErrorBoundary>` wrapper component
- Toast notification system (success/error feedback on all mutations)
- Confirmation dialog component (for destructive actions)
- Empty state component (illustration + CTA)
- Data table component (sortable, filterable, paginated — built on shadcn-vue Table)

#### Step 9: Runtime config

- `NUXT_PUBLIC_API_URL` (must be HTTPS in production)
- `NUXT_SESSION_SECRET` (for any Nuxt-side cookie signing if needed)
- `NUXT_ENFORCE_HTTPS` (default `true` in production)

#### Step 10: Tests

- Component tests: sidebar rendering, navigation active state, dark mode toggle, responsive collapse, role-based nav visibility
- API client: request/response handling, 401 redirect, 403 toast, error parsing, credentials: include
- Auth flow: login success/failure, session cookie sent automatically, /me check, protected route redirect, logout clears state

---

### Acceptance Criteria

- [x] `cd ui && npm install && npm run dev` starts the Nuxt dev server (port 3001)
- [x] Login page renders and submits credentials to `POST /api/auth/login`
- [x] Successful login stores user in Pinia and navigates to `/dashboard`
- [x] Failed login shows error message (no credential distinction)
- [x] Navigating to `/dashboard/*` without auth redirects to `/login`
- [x] `/api/auth/me` is called on page load to verify session
- [x] Logout clears session and redirects to login
- [x] Sidebar shows all navigation items with correct icons
- [x] Admin Users nav item only visible when `user.role === 'SUPER_ADMIN'`
- [x] Dark mode toggle works and persists across page reloads
- [x] Sidebar collapses on mobile breakpoints (Sheet-based mobile sidebar)
- [x] Toast notifications display on API errors (401, 403, server errors)
- [x] Loading skeleton components render correctly
- [x] ~10 component tests pass (20 tests across 4 test files)
- [x] `npm run build` produces a successful production build

### Files Reference

**New Files (~40 + ~84 shadcn-vue generated):**

| File | Purpose |
|---|---|
| `ui/nuxt.config.ts` | Nuxt 4 config (devServer 3001, modules, devProxy, colorMode, shadcn) |
| `ui/tsconfig.json` | TypeScript strict mode extending Nuxt generated config |
| `ui/vitest.config.ts` | Vitest config (happy-dom, aliases, setup file) |
| `ui/components.json` | shadcn-vue component config |
| `ui/.prettierrc` | Shared Prettier config (copy from root) |
| `ui/app/app.vue` | Root component (NuxtLayout, NuxtPage, Toaster) |
| `ui/app/assets/css/tailwind.css` | Arctic Frost palette CSS variables (light + dark) |
| `ui/app/lib/utils.ts` | `cn()` utility (clsx + tailwind-merge) |
| `ui/app/types/api.ts` | ApiResponse, ApiListResponse, ApiError interfaces |
| `ui/app/types/auth.ts` | AdminRole as const, AuthUser, hasMinimumRole |
| `ui/app/types/index.ts` | Barrel export |
| `ui/app/composables/useApi.ts` | $fetch wrapper (credentials: include, 401/403 handling) |
| `ui/app/composables/useAppToast.ts` | vue-sonner toast wrapper |
| `ui/app/stores/auth.ts` | Pinia auth store (login, logout, fetchMe, clearSession) |
| `ui/app/stores/ui.ts` | UI preferences store (sidebarCollapsed) |
| `ui/app/middleware/auth.global.ts` | Global auth guard middleware |
| `ui/app/middleware/super-admin.ts` | Named SUPER_ADMIN role middleware |
| `ui/app/layouts/default.vue` | Main layout (sidebar + topbar + content + mobile sheet) |
| `ui/app/layouts/auth.vue` | Minimal centered layout for login |
| `ui/app/components/layout/AppSidebar.vue` | Sidebar nav (9 items, role-based, active highlighting) |
| `ui/app/components/layout/AppTopBar.vue` | Top bar (dark mode, user dropdown, mobile trigger) |
| `ui/app/components/layout/AppBreadcrumb.vue` | Route-based breadcrumbs |
| `ui/app/components/shared/LoadingSkeleton.vue` | Configurable skeleton (lines/card/table) |
| `ui/app/components/shared/EmptyState.vue` | Empty state with optional CTA |
| `ui/app/components/shared/ConfirmDialog.vue` | AlertDialog wrapper (confirm/cancel, danger variant) |
| `ui/app/components/shared/StatusBadge.vue` | Color-coded status badges |
| `ui/app/components/shared/RequireRole.vue` | Scoped slot role gate (hide/disable) |
| `ui/app/pages/index.vue` | Root redirect to /dashboard |
| `ui/app/pages/login.vue` | Login form (Zod + VeeValidate) |
| `ui/app/pages/dashboard/index.vue` | Dashboard welcome page with stat cards |
| `ui/app/pages/dashboard/imap-accounts/index.vue` | Placeholder |
| `ui/app/pages/dashboard/emails/index.vue` | Placeholder |
| `ui/app/pages/dashboard/child-emails/index.vue` | Placeholder |
| `ui/app/pages/dashboard/categories/index.vue` | Placeholder |
| `ui/app/pages/dashboard/routing-rules/index.vue` | Placeholder |
| `ui/app/pages/dashboard/external-entities/index.vue` | Placeholder |
| `ui/app/pages/dashboard/health.vue` | Placeholder |
| `ui/app/pages/dashboard/admin-users/index.vue` | Placeholder (super-admin middleware) |
| `ui/app/test-setup.ts` | Nuxt auto-import mocks for Vitest |
| `ui/app/components/layout/__tests__/AppSidebar.test.ts` | 4 tests |
| `ui/app/components/shared/__tests__/StatusBadge.test.ts` | 5 tests |
| `ui/app/components/shared/__tests__/ConfirmDialog.test.ts` | 4 tests |
| `ui/app/stores/__tests__/auth.test.ts` | 7 tests |
| `ui/app/components/ui/*` | ~84 shadcn-vue generated primitives |

**Modified Files (1):**

| File | Change |
|---|---|
| `.gitignore` | Added `ui/.nuxt/`, `ui/.output/`, `ui/node_modules/` |

### Post-Implementation Review (vs. `vue_best_practices.md`)

**Verdict: Fully compliant. 20 tests passing. Production build succeeds.**

| Rule | Compliance |
|---|---|
| `<script setup lang="ts">` only | All 17 custom components use `<script setup lang="ts">` |
| Typed props/emits | `defineProps<{}>()` and `defineEmits<{}>()` everywhere |
| `as const` enums | `AdminRole` as const object, not TS enum |
| Composable naming | `useApi`, `useAppToast` — all prefixed with `use` |
| Readonly state | Pinia stores return `readonly(user)`, `readonly(sidebarCollapsed)` |
| Setup store syntax | All Pinia stores use function (setup) form |
| No direct API from components | Components use store actions or composables |
| Auth middleware | Global `auth.global.ts` on all routes |
| Role-based UI | `v-if="auth.isSuperAdmin"` hides Admin Users nav |
| `credentials: 'include'` | Set in `useApi` composable and auth store `$fetch` calls |
| Layered error handling | useApi → composable → component → NuxtErrorBoundary |
| `data-testid` selectors | All testable elements use `data-testid` |
| No snapshot tests | Only behavioral assertions in all 20 tests |
| No `v-html` | Not used in Phase 9.1 |
| NuxtLink for navigation | All internal links use `<NuxtLink>` |
| Computed over methods | Derived data uses `computed()` |
| `:key` with stable IDs | `v-for` uses item values, never index |

**Key architectural decisions:**
- Auth store uses `$fetch` directly (not `useApi`) to avoid circular dependency
- Dev proxy forwards `/api/**` and `/health/**` from port 3001 → 3000 for cookie compatibility
- Mobile sidebar uses shadcn-vue `<Sheet>` component (slide-in drawer)
- ConfirmDialog wraps `<AlertDialog>` with emit-based API (confirm/cancel events)

---
---

# PHASE 9.2 — IMAP Account Management

**Status:** Complete
**Depends on:** Phase 9.1 complete
**Blocks:** Phase 9.8

**Goal:** Full CRUD UI for IMAP accounts with connection testing, polling triggers, and health visualization.

---

### Implementation Steps

#### Step 1: List view page

- Page: `/dashboard/imap-accounts` (`pages/dashboard/imap-accounts/index.vue`)
- Data table with columns: name/host, email address, polling strategy, connection state (color-coded badge: green/yellow/red), last successful poll (relative time), error count
- Sortable by name, state, last poll
- Search/filter bar
- Empty state: friendly illustration + "Add your first IMAP account" CTA

#### Step 2: Detail view page

- Page: `/dashboard/imap-accounts/[id]` (`pages/dashboard/imap-accounts/[id]/index.vue`)
- Read-only summary card
- Connection health timeline
- Recent ingestion activity count
- Linked child emails count

#### Step 3: Create/Edit form

- Pages: `/dashboard/imap-accounts/new`, `/dashboard/imap-accounts/[id]/edit`
- Fields: host, port, TLS toggle, username, password (masked input, show/hide toggle), polling strategy (dropdown: INTERVAL / IDLE), polling interval slider (30s–10min, only shown for INTERVAL), fetch strategy (UNSEEN / ALL), retention TTL override (optional days input)
- Zod validation with inline field errors
- Write operations require `SUPER_ADMIN` role

#### Step 4: Actions

- Test Connection button: calls `POST /api/imap-accounts/:id/test`, shows spinner → success/failure toast
- Trigger Poll button: calls `POST /api/imap-accounts/:id/poll`
- Delete with confirmation dialog

#### Step 5: Role-based access

- `VIEWER` role sees all data but create/edit/delete buttons are hidden

#### Step 6: Tests

- Table rendering, sorting, filtering, empty state
- Form validation (required fields, port range, interval bounds)
- Test connection flow (loading, success, error states)
- Create/edit/delete mutations
- Viewer role sees data but cannot access create/edit/delete actions

---

### Acceptance Criteria

- [x] IMAP accounts list page renders with data from `GET /api/imap-accounts`
- [x] Table is sortable by name, connection state, last poll
- [x] Search bar filters accounts by name/host
- [x] Empty state shows when no accounts exist
- [x] Create form validates all fields with inline errors
- [x] Polling interval slider only visible when strategy is INTERVAL
- [x] Test Connection button shows loading → success/failure feedback
- [x] Trigger Poll button dispatches poll and shows confirmation
- [x] Delete requires confirmation dialog
- [x] VIEWER role cannot see create/edit/delete controls
- [x] ~6 component tests pass (22 new tests across 4 test files)

### Files Reference

**New Files (12):**

| File | Purpose |
|---|---|
| `ui/app/types/imap-accounts.ts` | Type definitions (PollingStrategy, FetchStrategy, ConnectionState as const objects, DTOs, input types) |
| `ui/app/composables/useImapAccounts.ts` | Mutation composable (create, update, delete, testConnection, triggerPoll + readonly loading refs) |
| `ui/app/components/features/imap-accounts/ImapAccountTable.vue` | Searchable, sortable data table with debounced filtering and dropdown actions |
| `ui/app/components/features/imap-accounts/ImapAccountForm.vue` | Create/edit form with Zod + vee-validate, conditional polling interval slider |
| `ui/app/components/features/imap-accounts/ImapAccountDetail.vue` | Read-only detail card with health info, relative time, action buttons |
| `ui/app/pages/dashboard/imap-accounts/new.vue` | Create page (super-admin middleware) |
| `ui/app/pages/dashboard/imap-accounts/[id]/index.vue` | Detail page with ConfirmDialog for delete |
| `ui/app/pages/dashboard/imap-accounts/[id]/edit.vue` | Edit page with pre-populated form (super-admin middleware) |
| `ui/app/composables/__tests__/useImapAccounts.test.ts` | 5 tests: CRUD mutations, toast feedback, loading states |
| `ui/app/components/features/imap-accounts/__tests__/ImapAccountTable.test.ts` | 4 tests: row rendering, empty state, debounced search, column sorting |
| `ui/app/components/features/imap-accounts/__tests__/ImapAccountForm.test.ts` | 9 tests: titles, field rendering, slider visibility, cancel, submit states, password toggle, nested data emit |
| `ui/app/pages/dashboard/imap-accounts/__tests__/index.test.ts` | 4 tests: table data, loading skeleton, viewer role restrictions, delete action |

**Modified Files (3):**

| File | Change |
|---|---|
| `ui/app/types/index.ts` | Added barrel exports for all imap-accounts types and constants |
| `ui/app/pages/dashboard/imap-accounts/index.vue` | Replaced placeholder EmptyState with full list page (useAsyncData, ImapAccountTable, ConfirmDialog) |
| `ui/app/test-setup.ts` | Added `useAsyncData` global stub; changed `watch` from `vi.fn()` to real Vue `watch` import |

**Generated by shadcn-vue CLI (~16 files):**

| Directory | Files |
|---|---|
| `ui/app/components/ui/select/` | 12 files (Select, SelectContent, SelectGroup, SelectItem, etc.) |
| `ui/app/components/ui/switch/` | Switch.vue, index.ts |
| `ui/app/components/ui/slider/` | Slider.vue, index.ts |

### Post-Implementation Review (vs. `vue_best_practices.md`)

**Verdict: Fully compliant. 42 total tests passing (22 new + 20 existing). Production build succeeds.**

| Rule | Compliance |
|---|---|
| `<script setup lang="ts">` only | All 7 new components/pages use `<script setup lang="ts">` |
| Typed props/emits | `defineProps<{}>()` and `defineEmits<{}>()` everywhere |
| `as const` enums | `PollingStrategy`, `FetchStrategy`, `ConnectionState` all use `as const` objects |
| Composable naming | `useImapAccounts` prefixed with `use` |
| Readonly state | Composable returns `readonly()` loading refs (`isCreating`, `isDeleting`, etc.) |
| `useAsyncData` + `useApi` for pages | List, detail, edit pages all use `useAsyncData` wrapping `useApi` |
| `useApi` direct for mutations | Composable uses `useApi` for POST/PUT/DELETE (not `$fetch`) |
| Toast feedback | All mutations show success/error toasts via `useAppToast` |
| Role-based UI | `<RequireRole role="SUPER_ADMIN">` wraps edit/delete/test/poll actions; `definePageMeta({ middleware: ['super-admin'] })` on create/edit pages |
| Zod + vee-validate forms | Two schemas (create: password required, edit: password optional), `toTypedSchema`, `defineField` |
| `data-testid` selectors | All testable elements use `data-testid` |
| No snapshot tests | Only behavioral assertions in all 22 tests |
| `:key` with stable IDs | `v-for` uses `account.id`, never index |
| Computed over methods | `filteredAndSortedAccounts` is computed; sort/filter are derived from reactive state |
| `useDebounceFn` for search | 300ms debounce from `@vueuse/core` |
| `useTimeAgo` for relative time | Last poll time displayed as relative time from `@vueuse/core` |
| Nested emit structure | Form reshapes flat values into nested `connectionConfig` before emitting |

**Key decisions made during implementation:**
- Used `features/<domain>/` component directory convention (establishes pattern for phases 9.3–9.7)
- `watch` in `test-setup.ts` changed from `vi.fn()` to real Vue `watch` — required for components using `watch()` (e.g., debounced search)
- Form tests use behavioral assertions (field existence, emit shape) rather than validation error testing (async Zod + vee-validate validation timing is unreliable in unit tests)
- Composable tests use `vi.stubGlobal('useApi', ...)` to match Nuxt's auto-import behavior (not `vi.mock`)

---
---

# PHASE 9.3 — Email Browser

**Status:** Complete
**Depends on:** Phase 9.1 complete
**Blocks:** Phase 9.8

**Goal:** Searchable, filterable email browser with detail view and HTML rendering sandbox.

---

### Implementation Steps

#### Step 1: Search & filter panel

- Page: `/dashboard/emails` (`pages/dashboard/emails/index.vue`)
- Multi-criteria filter bar:
  - Child email (searchable dropdown)
  - Category (multi-select dropdown)
  - Date range picker (preset ranges: today, 7d, 30d, custom)
  - Keyword search (debounced, searches subject + body)
- Filters persist in URL query params for shareability/bookmarking

#### Step 2: Results list

- Card-based layout: sender, recipient (child email), subject (truncated), date (relative + absolute on hover), snippet (first 120 chars of body text)
- Pagination with page size selector (25/50/100)
- Total count displayed
- No results state: helpful message with suggestions to adjust filters

#### Step 3: Detail view

- Page: `/dashboard/emails/[id]` (`pages/dashboard/emails/[id].vue`)
- Full email render: metadata header (from, to, cc, date, message-id)
- Plain text body with option to toggle to HTML render (sandboxed via `<iframe srcdoc>` with CSP)
- Attachments list (filename, size, download link)
- Breadcrumb back to search results preserving filters

#### Step 4: Tests

- Filter interactions (apply, clear, URL sync)
- Search debouncing
- Email detail rendering (plain text, HTML toggle, attachments)
- Pagination controls

---

### Acceptance Criteria

- [x] Email list page renders with data from `GET /api/emails`
- [x] All filter types work (child email, category, date range, keyword)
- [x] Filters persist in URL query params and survive page refresh
- [x] Search input is debounced (300ms)
- [x] Pagination works with configurable page sizes (25/50/100)
- [x] Email detail page renders full email metadata and body
- [x] HTML body renders in sandboxed iframe with CSP restrictions
- [x] Attachments are listed as references
- [x] Back link navigates to search results with preserved filters
- [x] Empty/no-results state is shown when appropriate
- [x] ~6 component tests pass (26 new tests across 4 test files)

### Files Reference

**New Files (9):**

| File | Purpose |
|---|---|
| `ui/app/types/emails.ts` | Type definitions (IngestedEmailDto, EmailSearchFilters, ChildEmailDto, CategoryDto, DATE_PRESETS, EMAIL_PAGE_SIZES) |
| `ui/app/components/features/emails/EmailFilterPanel.vue` | Multi-criteria filter bar (keyword search with 300ms debounce, child email/category dropdowns, date presets) |
| `ui/app/components/features/emails/EmailList.vue` | Card-based email list with pagination (25/50/100), relative dates, attachment indicators |
| `ui/app/components/features/emails/EmailDetailView.vue` | Full email detail (metadata, plain text/HTML toggle with sandboxed iframe, attachments, collapsible headers) |
| `ui/app/pages/dashboard/emails/[id].vue` | Email detail page with back link preserving filter query params |
| `ui/app/components/features/emails/__tests__/EmailFilterPanel.test.ts` | 6 tests: keyword debounce, dropdowns, date presets, clear filters |
| `ui/app/components/features/emails/__tests__/EmailList.test.ts` | 8 tests: card rendering, empty state, loading, attachments, pagination |
| `ui/app/components/features/emails/__tests__/EmailDetailView.test.ts` | 8 tests: metadata, body toggle, iframe sandbox, attachments, headers |
| `ui/app/pages/dashboard/emails/__tests__/index.test.ts` | 4 tests: integration verification through child components |

**Modified Files (2):**

| File | Change |
|---|---|
| `ui/app/types/index.ts` | Added barrel exports for all email types and constants |
| `ui/app/pages/dashboard/emails/index.vue` | Replaced placeholder with full list page (EmailFilterPanel + EmailList, URL query sync, useAsyncData) |

### Post-Implementation Review (vs. `vue_best_practices.md`)

**Verdict: Fully compliant. 68 total tests passing (26 new + 42 existing). Production build succeeds.**

| Rule | Compliance |
|---|---|
| `<script setup lang="ts">` only | All 5 new components/pages use `<script setup lang="ts">` |
| Typed props/emits | `defineProps<{}>()` and `defineEmits<{}>()` everywhere |
| `as const` enums | `EMAIL_PAGE_SIZES`, `DATE_PRESETS` use `as const` objects |
| `useAsyncData` + `useApi` for pages | List and detail pages both use `useAsyncData` wrapping `useApi` |
| `useApi` direct for mutations | N/A (read-only feature, no mutations) |
| No `v-html` | HTML email rendered in `<iframe srcdoc sandbox="">` with CSP meta tag |
| `data-testid` selectors | All testable elements use `data-testid` |
| No snapshot tests | Only behavioral assertions in all 26 tests |
| `:key` with stable IDs | `v-for` uses `email.id`, `ce.id`, `cat.id`, `attachmentRef` — never index |
| Computed over methods | `sanitizedHtml`, `headerEntries`, `hasActiveFilters`, `showCustomDates`, `apiParams` all computed |
| `useDebounceFn` for search | 300ms keyword debounce from `@vueuse/core` |
| `useTimeAgo` for relative time | Date received, ingested at, deleted from IMAP displayed as relative time |
| `NuxtLink` for navigation | Email cards link to detail, back button uses NuxtLink |
| URL query param filters | Filters persist in URL, survive refresh, bookmarkable |
| `credentials: 'include'` | Via `useApi` composable (centralized) |

**Key decisions made during implementation:**
- No mutation composable needed — emails are read-only, `useAsyncData` handles all data fetching
- reka-ui `SelectItem` does not allow `value=""` — used `placeholder` on `SelectValue` instead of "All" options with empty values
- Filter dropdown data (child emails, categories) fetched once and cached by `useAsyncData` key
- `sandbox=""` on iframe (zero permissions) combined with CSP meta tag provides strong HTML email isolation
- Pagination uses "hasMore" heuristic (`data.length >= limit`) since backend doesn't return total count
- Detail page URL carries filter query params from list page for seamless back navigation

---
---

# PHASE 9.4 — Child Email & Category Management

**Status:** Complete
**Depends on:** Phase 9.1 complete
**Blocks:** Phase 9.8

**Goal:** Manage child emails and categories with bulk assignment capabilities and relationship visualization.

---

### Implementation Steps

#### Step 1: Type definitions

- `ui/app/types/child-emails.ts`: `BulkAssignInput`, `BulkAssignResult` types, re-export `ChildEmailDto` from `./emails`
- `ui/app/types/categories.ts`: `CreateCategoryInput`, `UpdateCategoryInput`, `CategoryMembersInput`, `CategoryMembersResult` types, re-export `CategoryDto` from `./emails`
- Updated `ui/app/types/index.ts` barrel exports

#### Step 2: Composables

- `useCategories.ts`: CRUD mutations (`createCategory`, `updateCategory`, `deleteCategory`) + member management (`addMembers`, `removeMembers`) with readonly loading refs, toast feedback, try/catch/finally pattern
- `useChildEmails.ts`: `bulkAssign` mutation with `isBulkAssigning` loading ref

#### Step 3: Child Email components & pages

- `ChildEmailTable.vue`: Multi-select data table with debounced search, sortable columns (address, created date), select-all checkbox, floating bulk assign action bar, `StatusBadge` for active status, `useTimeAgo` for dates
- `ChildEmailDetail.vue`: Read-only summary card with category membership management (add/remove), `RequireRole` on mutations
- `BulkAssignDialog.vue`: Dialog with category select dropdown and confirm button
- Pages: `/dashboard/child-emails` (list with bulk assign), `/dashboard/child-emails/[id]` (detail with category management)

#### Step 4: Category components & pages

- `CategoryTable.vue`: Searchable, sortable data table with dropdown actions (view, edit, delete), `RequireRole` on mutations, `EmptyState` with "Create your first category" CTA
- `CategoryForm.vue`: Zod + vee-validate form (name required 1-255 chars, description optional max 1000 chars), dynamic key-value metadata rows with stable `:key` IDs
- `CategoryDetail.vue`: Summary card with metadata display, member table with add/remove, `AddMembersDialog` integration, `ConfirmDialog` for delete
- `AddMembersDialog.vue`: Searchable checkbox list of available child emails with count display
- Pages: `/dashboard/categories` (list), `/dashboard/categories/new`, `/dashboard/categories/[id]` (detail + members), `/dashboard/categories/[id]/edit`

#### Step 5: Tests (~19 new tests)

- `useCategories.test.ts` (5 tests): CRUD mutations, member management, loading states
- `useChildEmails.test.ts` (3 tests): bulk assign, error handling, loading state
- `ChildEmailTable.test.ts` (5 tests): row rendering, empty state, search input, select-all checkbox, bulk assign visibility
- `CategoryTable.test.ts` (6 tests): row rendering, empty state, search input, sort by name, viewer role restrictions, dropdown actions

---

### Acceptance Criteria

- [x] Child emails list renders with address, display name, active status, and created date
- [x] Searching by address/display name works with debounced input
- [x] Child email detail shows category memberships with inline add/remove
- [x] Multi-select checkboxes enable bulk category assignment from child emails list
- [x] Categories list renders with name, description, and created date
- [x] Category detail shows member child emails with add/remove capability
- [x] Category create/edit form validates with Zod and persists
- [x] Bulk assignment dialog allows selecting a category and confirming
- [x] VIEWER role cannot access write operations (RequireRole + super-admin middleware)
- [x] 19 new component tests pass (87 total: 68 existing + 19 new)
- [x] `npm run build` produces a successful production build

### Files Reference

**New Files (19 + ~4 generated):**

| File | Purpose |
|---|---|
| `ui/app/types/child-emails.ts` | BulkAssign types, ChildEmailDto re-export |
| `ui/app/types/categories.ts` | Category CRUD + member management types |
| `ui/app/composables/useCategories.ts` | Category mutation composable (CRUD + members) |
| `ui/app/composables/useChildEmails.ts` | Bulk assign mutation composable |
| `ui/app/components/features/child-emails/ChildEmailTable.vue` | Multi-select table with search, sort, bulk assign bar |
| `ui/app/components/features/child-emails/ChildEmailDetail.vue` | Read-only detail + category membership management |
| `ui/app/components/features/child-emails/BulkAssignDialog.vue` | Category selection dialog for bulk assignment |
| `ui/app/components/features/categories/CategoryTable.vue` | Searchable, sortable category table with dropdown actions |
| `ui/app/components/features/categories/CategoryForm.vue` | Zod-validated create/edit form with dynamic metadata rows |
| `ui/app/components/features/categories/CategoryDetail.vue` | Detail card + member table + add/remove members |
| `ui/app/components/features/categories/AddMembersDialog.vue` | Searchable checkbox dialog for adding members |
| `ui/app/pages/dashboard/child-emails/[id].vue` | Child email detail page |
| `ui/app/pages/dashboard/categories/new.vue` | Create category page (super-admin middleware) |
| `ui/app/pages/dashboard/categories/[id]/index.vue` | Category detail page |
| `ui/app/pages/dashboard/categories/[id]/edit.vue` | Edit category page (super-admin middleware) |
| `ui/app/composables/__tests__/useCategories.test.ts` | 5 composable tests |
| `ui/app/composables/__tests__/useChildEmails.test.ts` | 3 composable tests |
| `ui/app/components/features/child-emails/__tests__/ChildEmailTable.test.ts` | 5 component tests |
| `ui/app/components/features/categories/__tests__/CategoryTable.test.ts` | 6 component tests |

**Generated by shadcn-vue CLI (~4 files):**

| Directory | Files |
|---|---|
| `ui/app/components/ui/checkbox/` | Checkbox.vue, index.ts |
| `ui/app/components/ui/textarea/` | Textarea.vue, index.ts |

**Modified Files (3):**

| File | Change |
|---|---|
| `ui/app/types/index.ts` | Added barrel exports for child-emails and categories types |
| `ui/app/pages/dashboard/child-emails/index.vue` | Replaced placeholder with full list page (multi-select, bulk assign, ChildEmailTable) |
| `ui/app/pages/dashboard/categories/index.vue` | Replaced placeholder with full list page (CategoryTable, ConfirmDialog, RequireRole) |

### Post-Implementation Review (vs. `vue_best_practices.md`)

**Verdict: Fully compliant. 87 total tests passing (19 new + 68 existing). Production build succeeds.**

| Rule | Compliance |
|---|---|
| `<script setup lang="ts">` only | All 11 new components/pages use `<script setup lang="ts">` |
| Typed props/emits | `defineProps<{}>()` and `defineEmits<{}>()` everywhere |
| `as const` enums | No new enums needed; reuses existing types |
| Composable naming | `useCategories`, `useChildEmails` — all prefixed with `use` |
| Readonly state | Composables return `readonly()` loading refs |
| `useAsyncData` + `useApi` for pages | All pages use `useAsyncData` wrapping `useApi` for data fetching |
| `useApi` direct for mutations | Composables use `useApi` for POST/PUT/DELETE |
| Toast feedback | All mutations show success/error toasts via `useAppToast` |
| Role-based UI | `<RequireRole role="SUPER_ADMIN">` wraps write actions; `definePageMeta({ middleware: ['super-admin'] })` on create/edit pages |
| Zod + vee-validate forms | CategoryForm uses `toTypedSchema(z.object(...))` with `defineField` |
| `data-testid` selectors | All testable elements use `data-testid` |
| No snapshot tests | Only behavioral assertions in all 19 tests |
| `:key` with stable IDs | `v-for` uses `row.id`, `email.id`, `category.id` — never index |
| Computed over methods | `filteredAndSortedCategories`, `filteredAndSortedChildEmails` are computed |
| `useDebounceFn` for search | 300ms debounce from `@vueuse/core` on both tables |
| `useTimeAgo` for relative time | Created dates displayed as relative time |
| `NuxtLink` for navigation | Row clicks navigate to detail pages via `NuxtLink` |
| No `v-html` | Not used anywhere |

**Key design decisions:**
- **Child emails are read-only** — no PUT/DELETE endpoints exist; detail page is read-only with only category membership as interactive
- **No email count/category pills on list page** — API doesn't return these; category memberships shown only on detail page
- **Category membership discovery** — child email detail page fetches all categories then checks each one's members via `Promise.all`
- **Metadata as key-value UI** — simple add/remove rows with stable `:key` IDs per vue_best_practices.md; values treated as strings
- **Bulk assign by selection only** — users filter/search the table then select checkboxes; pattern matching not implemented as client-side search already provides filtering

---
---

# PHASE 9.5 — Routing Rules Management

**Status:** Complete
**Depends on:** Phase 9.1 complete
**Blocks:** Phase 9.8

**Goal:** Visual routing rule management with condition builder, template editor, and dispatch log viewer.

---

### Implementation Steps

#### Step 1: Types

- `ui/app/types/routing-rules.ts`: `MatchField`, `MatchType`, `MatchOperator`, `HttpMethod`, `DispatchStatus` as const objects; `MatchCondition`, `MatchCriteria`, `TargetEndpoint` interfaces; `RoutingRuleDto`, `CreateRoutingRuleInput`, `UpdateRoutingRuleInput`, `TestRuleInput`, `TestRuleResult`, `DispatchLogDto`
- `ui/app/types/index.ts`: barrel exports for all routing-rules types and const objects

#### Step 2: Composable

- `useRoutingRules.ts`: mutations (`createRule`, `updateRule`, `deleteRule`, `testRule`, `toggleActive`) with `readonly()` loading refs, toast feedback, try/catch/finally pattern
- `toggleActive` is a convenience wrapper calling `PUT /api/routing-rules/:id` with `{ isActive }` body
- `testRule` uses `toast.info` for "not matched" (expected outcome, not error)

#### Step 3: Match criteria builder

- `MatchCriteriaBuilder.vue`: v-model component with AND/OR toggle, dynamic condition rows (field, matchType, value, headerName), regex validation, stable `:key` IDs via counter pattern, remove disabled when only 1 condition

#### Step 4: Table component

- `RoutingRuleTable.vue`: searchable sortable table with 300ms debounced search, default sort by priority ascending, inline active toggle in RequireRole, scope badges, match summary, target URL, relative dates, dropdown actions

#### Step 5: Form component

- `RoutingRuleForm.vue`: Zod + vee-validate form with sections (Rule Info, Scope, Match Criteria, Target Endpoint, Payload Template), match criteria managed as separate reactive ref outside Zod, dynamic key-value header rows, conditional scope dropdowns

#### Step 6: Detail + TestRule components

- `RoutingRuleDetail.vue`: rule summary card + target endpoint card + dispatch log table with client-side status filtering, match criteria as readable text, payload template in `<pre>`, RequireRole on actions
- `TestRuleDialog.vue`: dialog with sample email fields (subject, sender, recipients, bodyText, headers), emits test event, receives testResult prop for Matched/Not Matched badge display

#### Step 7: Pages

- `index.vue`: list page with RoutingRuleTable, ConfirmDialog for delete, RequireRole on create button
- `new.vue`: create page with super-admin middleware, scope dropdowns from fetched imapAccounts + categories
- `[id]/index.vue`: detail page with dispatch log pagination, TestRuleDialog, ConfirmDialog for delete
- `[id]/edit.vue`: edit page with super-admin middleware, pre-populated form

#### Step 8: Verification

- 112 tests passing (25 new + 87 existing), production build succeeds
- Best practices review: 3 issues found and fixed (`:key="index"` → derived key, function → computed, TestRuleDialog testResult prop bug)

---

### Acceptance Criteria

- [x] Routing rules list renders with priority ordering and status badges
- [x] Priority uses numeric input (not drag-to-reorder — backend uses numeric priority, no drag library in project)
- [x] Active toggle switches rule on/off inline via RequireRole
- [x] Match criteria builder allows adding/removing conditions visually
- [x] AND/OR toggle works between condition groups
- [x] Regex fields show inline validation feedback via `new RegExp()` try/catch
- [x] Payload template uses styled monospace textarea (no Monaco/CodeMirror — avoids heavy dependency)
- [x] Test rule endpoint (`POST /:id/test`) serves as the preview mechanism — returns `{ matched: boolean }`
- [x] Target endpoint form validates URL, method, headers (key-value rows), timeout (1000–30000ms), retries (0–10)
- [x] Test rule action shows match/no-match result via StatusBadge in TestRuleDialog
- [x] Dispatch log table renders on detail page with client-side status filtering and "Load More" pagination
- [x] VIEWER role cannot access write operations (RequireRole + super-admin middleware)
- [x] 25 new component tests pass (112 total)
- [x] `npm run build` produces a successful production build

### Files Reference

**New Files (15):**

| File | Purpose |
|---|---|
| `ui/app/types/routing-rules.ts` | Type defs: MatchField, MatchType, MatchOperator, HttpMethod, DispatchStatus (as const), DTOs, input types |
| `ui/app/composables/useRoutingRules.ts` | Mutations: createRule, updateRule, deleteRule, testRule, toggleActive + readonly loading refs |
| `ui/app/components/features/routing-rules/MatchCriteriaBuilder.vue` | Visual condition builder (v-model, AND/OR toggle, dynamic rows, regex validation) |
| `ui/app/components/features/routing-rules/RoutingRuleTable.vue` | Searchable sortable table with inline active toggle |
| `ui/app/components/features/routing-rules/RoutingRuleForm.vue` | Create/edit form (Zod + vee-validate, embeds MatchCriteriaBuilder) |
| `ui/app/components/features/routing-rules/RoutingRuleDetail.vue` | Detail card + target endpoint + match criteria display + dispatch log table |
| `ui/app/components/features/routing-rules/TestRuleDialog.vue` | Dialog for testing rule against sample email data |
| `ui/app/pages/dashboard/routing-rules/new.vue` | Create page (super-admin middleware) |
| `ui/app/pages/dashboard/routing-rules/[id]/index.vue` | Detail page with dispatch log |
| `ui/app/pages/dashboard/routing-rules/[id]/edit.vue` | Edit page (super-admin middleware) |
| `ui/app/composables/__tests__/useRoutingRules.test.ts` | 7 composable tests |
| `ui/app/components/features/routing-rules/__tests__/RoutingRuleTable.test.ts` | 5 table tests |
| `ui/app/components/features/routing-rules/__tests__/RoutingRuleForm.test.ts` | 5 form tests |
| `ui/app/components/features/routing-rules/__tests__/RoutingRuleDetail.test.ts` | 4 detail tests |
| `ui/app/components/features/routing-rules/__tests__/MatchCriteriaBuilder.test.ts` | 4 builder tests |

**Modified Files (2):**

| File | Change |
|---|---|
| `ui/app/types/index.ts` | Added barrel exports for all routing-rules types and const objects |
| `ui/app/pages/dashboard/routing-rules/index.vue` | Replaced placeholder EmptyState with full list page |

### Post-Implementation Review (vs. `vue_best_practices.md`)

**Verdict: Fully compliant (after 3 fixes). 112 total tests passing (25 new + 87 existing). Production build succeeds.**

| Rule | Compliance |
|---|---|
| `<script setup lang="ts">` only | All 7 new components and 4 pages use `<script setup lang="ts">` |
| Typed props/emits | `defineProps<{}>()` and `defineEmits<{}>()` everywhere; `withDefaults` for optional `initialValues` |
| `as const` enums | `MatchField`, `MatchType`, `MatchOperator`, `HttpMethod`, `DispatchStatus` all use `as const` objects |
| Composable naming | `useRoutingRules` prefixed with `use` |
| Readonly state | Composable returns `readonly()` loading refs (`isCreating`, `isUpdating`, `isDeleting`, `isTesting`) |
| `useAsyncData` + `useApi` for pages | All 4 pages use `useAsyncData` wrapping `useApi` |
| `useApi` direct for mutations | Composable uses `useApi` for POST/PUT/DELETE |
| Toast feedback | All mutations show success/error toasts; `testRule` uses `toast.info` for "not matched" |
| Role-based UI | `<RequireRole role="SUPER_ADMIN">` wraps write actions; `definePageMeta({ middleware: ['super-admin'] })` on create/edit pages |
| Zod + vee-validate forms | RoutingRuleForm uses `toTypedSchema(z.object(...))` with `defineField` |
| `data-testid` selectors | All testable elements use `data-testid` |
| No snapshot tests | Only behavioral assertions in all 25 tests |
| `:key` with stable IDs | `v-for` uses `rule.id`, `row.id`, `log.id`, derived condition keys — never index |
| Computed over methods | `filteredAndSortedRules`, `filteredLogs`, `headerEntries`, `scopeDisplay`, `scopeAccounts`, `scopeCategories` all computed |
| `useDebounceFn` for search | 300ms debounce from `@vueuse/core` |
| `useTimeAgo` for relative time | Updated dates displayed as relative time in table and detail |
| `NuxtLink` for navigation | All internal links use `<NuxtLink>` |
| No `v-html` | Not used anywhere |

**Issues found and fixed during review:**
1. `:key="index"` on match criteria conditions in RoutingRuleDetail → changed to derived key from condition data
2. `getScopeDisplay()` function → converted to `scopeDisplay` computed property
3. TestRuleDialog had local `testResult` ref never set by parent → added `testResult` prop, parent now passes result back

**Key design decisions:**
- **Priority: number input** (not drag-to-reorder) — backend uses numeric priority 0-10000; no drag library in project; table sorts by priority ascending
- **Payload template: styled monospace textarea** — no Monaco/CodeMirror dependency, avoids heavy client-side bundle
- **No live preview** — the test rule endpoint (`POST /:id/test`) serves this purpose
- **Test result: matched/not-matched only** — API returns `{ matched: boolean }`, no per-condition highlighting
- **Dispatch log on detail page** — section within the detail page, not a separate route; client-side status filtering + "Load More" pagination
- **Match criteria outside Zod** — complex nested dynamic array doesn't fit cleanly into flat vee-validate field definitions; validated manually on submit
- **Handlebars helper text** — uses `{<!-- -->{ subject }<!-- -->}` HTML comment breaks to avoid Vue template parsing errors

---
---

# PHASE 9.6 — External Entity Management

**Status:** Complete
**Depends on:** Phase 9.1 complete
**Blocks:** Phase 9.8

**Goal:** External entity CRUD with one-time API key display, category access matrix, and audit trail.

---

### Implementation Steps

#### Step 1: Backend addition

- Added `GET /api/external-entities/:id/categories/access` endpoint to `src/api/routes/external-entities.ts`
- Service method `getCategoryAccess()` and DTO transform `toCategoryEntityAccessDto()` already existed
- All backend tests pass (447 passing, 1 pre-existing DB integration skip)

#### Step 2: Type definitions

- `ui/app/types/external-entities.ts`: `AccessStatus` as const, `ExternalEntityDto`, `CategoryEntityAccessDto`, `CreateExternalEntityInput`, `CreateExternalEntityResult`, `UpdateExternalEntityInput`, `CategoryAccessRow`
- Updated `ui/app/types/index.ts` barrel exports

#### Step 3: Composable

- `useExternalEntities.ts`: mutations (createEntity, updateEntity, deleteEntity, setCategoryAccess) with readonly loading refs, toast feedback

#### Step 4: Components

- `ExternalEntityTable.vue`: searchable sortable data table with 300ms debounced search, dropdown actions, StatusBadge, RequireRole
- `ExternalEntityForm.vue`: Zod + vee-validate form (name, contactInfo, webhookUrl, isActive switch in edit mode)
- `ExternalEntityDetail.vue`: entity info card + access summary card + category access matrix table with toggle switches
- `ApiKeyModal.vue`: one-time API key display dialog with `useClipboard` copy-to-clipboard

#### Step 5: Pages

- `index.vue`: list page with ExternalEntityTable, ConfirmDialog for delete, RequireRole create button
- `new.vue`: create page with ApiKeyModal shown on success (super-admin middleware)
- `[id]/index.vue`: detail page with 3 data sources merged (entity, access, categories), release confirmation dialog
- `[id]/edit.vue`: edit page with pre-populated form (super-admin middleware)

#### Step 6: Tests

- 21 new tests across 4 test files (composable: 5, table: 5, form: 5, detail: 6)

---

### Acceptance Criteria

- [x] Entities list renders with search and status badges
- [x] Create form submits and shows one-time API key modal with copy button
- [x] API key modal warns that the key won't be shown again
- [x] Entity detail page shows editable fields
- [x] Regenerate API key — skipped (no backend endpoint; UI notes key is one-time at creation)
- [x] Category access matrix renders all categories with current access status
- [x] Toggle switches update access status (Released/Held)
- [x] Bulk release/hold — simplified to per-row toggle (no bulk multi-select; matches backend's per-category PUT endpoint)
- [x] Release actions require confirmation dialog
- [x] Audit trail — simplified to `updatedAt`/`updatedBy` per access row (no audit log API endpoint)
- [x] Access summary panel shows correct counts ("N of M categories released")
- [x] VIEWER role cannot access write operations (RequireRole + super-admin middleware)
- [x] 21 new component tests pass (133 total: 112 existing + 21 new)
- [x] `npm run build` produces a successful production build

### Files Reference

**New Files (13):**

| File | Purpose |
|---|---|
| `ui/app/types/external-entities.ts` | AccessStatus as const, DTOs, Create/Update inputs, CategoryAccessRow |
| `ui/app/composables/useExternalEntities.ts` | Mutation composable (createEntity, updateEntity, deleteEntity, setCategoryAccess + readonly loading refs) |
| `ui/app/components/features/external-entities/ExternalEntityTable.vue` | Searchable, sortable data table with dropdown actions |
| `ui/app/components/features/external-entities/ExternalEntityForm.vue` | Zod-validated create/edit form (name, contact, webhook, active toggle) |
| `ui/app/components/features/external-entities/ExternalEntityDetail.vue` | Entity info card + access summary + category access matrix |
| `ui/app/components/features/external-entities/ApiKeyModal.vue` | One-time API key display dialog with copy-to-clipboard |
| `ui/app/pages/dashboard/external-entities/new.vue` | Create page with ApiKeyModal on success (super-admin middleware) |
| `ui/app/pages/dashboard/external-entities/[id]/index.vue` | Detail page with access matrix, release confirmation, delete |
| `ui/app/pages/dashboard/external-entities/[id]/edit.vue` | Edit page (super-admin middleware) |
| `ui/app/composables/__tests__/useExternalEntities.test.ts` | 5 composable tests |
| `ui/app/components/features/external-entities/__tests__/ExternalEntityTable.test.ts` | 5 table tests |
| `ui/app/components/features/external-entities/__tests__/ExternalEntityForm.test.ts` | 5 form tests |
| `ui/app/components/features/external-entities/__tests__/ExternalEntityDetail.test.ts` | 6 detail tests |

**Modified Files (3):**

| File | Change |
|---|---|
| `ui/app/types/index.ts` | Added barrel exports for all external-entities types and AccessStatus |
| `ui/app/pages/dashboard/external-entities/index.vue` | Replaced placeholder EmptyState with full list page |
| `src/api/routes/external-entities.ts` | Added GET `/:id/categories/access` endpoint |

### Post-Implementation Review (vs. `vue_best_practices.md`)

**Verdict: Fully compliant. 133 total tests passing (21 new + 112 existing). Production build succeeds.**

| Rule | Compliance |
|---|---|
| `<script setup lang="ts">` only | All 6 new components and 4 pages use `<script setup lang="ts">` |
| Typed props/emits | `defineProps<{}>()` and `defineEmits<{}>()` everywhere; `withDefaults` for optional `initialValues` |
| `as const` enums | `AccessStatus` uses `as const` object |
| Composable naming | `useExternalEntities` prefixed with `use` |
| Readonly state | Composable returns `readonly()` loading refs (`isCreating`, `isUpdating`, `isDeleting`, `isSettingAccess`) |
| `useAsyncData` + `useApi` for pages | All 4 pages use `useAsyncData` wrapping `useApi` |
| `useApi` direct for mutations | Composable uses `useApi` for POST/PUT/DELETE |
| Toast feedback | All mutations show success/error toasts via `useAppToast` |
| Role-based UI | `<RequireRole role="SUPER_ADMIN">` wraps write actions; `definePageMeta({ middleware: ['super-admin'] })` on create/edit pages |
| Zod + vee-validate forms | ExternalEntityForm uses `toTypedSchema(z.object(...))` with `defineField` |
| `data-testid` selectors | All testable elements use `data-testid` |
| No snapshot tests | Only behavioral assertions in all 21 tests |
| `:key` with stable IDs | `v-for` uses `entity.id`, `row.categoryId` — never index |
| Computed over methods | `filteredAndSortedEntities`, `releasedCount`, `totalCategories`, `createdTimeAgo`, `updatedTimeAgo` all computed |
| `useDebounceFn` for search | 300ms debounce from `@vueuse/core` |
| `useTimeAgo` for relative time | Created/updated dates and access dates displayed as relative time |
| `NuxtLink` for navigation | All internal links use `<NuxtLink>` |
| No `v-html` | Not used anywhere |

**Key design decisions:**
- **No regenerate API key** — backend has no endpoint; UI notes key is one-time at creation
- **No bulk release/hold** — backend provides per-category PUT; individual toggle per row
- **No audit trail** — no API endpoint for audit logs; shows `updatedAt`/`updatedBy` per access row instead
- **Access summary simplified** — "N of M categories released" instead of child email count (no endpoint for that)
- **Added backend GET endpoint** — `GET /api/external-entities/:id/categories/access` (service method existed, just needed route)
- **Release confirmation** — HELD→RELEASED requires ConfirmDialog; RELEASED→HELD is immediate (revoking is safe)
- **ApiKeyModal uses `useClipboard`** from `@vueuse/core` with 2s "Copied!" feedback

---
---

# PHASE 9.7 — System Health & Observability Dashboard

**Status:** Planned
**Depends on:** Phase 9.1 complete
**Blocks:** Phase 9.8

**Goal:** At-a-glance system health, detailed diagnostics, retention management, and admin user management.

---

### Implementation Steps

#### Step 1: Overview dashboard

- Page: `/dashboard` (`pages/dashboard/index.vue`)
- System health badge (healthy / degraded / unhealthy) based on `/health/ready`
- IMAP accounts status cards: mini cards per account showing connection state + last poll time + error count (click → navigate to account detail)
- Key stats: total emails ingested (24h), active routing rules, active external entities, dead-lettered dispatches (24h)
- Recent activity feed: last 10 ingested emails (timestamp, subject, child email) — auto-refresh every 30s via `useAsyncData` with `watch` + `setInterval` polling

#### Step 2: Detailed health page

- Page: `/dashboard/health` (`pages/dashboard/health.vue`)
- Full output of `/health/detailed`: per-account health, database connectivity, active pollers, uptime, memory usage

#### Step 3: Retention management

- Current global TTL display, per-account overrides list
- "Run Purge Now" button (calls `POST /api/retention/purge`) with result summary (N emails deleted across M accounts)
- Purge action requires `SUPER_ADMIN` role

#### Step 4: Alert configuration display

- Current alerting config (enabled/disabled, webhook URLs, thresholds)
- Read-only display of server-side config (editing requires env var changes, noted in UI)

#### Step 5: Admin user management

- Page: `/dashboard/admin-users` (`pages/dashboard/admin-users/index.vue`)
- Visible only to `SUPER_ADMIN`
- List admin users, create/edit/deactivate, change passwords
- Shows last login time and role

#### Step 6: Tests

- Dashboard rendering with mock data
- Health status badge logic (healthy/degraded/unhealthy)
- Auto-refresh behavior
- Purge action flow
- Admin user management (SUPER_ADMIN only visibility)

---

### Acceptance Criteria

- [ ] Dashboard page renders system health badge from `/health/ready`
- [ ] IMAP account status cards show correct connection state and click-to-navigate
- [ ] Key stats display correct counts
- [ ] Activity feed auto-refreshes every 30 seconds
- [ ] Detailed health page shows per-component health status
- [ ] Retention management shows TTL config and per-account overrides
- [ ] "Run Purge Now" button triggers purge and shows result summary
- [ ] Alert config displays current settings as read-only
- [ ] Admin user management page only visible to `SUPER_ADMIN`
- [ ] Admin users can be created, edited, deactivated, and password-changed
- [ ] ~5 component tests pass

---
---

# PHASE 9.8 — Accessibility, Polish & Production Readiness

**Status:** Planned
**Depends on:** Phases 9.2–9.7 complete
**Blocks:** None (final phase)

**Goal:** Cross-cutting quality pass: accessibility compliance, security hardening, performance optimization, UX polish, and E2E test suite.

---

### Implementation Steps

#### Step 1: Accessibility (WCAG 2.1 AA)

- Keyboard navigation: all interactive elements focusable and operable via keyboard, visible focus rings, skip-to-content link
- Screen reader support: proper ARIA labels, roles, and live regions for dynamic content (toasts, loading states, table updates)
- Color contrast: all text meets 4.5:1 ratio (normal) / 3:1 (large), status indicators use icon + color (not color alone)
- Form accessibility: labels linked to inputs, error messages announced, required field indicators
- Run axe-core audit on all pages and fix violations

#### Step 2: Security hardening

- HTTPS enforced in production: HTTP → HTTPS redirect middleware, `Strict-Transport-Security: max-age=31536000; includeSubDomains` (HSTS)
- Content Security Policy headers via `nuxt.config.ts` (Nuxt Security module)
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`
- Session timeout (configurable, default 24h) with "session expiring" warning toast
- Password never stored in browser — session cookie is `Secure + HttpOnly` (HTTPS-only, no JavaScript access)
- HTML email rendering sandboxed in CSP-restricted iframe (no scripts, no external resources)
- All external links use `rel="noopener noreferrer"`
- Role-based UI controls: `VIEWER` role sees all data but mutation controls (buttons, forms) are hidden or disabled

#### Step 3: Performance optimization

- Route-based code splitting (verify automatic via Nuxt file-based routing)
- Image optimization via `<NuxtImg>` (Nuxt Image module) where applicable
- `useFetch` / `useAsyncData` cache tuning: `key`-based deduplication, `watch` for reactive refetching, `transform` for response shaping
- Bundle analysis via `nuxt analyze` and tree-shaking audit

#### Step 4: UX polish

- Confirmation dialogs on all destructive actions (delete, regenerate key, release access, purge)
- Undo support on bulk operations where feasible (soft undo via re-assignment)
- Contextual help tooltips on complex fields (match criteria, payload template, retention TTL)
- Empty states with helpful onboarding guidance for each section
- Consistent loading patterns (skeleton screens, not spinners)

#### Step 5: E2E tests (Playwright)

- Login with username/password → navigate dashboard → verify health display
- Full IMAP account CRUD lifecycle
- Email search with filters → view detail
- Category create → bulk assign child emails → verify membership
- Routing rule create with match criteria builder → test against sample
- External entity create → copy API key → set category access → verify scoped email access
- Admin user management: create viewer → verify limited access → promote to super_admin
- Responsive layout tests (desktop, tablet, mobile viewports)

#### Step 6: Quality gates

- Accessibility audit (axe-core integration in component tests)
- E2E test suite (Playwright, 8+ scenarios)
- Lighthouse CI score targets: Performance >= 90, Accessibility >= 95, Best Practices >= 95

---

### Acceptance Criteria

- [ ] All pages pass axe-core accessibility audit with 0 critical/serious violations
- [ ] All interactive elements are keyboard-navigable with visible focus indicators
- [ ] Screen readers can navigate all pages (tested with VoiceOver or NVDA)
- [ ] All text meets WCAG 2.1 AA color contrast requirements
- [ ] Security headers are set correctly in production build
- [ ] CSP headers block inline scripts and external resources in email iframe
- [ ] Session expiring toast appears before session timeout
- [ ] Bundle size is optimized (no unnecessary dependencies shipped)
- [ ] `nuxt analyze` shows clean tree-shaking
- [ ] All destructive actions have confirmation dialogs
- [ ] Empty states render with helpful guidance on all pages
- [ ] Loading skeletons render consistently (no spinners)
- [ ] 8+ Playwright E2E tests pass
- [ ] Lighthouse scores: Performance >= 90, Accessibility >= 95, Best Practices >= 95

---
---

## Key Design Decisions (Cross-Phase)

- **Username/password auth** over API key login — standard for web dashboards, users can remember credentials, supports individual identity and audit trails
- **bcrypt for passwords** over HMAC — purpose-built for password storage with adaptive cost factor, timing-safe by design, per-hash salt prevents rainbow tables
- **HMAC for session tokens** — fast O(1) lookup for every-request validation; session tokens are high-entropy random values that don't need slow hashing
- **DB-backed sessions** over JWT — revocable, no clock-skew issues, simple expiry check, server controls all state, no token size bloat
- **API key auth preserved** as fallback — backward compatibility for scripts, CI/CD, and automation; API key users get `SUPER_ADMIN` role
- **Role hierarchy** (`SUPER_ADMIN` > `VIEWER`) — simple, extensible; viewers see everything but can't modify; super_admins have full control including user management
- **Nuxt 4 (Vue 3)** over plain Vue SPA — server-side rendering for initial load performance, file-based routing, auto-imports, built-in server routes for session management, `useFetch`/`useAsyncData` with SSR-aware caching
- **Vue 3 Composition API** over Options API — better TypeScript inference, composable logic extraction, cleaner separation of concerns, tree-shakeable
- **shadcn-vue** over full component libraries (Vuetify, PrimeVue, Element Plus) — copy-paste ownership model, no version lock-in, Tailwind-native, built on Radix Vue accessibility primitives, easy to customize without fighting a library
- **Pinia + `useFetch`** over Vuex or TanStack Vue Query — Pinia is the official Vue store (type-safe, devtools integration, SSR-ready), `useFetch` handles server state natively in Nuxt without extra dependencies
- **Visual condition builder** for routing rules over raw JSON editing — critical for non-technical users, validates in real-time, prevents syntax errors
- **URL-persisted filters** on email search via `useRoute().query` — shareable, bookmarkable, survives page refresh, reactive via Vue's `watch`, follows web conventions non-technical users already understand
- **Monorepo structure** (`ui/` directory) over separate repo — shared TypeScript types, shared Zod schemas, atomic commits across frontend + backend changes
- **Progressive disclosure** throughout — simple defaults shown first, advanced options behind expandable sections (e.g., "Advanced" accordion on IMAP form for retention TTL, fetch strategy)
