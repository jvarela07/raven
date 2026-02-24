# Raven Security Vulnerabilities & Recommendations

**Audit Date:** 2026-02-23
**Overall Security Grade:** 74/100 (Good Foundation, Needs Hardening)

| Category                              | Score   |
| ------------------------------------- | ------- |
| Input Validation & Injection Prevention | 93/100 |
| Data Encryption (at rest)             | 90/100  |
| HTTP Security (Headers, CORS, Rate Limiting) | 78/100 |
| Authentication & Authorization        | 72/100  |
| Secrets Management                    | 70/100  |
| Logging & Audit Trail                 | 68/100  |
| Docker & Infrastructure               | 65/100  |
| TLS / Transport Security              | 65/100  |
| Session / Token Management            | 58/100  |
| Dependency Security                   | 55/100  |

---

## Critical Issues

### 1. API Keys Never Expire

**Affected Files:**
- `src/api/middleware/entity-auth.ts`
- `src/infrastructure/persistence/schema/external-entities.ts`

**Description:**
API keys issued to external entities are valid indefinitely. There is no expiration timestamp, no rotation mechanism, and no way to gracefully revoke a key without deleting the entire entity. A single compromised key grants permanent access.

**Recommendation:**
- Add an `expires_at` column (nullable timestamp) to the `external_entities` table.
- Enforce expiration checks in the `entity-auth.ts` middleware — reject requests where `now() > expires_at`.
- Default expiration to 90 days (configurable via environment variable).
- Add an admin endpoint to rotate keys: generates a new key, sets a short grace period on the old one, and returns the new plaintext key once.
- Log all key creation, rotation, and expiration events to the audit log.

---

### 2. PostgreSQL Exposed on All Network Interfaces

**Affected File:**
- `docker-compose.yml` (line 6)

**Description:**
The PostgreSQL port mapping `'5432:5432'` binds to `0.0.0.0`, meaning any machine on the network can connect to the database. Combined with weak credentials (see issue #3), this is a direct path to data exfiltration.

**Recommendation:**
- Change the port mapping to bind to localhost only:
  ```yaml
  ports:
    - '127.0.0.1:5432:5432'
  ```
- In production, remove the `ports` directive entirely and let services communicate over a Docker network.
- Add resource limits to the PostgreSQL service:
  ```yaml
  deploy:
    resources:
      limits:
        cpus: '1'
        memory: 512M
  ```

---

### 3. Weak Default Database Credentials

**Affected File:**
- `docker-compose.yml` (lines 8–10)

**Description:**
The database username and password are both `raven`. Even for local development, this normalizes weak credentials and risks accidental copy-paste into staging or production environments.

**Recommendation:**
- Use distinct, non-trivial credentials in `docker-compose.yml`:
  ```yaml
  POSTGRES_USER: raven_dev
  POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-change-me-in-env}
  ```
- Reference a `.env` file for the actual password value, keeping it out of version control.
- Add a startup check in the application that warns (or refuses to start) if the database password matches the username or a known weak value.

---

## High Priority Issues

### 4. 14 High-Severity Dependency Vulnerabilities

**Affected File:**
- `package.json` / `package-lock.json`

**Description:**
`npm audit` reports 14 high-severity vulnerabilities across dev dependencies including `@typescript-eslint/*`, `testcontainers`, `glob`, and `archiver`. While these are not in the production bundle, compromised dev dependencies can affect CI pipelines and developer machines.

**Recommendation:**
- Run `npm audit fix` to resolve auto-fixable issues.
- Manually update `@typescript-eslint/*` packages to the latest compatible versions.
- Add `npm audit --audit-level=high` as a CI gate in `.github/workflows/ci.yml` to prevent new vulnerabilities from merging.
- Consider using `npm audit --omit=dev` separately to track production-only risk.

---

### 5. No HSTS Header Configured

**Affected File:**
- `src/api/server.ts` (lines 79–81)

**Description:**
Helmet is registered but HSTS (HTTP Strict Transport Security) is not explicitly configured. Without HSTS, browsers may attempt HTTP connections that could be intercepted before redirect.

**Recommendation:**
- Add explicit HSTS configuration to the Helmet registration:
  ```typescript
  await app.register(helmet, {
    contentSecurityPolicy: false,
    strictTransportSecurity: {
      maxAge: 31536000,       // 1 year
      includeSubDomains: true,
      preload: true,
    },
  });
  ```
- Submit the domain to the HSTS preload list once HTTPS is fully enforced.

---

### 6. IMAP Client Missing Certificate Verification

**Affected File:**
- `src/infrastructure/imap/imapflow-client.ts` (lines 24–33)

**Description:**
The ImapFlow client does not explicitly set `rejectUnauthorized: true` in its TLS options. Depending on the Node.js and ImapFlow defaults, this could silently accept self-signed or expired certificates, enabling MITM attacks on IMAP connections.

**Recommendation:**
- Explicitly pass TLS verification options when constructing the ImapFlow client:
  ```typescript
  tls: {
    rejectUnauthorized: true,
    minVersion: 'TLSv1.2',
  }
  ```
- Add an environment variable (`IMAP_ALLOW_INSECURE_TLS=false`) to allow override in controlled testing scenarios only, logging a warning when enabled.

---

### 7. Incomplete Audit Logging

**Affected Files:**
- `src/application/services/external-entity-service.ts`
- `src/infrastructure/persistence/repositories/postgres-audit-log-repository.ts`

**Description:**
Audit logs capture access status changes but miss critical security events:
- API key creation and deletion
- Failed authentication attempts
- IMAP account creation/modification/deletion
- Routing rule changes
- Retention purge operations

**Recommendation:**
- Extend audit log entries to cover all write operations on sensitive resources (entities, IMAP accounts, routing rules).
- Log failed authentication attempts in both `admin-auth.ts` and `entity-auth.ts` middleware with the source IP and attempted key prefix.
- Create an `AuditAction` enum covering: `KEY_CREATED`, `KEY_ROTATED`, `KEY_DELETED`, `AUTH_FAILED`, `IMAP_ACCOUNT_MODIFIED`, `RULE_MODIFIED`, `RETENTION_PURGE`.
- Set a retention policy on audit logs themselves (e.g., 1 year minimum).

---

### 8. Application Listens on 0.0.0.0 Without TLS

**Affected File:**
- `src/main.ts` (line 222)

**Description:**
The Fastify server binds to `0.0.0.0:3000` over plain HTTP. Without a reverse proxy (nginx, Caddy, cloud load balancer), the API is directly exposed without encryption.

**Recommendation:**
- Add a configurable `HOST` environment variable defaulting to `127.0.0.1`:
  ```typescript
  const host = config.host ?? '127.0.0.1';
  await server.listen({ port: config.port, host });
  ```
- Document the reverse proxy requirement in a deployment guide, specifying that TLS termination must happen at the proxy layer.
- Add a startup warning if `HOST=0.0.0.0` and `NODE_ENV=production` without a proxy indicator.

---

## Medium Priority Issues

### 9. HMAC-SHA256 for API Key Hashing (Fast Hash)

**Affected File:**
- `src/infrastructure/encryption/api-key-hash-service.ts`

**Description:**
API key hashes are computed with HMAC-SHA256, which is extremely fast. If the database is compromised, an attacker could brute-force keys at billions of attempts per second on modern hardware.

**Recommendation:**
- Migrate to a slow hashing algorithm like `bcrypt` (cost factor 12+) or `argon2id` for storing API key hashes.
- Since keys are randomly generated (32 bytes of entropy), the brute-force risk is mitigated but not eliminated — defense in depth applies.
- Implement the migration as a background job: on each successful authentication, re-hash the key with the new algorithm and update the stored hash.

---

### 10. No Encryption Key Rotation Mechanism

**Affected File:**
- `src/infrastructure/encryption/aes-encryption-service.ts`

**Description:**
The AES-256-GCM encryption key is a single environment variable. Rotating it requires decrypting all stored data with the old key and re-encrypting with the new key — there is no versioning or envelope encryption.

**Recommendation:**
- Implement envelope encryption: store a `key_version` alongside each encrypted value.
- On rotation, new encryptions use the new key version. Old data is decrypted on access using the version-appropriate key.
- Add a background migration task to re-encrypt old data with the new key over time.
- Store key versions in a secrets manager rather than environment variables.

---

### 11. Incomplete Log Scrubbing

**Affected File:**
- `src/shared/logger/log-scrubber.ts`

**Description:**
The scrubber redacts `password`, `apiKey`, `token`, `authorization`, and `credentials`, but misses several sensitive patterns that could appear in logs.

**Recommendation:**
- Add the following keys to the `SENSITIVE_KEYS` array:
  - `webhookUrl` (may contain embedded credentials)
  - `connectionString` (may contain database passwords)
  - `passphrase`
  - `privateKey`
  - `basicAuth`
  - `refreshToken`
- Consider regex-based scrubbing for patterns like `postgres://user:pass@host` in arbitrary string values.

---

### 12. No API Key Usage Tracking

**Affected File:**
- `src/infrastructure/persistence/schema/external-entities.ts`

**Description:**
There is no `last_used_at` timestamp on external entities. Without usage tracking, it is impossible to detect stale keys, compromised keys showing unusual access patterns, or keys that should be revoked.

**Recommendation:**
- Add a `last_used_at` (nullable timestamp) column to the `external_entities` table.
- Update the value on each successful authentication in `entity-auth.ts` (use a debounced/async write to avoid adding latency to every request).
- Add an admin endpoint or dashboard query to list entities by last activity, flagging keys unused for 30+ days.

---

### 13. No Secrets Vault Integration

**Affected File:**
- `src/config/app-config.ts`

**Description:**
All secrets (`ENCRYPTION_KEY`, `API_KEY_SALT`, `ADMIN_API_KEYS`, `DATABASE_URL`) are loaded directly from environment variables. This is acceptable for development but insufficient for production, where secrets should be centrally managed, rotated, and audited.

**Recommendation:**
- Integrate with a secrets manager (HashiCorp Vault, AWS Secrets Manager, GCP Secret Manager, or Azure Key Vault) for production deployments.
- Abstract secret loading behind a `SecretProvider` interface so the app-config module can swap between env-var and vault-based providers.
- Ensure secrets are never written to disk (no `.env` files on production servers).

---

### 14. Single Database User for All Operations

**Affected File:**
- `src/infrastructure/persistence/db.ts`

**Description:**
The application connects to PostgreSQL with a single user from `DATABASE_URL`. This user has full read/write access to all tables, violating the principle of least privilege.

**Recommendation:**
- Create separate PostgreSQL roles:
  - `raven_app` — INSERT, UPDATE, SELECT on application tables
  - `raven_readonly` — SELECT only (for reporting, metrics)
  - `raven_migration` — full DDL privileges (used only during migrations)
- Use connection URL switching based on the operation context.
- Restrict the application role from DROP/TRUNCATE operations.

---

### 15. No API Versioning

**Affected File:**
- `src/api/routes/index.ts`

**Description:**
All routes are under `/api/` with no version prefix. Once external entities integrate with the API, breaking changes will be impossible to roll out safely.

**Recommendation:**
- Add a version prefix now while the API is pre-1.0: `/api/v1/`.
- Implement a deprecation header (`Sunset`, `Deprecation`) strategy for future version transitions.
- Document versioning policy in the OpenAPI spec.

---

## Low Priority / Future Enhancements

### 16. No Request Signing / Integrity Verification

**Description:**
API requests are authenticated via Bearer token only. There is no HMAC signature on request bodies, meaning a MITM (if TLS is compromised) could modify request payloads in transit.

**Recommendation:**
- Implement optional HMAC-SHA256 request signing for webhook dispatch payloads.
- Include a `X-Raven-Signature` header computed from the request body and a shared secret.
- Validate the signature on the receiving end.

---

### 17. No Replay Attack Prevention

**Description:**
There is no nonce or timestamp-based replay detection. A captured valid request could be replayed by an attacker.

**Recommendation:**
- Add a `X-Request-Timestamp` header and reject requests older than 5 minutes.
- Optionally add a `X-Request-Nonce` header with server-side deduplication (short TTL cache).

---

### 18. No Row-Level Security (RLS)

**Description:**
PostgreSQL RLS is not used. All access control is enforced at the application layer. A SQL injection (if one were found) or direct DB access bypasses all authorization.

**Recommendation:**
- Implement RLS policies on `ingested_emails` and `category_entity_access` tables scoped to the authenticated entity.
- This provides defense-in-depth even if application-layer auth is bypassed.

---

### 19. No Role-Based Access Control (RBAC)

**Description:**
The current model has exactly two roles: admin and external entity. There is no granular permission system for different admin users or entity capabilities.

**Recommendation:**
- Define roles such as `super_admin`, `operator` (read-only admin), and `entity` with specific permission sets.
- Implement a permission check middleware that validates the actor's role against the required permission for each endpoint.

---

### 20. No Security Event Alerting

**Description:**
The alerting service monitors IMAP health and ingestion rates but does not alert on security events such as authentication failure spikes, unusual access patterns, or key usage anomalies.

**Recommendation:**
- Add alerting rules for:
  - More than 10 failed auth attempts from a single IP in 1 minute
  - API key used from a new IP for the first time
  - Bulk data access patterns (e.g., entity fetching all emails rapidly)
- Route security alerts to a dedicated webhook or SIEM integration.

---

## Remediation Timeline

### Week 1 (Critical)
- [ ] Add API key expiration with 90-day default
- [ ] Bind PostgreSQL to `127.0.0.1` in docker-compose
- [ ] Replace weak default database credentials
- [ ] Add HSTS header to Helmet config

### Month 1 (High)
- [ ] Run `npm audit fix` and update vulnerable dev dependencies
- [ ] Add `rejectUnauthorized: true` to IMAP TLS config
- [ ] Extend audit logging to cover all security events
- [ ] Add configurable `HOST` binding with production warning
- [ ] Add `npm audit` gate to CI pipeline

### Month 2–3 (Medium)
- [ ] Migrate API key hashing to bcrypt/argon2
- [ ] Implement encryption key rotation with envelope encryption
- [ ] Expand log scrubber with additional sensitive patterns
- [ ] Add `last_used_at` tracking for API keys
- [ ] Integrate secrets vault for production
- [ ] Implement least-privilege database roles
- [ ] Add `/api/v1/` prefix to all routes

### Ongoing (Low)
- [ ] Evaluate request signing for webhook dispatch
- [ ] Add replay attack prevention
- [ ] Implement PostgreSQL row-level security
- [ ] Design RBAC permission model
- [ ] Add security event alerting
