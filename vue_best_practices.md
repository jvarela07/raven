# Vue 3 + TypeScript Best Practices — Raven Admin Dashboard

> Standards and patterns for the Nuxt 4 admin UI (`ui/` directory).
> All code must follow these conventions for consistency and maintainability.

---

## 1. Project Structure

```
ui/
├── app.vue                          # Root component
├── nuxt.config.ts                   # Nuxt configuration
├── pages/                           # File-based routing
│   ├── login.vue
│   └── dashboard/
│       ├── index.vue                # Overview dashboard
│       ├── imap-accounts/
│       │   ├── index.vue            # List view
│       │   ├── [id].vue             # Detail view
│       │   └── new.vue              # Create form
│       └── ...
├── components/
│   ├── ui/                          # shadcn-vue primitives (Button, Input, Dialog, etc.)
│   ├── layout/                      # Sidebar, TopBar, Breadcrumbs
│   ├── shared/                      # DataTable, StatusBadge, EmptyState, ConfirmDialog
│   └── features/                    # Feature-specific composites
│       ├── imap-accounts/           # ImapAccountForm, ImapAccountCard
│       ├── emails/                  # EmailSearchBar, EmailDetail
│       └── ...
├── composables/                     # Reusable logic (useApi, useAuth, usePagination)
├── stores/                          # Pinia stores (auth, ui preferences)
├── middleware/                      # Route guards (auth.ts)
├── layouts/                         # default.vue, auth.vue (login-only layout)
├── types/                           # Shared TypeScript types and interfaces
├── utils/                           # Pure utility functions (formatDate, truncate)
├── schemas/                         # Zod validation schemas (shared with backend where possible)
└── assets/                          # Static assets, global CSS
```

**Rules:**
- One component per file, named to match its purpose
- Feature components live under `components/features/<domain>/`
- Shared/reusable components live under `components/shared/`
- Pages are thin — they compose feature components and connect them to data via composables
- No business logic in pages or components — delegate to composables and stores

---

## 2. Component Conventions

### Use `<script setup lang="ts">` exclusively

```vue
<!-- Good -->
<script setup lang="ts">
import { ref, computed } from 'vue'
import type { ImapAccount } from '~/types'

const props = defineProps<{
  account: ImapAccount
  loading?: boolean
}>()

const emit = defineEmits<{
  delete: [id: string]
  test: [id: string]
}>()

const isExpanded = ref(false)
const displayHost = computed(() => `${props.account.host}:${props.account.port}`)
</script>
```

```vue
<!-- Bad — Options API -->
<script lang="ts">
export default defineComponent({
  props: { ... },
  data() { return { ... } },
  methods: { ... },
})
</script>
```

### Props and emits are always typed

```typescript
// Good — type-safe props with defaults
const props = withDefaults(defineProps<{
  title: string
  variant?: 'default' | 'danger' | 'success'
  disabled?: boolean
}>(), {
  variant: 'default',
  disabled: false,
})

// Good — typed emits with payload types
const emit = defineEmits<{
  submit: [data: FormData]
  cancel: []
  'update:modelValue': [value: string]
}>()

// Bad — runtime prop declarations
const props = defineProps({
  title: { type: String, required: true },
  variant: { type: String, default: 'default' },
})
```

### Component naming

- **PascalCase** for component files and usage: `ImapAccountCard.vue`, `<ImapAccountCard />`
- **Multi-word names** always — never `Table.vue`, use `DataTable.vue`
- **Feature prefix** for domain components: `ImapAccountForm`, `EmailSearchBar`, `RoutingRuleCard`
- **No abbreviations**: `StatusBadge` not `StatBdg`

### Template rules

```vue
<template>
  <!-- Good — short props inline -->
  <Button variant="danger" :disabled="loading" @click="handleDelete">
    Delete
  </Button>

  <!-- Good — many props or long values use multi-line -->
  <DataTable
    :columns="columns"
    :data="accounts"
    :loading="isLoading"
    :sort-by="sortField"
    :sort-order="sortOrder"
    @sort="handleSort"
    @row-click="navigateToDetail"
  />

  <!-- Bad — complex logic in template -->
  <span>{{ items.filter(i => i.active).map(i => i.name).join(', ') }}</span>

  <!-- Good — use a computed -->
  <span>{{ activeItemNames }}</span>
</template>
```

**Template rules:**
- No complex expressions — extract to `computed` or methods
- Use `v-if` for content that toggles rarely (avoids rendering cost); use `v-show` for content that toggles frequently (avoids mount/unmount cost)
- Always use `:key` on `v-for` with a stable unique identifier (never index)
- Limit template to presentational logic only — no API calls, no side effects

---

## 3. TypeScript Standards

### Strict mode, no shortcuts

```jsonc
// tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": false  // too strict for Vue props
  }
}
```

### Use `type` imports for types, `interface` for object shapes

```typescript
// Good — type import (tree-shaken, no runtime cost)
import type { ImapAccount, Category } from '~/types'

// Good — interface for object shapes (extendable, better error messages)
interface ImapAccountFormData {
  host: string
  port: number
  username: string
  password: string
  useTls: boolean
  pollingStrategy: 'INTERVAL' | 'IDLE'
  pollingIntervalSeconds?: number
}

// Good — type for unions, intersections, mapped types
type ConnectionState = 'CONNECTED' | 'DISCONNECTED' | 'ERROR'
type FormMode = 'create' | 'edit'
```

### No `any`, no `as` casts unless unavoidable

```typescript
// Bad
const data = response as any
const account = data as ImapAccount

// Good — type narrowing
function isImapAccount(value: unknown): value is ImapAccount {
  return typeof value === 'object' && value !== null && 'host' in value
}

// Good — Zod parsing at boundaries
const account = imapAccountSchema.parse(response.data)

// Acceptable — third-party library without types
const result = externalLib.process() as unknown as ExpectedType // document why
```

### Type shared API responses

```typescript
// types/api.ts
interface ApiResponse<T> {
  data: T
}

interface ApiListResponse<T> {
  data: T[]
  meta: {
    limit: number
    offset: number
    total?: number
  }
}

interface ApiError {
  error: {
    code: string
    message: string
    details?: Array<{ field: string; message: string }>
  }
}

// types/imap-account.ts — mirrors backend DTO, not domain entity
interface ImapAccountDto {
  id: string
  host: string
  port: number
  username: string
  useTls: boolean
  pollingStrategy: 'INTERVAL' | 'IDLE'
  pollingIntervalSeconds: number
  fetchStrategy: 'UNSEEN' | 'ALL'
  connectionState: 'CONNECTED' | 'DISCONNECTED' | 'ERROR'
  lastSuccessfulPoll: string | null  // ISO 8601
  consecutiveErrors: number
  retentionTtlDays: number | null
  createdAt: string
  updatedAt: string
}
```

### Enums — use const objects, not TypeScript enums

```typescript
// Bad — TS enums generate runtime code, have quirks
enum AdminRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
  VIEWER = 'VIEWER',
}

// Good — const object + type extraction
const AdminRole = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  VIEWER: 'VIEWER',
} as const

type AdminRole = (typeof AdminRole)[keyof typeof AdminRole]
```

### Utility types — use built-in TypeScript utilities

```typescript
// Use Partial, Required, Pick, Omit, Record
type ImapAccountFormUpdate = Partial<Pick<ImapAccountDto, 'host' | 'port' | 'username' | 'useTls'>>

// Use Readonly for data that should not be mutated
type ReadonlyAccount = Readonly<ImapAccountDto>
```

---

## 4. Composables

### Naming and structure

- Always prefix with `use`: `useAuth`, `useImapAccounts`, `usePagination`
- One composable per file in `composables/`
- Return an object with named properties (not a tuple)
- Clearly separate reactive state, computed properties, and methods

```typescript
// composables/useImapAccounts.ts

import type { ImapAccountDto } from '~/types'

export function useImapAccounts() {
  const accounts = ref<ImapAccountDto[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  const activeAccounts = computed(() =>
    accounts.value.filter(a => a.connectionState === 'CONNECTED')
  )

  async function fetchAccounts() {
    loading.value = true
    error.value = null
    try {
      const { data } = await useApi<ImapAccountDto[]>('/api/imap-accounts')
      accounts.value = data
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to fetch accounts'
    } finally {
      loading.value = false
    }
  }

  async function deleteAccount(id: string) {
    await useApi(`/api/imap-accounts/${id}`, { method: 'DELETE' })
    accounts.value = accounts.value.filter(a => a.id !== id)
  }

  return {
    // State
    accounts: readonly(accounts),
    loading: readonly(loading),
    error: readonly(error),

    // Computed
    activeAccounts,

    // Methods
    fetchAccounts,
    deleteAccount,
  }
}
```

### Rules

- **Expose state as `readonly()`** — prevent consumers from mutating composable internals
- **Handle data-fetching errors inside the composable** — set an `error` ref for display; let mutation errors propagate for caller-specific feedback (toast)
- **Composables can use other composables** — but avoid deep nesting (max 2 levels)
- **Never use composables conditionally** — they must be called at the top level of `<script setup>` or another composable
- **Do not mix concerns** — `useAuth` handles auth, not toast notifications

### The API composable — single HTTP abstraction

```typescript
// composables/useApi.ts

interface UseApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  headers?: HeadersInit
  params?: Record<string, string | number | boolean | undefined>
}

export async function useApi<T>(
  path: string,
  options: UseApiOptions = {},
): Promise<T> {
  const config = useRuntimeConfig()
  const auth = useAuthStore()

  const response = await $fetch<ApiResponse<T>>(path, {
    ...options,
    baseURL: config.public.apiUrl,
    credentials: 'include',
    onResponseError({ response }) {
      if (response.status === 401) {
        auth.clearSession()
        navigateTo('/login')
      }
    },
  })

  return response.data
}
```

**Rules:**
- **Imperative calls** (mutations, event handlers) go through `useApi` directly
- **Page-level data loading** uses `useAsyncData` wrapping `useApi` for SSR compatibility
- 401 handling is centralized in `useApi` — automatic session clear and redirect to login
- Other HTTP errors (403, 422, 500) propagate to the caller for context-specific handling (toast, inline error)
- `credentials: 'include'` and `baseURL` are configured once, not per-call

---

## 5. State Management (Pinia)

### When to use Pinia vs. composables

| Use Case | Tool | Why |
|---|---|---|
| Auth state (user, role, session) | **Pinia store** | Persists across navigations, global singleton, devtools integration |
| UI preferences (sidebar collapsed, dark mode) | **Pinia store** | Persisted, shared across components |
| Page-level data (account list, email search results) | **Composable** | Scoped to page lifecycle, fetched per navigation |
| Form state (create/edit form fields) | **Local refs** | Scoped to component, no sharing needed |

### Store structure

```typescript
// stores/auth.ts

import { defineStore } from 'pinia'

interface AuthUser {
  id: string
  username: string
  role: 'SUPER_ADMIN' | 'VIEWER'
}

export const useAuthStore = defineStore('auth', () => {
  // State
  const user = ref<AuthUser | null>(null)

  // Getters
  const isAuthenticated = computed(() => user.value !== null)
  const isSuperAdmin = computed(() => user.value?.role === 'SUPER_ADMIN')
  const username = computed(() => user.value?.username ?? '')

  // Actions
  // $fetch used directly here to avoid circular dependency (useApi depends on useAuthStore)
  async function login(credentials: { username: string; password: string }) {
    const response = await $fetch<ApiResponse<{ user: AuthUser }>>('/api/auth/login', {
      method: 'POST',
      body: credentials,
      credentials: 'include',
    })
    user.value = response.data.user
  }

  async function logout() {
    await $fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
    user.value = null
    navigateTo('/login')
  }

  async function fetchMe() {
    try {
      const response = await $fetch<ApiResponse<{ user: AuthUser }>>('/api/auth/me', {
        credentials: 'include',
      })
      user.value = response.data.user
    } catch {
      user.value = null
    }
  }

  function clearSession() {
    user.value = null
  }

  return {
    user: readonly(user),
    isAuthenticated,
    isSuperAdmin,
    username,
    login,
    logout,
    fetchMe,
    clearSession,
  }
})
```

### Rules

- Use **setup store syntax** (function form) exclusively — consistent with Composition API
- **Return `readonly()` refs** for state — mutations only through actions
- **No direct API calls from components** — go through store actions or composables
- **Keep stores small** — one domain per store (auth, ui, not "everything")
- **No store-to-store circular dependencies** — if store A needs store B, inject via composable

---

## 6. Form Handling & Validation

### Use Zod + VeeValidate

```vue
<script setup lang="ts">
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { z } from 'zod'
import type { ImapAccountFormData } from '~/types'

const props = defineProps<{
  initialValues?: Partial<ImapAccountFormData>
  mode: 'create' | 'edit'
  onSubmit: (values: ImapAccountFormData) => Promise<void>
}>()

const schema = toTypedSchema(
  z.object({
    host: z.string().min(1, 'Host is required').max(255),
    port: z.coerce.number().int().min(1).max(65535),
    username: z.string().min(1, 'Username is required').max(255),
    password: z.string().min(1, 'Password is required').max(1024),
    useTls: z.boolean().default(true),
    pollingStrategy: z.enum(['INTERVAL', 'IDLE']),
    pollingIntervalSeconds: z.coerce.number().int().min(30).max(600).optional(),
  })
)

const { handleSubmit, errors, isSubmitting, defineField } = useForm({
  validationSchema: schema,
  initialValues: props.initialValues ?? {
    port: 993,
    useTls: true,
    pollingStrategy: 'INTERVAL' as const,
    pollingIntervalSeconds: 300,
  },
})

const [host, hostAttrs] = defineField('host')

const onSubmit = handleSubmit(async (values) => {
  await props.onSubmit(values)
})
</script>

<template>
  <form @submit.prevent="onSubmit">
    <FormField name="host" label="IMAP Host" :error="errors.host">
      <Input v-model="host" v-bind="hostAttrs" placeholder="imap.example.com" />
    </FormField>

    <!-- More fields... -->

    <Button type="submit" :loading="isSubmitting">
      {{ props.mode === 'create' ? 'Create Account' : 'Save Changes' }}
    </Button>
  </form>
</template>
```

### Rules

- **Zod schemas are the single source of truth** for validation — share with backend where possible
- **Inline error messages** shown per field, not in a summary block
- **Disable submit while submitting** — prevent double-submit
- **Reset form state** after successful submission
- **Show loading state** on submit button
- **Never trust client-side validation alone** — backend validates independently

---

## 7. Error Handling

### Layered error handling

```
Layer 1: useApi composable      — catches 401/403 globally, redirects or toasts
Layer 2: Feature composable      — catches domain errors, sets error ref
Layer 3: Component               — displays error state from composable
Layer 4: NuxtErrorBoundary       — catches uncaught rendering errors
```

### Error display patterns

```vue
<!-- Page-level error -->
<template>
  <div v-if="error">
    <ErrorState :message="error" @retry="fetchAccounts" />
  </div>
  <div v-else-if="loading">
    <Skeleton />
  </div>
  <div v-else>
    <!-- Content -->
  </div>
</template>

<!-- Form-level error (toast) -->
<script setup lang="ts">
const toast = useToast()

const onSubmit = handleSubmit(async (values) => {
  try {
    await createAccount(values)
    toast.success('Account created successfully')
    navigateTo('/dashboard/imap-accounts')
  } catch (e) {
    toast.error(e instanceof Error ? e.message : 'Failed to create account')
  }
})
</script>
```

### Rules

- **Never swallow errors silently** — always log or display
- **Use toast for mutation feedback** (create/update/delete success or failure)
- **Use inline error state for data loading failures** with a retry button
- **Wrap pages in `<NuxtErrorBoundary>`** to catch unexpected render errors
- **Never show raw error messages to users** in production — map error codes to user-friendly text

---

## 8. Routing & Navigation

### Route guards

```typescript
// middleware/auth.ts

export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuthStore()

  // Skip auth check for login page
  if (to.path === '/login') {
    if (auth.isAuthenticated) return navigateTo('/dashboard')
    return
  }

  // Check session on server-side render or if no cached user
  if (!auth.isAuthenticated) {
    await auth.fetchMe()
    if (!auth.isAuthenticated) {
      return navigateTo('/login')
    }
  }
})
```

### Role-based route protection

```typescript
// middleware/super-admin.ts

export default defineNuxtRouteMiddleware(() => {
  const auth = useAuthStore()
  if (!auth.isSuperAdmin) {
    return navigateTo('/dashboard')
  }
})
```

```vue
<!-- pages/dashboard/admin-users/index.vue -->
<script setup lang="ts">
definePageMeta({
  middleware: ['auth', 'super-admin'],
})
</script>
```

### Rules

- **All `/dashboard/**` routes** use the `auth` middleware
- **Admin-only routes** (`/dashboard/admin-users`) stack the `super-admin` middleware
- **URL query params for filter state** — use `useRoute().query` and `navigateTo` with query updates
- **Preserve filter state on back navigation** — query params survive browser back/forward
- **Use `<NuxtLink>`** for all internal navigation — never `<a href>`

---

## 9. Role-Based UI Controls

### Hide vs. disable

```vue
<script setup lang="ts">
const auth = useAuthStore()
</script>

<template>
  <!-- Hide entirely for viewers — they don't need to know the control exists -->
  <Button v-if="auth.isSuperAdmin" variant="danger" @click="handleDelete">
    Delete Account
  </Button>

  <!-- Disable with tooltip for features they can see but not use -->
  <Button
    :disabled="!auth.isSuperAdmin"
    :title="auth.isSuperAdmin ? undefined : 'Requires admin permissions'"
    @click="handleEdit"
  >
    Edit
  </Button>
</template>
```

### Rules

- **Destructive actions** (delete, regenerate key) — hide for viewers entirely
- **Edit actions** — hide or disable based on context (disable if they need to see it exists)
- **Navigation items** to admin-only pages — hide for viewers
- **Role checks are UI hints only** — backend enforces authorization; a hidden button is not security
- **Create a `<RequireRole>` wrapper** for repeated role checks:

```vue
<!-- components/shared/RequireRole.vue -->
<script setup lang="ts">
import type { AdminRole } from '~/types'

const props = defineProps<{
  role: AdminRole
  mode?: 'hide' | 'disable'
}>()

const auth = useAuthStore()
const hasRole = computed(() => {
  const hierarchy: Record<string, number> = { SUPER_ADMIN: 100, VIEWER: 10 }
  return (hierarchy[auth.user?.role ?? ''] ?? 0) >= (hierarchy[props.role] ?? 0)
})
</script>

<template>
  <slot v-if="mode === 'disable'" :disabled="!hasRole" :has-role="hasRole" />
  <slot v-else-if="hasRole" :disabled="false" :has-role="true" />
</template>
```

---

## 10. Performance

### Data fetching

```typescript
// Good — SSR-aware data loading via useAsyncData wrapping useApi
const { data: accounts, pending, refresh } = await useAsyncData(
  'imap-accounts',
  () => useApi<ImapAccountDto[]>('/api/imap-accounts'),
)

// Good — auto-refresh on query param change
const route = useRoute()
const { data: emails } = await useAsyncData(
  'email-search',
  () => useApi<EmailDto[]>('/api/emails', { params: route.query }),
  { watch: [() => route.query] },
)
```

### Rules

- **Use `useAsyncData` wrapping `useApi`** for SSR-compatible page data fetching — deduplicates requests and centralizes auth handling
- **Use `useApi` directly** in event handlers (onClick, onSubmit) — not for page data loading
- **Debounce search inputs** — 300ms minimum before triggering API calls
- **Paginate large lists** — never fetch unbounded data
- **Use `<Suspense>` boundaries** to show loading states while async components resolve
- **Lazy-load heavy components** — `defineAsyncComponent()` for code editors (Monaco/CodeMirror)
- **No watchers with API calls unless debounced** — avoid request floods on rapid state changes

### Computed over methods for derived data

```typescript
// Good — cached, only recalculates when dependencies change
const activeCount = computed(() => accounts.value.filter(a => a.connectionState === 'CONNECTED').length)

// Bad — recalculates on every render
function getActiveCount() {
  return accounts.value.filter(a => a.connectionState === 'CONNECTED').length
}
```

---

## 11. Testing

### Component tests (Vitest + Vue Test Utils)

```typescript
import { mount } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import StatusBadge from '~/components/shared/StatusBadge.vue'

describe('StatusBadge', () => {
  it('renders connected state with correct color', () => {
    const wrapper = mount(StatusBadge, {
      props: { status: 'CONNECTED', label: 'Connected' },
    })

    expect(wrapper.text()).toBe('Connected')
    expect(wrapper.classes()).toContain('bg-green-100')
  })

  it('emits click event', async () => {
    const wrapper = mount(StatusBadge, {
      props: { status: 'ERROR', label: 'Error', clickable: true },
    })

    await wrapper.trigger('click')
    expect(wrapper.emitted('click')).toHaveLength(1)
  })
})
```

### Composable tests

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useImapAccounts } from '~/composables/useImapAccounts'

// Mock the API composable
vi.mock('~/composables/useApi', () => ({
  useApi: vi.fn(),
}))

describe('useImapAccounts', () => {
  it('fetches and stores accounts', async () => {
    const mockAccounts = [{ id: '1', host: 'imap.example.com' }]
    vi.mocked(useApi).mockResolvedValueOnce(mockAccounts)

    const { accounts, fetchAccounts } = useImapAccounts()
    await fetchAccounts()

    expect(accounts.value).toEqual(mockAccounts)
  })

  it('sets error on fetch failure', async () => {
    vi.mocked(useApi).mockRejectedValueOnce(new Error('Network error'))

    const { error, fetchAccounts } = useImapAccounts()
    await fetchAccounts()

    expect(error.value).toBe('Network error')
  })
})
```

### Rules

- **Test behavior, not implementation** — test what the user sees and does, not internal state
- **Mock API calls, not components** — test real component rendering with mocked data
- **Test error states** — every component that fetches data should have an error state test
- **Test role-based visibility** — verify SUPER_ADMIN sees controls that VIEWER does not
- **Use `data-testid` attributes** for test selectors — not CSS classes or DOM structure
- **No snapshot tests** — they break on every style change and provide little value

---

## 12. Security (OWASP-Aligned)

> Organized by [OWASP Top 10 (2021)](https://owasp.org/Top10/) categories where applicable,
> plus Nuxt 4 / Vue 3.5+ specific hardening.

---

### 12.1 Injection (OWASP A03)

**XSS Prevention:**

- [ ] **No `v-html`** — use the `v-dompurify-html` directive instead; never pass unsanitized content to the DOM

```vue
<!-- Bad -->
<div v-html="emailBody" />

<!-- Good — sanitized via vue-dompurify-html plugin -->
<div v-dompurify-html="emailBody" />
```

```typescript
// plugins/dompurify.ts
import VueDOMPurifyHTML from 'vue-dompurify-html'

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(VueDOMPurifyHTML)
})
```

- [ ] **HTML email sandboxed** in `<iframe srcdoc>` with restrictive CSP — no script execution, no external resource loading
- [ ] **Trusted Types policy** — register a default policy that runs innerHTML through DOMPurify; add `require-trusted-types-for 'script'` to CSP

```typescript
// plugins/trusted-types.client.ts
import DOMPurify from 'dompurify'

export default defineNuxtPlugin(() => {
  if (typeof window !== 'undefined' && window.trustedTypes) {
    window.trustedTypes.createPolicy('default', {
      createHTML: (input: string) =>
        DOMPurify.sanitize(input, { RETURN_TRUSTED_TYPE: false }) as string,
      createScript: () => {
        throw new Error('Script creation blocked by Trusted Types policy')
      },
    })
  }
})
```

**Server-Side Injection Prevention:**

- [ ] **Zod validation on all server route inputs** — use H3's built-in validated readers; never trust raw `readBody` / `getQuery`

```typescript
// server/api/imap-accounts.post.ts
import { z } from 'zod'

const createAccountSchema = z.object({
  host: z.string().min(1).max(255),
  port: z.number().int().min(1).max(65535),
  username: z.string().min(1).max(255),
  password: z.string().min(1).max(1024),
  useTls: z.boolean(),
  pollingStrategy: z.enum(['INTERVAL', 'IDLE']),
  pollingIntervalSeconds: z.number().int().min(30).max(600).optional(),
})

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, (raw) => createAccountSchema.parse(raw))
  // body is now typed and validated
})
```

```typescript
// server/api/emails.get.ts — query param validation
const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  search: z.string().max(500).optional(),
})

export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, (raw) => querySchema.parse(raw))
})
```

```typescript
// server/api/imap-accounts/[id].get.ts — route param validation
const paramsSchema = z.object({
  id: z.string().uuid(),
})

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, (raw) => paramsSchema.parse(raw))
})
```

- [ ] **Zod validation on all client form inputs** — defense in depth alongside backend validation

---

### 12.2 Broken Authentication (OWASP A07)

**Cookie Configuration:**

- [ ] **`__Host-` prefix on session cookies** — browser-enforced: must be `Secure`, no `Domain`, `Path=/`

```typescript
// server/utils/session.ts
setCookie(event, '__Host-session', sessionToken, {
  httpOnly: true,       // invisible to JavaScript
  secure: true,         // HTTPS only
  sameSite: 'lax',      // CSRF protection, preserves link navigation
  path: '/',
  maxAge: 60 * 60 * 8,  // 8-hour max for admin sessions
})
```

- [ ] **`SameSite=Lax`** on session cookies — blocks cross-site POST submissions while allowing normal link navigation
- [ ] **Short session TTL (8 hours)** — admin sessions should not persist for days
- [ ] **No `Domain` attribute** — scope cookie to the exact host, not shared across subdomains
- [ ] **No `localStorage` for sensitive data** — use Pinia (memory only) or HttpOnly cookies
- [ ] **`credentials: 'include'`** on all API calls — session cookie sent automatically

**Server Auth Enforcement:**

- [ ] **Server auth middleware on all `/api/**` routes** — reject by default; explicitly whitelist public routes

```typescript
// server/middleware/auth.ts
export default defineEventHandler(async (event) => {
  const path = getRequestURL(event).pathname

  if (path.startsWith('/api/auth/login') || path.startsWith('/api/health')) {
    return
  }

  const session = await getUserSession(event)
  if (!session?.user) {
    throw createError({ statusCode: 401, message: 'Unauthorized' })
  }

  event.context.user = session.user
})
```

- [ ] **Role checks are UI hints** — backend enforces authorization; never rely on hidden buttons for security

---

### 12.3 CSRF Protection (OWASP A01)

- [ ] **CSRF token on all mutating requests** — use `nuxt-csurf` double-submit cookie pattern

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['nuxt-csurf'],
  csurf: {
    https: true,
    cookie: {
      path: '/',
      httpOnly: true,
      sameSite: 'strict',
      secure: true,
    },
    methodsToProtect: ['POST', 'PUT', 'PATCH', 'DELETE'],
    encryptSecret: process.env.NUXT_CSRF_SECRET,
  },
})
```

```typescript
// In event handlers — attach CSRF token
const { csrf } = useCsrf()

await $fetch('/api/imap-accounts', {
  method: 'POST',
  credentials: 'include',
  headers: { 'csrf-token': csrf },
  body: formData,
})
```

---

### 12.4 Security Headers (OWASP A05)

- [ ] **Full `nuxt-security` configuration** — all headers explicitly set, not relying on defaults

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['nuxt-security'],
  security: {
    nonce: true,
    strict: true,

    headers: {
      // Content Security Policy — nonce-based strict CSP
      contentSecurityPolicy: {
        'base-uri': ["'none'"],
        'default-src': ["'none'"],
        'font-src': ["'self'"],
        'form-action': ["'self'"],
        'frame-ancestors': ["'none'"],
        'frame-src': ["'none'"],
        'img-src': ["'self'", 'data:'],
        'object-src': ["'none'"],
        'script-src': ["'strict-dynamic'", "'nonce-{{nonce}}'"],
        'style-src': ["'self'", "'nonce-{{nonce}}'"],
        'connect-src': ["'self'"],
        'upgrade-insecure-requests': true,
        'report-uri': ['/api/__cspreport'],
      },

      // Cross-Origin Isolation
      crossOriginOpenerPolicy: 'same-origin',
      crossOriginEmbedderPolicy: 'credentialless',
      crossOriginResourcePolicy: 'same-origin',

      // Permissions-Policy — deny all device APIs the dashboard does not use
      permissionsPolicy: {
        camera: [],
        'display-capture': [],
        geolocation: [],
        microphone: [],
        usb: [],
        bluetooth: [],
      },

      // Transport Security
      strictTransportSecurity: {
        maxAge: 63072000,
        includeSubdomains: true,
        preload: true,
      },

      // Other
      xContentTypeOptions: 'nosniff',
      xFrameOptions: 'DENY',
      referrerPolicy: 'strict-origin-when-cross-origin',
      xDNSPrefetchControl: 'off',
    },

    // Rate limiting
    rateLimiter: {
      tokensPerInterval: 100,
      interval: 300_000,
      throwError: true,
    },

    // Request size limits
    requestSizeLimiter: {
      maxRequestSizeInBytes: 1_000_000,
      maxUploadFileRequestInBytes: 8_000_000,
      throwError: true,
    },
  },

  // Per-route overrides
  routeRules: {
    '/api/auth/login': {
      security: {
        rateLimiter: { tokensPerInterval: 5, interval: 60_000 },
      },
    },
  },
})
```

| Header | Value | Purpose |
|---|---|---|
| `Content-Security-Policy` | Nonce-based + `strict-dynamic` | Prevents XSS — no `unsafe-inline`, no domain allowlists |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` | Forces HTTPS for 2 years |
| `X-Content-Type-Options` | `nosniff` | Prevents MIME-sniffing responses as HTML |
| `X-Frame-Options` | `DENY` | Clickjacking protection (legacy backup for `frame-ancestors`) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Prevents leaking URL paths to third parties |
| `Permissions-Policy` | Deny unused APIs | Blocks camera, microphone, geolocation, etc. |
| `Cross-Origin-Opener-Policy` | `same-origin` | Protects against Spectre-style side-channel attacks |
| `Cross-Origin-Embedder-Policy` | `credentialless` | Enables cross-origin isolation |

- [ ] **CSP violation reporting** — `report-uri` sends violations to a logging endpoint

```typescript
// server/api/__cspreport.post.ts
export default defineEventHandler(async (event) => {
  const report = await readBody(event)
  console.warn('[CSP Violation]', JSON.stringify(report))
  return { ok: true }
})
```

- [ ] **`Cache-Control: no-store`** on authenticated pages — prevent browser/proxy caching of admin data

```typescript
// server/middleware/cache-control.ts
export default defineEventHandler((event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store, no-cache, must-revalidate, private')
  setResponseHeader(event, 'Pragma', 'no-cache')
})
```

- [ ] **CSP tested with `Report-Only`** before enforcing — catch violations without breaking functionality

---

### 12.5 Secrets & Configuration (OWASP A02)

- [ ] **No secrets in client code** — no API keys, passwords, or tokens in `<script>` or Pinia stores

**Runtime config rules:**

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  runtimeConfig: {
    // PRIVATE — only available server-side (in server/ routes)
    databaseUrl: '',        // overridden by NUXT_DATABASE_URL
    sessionSecret: '',      // overridden by NUXT_SESSION_SECRET
    csrfSecret: '',         // overridden by NUXT_CSRF_SECRET

    // PUBLIC — exposed to client JavaScript, visible in page source
    public: {
      apiUrl: '',           // overridden by NUXT_PUBLIC_API_URL
      appName: 'Raven Admin',
    },
  },
})
```

| Private (`runtimeConfig`) | Public (`runtimeConfig.public`) |
|---|---|
| Database URLs, connection strings | API base URL |
| Session/CSRF/JWT secrets | App name, version |
| Internal API keys | Sentry DSN (public identifier) |
| SMTP credentials | Feature flags (non-sensitive) |

- [ ] **Never pass private config to `useState()`** — `useState` serializes into the SSR HTML payload, exposing it to the browser
- [ ] **Verify by inspecting `__NUXT_DATA__`** in page source — no secrets should appear

---

### 12.6 External Resources (OWASP A08)

- [ ] **SRI hashes on all external scripts and stylesheets**

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  app: {
    head: {
      script: [
        {
          src: 'https://cdn.example.com/analytics.js',
          integrity: 'sha384-oqVuAfXRKap7fdgcCY5uykM6+R9GqQ8K/...',
          crossorigin: 'anonymous',
        },
      ],
    },
  },
})
```

- [ ] **All external links** use `rel="noopener noreferrer"` and `target="_blank"`

**Supply Chain Security:**

- [ ] **Frozen lockfile installs in CI** — `npm ci` or `pnpm install --frozen-lockfile`; never `npm install`
- [ ] **Weekly `npm audit`** in CI with `--audit-level=high` failing the build
- [ ] **`ignore-scripts=true` in `.npmrc`** — disable install-time lifecycle scripts to prevent supply chain attacks

```ini
# .npmrc
ignore-scripts=true
```

```yaml
# .github/workflows/security.yml
name: Security Audit
on:
  push:
    branches: [main]
  schedule:
    - cron: '0 6 * * 1'  # weekly

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm audit --audit-level=high
```

- [ ] **Lockfile-lint validation** — verify packages come from trusted registries with valid integrity hashes

---

### 12.7 Rate Limiting (OWASP A04)

- [ ] **Aggressive rate limits on auth endpoints** — 5 requests per minute on login/password-reset
- [ ] **General rate limiting** — 100 requests per 5 minutes per IP for all routes
- [ ] **Reverse proxy for DDoS protection** — `nuxt-security` rate limiter is in-process only; use nginx/Cloudflare for production-grade protection

---

### 12.8 Nuxt 4 / Vue 3.5+ Specific

- [ ] **Use `useId()` for form element IDs** — SSR-safe; prevents hydration mismatches and DOM clobbering

```typescript
const id = useId()
// <input :id="id" /> <label :for="id" />
```

- [ ] **Verify server code isolation** — confirm no `/server` imports leak into client bundles; inspect `.output/public` after build
- [ ] **Use `useNonce()` for manually injected scripts**

```typescript
const nonce = useNonce()
useHead({
  script: [{ innerHTML: '...', nonce }],
})
```

- [ ] **HTTPS enforced** in production — HTTP redirects to HTTPS, HSTS header set with `preload`

---

### 12.9 Quick Security Checklist

| Category | Rule |
|---|---|
| XSS | `v-dompurify-html` instead of `v-html`; Trusted Types policy; nonce-based strict CSP |
| CSRF | `nuxt-csurf` token on all POST/PUT/PATCH/DELETE |
| Auth | `__Host-` cookie prefix; `SameSite=Lax`; 8-hour TTL; server middleware enforces on all routes |
| Secrets | Private `runtimeConfig` for all secrets; never `useState()` with server-only values |
| Headers | Full `nuxt-security` config; CSP reporting; `Cache-Control: no-store` on authenticated pages |
| Injection | Zod on all server inputs (`readValidatedBody`, `getValidatedQuery`, `getValidatedRouterParams`) |
| Supply chain | `npm ci` in CI; weekly audit; `ignore-scripts=true`; lockfile-lint |
| External | SRI on external scripts; `rel="noopener noreferrer"` on links |

---

## 13. Code Style Quick Reference

| Rule | Do | Don't |
|---|---|---|
| Script | `<script setup lang="ts">` | Options API, `defineComponent()` |
| Props | `defineProps<{ ... }>()` | `defineProps({ type: String })` |
| Emits | `defineEmits<{ ... }>()` | `defineEmits(['click'])` |
| State | `ref()`, `reactive()` for local | `this.data` |
| Derived | `computed()` | Methods for derived data |
| Side effects | `watch()`, `watchEffect()` | Computed with side effects |
| API calls | `useApi()` composable | Direct `$fetch` or `axios` |
| Types | `interface` for shapes, `type` for unions | `any`, untyped objects |
| Enums | `as const` objects | `enum` keyword |
| Naming | `useSomething` composable, `PascalCase` component | `getSomething`, `kebab-case` files for components |
| Iteration | `:key="item.id"` | `:key="index"` |
| Conditionals | `v-if` for conditional render | `v-show` for heavy components |
| Navigation | `<NuxtLink to="...">` | `<a href="...">`, `window.location` |
| Images | `<NuxtImg>` | `<img>` |
