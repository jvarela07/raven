import { vi } from 'vitest';
import { ref, computed, readonly, watch } from 'vue';

// Mock Nuxt auto-imports
vi.stubGlobal('definePageMeta', vi.fn());
vi.stubGlobal('navigateTo', vi.fn());
vi.stubGlobal('useRoute', vi.fn(() => ({ path: '/dashboard', query: {} })));
vi.stubGlobal('useRouter', vi.fn(() => ({ push: vi.fn() })));
vi.stubGlobal(
  'useColorMode',
  vi.fn(() => ({ value: 'light', preference: 'system' })),
);
vi.stubGlobal('useRuntimeConfig', vi.fn(() => ({ public: { apiUrl: '' } })));
vi.stubGlobal('$fetch', vi.fn());
vi.stubGlobal(
  'useCookie',
  vi.fn(() => ({ value: null })),
);
vi.stubGlobal('ref', ref);
vi.stubGlobal('computed', computed);
vi.stubGlobal('readonly', readonly);
vi.stubGlobal('watch', watch);
vi.stubGlobal(
  'defineNuxtRouteMiddleware',
  vi.fn((fn: unknown) => fn),
);
vi.stubGlobal(
  'useAsyncData',
  vi.fn((_key: string) => ({
    data: ref(null),
    status: ref('success'),
    refresh: vi.fn(),
  })),
);
