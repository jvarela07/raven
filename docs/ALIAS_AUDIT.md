# Raven — Path Alias & Import Pattern Audit

**Date:** 2026-02-23
**Auditor:** Claude Code
**Scope:** All TypeScript source files in `src/`

---

## Overall Grade: 32 / 100

> Path aliases are **defined in configuration but never used in a single import** across the entire codebase. Every import relies on relative paths (`../../`, `../../../`). The infrastructure exists — it just needs to be adopted.

---

## 1. Current State

### Aliases Are Configured But Dead

**tsconfig.json** defines six path aliases:

```json
"baseUrl": ".",
"paths": {
  "@domain/*":         ["./src/domain/*"],
  "@application/*":    ["./src/application/*"],
  "@infrastructure/*": ["./src/infrastructure/*"],
  "@api/*":            ["./src/api/*"],
  "@config/*":         ["./src/config/*"],
  "@shared/*":         ["./src/shared/*"]
}
```

**vitest.config.ts** mirrors these aliases for test resolution:

```typescript
resolve: {
  alias: {
    '@domain':         path.resolve(__dirname, 'src/domain'),
    '@application':    path.resolve(__dirname, 'src/application'),
    '@infrastructure': path.resolve(__dirname, 'src/infrastructure'),
    '@api':            path.resolve(__dirname, 'src/api'),
    '@config':         path.resolve(__dirname, 'src/config'),
    '@shared':         path.resolve(__dirname, 'src/shared'),
  },
}
```

**Usage count across the codebase: 0**

Every single import uses relative paths instead.

---

## 2. Relative Import Patterns (What We Have Today)

### Most Repeated Relative Imports

| Import Path | Occurrences |
|---|---|
| `../../shared/types/index.js` | ~57 |
| `../../domain/entities/index.js` | ~45 |
| `../../domain/repositories/index.js` | ~39 |
| `../../shared/errors/index.js` | ~34 |
| `../../shared/logger/index.js` | ~30 |
| `../../../shared/types/index.js` | ~28 |
| `../../../shared/logger/index.js` | ~17 |
| `../../shared/result/index.js` | ~16 |
| `../../domain/value-objects/index.js` | ~16 |

### Deepest Relative Paths (3 levels — `../../../`)

The worst offenders live in `src/infrastructure/persistence/repositories/` (depth 4 from `src/`):

```typescript
// src/infrastructure/persistence/repositories/postgres-imap-account-repository.ts
import type { ImapAccountRepository } from '../../../domain/repositories/index.js';
import type { ImapAccount }           from '../../../domain/entities/index.js';
import type { ImapConnectionConfig }  from '../../../domain/value-objects/index.js';
import { createImapAccountId }        from '../../../shared/types/index.js';
import { ImapAccountNotFoundError }   from '../../../shared/errors/index.js';
import type { Logger }                from '../../../shared/logger/index.js';
```

**With aliases, this becomes:**

```typescript
import type { ImapAccountRepository } from '@domain/repositories/index.js';
import type { ImapAccount }           from '@domain/entities/index.js';
import type { ImapConnectionConfig }  from '@domain/value-objects/index.js';
import { createImapAccountId }        from '@shared/types/index.js';
import { ImapAccountNotFoundError }   from '@shared/errors/index.js';
import type { Logger }                from '@shared/logger/index.js';
```

---

## 3. Layer-by-Layer Breakdown

### Domain Layer — Grade: 40/100

**Current pattern:**
```typescript
// src/domain/entities/category.ts
import type { CategoryId } from '../../shared/types/index.js';

// src/domain/services/access-resolver.ts
import type { CategoryId } from '../../shared/types/index.js';
import type { CategoryRepository } from '../repositories/index.js';
import { AccessResolutionMode } from '../value-objects/index.js';
```

**Should be:**
```typescript
import type { CategoryId } from '@shared/types/index.js';
import type { CategoryRepository } from '@domain/repositories/index.js';
import { AccessResolutionMode } from '@domain/value-objects/index.js';
```

**Impact:** ~60 imports across domain entities, services, value objects, and events would become cleaner. Intra-domain imports (e.g., `../repositories/`) are acceptable as-is since they're only 1 level deep, but cross-layer imports to `@shared` should use aliases.

---

### Application Layer — Grade: 30/100

**Current pattern:**
```typescript
// src/application/services/category-service.ts
import type { CategoryRepository }  from '../../domain/repositories/index.js';
import type { Category }             from '../../domain/entities/index.js';
import type { CategoryId }           from '../../shared/types/index.js';
import { CategoryNotFoundError }     from '../../shared/errors/index.js';
import type { Logger }               from '../../shared/logger/index.js';
```

**Should be:**
```typescript
import type { CategoryRepository }  from '@domain/repositories/index.js';
import type { Category }             from '@domain/entities/index.js';
import type { CategoryId }           from '@shared/types/index.js';
import { CategoryNotFoundError }     from '@shared/errors/index.js';
import type { Logger }               from '@shared/logger/index.js';
```

**Impact:** ~120+ imports across all application services. This layer is the heaviest consumer of cross-layer imports and benefits the most from aliases.

---

### Infrastructure Layer — Grade: 20/100

**Current pattern (worst offenders):**
```typescript
// src/infrastructure/persistence/repositories/postgres-child-email-repository.ts
import type { ChildEmailRepository } from '../../../domain/repositories/index.js';
import type { ChildEmail }           from '../../../domain/entities/index.js';
import { createChildEmailId }        from '../../../shared/types/index.js';
import { ChildEmailNotFoundError }   from '../../../shared/errors/index.js';
import type { Logger }               from '../../../shared/logger/index.js';
```

**Should be:**
```typescript
import type { ChildEmailRepository } from '@domain/repositories/index.js';
import type { ChildEmail }           from '@domain/entities/index.js';
import { createChildEmailId }        from '@shared/types/index.js';
import { ChildEmailNotFoundError }   from '@shared/errors/index.js';
import type { Logger }               from '@shared/logger/index.js';
```

**Impact:** ~80+ imports. Infrastructure at depth 4 has the ugliest relative paths (`../../../`). Aliases eliminate all 3-level-deep imports entirely.

---

### API Layer — Grade: 35/100

**Current pattern:**
```typescript
// src/api/server.ts
import type { AppConfig }          from '../config/app-config.js';
import type { Logger }             from '../shared/logger/index.js';
import type { CategoryService }    from '../application/services/index.js';
import type { ImapAccountRepository } from '../domain/repositories/index.js';
```

**Should be:**
```typescript
import type { AppConfig }          from '@config/app-config.js';
import type { Logger }             from '@shared/logger/index.js';
import type { CategoryService }    from '@application/services/index.js';
import type { ImapAccountRepository } from '@domain/repositories/index.js';
```

**Impact:** ~50+ imports. API layer is only 1-2 levels deep so the pain is lower, but aliases still improve clarity of architectural boundaries.

---

### Config Layer — Grade: 50/100

**Current pattern:**
```typescript
// src/config/app-config.ts
import { ConfigurationError } from '../shared/errors/index.js';
```

**Should be:**
```typescript
import { ConfigurationError } from '@shared/errors/index.js';
```

**Impact:** Minimal — config has few cross-layer imports. Relative paths here are only 1 level deep.

---

### Shared Layer — Grade: 60/100

Shared modules mostly import from siblings (`./`) or same-level files. Very few cross-layer imports. Aliases have the least impact here.

---

## 4. Barrel File Audit

### Directories WITH barrel files (22) — Good

| Directory | Status |
|---|---|
| `src/api/` | Has index.ts |
| `src/api/routes/` | Has index.ts |
| `src/application/ports/` | Has index.ts |
| `src/application/services/` | Has index.ts |
| `src/config/` | Has index.ts |
| `src/domain/entities/` | Has index.ts |
| `src/domain/events/` | Has index.ts |
| `src/domain/repositories/` | Has index.ts |
| `src/domain/services/` | Has index.ts |
| `src/domain/value-objects/` | Has index.ts |
| `src/infrastructure/encryption/` | Has index.ts |
| `src/infrastructure/http-client/` | Has index.ts |
| `src/infrastructure/imap/` | Has index.ts |
| `src/infrastructure/metrics/` | Has index.ts |
| `src/infrastructure/persistence/` | Has index.ts |
| `src/infrastructure/persistence/repositories/` | Has index.ts |
| `src/infrastructure/persistence/schema/` | Has index.ts |
| `src/infrastructure/template/` | Has index.ts |
| `src/shared/errors/` | Has index.ts |
| `src/shared/logger/` | Has index.ts |
| `src/shared/result/` | Has index.ts |
| `src/shared/types/` | Has index.ts |

### Directories MISSING barrel files (7) — Needs Attention

| Directory | Impact |
|---|---|
| `src/api/dtos/` | Forces direct file imports in API routes |
| `src/api/middleware/` | Forces direct file imports in server setup |
| `src/api/plugins/` | Forces direct file imports in server setup |
| `src/api/schemas/` | Forces direct file imports in route handlers |
| `src/api/types/` | Forces direct file imports across API layer |
| `src/infrastructure/event-bus/` | Forces direct file imports for event system |

> **Note:** Per BEST_PRACTICES.md Section 4, barrel files should only be used "at package/module boundaries, not for every folder." The missing directories above **are** module boundaries within their respective layers and should have barrel files.

---

## 5. Runtime Resolution Gap

### The Problem

TypeScript `paths` only work at compile time. At runtime (Node.js), relative paths are resolved directly. Since Raven uses `"module": "Node16"` and outputs ESM, the `paths` in `tsconfig.json` are **ignored at runtime** unless a resolver is in place.

### What's Needed

To use aliases in production code, one of the following is required:

| Approach | Package | How It Works |
|---|---|---|
| **Build-time rewrite** | `tsc-alias` | Post-compilation step rewrites alias paths to relative paths in JS output |
| **Runtime resolver** | `tsconfig-paths` | Registers a module resolution hook at startup |
| **Bundler** | `tsup`, `esbuild`, etc. | Resolves aliases during bundling |

**Currently installed: None of these.**

The vitest config has aliases for tests, but production code has no runtime resolution — meaning if you switched imports to aliases today, the compiled code would break.

---

## 6. Recommendations & Migration Plan

### Priority 1 — Install `tsc-alias` (Required Before Migration)

```bash
npm install --save-dev tsc-alias
```

Update the build script in `package.json`:
```json
"build": "tsc && tsc-alias"
```

This rewrites alias imports in the compiled `.js` output to relative paths, so Node.js can resolve them at runtime.

### Priority 2 — Migrate Cross-Layer Imports to Aliases

**Rule:** Use aliases for **cross-layer** imports. Keep relative paths for **intra-module** imports.

| Import Type | Use Alias? | Example |
|---|---|---|
| Domain → Shared | Yes | `@shared/types/index.js` |
| Application → Domain | Yes | `@domain/entities/index.js` |
| Application → Shared | Yes | `@shared/errors/index.js` |
| Infrastructure → Domain | Yes | `@domain/repositories/index.js` |
| Infrastructure → Shared | Yes | `@shared/logger/index.js` |
| Infrastructure → Application | Yes | `@application/ports/index.js` |
| API → Application | Yes | `@application/services/index.js` |
| API → Domain | Yes | `@domain/repositories/index.js` |
| API → Config | Yes | `@config/app-config.js` |
| Within same module (e.g., `../repositories/`) | No | `../repositories/index.js` |
| Sibling file (e.g., `./logger.js`) | No | `./logger.js` |

### Priority 3 — Add Missing Barrel Files

Create `index.ts` for:
- `src/api/dtos/`
- `src/api/middleware/`
- `src/api/plugins/`
- `src/api/schemas/`
- `src/api/types/`
- `src/infrastructure/event-bus/`

### Priority 4 — Add ESLint Rule to Enforce Aliases

Once migrated, add an ESLint rule to prevent relative cross-layer imports from creeping back in:

```json
{
  "rules": {
    "no-restricted-imports": ["error", {
      "patterns": [
        {
          "group": ["../../domain/*", "../../../domain/*"],
          "message": "Use @domain/ alias for cross-layer imports."
        },
        {
          "group": ["../../shared/*", "../../../shared/*"],
          "message": "Use @shared/ alias for cross-layer imports."
        },
        {
          "group": ["../../application/*", "../../../application/*"],
          "message": "Use @application/ alias for cross-layer imports."
        },
        {
          "group": ["../../infrastructure/*", "../../../infrastructure/*"],
          "message": "Use @infrastructure/ alias for cross-layer imports."
        }
      ]
    }]
  }
}
```

---

## 7. Estimated Migration Scope

| Layer | Cross-Layer Imports to Convert | Complexity |
|---|---|---|
| Infrastructure | ~80+ | High (deepest nesting) |
| Application | ~120+ | Medium |
| Domain | ~60 | Low |
| API | ~50+ | Low |
| Config | ~5 | Trivial |
| Shared | ~5 | Trivial |
| **Total** | **~320+** | — |

---

## 8. Score Breakdown

| Criteria | Weight | Score | Notes |
|---|---|---|---|
| Alias configuration exists | 10% | 10/10 | tsconfig + vitest both configured |
| Aliases actually used in code | 30% | 0/30 | Zero usage across entire codebase |
| Runtime resolution in place | 15% | 0/15 | No `tsc-alias`, `tsconfig-paths`, or bundler |
| Barrel file coverage | 15% | 11/15 | 22/28 directories have barrels |
| Import consistency | 15% | 8/15 | Consistent within layers, inconsistent across |
| Cross-layer import clarity | 15% | 3/15 | Relative paths obscure architectural boundaries |
| **Total** | **100%** | **32/100** | — |

---

## TL;DR

The aliases are set up in config but **nobody is using them**. Every import is a relative path, and there's no runtime resolver to make aliases work even if they were used. Fix the build pipeline first (`tsc-alias`), then migrate ~320 imports from relative to aliased, starting with the infrastructure layer where the pain is worst.
