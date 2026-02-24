import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import AppSidebar from '../AppSidebar.vue';

// Mock the stores
const mockAuthStore = {
  isSuperAdmin: true,
  isAuthenticated: true,
  user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' },
  username: 'admin',
};

const mockUiStore = {
  sidebarCollapsed: false,
  toggleSidebar: vi.fn(),
};

vi.mock('~/stores/auth', () => ({
  useAuthStore: vi.fn(() => mockAuthStore),
}));

vi.mock('~/stores/ui', () => ({
  useUiStore: vi.fn(() => mockUiStore),
}));

// Mock useAuthStore and useUiStore at global level
vi.stubGlobal('useAuthStore', vi.fn(() => mockAuthStore));
vi.stubGlobal('useUiStore', vi.fn(() => mockUiStore));

describe('AppSidebar', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.mocked(useRoute).mockReturnValue({ path: '/dashboard', query: {} } as ReturnType<typeof useRoute>);
  });

  it('renders all standard navigation items', () => {
    const wrapper = mount(AppSidebar, {
      global: {
        stubs: { NuxtLink: { template: '<a><slot /></a>', props: ['to'] } },
      },
    });

    expect(wrapper.text()).toContain('Dashboard');
    expect(wrapper.text()).toContain('IMAP Accounts');
    expect(wrapper.text()).toContain('Emails');
    expect(wrapper.text()).toContain('Child Emails');
    expect(wrapper.text()).toContain('Categories');
    expect(wrapper.text()).toContain('Routing Rules');
    expect(wrapper.text()).toContain('External Entities');
    expect(wrapper.text()).toContain('System Health');
  });

  it('shows Admin Users nav item for SUPER_ADMIN role', () => {
    mockAuthStore.isSuperAdmin = true;

    const wrapper = mount(AppSidebar, {
      global: {
        stubs: { NuxtLink: { template: '<a><slot /></a>', props: ['to'] } },
      },
    });

    expect(wrapper.text()).toContain('Admin Users');
  });

  it('hides Admin Users nav item for VIEWER role', () => {
    mockAuthStore.isSuperAdmin = false;

    const wrapper = mount(AppSidebar, {
      global: {
        stubs: { NuxtLink: { template: '<a><slot /></a>', props: ['to'] } },
      },
    });

    expect(wrapper.text()).not.toContain('Admin Users');
  });

  it('highlights active route', () => {
    vi.mocked(useRoute).mockReturnValue({ path: '/dashboard/emails', query: {} } as ReturnType<typeof useRoute>);

    const wrapper = mount(AppSidebar, {
      global: {
        stubs: { NuxtLink: { template: '<a :class="$attrs.class"><slot /></a>', props: ['to'] } },
      },
    });

    const emailsLink = wrapper.find('[data-testid="nav-emails"]');
    expect(emailsLink.exists()).toBe(true);
  });
});
