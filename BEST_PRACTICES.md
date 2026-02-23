# Raven — Engineering Best Practices & Architectural Guidelines

This document defines the standards, principles, and patterns that **must** be followed throughout the Raven codebase. Every contributor (human or AI) should treat this as the project's engineering constitution.

---

## 1. SOLID Principles — Applied to Raven

### Single Responsibility Principle (SRP)
- Each class/module owns **one reason to change**.
- Example: `ImapConnectionManager` handles connections only — it does NOT parse emails. Parsing lives in `EmailParser`.
- Services are thin orchestrators; business logic lives in domain models or dedicated strategy classes.

### Open/Closed Principle (OCP)
- The routing rules engine **must** be extensible without modifying existing rule evaluators.
- Use a `MatchStrategy` interface — new match types (regex, glob, header-based) are added as new implementations, never by editing a switch/case.
- Payload templates follow the same pattern: new template renderers implement a `TemplateRenderer` interface.

### Liskov Substitution Principle (LSP)
- Any implementation of an interface must be fully substitutable.
- Example: `ImapIdlePoller` and `ImapIntervalPoller` both implement `ImapPoller` — consumers never know which is in use.
- No subclass should weaken preconditions or strengthen postconditions of its parent.

### Interface Segregation Principle (ISP)
- Prefer small, focused interfaces over fat ones.
- Example: Don't create a single `EmailService` interface with 20 methods. Split into `EmailReader`, `EmailWriter`, `EmailSearcher`.
- Consumers depend only on the interface slice they actually use.

### Dependency Inversion Principle (DIP)
- High-level modules (ingestion pipeline, routing engine) depend on **abstractions**, not concrete implementations.
- All external dependencies (IMAP client, database, HTTP client, encryption) are injected via interfaces.
- Use a lightweight DI container (tsyringe or manual constructor injection) — no service locator pattern.

---

## 2. Architectural Patterns

### Layered Architecture
```
src/
├── domain/          # Pure business logic, entities, value objects, domain services
├── application/     # Use cases / application services (orchestration only)
├── infrastructure/  # Concrete implementations: DB, IMAP, HTTP, encryption
├── api/             # HTTP controllers, middleware, route definitions
├── config/          # Configuration loading, validation, environment
└── shared/          # Cross-cutting: logger, errors, types, utils
```

- **domain/** has ZERO dependencies on infrastructure or frameworks.
- **application/** depends on domain and abstractions (interfaces) only.
- **infrastructure/** implements the interfaces defined in domain/application.
- **api/** is the entry point — thin controllers that delegate to application services.

### Repository Pattern
- All database access goes through repository interfaces defined in `domain/`.
- Concrete implementations (e.g., `PostgresEmailRepository`) live in `infrastructure/persistence/`.
- Repositories return domain entities, never raw DB rows.

### Unit of Work
- Transactional operations (persist email + log dispatch) use explicit transactions managed at the application service level.
- Repositories accept a transaction context parameter — they don't manage their own transactions.

### Event-Driven (Internal)
- Use a simple in-process event emitter for decoupled side effects.
- Example: `EmailIngested` event triggers rule evaluation, metrics update, etc.
- Keep it synchronous initially; migrate to a message queue only when scaling demands it.

---

## 3. TypeScript Best Practices

### Type Safety
- **Strict mode enabled** — `strict: true` in tsconfig with no exceptions.
- **No `any`** — use `unknown` when type is truly unknown, then narrow with type guards.
- **No type assertions (`as`)** unless absolutely unavoidable — prefer type guards and proper typing.
- **Branded types** for IDs: `type ImapAccountId = string & { readonly __brand: 'ImapAccountId' }` — prevents accidentally passing a ChildEmailId where an ImapAccountId is expected.
- **Discriminated unions** for states (e.g., `ConnectionState = { status: 'connected'; socket: Socket } | { status: 'disconnected'; reason: string }`).
- **Exhaustive checks** with `never` in switch statements to catch unhandled cases at compile time.

### Enums & Constants
- Use `const` objects with `as const` instead of TypeScript enums (enums have runtime quirks).
  ```typescript
  export const AccessStatus = { RELEASED: 'RELEASED', HELD: 'HELD' } as const;
  export type AccessStatus = (typeof AccessStatus)[keyof typeof AccessStatus];
  ```

### Error Handling
- **Custom error hierarchy** rooted in a base `RavenError` class.
- Domain errors are typed: `ChildEmailNotFoundError`, `ImapConnectionError`, `RuleEvaluationError`.
- **Never throw generic `Error`** — always use domain-specific errors.
- **Never swallow errors silently** — log and re-throw or handle explicitly.
- Use `Result<T, E>` pattern for operations that are expected to fail (e.g., IMAP connection attempts) — reserve exceptions for truly exceptional situations.

### Immutability
- Domain entities expose readonly properties. Mutations return new instances or go through explicit methods.
- Use `Readonly<T>`, `ReadonlyArray<T>`, and `ReadonlyMap<K, V>` for data structures shared across boundaries.
- Avoid mutation of function arguments.

### Naming Conventions
- **Files:** `kebab-case.ts` (e.g., `imap-connection-manager.ts`)
- **Classes/Interfaces/Types:** `PascalCase` (e.g., `ImapConnectionManager`)
- **Interfaces:** No `I` prefix. Name them by what they represent: `EmailRepository`, not `IEmailRepository`.
- **Functions/methods/variables:** `camelCase`
- **Constants:** `UPPER_SNAKE_CASE` for true constants, `camelCase` for config objects.
- **Private members:** No underscore prefix — use TypeScript's `private` keyword.
- **Boolean variables:** Prefix with `is`, `has`, `should`, `can` (e.g., `isActive`, `hasAttachments`).

### Module Organization
- One primary export per file (class, interface, or function).
- Co-locate tests in a `__tests__/` directory within each module: `src/module/__tests__/foo.test.ts`.
- Use `index.ts` barrel files sparingly and only at module boundaries.

---

## 4. Anti-Patterns to Avoid

| Anti-Pattern | What to Do Instead |
|---|---|
| **God Class** | Split into focused classes with single responsibilities |
| **Service Locator** | Use constructor injection (DI) |
| **Anemic Domain Model** | Put behavior on domain entities, not just getters/setters |
| **Primitive Obsession** | Use value objects and branded types for domain concepts (EmailAddress, MessageId) |
| **Shotgun Surgery** | Changes to one concept should touch one module, not scatter across the codebase |
| **Feature Envy** | If a method uses more data from another class, it belongs on that class |
| **Boolean Parameters** | Use enums or config objects instead of `process(email, true, false, true)` |
| **Magic Strings/Numbers** | Extract to named constants or configuration |
| **Callback Hell** | Use async/await exclusively — no raw callbacks or .then() chains |
| **Barrel File Abuse** | Only use index.ts at package/module boundaries, not for every folder |
| **Over-Abstraction** | Don't create interfaces until you have (or foresee) multiple implementations |
| **Tight Coupling to Frameworks** | Wrap framework-specific code in adapters behind interfaces |

---

## 5. Testing Strategy

### Test Pyramid
- **Unit tests (70%):** Test domain logic, value objects, individual services with mocked dependencies.
- **Integration tests (20%):** Test repository implementations against a real DB (use testcontainers), IMAP client against a test mail server.
- **E2E tests (10%):** Test critical API workflows end-to-end.

### Testing Rules
- Every public method on a domain entity or application service has tests.
- Tests are independent — no shared mutable state, no ordering dependencies.
- Use factories/builders for test data — no raw object literals scattered across tests.
- Mock at interface boundaries only — never mock private methods or internals.
- Test behavior, not implementation — assert outcomes, not that specific methods were called (unless side effects are the point).
- Name tests descriptively: `should_return_held_status_when_no_categories_are_released`.

### Testing Tools
- **Vitest** as test runner (fast, native ESM, TypeScript-first).
- **Testcontainers** for integration tests with real database.
- No snapshot testing for logic — only for serialization formats if at all.

---

## 6. Error & Logging Standards

### Structured Logging
- Use a structured logger (pino) — JSON output, no `console.log`.
- Every log line includes: `timestamp`, `level`, `service`, `correlationId`, `message`, `context`.
- Log levels used correctly:
  - `error`: Something broke that needs attention.
  - `warn`: Unexpected but handled (e.g., retry on transient failure).
  - `info`: Significant business events (email ingested, rule matched, dispatch sent).
  - `debug`: Diagnostic detail for troubleshooting.
- **Never log sensitive data**: email bodies in production, credentials, tokens.

### Correlation IDs
- Every ingestion cycle gets a unique correlation ID.
- Passed through the entire pipeline so all logs for one email processing are traceable.

---

## 7. Configuration Management

- All configuration loaded from environment variables, validated at startup with a schema (zod).
- Fail fast: if required config is missing or invalid, crash on startup with a clear error message.
- No config scattered in code — centralized in `config/` module.
- Sensitive values (IMAP passwords, API keys) are never logged or exposed in API responses.

---

## 8. Database & Persistence

- Use migrations (e.g., with knex, drizzle, or prisma migrate) — never manually alter schemas.
- Every migration is idempotent and reversible.
- Use parameterized queries only — no string concatenation for SQL.
- Index frequently queried columns (message_id, child_email address, date ranges).
- Soft-delete only when business requirements demand it; prefer hard delete with audit log.

---

## 9. Security Practices

- **Input validation** at API boundary using zod schemas — reject invalid input before it reaches application layer.
- **Parameterized queries** — no SQL injection vectors.
- **Credential encryption** at rest using AES-256-GCM; encryption key from environment, never hardcoded.
- **Rate limiting** on API endpoints.
- **Audit logging** on all access-control mutations (release/hold changes, entity permission changes).
- **Principle of least privilege** — external entities can only read emails scoped to their released categories.
- **No secrets in code or config files** — use environment variables or a secret manager.

---

## 10. Code Review Checklist

Before any code is merged, verify:

- [ ] Follows the layered architecture (no domain → infrastructure imports).
- [ ] New classes/functions have a single responsibility.
- [ ] External dependencies are injected, not instantiated directly.
- [ ] No `any` types, no type assertions without justification.
- [ ] Custom domain errors used (no generic Error throws).
- [ ] Unit tests cover happy path and key edge cases.
- [ ] Structured logging with appropriate levels.
- [ ] No secrets or sensitive data in logs or responses.
- [ ] Database changes have a migration file.
- [ ] API inputs validated with zod schemas.

---

## 11. Dependency Choices (Initial)

| Concern | Choice | Rationale |
|---|---|---|
| Runtime | Node.js 20+ | LTS, native ESM, stable async |
| Language | TypeScript 5.x strict | Type safety, developer experience |
| HTTP Framework | Fastify | Performance, schema validation, plugin system |
| Database | PostgreSQL + Drizzle ORM | Type-safe queries, migrations, good TS integration |
| IMAP Client | imapflow | Modern, promise-based, IDLE support |
| Validation | Zod | Runtime + compile-time type safety |
| Logging | Pino | Structured, fast, JSON output |
| Testing | Vitest | Fast, ESM-native, TypeScript-first |
| Task Scheduling | node-cron or BullMQ | Polling intervals, retry queues |
| Encryption | Node.js crypto (AES-256-GCM) | Built-in, no external dependency |
| Template Engine | Handlebars | Simple, logic-less, safe for user-defined templates |

---

## 12. Git & Workflow

- **Conventional commits**: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`.
- **Small, focused commits** — one logical change per commit.
- **Branch naming**: `feat/imap-connection-manager`, `fix/duplicate-email-ingestion`.
- **No dead code** — remove unused imports, variables, functions. Don't comment out code "for later."
