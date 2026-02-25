# CSS Issues — Raven Admin Dashboard

> Audit of CSS/styling gaps between the current app and the target design (`ui-preview.html`).
> Each issue includes the root cause, affected files, and how to fix it.

---

## RESOLVED: Missing `tailwind.config.ts`

**Root cause of most visual failures.** The project had no `tailwind.config.ts`, meaning ALL CSS variable-based Tailwind utilities (`bg-primary`, `text-muted-foreground`, `bg-sidebar-primary`, `border-border`, etc.) produced **zero CSS output**. The compiled stylesheet was missing ~8KB of critical color rules.

**Fixed by:** Creating `ui/tailwind.config.ts` with full color mappings + installing `tailwindcss-animate` for shadcn component animations.

---

## Issue 1: `darkMode` config is dead code

**File:** `ui/tailwind.config.ts:5`

**Problem:** The config sets `darkMode: ['class']`, but `@nuxtjs/tailwindcss` hardcodes `darkMode: ["selector","[class~=\"dark\"]"]` in its generated PostCSS config, completely overriding the user value. The line in `tailwind.config.ts` has no effect.

**Fix:** Remove `darkMode` from `tailwind.config.ts` (the module handles it), or switch to the module's expected format:

```diff
- darkMode: ['class'],
+ // darkMode handled by @nuxtjs/tailwindcss module
```

**Severity:** Low — no visual impact, just dead code.

---

## Issue 2: Card background color is gray instead of white

**File:** `ui/app/components/ui/card/Card.vue`

**Current:** `bg-card` resolves to `--card: 210 20% 96%` = `#f3f4f6` (light gray)

**Target (ui-preview.html):**
```css
.card { background: var(--bg); } /* #ffffff (white) */
```

**Fix — Option A (change CSS variable):** In `ui/app/assets/css/tailwind.css`, set `--card` to white:
```diff
- --card: 210 20% 96%;
+ --card: 0 0% 100%;
```

**Fix — Option B (change component class):** In `Card.vue`, use `bg-background` instead of `bg-card`:
```diff
- 'rounded-lg border bg-card text-card-foreground shadow-sm'
+ 'rounded-lg border bg-background text-card-foreground shadow-sm'
```

Option A is recommended — it fixes all card instances globally and keeps the component using the semantic `bg-card` token.

**Severity:** Medium — affects every card in the app.

---

## Issue 3: Switch ON state is blue instead of green

**File:** `ui/app/components/ui/switch/Switch.vue`

**Current:** `data-[state=checked]:bg-primary` (blue `#2563eb`)

**Target (ui-preview.html):**
```css
.toggle-switch.on { background: var(--success); } /* green #16a34a */
```

**Fix:** Change the checked state color:
```diff
- data-[state=checked]:bg-primary data-[state=unchecked]:bg-input
+ data-[state=checked]:bg-success data-[state=unchecked]:bg-input
```

`bg-success` is already mapped in `tailwind.config.ts` to `hsl(var(--success))` = `#16a34a`.

**Severity:** Medium — every toggle in the app shows the wrong color.

---

## Issue 4: Badge component is missing semantic color variants

**File:** `ui/app/components/ui/badge/index.ts`

**Current variants:** `default` (solid blue), `secondary` (gray), `destructive` (red), `outline`

**Target (ui-preview.html) badges use light tinted backgrounds:**
```css
.badge-success { background: var(--success-light); color: var(--success); }  /* #dcfce7, #16a34a */
.badge-warning { background: var(--warning-light); color: var(--warning); }  /* #fef3c7, #d97706 */
.badge-danger  { background: var(--danger-light);  color: var(--danger);  }  /* #fee2e2, #dc2626 */
.badge-primary { background: var(--primary-light); color: var(--primary); }  /* #dbeafe, #2563eb */
.badge-muted   { background: var(--card);          color: var(--muted);   }  /* #f3f4f6, #6b7280 */
```

**Fix — Step 1:** Add light color CSS variables to `ui/app/assets/css/tailwind.css`:
```css
:root {
  /* ... existing vars ... */
  --primary-light: 214 95% 93%;     /* #dbeafe */
  --success-light: 142 77% 93%;     /* #dcfce7 */
  --warning-light: 48 96% 89%;      /* #fef3c7 */
  --danger-light: 0 93% 94%;        /* #fee2e2 */
}
```

**Fix — Step 2:** Map them in `ui/tailwind.config.ts`:
```ts
colors: {
  // ... existing colors ...
  success: {
    DEFAULT: 'hsl(var(--success))',
    light: 'hsl(var(--success-light))',
  },
  warning: {
    DEFAULT: 'hsl(var(--warning))',
    light: 'hsl(var(--warning-light))',
  },
  // Also add primary-light and danger-light:
  primary: {
    DEFAULT: 'hsl(var(--primary))',
    foreground: 'hsl(var(--primary-foreground))',
    light: 'hsl(var(--primary-light))',
  },
  destructive: {
    DEFAULT: 'hsl(var(--destructive))',
    foreground: 'hsl(var(--destructive-foreground))',
    light: 'hsl(var(--danger-light))',
  },
}
```

**Fix — Step 3:** Add badge variants to `ui/app/components/ui/badge/index.ts`:
```ts
variant: {
  default:     "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
  secondary:   "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
  destructive: "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
  outline:     "text-foreground",
  // New semantic variants matching ui-preview.html:
  success:     "border-transparent bg-success-light text-success",
  warning:     "border-transparent bg-warning-light text-warning",
  danger:      "border-transparent bg-destructive-light text-destructive",
  primary:     "border-transparent bg-primary-light text-primary",
  muted:       "border-transparent bg-muted text-muted-foreground",
}
```

**Severity:** Medium — status badges throughout the app need these variants.

---

## Issue 5: Table header missing background color

**File:** `ui/app/components/ui/table/TableHead.vue`

**Current:** No background color on `<th>` elements.

**Target (ui-preview.html):**
```css
.data-table thead th {
  background: var(--surface);       /* #f9fafb */
  font-size: 0.68rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
```

**Fix:** The TableHeader.vue (wrapper around `<thead>`) should apply the background:
```diff
// ui/app/components/ui/table/TableHeader.vue
- <thead :class="cn('[&_tr]:border-b', props.class)">
+ <thead :class="cn('[&_tr]:border-b bg-secondary', props.class)">
```

`bg-secondary` maps to `--secondary: 210 40% 96%` = `#f9fafb`, matching the preview's `var(--surface)`.

**Severity:** Low — cosmetic difference in table headers.

---

## Issue 6: Filter chips component does not exist

**Target (ui-preview.html):**
```css
.filter-chip { border-radius: 999px; border: 1px solid var(--border); color: var(--muted); }
.filter-chip.active { background: var(--primary-light); color: var(--primary); border-color: var(--primary); }
```

The IMAP Accounts page in the preview has "All / Connected / Error" filter chips. This component is not implemented.

**Fix:** Create `ui/app/components/shared/FilterChip.vue` or use inline button groups with the `outline` variant + active state styling. This is a feature gap, not a CSS config issue — implementation deferred.

**Severity:** Low — feature gap, not a styling bug.

---

## Issue 7: Missing `--primary-light` CSS variables (dependency for issues 4 & 6)

**File:** `ui/app/assets/css/tailwind.css`

The ui-preview.html defines `--primary-light`, `--success-light`, `--warning-light`, and `--danger-light` but the app's CSS does not.

**Fix:** Add to both `:root` and `.dark` blocks:
```css
:root {
  --primary-light: 214 95% 93%;     /* #dbeafe */
  --success-light: 142 77% 93%;     /* #dcfce7 */
  --warning-light: 48 96% 89%;      /* #fef3c7 */
  --danger-light: 0 93% 94%;        /* #fee2e2 */
}

.dark {
  --primary-light: 217 91% 20%;
  --success-light: 142 76% 15%;
  --warning-light: 32 95% 18%;
  --danger-light: 0 63% 18%;
}
```

**Severity:** Medium — blocks badge variant fixes.

---

## Summary

| #  | Issue                            | Severity | Files Affected                              |
|----|----------------------------------|----------|---------------------------------------------|
| 1  | `darkMode` dead code             | Low      | `tailwind.config.ts`                        |
| 2  | Card bg gray instead of white    | Medium   | `assets/css/tailwind.css` or `Card.vue`     |
| 3  | Switch ON state blue not green   | Medium   | `components/ui/switch/Switch.vue`           |
| 4  | Badge missing semantic variants  | Medium   | `components/ui/badge/index.ts`              |
| 5  | Table header no background       | Low      | `components/ui/table/TableHeader.vue`       |
| 6  | Filter chips not implemented     | Low      | New component needed                        |
| 7  | Missing light color CSS vars     | Medium   | `assets/css/tailwind.css`, `tailwind.config.ts` |

## Recommended Fix Order

1. **Issue 7** (add CSS variables) — unblocks issues 4 and 6
2. **Issue 2** (card background) — one-line CSS variable change, global impact
3. **Issue 3** (switch color) — one-line class change
4. **Issue 4** (badge variants) — depends on issue 7
5. **Issue 5** (table header) — one-line class addition
6. **Issue 1** (dead code) — cleanup
7. **Issue 6** (filter chips) — new component, lowest priority
