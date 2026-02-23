# Raven — High-Level Security Overview

How encryption, credential storage, and log scrubbing work together in Raven.

---

## 1. IMAP Password Encryption (AES-256-GCM)

```
┌──────────────┐       ┌──────────────────────┐       ┌──────────────┐
│  Admin sends │       │  AesEncryptionService │       │  PostgreSQL  │
│  plaintext   │──────▶│  encrypt(password)    │──────▶│  stores      │
│  password    │       │                       │       │  ciphertext  │
└──────────────┘       └──────────────────────┘       └──────────────┘
                             │
                             ▼
                       iv:authTag:ciphertext
                       (base64-encoded parts)
```

**How it works:**

1. When an admin creates or updates an IMAP account, they provide a plaintext password.
2. The application layer calls `EncryptionService.encrypt(password)` before persisting.
3. The service generates a **random 12-byte IV** (never reused), encrypts with **AES-256-GCM**, and produces a **16-byte authentication tag**.
4. The output format is `iv:authTag:ciphertext` — three base64-encoded parts joined by colons.
5. This ciphertext is stored in the `encrypted_password` column of the `imap_accounts` table.
6. **Decryption happens only at connection time** — when the IMAP Connection Manager needs to authenticate with the mail server, it calls `EncryptionService.decrypt(ciphertext)` to recover the plaintext momentarily in memory.

**Key management:**

- The encryption key is a 256-bit (64 hex character) value loaded from the `ENCRYPTION_KEY` environment variable.
- The app **fails fast** on startup if the key is missing or invalid (validated by Zod config schema).
- The key never touches the database or logs.

**Tamper detection:**

- GCM's authentication tag ensures any modification to the ciphertext (or IV) is detected at decryption time, throwing an `EncryptionError`.

---

## 2. API Key Hashing (HMAC-SHA256)

```
┌──────────────────┐       ┌──────────────────────┐       ┌──────────────┐
│  System generates│       │  HmacApiKeyHashService│       │  PostgreSQL  │
│  API key         │──────▶│  hashApiKey(key)      │──────▶│  stores      │
│  raven_<hex>     │       │                       │       │  hash only   │
└──────────────────┘       └──────────────────────┘       └──────────────┘
        │
        ▼
  Returned to admin
  ONCE (never stored)
```

**How it works:**

1. When an external entity is created, `HmacApiKeyHashService.generateApiKey()` produces a cryptographically random key in the format `raven_<64 hex chars>`.
2. The plaintext key is returned to the admin **exactly once** in the API response.
3. The key is immediately hashed via `HMAC-SHA256` using a server-side salt (`API_KEY_SALT` env var).
4. Only the **hash** is stored in the `api_key_hash` column. The plaintext key is never persisted.
5. On subsequent API requests, the incoming key is hashed the same way and compared against stored hashes using **timing-safe comparison** to prevent timing attacks.

**Why HMAC-SHA256 instead of bcrypt?**

- API keys are high-entropy random values (256 bits), so brute-force resistance from bcrypt's cost factor is unnecessary.
- HMAC-SHA256 is fast enough for per-request authentication without adding latency.
- The salt prevents rainbow table attacks even if the database is compromised.

**One-way guarantee:**

- There is no `decrypt` or `reverse` method. If an admin loses an API key, a new one must be generated.

---

## 3. Log Scrubbing

```
┌──────────────┐       ┌──────────────────┐       ┌──────────┐
│  Application │       │  scrubSensitive   │       │  Pino    │
│  logs context│──────▶│  Data(context)    │──────▶│  output  │
│  with secrets│       │                   │       │  (safe)  │
└──────────────┘       └──────────────────┘       └──────────┘
```

**How it works:**

1. Every log call passes its context object through `scrubSensitiveData()` before it reaches Pino.
2. The scrubber **recursively** walks the context object and replaces values of sensitive keys with `[REDACTED]`.
3. This happens at the logger wrapper level — individual services don't need to remember to scrub.

**Redacted fields:**

| Key | Example source |
|---|---|
| `password` | Raw IMAP password |
| `encryptedPassword` | Ciphertext from DB |
| `apiKey` | Plaintext API key |
| `apiKeyHash` | Stored hash |
| `token` | Auth tokens |
| `authorization` | HTTP auth headers |
| `secret` | Any secret value |
| `credential` / `credentials` | Generic credential fields |

**Nested scrubbing:** Works at any depth — a `connectionConfig.password` nested three levels deep is still redacted.

---

## 4. Data Flow Summary

```
                    ┌─────────────────────────────────────────┐
                    │              Environment                │
                    │  ENCRYPTION_KEY (256-bit hex)            │
                    │  API_KEY_SALT (random string)            │
                    └─────────┬───────────────┬───────────────┘
                              │               │
                    ┌─────────▼───────┐ ┌─────▼───────────────┐
                    │ AesEncryption   │ │ HmacApiKeyHash      │
                    │ Service         │ │ Service              │
                    │                 │ │                      │
                    │ encrypt/decrypt │ │ hash/verify          │
                    │ (reversible)    │ │ (one-way)            │
                    └─────────┬───────┘ └─────┬───────────────┘
                              │               │
                    ┌─────────▼───────────────▼───────────────┐
                    │              PostgreSQL                  │
                    │                                          │
                    │  imap_accounts.encrypted_password        │
                    │    → iv:authTag:ciphertext (AES-256-GCM) │
                    │                                          │
                    │  external_entities.api_key_hash          │
                    │    → HMAC-SHA256 hex digest (one-way)    │
                    └─────────────────────────────────────────┘
                              │
                    ┌─────────▼───────────────────────────────┐
                    │           Log Scrubber                   │
                    │  All sensitive fields → [REDACTED]       │
                    │  Applied automatically at logger level   │
                    └─────────────────────────────────────────┘
```

---

## 5. Security Properties

| Property | Mechanism |
|---|---|
| Passwords encrypted at rest | AES-256-GCM with random IV per encryption |
| Tamper detection | GCM authentication tag (decryption fails if modified) |
| API keys irreversible | HMAC-SHA256 one-way hash |
| Timing attack prevention | `timingSafeEqual` for API key verification |
| No credential leakage in logs | Automatic recursive scrubbing at logger level |
| Fail-fast on misconfiguration | Zod schema validates `ENCRYPTION_KEY` (min 64 hex) and `API_KEY_SALT` at startup |
| Key not in codebase | Loaded from environment variables only |
