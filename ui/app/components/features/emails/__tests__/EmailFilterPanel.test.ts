import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import EmailFilterPanel from '../EmailFilterPanel.vue';
import type { ChildEmailDto, CategoryDto, EmailSearchFilters } from '~/types/emails';

let mockAuthStore = {
  user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
  isAuthenticated: true,
  isSuperAdmin: true,
  username: 'admin',
};

vi.mock('~/stores/auth', () => ({
  useAuthStore: vi.fn(() => mockAuthStore),
}));
vi.stubGlobal('useAuthStore', vi.fn(() => mockAuthStore));

function createMockChildEmail(overrides: Partial<ChildEmailDto> = {}): ChildEmailDto {
  return {
    id: 'ce-1',
    address: 'user@example.com',
    displayName: 'Test User',
    notes: null,
    imapAccountId: 'acc-1',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function createMockCategory(overrides: Partial<CategoryDto> = {}): CategoryDto {
  return {
    id: 'cat-1',
    name: 'Support',
    description: 'Support emails',
    metadata: {},
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

const defaultProps = {
  filters: {} as EmailSearchFilters,
  childEmails: [] as ChildEmailDto[],
  categories: [] as CategoryDto[],
  isLoadingChildEmails: false,
  isLoadingCategories: false,
};

describe('EmailFilterPanel', () => {
  beforeEach(() => {
    mockAuthStore = {
      user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
      isAuthenticated: true,
      isSuperAdmin: true,
      username: 'admin',
    };
    vi.mocked(useAuthStore as ReturnType<typeof vi.fn>).mockReturnValue(mockAuthStore);
  });

  it('renders keyword search input', () => {
    const wrapper = mount(EmailFilterPanel, {
      props: defaultProps,
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="email-keyword-input"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="email-filter-panel"]').exists()).toBe(true);
  });

  it('emits updated filters after keyword debounce', async () => {
    vi.useFakeTimers();

    const wrapper = mount(EmailFilterPanel, {
      props: defaultProps,
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const keywordInput = wrapper.find('[data-testid="email-keyword-input"]');
    await keywordInput.setValue('test search');

    // Before debounce, no emission
    expect(wrapper.emitted('update:filters')).toBeUndefined();

    // Advance past debounce (300ms)
    vi.advanceTimersByTime(350);
    await wrapper.vm.$nextTick();

    const emitted = wrapper.emitted('update:filters');
    expect(emitted).toBeDefined();
    expect(emitted!.length).toBeGreaterThan(0);

    const lastEmit = emitted![emitted!.length - 1]![0] as EmailSearchFilters;
    expect(lastEmit.keyword).toBe('test search');

    vi.useRealTimers();
  });

  it('renders child email dropdown with options', () => {
    const childEmails = [
      createMockChildEmail({ id: 'ce-1', address: 'user@example.com', displayName: 'User One' }),
      createMockChildEmail({ id: 'ce-2', address: 'admin@example.com', displayName: null }),
    ];

    const wrapper = mount(EmailFilterPanel, {
      props: { ...defaultProps, childEmails },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="email-child-email-select"]').exists()).toBe(true);
  });

  it('renders category dropdown with options', () => {
    const categories = [
      createMockCategory({ id: 'cat-1', name: 'Support' }),
      createMockCategory({ id: 'cat-2', name: 'Sales' }),
    ];

    const wrapper = mount(EmailFilterPanel, {
      props: { ...defaultProps, categories },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="email-category-select"]').exists()).toBe(true);
  });

  it('renders date preset buttons', () => {
    const wrapper = mount(EmailFilterPanel, {
      props: defaultProps,
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="date-preset-TODAY"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="date-preset-LAST_7_DAYS"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="date-preset-LAST_30_DAYS"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="date-preset-CUSTOM"]').exists()).toBe(true);
  });

  it('shows clear button when filters are active and emits empty filters on click', async () => {
    const wrapper = mount(EmailFilterPanel, {
      props: {
        ...defaultProps,
        filters: { keyword: 'test' },
      },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    // Set keyword in the local input to make hasActiveFilters true
    const keywordInput = wrapper.find('[data-testid="email-keyword-input"]');
    await keywordInput.setValue('something');

    const clearBtn = wrapper.find('[data-testid="clear-filters-btn"]');
    expect(clearBtn.exists()).toBe(true);

    await clearBtn.trigger('click');

    const emitted = wrapper.emitted('update:filters');
    expect(emitted).toBeDefined();

    const lastEmit = emitted![emitted!.length - 1]![0] as EmailSearchFilters;
    expect(lastEmit.keyword).toBeUndefined();
    expect(lastEmit.childEmailId).toBeUndefined();
    expect(lastEmit.categoryId).toBeUndefined();
    expect(lastEmit.dateFrom).toBeUndefined();
    expect(lastEmit.dateTo).toBeUndefined();
  });
});
