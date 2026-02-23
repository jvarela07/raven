## 1. Overview

A centralized system that connects to multiple IMAP inboxes, ingests forwarded emails, persists them to a database, optionally forwards content to external APIs based on configurable rules, and provides category-based access control over the underlying email addresses.

---

## 2. Core Concepts & Terminology

| Term | Definition |
|---|---|
| **IMAP Account** | A top-level mailbox the system connects to (e.g. `inbox-07@acme.com`). The system supports many of these. |
| **Child Email** | The original sender/recipient address visible inside a forwarded message. Each IMAP Account may receive mail on behalf of many Child Emails. |
| **Ingested Email** | A normalized, stored representation of a single email pulled from an IMAP inbox. |
| **Routing Rule** | A configurable pattern + action that determines whether (and how) an ingested email is forwarded to an external API. |
| **Category** | A user-defined label/group. Child Emails have a many-to-many relationship with Categories. |
| **External Entity** | A downstream consumer (person, team, system) whose access to Child Emails is governed by Category membership and release/hold status. |

---

## 3. System Components

### 3.1 IMAP Connection Manager

**Purpose:** Maintain authenticated, persistent (or scheduled) connections to all configured IMAP accounts.

- Add / edit / remove IMAP account configurations (host, port, TLS, credentials).
- Credential storage must be encrypted at rest.
- Configurable polling interval per account (e.g. every 30s–10min) or IMAP IDLE where supported.
- Health monitoring: track last successful poll, error counts, connection state.
- Graceful handling of transient failures with exponential back-off and alerting after N consecutive failures.

### 3.2 Email Ingestion Pipeline

**Purpose:** Read, normalize, store, and clean up emails.

**Pipeline per poll cycle:**

1. **Fetch** — Retrieve all unprocessed messages from the inbox (UNSEEN or all, configurable).
2. **Parse** — Extract envelope data and body:
   - Original sender (from the forwarded headers / envelope)
   - Original recipient(s) → resolves to a **Child Email**
   - Subject, Date, Message-ID, In-Reply-To / References
   - Plain-text body, HTML body, attachments (stored as blobs or object-storage references)
3. **Persist** — Write the Ingested Email record to the database, linked to its Child Email and IMAP Account.
4. **Evaluate Routing Rules** — (see §3.3).
5. **Delete** — Remove the message from the IMAP inbox (expunge). Only after successful persist + rule evaluation.
6. **Idempotency** — Deduplicate on Message-ID to prevent double-processing on retry.

### 3.3 Routing Rules Engine

**Purpose:** Conditionally forward email content to external APIs.

**Rule Definition:**

| Field | Description |
|---|---|
| Name | Human-readable label |
| Match Criteria | One or more conditions (AND/OR) on email fields: sender, recipient (Child Email), subject, body content, headers. Supports regex and exact match. |
| Payload Template | Defines *what* to send: full email, or a subset (e.g. body only, specific header fields, extracted section via regex/delimiter). Templating engine (e.g. Mustache/Jinja-style). |
| Target Endpoint | URL, HTTP method, headers (including auth tokens), timeout, retry policy. |
| Active | Boolean toggle. |
| Priority / Order | Evaluation order; first-match or all-matching (configurable globally). |

**Behaviour:**

- Rules are evaluated in priority order against every ingested email.
- On match: construct payload from template, POST/PUT to target endpoint.
- Log every dispatch attempt (status code, latency, response body summary).
- Retry with back-off on transient HTTP failures (5xx, timeout). Dead-letter queue after max retries.
- Rules can be scoped globally, to a specific IMAP Account, or to specific Child Emails/Categories.

### 3.4 Child Email & Category Management

**Purpose:** Organize Child Emails into categories and control downstream visibility.

**Child Email Registry:**

- Auto-created on first ingestion, or manually pre-registered.
- Attributes: address, display name, notes, created date, active flag.

**Categories:**

- CRUD for categories (name, description, metadata).
- Many-to-many assignment: a Child Email can belong to multiple Categories; a Category contains multiple Child Emails.
- Bulk operations: assign/remove Child Emails to/from Categories via UI or API (filter by IMAP Account, domain, pattern, etc.).

**Access Control (Release / Hold):**

- Each Category ↔ External Entity relationship carries a status: **Released** or **Held**.
- **Held** (default): External Entity cannot retrieve or receive emails for Child Emails in this Category.
- **Released**: External Entity gains access (via API, webhook, or export) to emails for those Child Emails.
- Changing status is an explicit action with audit logging.
- Access resolution: a Child Email is accessible to an External Entity if it belongs to **at least one** Category that is Released to that entity (OR logic). Optionally configurable to require ALL categories to be released (AND logic).

### 3.5 External Entity Management

- Register external entities (name, API credentials / webhook URL, contact info).
- Assign Categories with Release/Hold status.
- Entities query emails via a read-only API scoped to their released Child Emails only.

---

## 4. Data Model (Logical)

```
IMAP_Account        1 ──── * Ingested_Email
Child_Email         1 ──── * Ingested_Email

Child_Email         * ──── * Category          (join: Child_Email_Category)
Category            * ──── * External_Entity   (join: Category_Entity_Access)
                                                 → status: RELEASED | HELD

Routing_Rule        (standalone, optional FK to IMAP_Account / Category)

Ingested_Email      1 ──── * Rule_Dispatch_Log
```

**Key Ingested_Email fields:** id, imap_account_id, child_email_id, message_id, subject, sender, recipients, date_received, body_text, body_html, attachments_ref, raw_source, ingested_at, deleted_from_imap_at.

---

## 5. API Surface (High-Level)

| Domain | Endpoints |
|---|---|
| IMAP Accounts | CRUD, test connection, trigger manual poll |
| Emails | List / search / get (filterable by Child Email, Category, date range, keyword) |
| Child Emails | List, get, bulk assign to categories |
| Categories | CRUD, list members, bulk add/remove Child Emails |
| Routing Rules | CRUD, test rule against sample email, view dispatch log |
| External Entities | CRUD, set Category access status (release/hold) |
| External (scoped) | Read-only email access, filtered to released categories |

All endpoints authenticated; role-based access (Admin vs. External Entity).

---

## 6. Non-Functional Requirements

- **Scalability:** Handle 10+ IMAP accounts × 100+ Child Emails each; design for horizontal scaling of pollers and rule evaluation workers.
- **Reliability:** At-least-once processing; never delete from IMAP before successful persist. Dead-letter handling for failed dispatches.
- **Security:** Encrypted credential storage, TLS for all IMAP and API connections, audit logging on all access-control changes, API authentication (OAuth2 / API key).
- **Observability:** Structured logging, metrics (emails ingested/min, rule match rate, dispatch success/failure), health-check endpoints, alerting integration.
- **Retention:** Configurable email retention policy (TTL or manual purge).

