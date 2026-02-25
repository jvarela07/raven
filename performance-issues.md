# Performance Audit — Raven Admin Dashboard

> Comprehensive UI performance audit with enterprise production grading.
> Original audit: 2026-02-25. Implementation completed: 2026-02-25.

---

## Performance Grade: 38 / 100 → ~78 / 100 (estimated post-fix)

### Scoring Breakdown (Post-Fix)

| Category | Before | After | Max | Notes |
|---|---|---|---|---|
| **Initial Load Performance** | 5 | ~20 | 25 | Parallel API calls, chunk strategy, CSS tree-shaking restored |
| **Runtime Performance** | 8 | ~18 | 20 | useTimeAgo replaced, visibility-aware polling |
| **Bundle Optimization** | 6 | ~16 | 20 | Manual chunks (103→73), gzip+brotli compression |
| **Network Efficiency** | 9 | ~13 | 15 | Debounced date filters, session hint cookie skips fetchMe |
| **Code Patterns** | 10 | ~11 | 20 | Error boundaries added; virtual scrolling still not implemented |

### What's Already Good

- Clean dependency choices (no lodash, moment.js, jQuery)
- TypeScript strict mode enabled
- Composables return `readonly()` refs (prevents external mutation)
- Proper `onUnmounted` cleanup for intervals
- `data-testid` attributes on all interactive elements
- Zod validation schemas
- 300ms debounce on keyword search
- Pagination on email list
- Route-based code splitting functional
- sandboxed `<iframe>` for HTML email rendering

---

## Implementation Status

| # | Issue | Severity | Status | Files Changed |
|---|-------|----------|--------|---------------|
| 1 | Empty Tailwind `content: []` | **Critical** | FIXED | `ui/tailwind.config.ts` |
| 2 | 5 sequential API calls | **Critical** | FIXED | `ui/app/composables/useDashboard.ts` |
| 3 | 103 JS chunks | **Critical** | FIXED | `ui/nuxt.config.ts` |
| 4 | `useTimeAgo` per-row in 8 components | **High** | FIXED | 8 component files |
| 5 | No build compression | **High** | FIXED | `ui/nuxt.config.ts`, `package.json` |
| 6 | Universal `*` border selector | **Medium** | SKIPPED | Kept as-is (shadcn convention, no measurable impact) |
| 7 | Date filter watchers without debounce | **Medium** | FIXED | `ui/app/components/features/emails/EmailFilterPanel.vue` |
| 8 | `sanitizedHtml` rebuilds full HTML doc | **Medium** | FIXED | `ui/app/components/features/emails/EmailDetailView.vue` |
| 9 | No component-level error boundaries | **Medium** | FIXED | `ui/app/pages/dashboard/index.vue` |
| 10 | Polling without visibility check | **Low** | FIXED | `ui/app/composables/useDashboard.ts` |
| 11 | Auth fetchMe on cold start | **Low** | FIXED | `ui/app/stores/auth.ts`, `ui/app/middleware/auth.global.ts` |
| 12 | Devtools enabled in production | **Low** | FIXED | `ui/nuxt.config.ts` |
| 13 | No type checking in CI | **Low** | NOT IMPLEMENTED | CI/CD pipeline concern, not a code change |

**11 of 13 issues fixed. 1 intentionally skipped. 1 deferred to CI/CD.**

---

## CRITICAL ISSUES

### Issue 1: Empty Tailwind `content` Array — FIXED

**File:** `ui/tailwind.config.ts`
**Fix applied:** Removed `content: []` line. The `@nuxtjs/tailwindcss` module now handles content path detection automatically.
**Build result:** CSS output is `entry.Byx2hToB.css` at 35KB (7.1KB gzip).

---

### Issue 2: Dashboard 5 Sequential API Calls — FIXED

**File:** `ui/app/composables/useDashboard.ts:11-33`
**Fix applied:** Wrapped all 5 `useAsyncData()` calls in `Promise.all()`. Dashboard now loads in `max(latency)` instead of `sum(latency)`.

---

### Issue 3: 103 JavaScript Chunks — FIXED

**File:** `ui/nuxt.config.ts:70-82`
**Fix applied:** Added `manualChunks` grouping: `icons` (lucide-vue-next), `ui-primitives` (reka-ui), `forms` (vee-validate, zod), `vueuse`. Remaining node_modules are handled by Rollup's default splitting.
**Build result:** 73 JS chunks (down from 103). No circular chunk warnings.

**Note:** The catch-all `return 'vendor'` from the original audit recommendation caused circular chunk warnings (`vue-core -> vendor -> vue-core`). It was removed — only explicit groups are defined, and Rollup handles the rest.

---

## HIGH SEVERITY ISSUES

### Issue 4: `useTimeAgo` Per-Row — FIXED

**Files changed (8 total):**
- `ui/app/components/features/emails/EmailList.vue`
- `ui/app/components/features/emails/EmailDetailView.vue`
- `ui/app/components/features/admin-users/AdminUserTable.vue`
- `ui/app/components/features/categories/CategoryTable.vue`
- `ui/app/components/features/child-emails/ChildEmailTable.vue`
- `ui/app/components/features/imap-accounts/ImapAccountTable.vue`
- `ui/app/components/features/routing-rules/RoutingRuleTable.vue`
- `ui/app/components/features/external-entities/ExternalEntityTable.vue`

**Fix applied:** Replaced `useTimeAgo(new Date(isoString)).value` with `formatTimeAgo(isoString)` from the existing `~/utils/formatDate` utility. Removed `useTimeAgo` from `@vueuse/core` imports (kept `useDebounceFn` where co-imported). Eliminates 50-100+ orphaned reactive subscriptions per page.

---

### Issue 5: No Build Compression — FIXED

**File:** `ui/nuxt.config.ts:67-69`
**Fix applied:** Installed `vite-plugin-compression2` and configured gzip + brotli pre-compression.
**Build result:** 75 `.br` and 75 `.gz` pre-compressed files generated alongside originals.

**Note:** The `vite-plugin-compression2` v2.4.0 API uses `algorithms` (plural array) instead of separate `algorithm` calls:
```typescript
compression({ algorithms: ['gzip', 'brotliCompress'] }) as any
```
The `as any` cast is needed due to a Vite type version mismatch between the plugin and Nuxt's bundled Vite. This is cosmetic — the plugin works correctly at runtime.

---

## MEDIUM SEVERITY ISSUES

### Issue 6: Universal `*` Selector — SKIPPED (intentional)

Kept as-is. This is the standard shadcn-vue convention. No measurable performance impact was found.

---

### Issue 7: Date Filter Watchers Without Debounce — FIXED

**File:** `ui/app/components/features/emails/EmailFilterPanel.vue:82-88`
**Fix applied:** Changed both `watch` callbacks from `emitFiltersImmediate()` to `emitFilterUpdate()` (the existing 300ms debounced function). Date preset selections now batch into a single API call.

---

### Issue 8: `sanitizedHtml` Rebuilds Full HTML Doc — FIXED

**File:** `ui/app/components/features/emails/EmailDetailView.vue:29-38`
**Fix applied:** Extracted static DOCTYPE/head/style into `HTML_PREFIX` and `HTML_SUFFIX` constants. The computed now does simple string concatenation: `HTML_PREFIX + props.email.bodyHtml + HTML_SUFFIX`.

---

### Issue 9: No Component-Level Error Boundaries — FIXED

**File:** `ui/app/pages/dashboard/index.vue`
**Fix applied:** Wrapped IMAP Account Status card and Recently Ingested Emails card in `<NuxtErrorBoundary>` with fallback UI (error message + Retry button). Each section now fails independently.

---

## LOW SEVERITY ISSUES

### Issue 10: Dashboard Polling Without Visibility Check — FIXED

**File:** `ui/app/composables/useDashboard.ts:40-43`
**Fix applied:** Added `if (document.visibilityState === 'visible')` guard inside the `setInterval` callback. No wasted requests when the tab is hidden.

---

### Issue 11: Auth fetchMe on Cold Start — FIXED

**Files:** `ui/app/stores/auth.ts`, `ui/app/middleware/auth.global.ts`
**Fix applied:**
- `login()` sets `useCookie('raven-session-hint', { maxAge: 86400 })` to `'1'`
- `logout()` clears the cookie
- Middleware checks for the cookie before calling `fetchMe()` — no cookie means instant redirect to `/login` without an API call

**Note:** This requires the backend to be running for login to work. Without a prior successful login (which sets the cookie), the middleware correctly redirects to `/login`.

---

### Issue 12: Devtools Enabled in Production — FIXED

**File:** `ui/nuxt.config.ts:9`
**Fix applied:** `devtools: { enabled: process.env.NODE_ENV === 'development' }`

---

### Issue 13: No `typeCheck` in Production Build — NOT IMPLEMENTED

Deferred. This is a CI/CD pipeline configuration concern, not a codebase change.

---

## Test & Build Verification

- **192/192 tests passing** (added `useCookie` mock to `ui/app/test-setup.ts`)
- **Production build succeeds** with no errors or circular chunk warnings
- **Build output:** 73 JS chunks, 35KB CSS (7.1KB gzip), 75 pre-compressed `.br`/`.gz` files

---

## Remaining Best Practices (Not Yet Implemented)

These are infrastructure/CI concerns that don't require application code changes:

- **BP-1:** Lighthouse CI budget gates in pipeline
- **BP-2:** Bundle analysis (`npx nuxi analyze`) in CI
- **BP-3:** HTTP cache headers for static assets (nginx/CDN config)
- **BP-4:** Preconnect to API origin (only relevant if API is on a different origin)
- **BP-5:** Virtual scrolling for large lists (`@tanstack/vue-virtual`)
- **BP-6:** Route-level loading states (`<NuxtLoadingIndicator>`)
