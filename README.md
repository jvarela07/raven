# Raven

Centralized email ingestion, routing, and access control system. Raven connects to IMAP mailboxes, ingests emails, evaluates routing rules, and dispatches them to external systems via webhooks — all managed through a modern admin dashboard.

# Raven

Centralized email ingestion, routing, and access control system. Raven connects to IMAP mailboxes, ingests emails, evaluates routing rules, and dispatches them to external systems via webhooks, all managed through an administrative dashboard.

## Business Use Case

Raven was built for businesses that manage hundreds or thousands of email addresses and need to control how incoming messages are stored, processed and shared.

Emails are forwarded to centralized IMAP inboxes, where Raven identifies the original email address and stores each message in a database. Configurable routing rules determine which messages or portions of their content are sent to external applications.

Administrators can group email addresses into categories and grant or revoke access for individual teams, customers or business partners without sharing mailbox credentials or modifying email forwarding configurations. All access changes are recorded for auditing.

This allows businesses to retain control of their email data, automate message distribution and manage external access as business relationships and operational needs change.

## Architecture
## Architecture

```
raven/
├── src/                        # Backend API (Fastify + TypeScript)
│   ├── config/                 # Zod-validated configuration
│   ├── domain/                 # Entities, value objects, domain services
│   ├── application/            # Use cases & service layer
│   ├── infrastructure/         # Database, encryption, IMAP, HTTP clients
│   └── api/                    # Routes, middleware, request schemas
├── ui/                         # Frontend (Nuxt 4 SPA)
│   └── app/
│       ├── pages/              # Route pages (dashboard, emails, rules, etc.)
│       ├── composables/        # Vue composition functions
│       ├── components/         # shadcn-vue UI components
│       └── stores/             # Pinia auth store
├── docker-compose.yml          # Local PostgreSQL
├── Dockerfile                  # Multi-stage production build
└── .github/workflows/ci.yml   # CI pipeline
```

**Backend:** Fastify 5, Drizzle ORM, PostgreSQL 16, Pino logger, Prometheus metrics

**Frontend:** Nuxt 4 (SPA mode), Vue 3 Composition API, Tailwind CSS, shadcn-vue, Pinia, VeeValidate + Zod

## Prerequisites

- **Node.js** >= 20.0.0
- **npm** (ships with Node)
- **Docker & Docker Compose** (for PostgreSQL)

## Getting Started (Development)

### 1. Clone the repository

```bash
git clone <repository-url>
cd raven
```

### 2. Install dependencies

```bash
# Backend
npm install

# Frontend
cd ui && npm install && cd ..
```

### 3. Configure environment

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
# Application
NODE_ENV=development
PORT=3000
LOG_LEVEL=info

# Database
DATABASE_URL=postgres://raven:raven@localhost:5432/raven

# Encryption (generate a 256-bit hex key)
ENCRYPTION_KEY=<your-256-bit-hex-key>

# API Authentication
API_KEY_SALT=<your-random-salt>

# Initial admin account (created on first startup)
ADMIN_SEED_USERNAME=admin
ADMIN_SEED_PASSWORD=admin1234567!
```

To generate a secure encryption key:

```bash
openssl rand -hex 32
```

### 4. Start the database

```bash
docker compose up -d
```

This starts PostgreSQL 16 on port 5432 with persistent storage.

### 5. Run database migrations

```bash
npm run db:migrate
```

### 6. Start the backend

```bash
npm run dev
```

The API server starts on `http://localhost:3000` with hot-reload via `tsx watch`.

### 7. Start the frontend

In a separate terminal:

```bash
cd ui
npm run dev
```

The UI starts on `http://localhost:3001` and proxies `/api` requests to the backend on port 3000.

### 8. Login

Open `http://localhost:3001` and log in with the admin seed credentials from your `.env` file.

## Available Scripts

### Backend (root `package.json`)

| Command | Description |
|---|---|
| `npm run dev` | Start backend with hot-reload |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run compiled backend (`dist/main.js`) |
| `npm test` | Run unit tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Run tests with v8 coverage report |
| `npm run test:integration` | Run integration tests (requires PostgreSQL) |
| `npm run lint` | Lint source with ESLint |
| `npm run lint:fix` | Lint and auto-fix |
| `npm run format` | Format source with Prettier |
| `npm run format:check` | Check formatting |
| `npm run typecheck` | Type-check without emitting |
| `npm run db:migrate` | Apply database migrations |
| `npm run db:generate` | Generate a new migration from schema changes |
| `npm run db:studio` | Open Drizzle Studio (database browser) |

### Frontend (`ui/package.json`)

| Command | Description |
|---|---|
| `npm run dev` | Start Nuxt dev server on port 3001 |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build locally |
| `npm test` | Run unit tests |
| `npm run test:watch` | Run tests in watch mode |

## Testing

### Unit Tests

```bash
# Backend
npm test

# Frontend
cd ui && npm test
```

### Integration Tests

Integration tests use [Testcontainers](https://testcontainers.com/) to spin up a real PostgreSQL instance. Docker must be running.

```bash
npm run test:integration
```

### Coverage

```bash
npm run test:coverage
```

## Production Deployment

### Option A: Docker (Recommended)

#### Build the image

```bash
docker build -t raven .
```

#### Run with Docker Compose

Create a `docker-compose.prod.yml` or extend the existing one:

```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: raven
      POSTGRES_PASSWORD: <strong-password>
      POSTGRES_DB: raven
    volumes:
      - raven-pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U raven']
      interval: 5s
      timeout: 5s
      retries: 5

  raven:
    image: raven
    ports:
      - '3000:3000'
    environment:
      NODE_ENV: production
      PORT: 3000
      LOG_LEVEL: info
      DATABASE_URL: postgres://raven:<strong-password>@postgres:5432/raven
      ENCRYPTION_KEY: <your-256-bit-hex-key>
      API_KEY_SALT: <your-random-salt>
      ADMIN_SEED_USERNAME: admin
      ADMIN_SEED_PASSWORD: <strong-admin-password>
      SESSION_COOKIE_SECURE: 'true'
    depends_on:
      postgres:
        condition: service_healthy

volumes:
  raven-pgdata:
```

```bash
docker compose -f docker-compose.prod.yml up -d
```

The container runs as a non-root user, includes a health check at `/health`, and exposes port 3000.

#### Build and serve the frontend

```bash
cd ui
npm run build
```

Serve the generated output with any static file server or reverse proxy (e.g., Nginx, Caddy) that forwards `/api` and `/health` requests to the Raven backend on port 3000.

### Option B: Manual Deployment

```bash
# Build backend
npm run build

# Run migrations
NODE_ENV=production npm run db:migrate

# Start
NODE_ENV=production node dist/main.js
```

```bash
# Build frontend
cd ui
npm run build
```

Serve the frontend output behind a reverse proxy that routes API requests to the backend.

## Environment Variables Reference

| Variable | Required | Default | Description |
|---|---|---|---|
| `NODE_ENV` | No | `development` | `development`, `production`, or `test` |
| `PORT` | No | `3000` | Backend HTTP port |
| `LOG_LEVEL` | No | `info` | `fatal`, `error`, `warn`, `info`, `debug`, `trace` |
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection string |
| `ENCRYPTION_KEY` | **Yes** | — | 256-bit hex key for encrypting IMAP credentials |
| `API_KEY_SALT` | **Yes** | — | Salt for HMAC-based API key hashing |
| `ADMIN_SEED_USERNAME` | No | — | Username for initial admin account |
| `ADMIN_SEED_PASSWORD` | No | — | Password for initial admin account |
| `SESSION_TTL_HOURS` | No | `24` | Admin session lifetime in hours |
| `SESSION_COOKIE_NAME` | No | `raven_session` | Session cookie name |
| `SESSION_COOKIE_SECURE` | No | `true` | Set to `false` for local HTTP development |
| `SESSION_PURGE_INTERVAL_MS` | No | `3600000` | Interval to purge expired sessions |
| `DATABASE_MAX_CONNECTIONS` | No | `20` | Connection pool size |
| `DATABASE_IDLE_TIMEOUT` | No | `30` | Idle connection timeout (seconds) |
| `DATABASE_CONNECT_TIMEOUT` | No | `10` | Connection timeout (seconds) |
| `SECURITY_ENFORCE_TLS` | No | `true` | Enforce TLS for IMAP connections |
| `INGESTION_BATCH_SIZE` | No | `100` | Emails fetched per IMAP poll |
| `RETENTION_GLOBAL_TTL_DAYS` | No | `90` | Default email retention period |
| `RETENTION_PURGE_INTERVAL_MS` | No | `3600000` | Retention purge check interval |
| `ALERTING_ENABLED` | No | `false` | Enable webhook alerting |
| `ALERTING_WEBHOOK_URLS` | No | — | Comma-separated webhook URLs |
| `ALERTING_CHECK_INTERVAL_MS` | No | `60000` | Alert check interval |

## API Endpoints

The backend exposes a REST API at `/api`. Swagger documentation is available at `/documentation` when the server is running.

Key routes:

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/auth/login` | Admin login |
| `POST` | `/api/auth/logout` | Admin logout |
| `GET` | `/api/auth/me` | Current session info |
| `GET/POST` | `/api/imap-accounts` | IMAP account management |
| `GET` | `/api/emails` | List ingested emails (paginated) |
| `GET` | `/api/emails/:id` | Email detail |
| `GET/POST` | `/api/child-emails` | Child email management |
| `GET/POST` | `/api/categories` | Category management |
| `GET/POST` | `/api/routing-rules` | Routing rule management |
| `GET/POST` | `/api/external-entities` | External entity & API key management |
| `GET/POST` | `/api/admin-users` | Admin user management (SUPER_ADMIN only) |
| `GET` | `/health` | Health / liveness check |
| `GET` | `/metrics` | Prometheus metrics |

## Database

Raven uses PostgreSQL 16 with Drizzle ORM for type-safe queries and migrations.

### Managing migrations

```bash
# Apply pending migrations
npm run db:migrate

# Generate a new migration after changing schema files
npm run db:generate

# Browse the database visually
npm run db:studio
```

Schema files are located in `src/infrastructure/persistence/schema/`. Migrations are stored in `src/infrastructure/persistence/migrations/`.

## CI/CD

GitHub Actions runs on every push and PR to `main`:

1. **Lint & Typecheck** — ESLint + `tsc --noEmit`
2. **Unit Tests** — `npm test`
3. **Integration Tests** — against a PostgreSQL 16 service container
4. **Build** — TypeScript compilation (depends on lint + unit tests passing)
5. **Docker Build** — validates the container image builds (depends on build + integration tests)

## License

ISC
