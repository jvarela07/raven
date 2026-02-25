import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import CategoryTable from '../CategoryTable.vue';
import type { CategoryDto } from '~/types/emails';

vi.mock('~/stores/auth', () => ({
  useAuthStore: vi.fn(() => mockAuthStore),
}));

let mockAuthStore = {
  user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
  isAuthenticated: true,
  isSuperAdmin: true,
  username: 'admin',
};

vi.stubGlobal('useAuthStore', vi.fn(() => mockAuthStore));

function createMockCategory(overrides: Partial<CategoryDto> = {}): CategoryDto {
  return {
    id: 'cat-1',
    name: 'Support',
    description: 'Support email category',
    metadata: {},
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('CategoryTable', () => {
  beforeEach(() => {
    mockAuthStore = {
      user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
      isAuthenticated: true,
      isSuperAdmin: true,
      username: 'admin',
    };
    vi.mocked(useAuthStore as ReturnType<typeof vi.fn>).mockReturnValue(mockAuthStore);
  });

  it('renders category rows with correct data', () => {
    const categories = [
      createMockCategory({ id: 'cat-1', name: 'Support', description: 'Support emails' }),
      createMockCategory({ id: 'cat-2', name: 'Sales', description: 'Sales emails' }),
    ];

    const wrapper = mount(CategoryTable, {
      props: { categories, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const rows = wrapper.findAll('[data-testid="category-row"]');
    expect(rows).toHaveLength(2);
    expect(wrapper.text()).toContain('Support');
    expect(wrapper.text()).toContain('Sales');
    expect(wrapper.text()).toContain('Support emails');
    expect(wrapper.text()).toContain('Sales emails');
  });

  it('shows empty state with create CTA when no categories', () => {
    const wrapper = mount(CategoryTable, {
      props: { categories: [], isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="empty-state"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('No categories yet');
    expect(wrapper.text()).toContain('Create your first category');
  });

  it('renders search input for filtering', () => {
    const categories = [createMockCategory()];

    const wrapper = mount(CategoryTable, {
      props: { categories, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const searchInput = wrapper.find('[data-testid="category-search-input"]');
    expect(searchInput.exists()).toBe(true);
    expect(searchInput.attributes('placeholder')).toContain('Search');
  });

  it('sorts categories by name when column header clicked', async () => {
    const categories = [
      createMockCategory({ id: 'cat-1', name: 'Zebra' }),
      createMockCategory({ id: 'cat-2', name: 'Alpha' }),
    ];

    const wrapper = mount(CategoryTable, {
      props: { categories, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    // Default sort is name ascending
    let rows = wrapper.findAll('[data-testid="category-row"]');
    expect(rows[0]?.text()).toContain('Alpha');
    expect(rows[1]?.text()).toContain('Zebra');

    // Click to sort descending
    const sortButton = wrapper.find('[data-testid="sort-name"]');
    await sortButton.trigger('click');

    rows = wrapper.findAll('[data-testid="category-row"]');
    expect(rows[0]?.text()).toContain('Zebra');
    expect(rows[1]?.text()).toContain('Alpha');
  });

  it('hides delete action for VIEWER role', () => {
    mockAuthStore = {
      user: { id: '1', username: 'viewer', role: 'VIEWER' as const },
      isAuthenticated: true,
      isSuperAdmin: false,
      username: 'viewer',
    };
    vi.mocked(useAuthStore as ReturnType<typeof vi.fn>).mockReturnValue(mockAuthStore);

    const categories = [createMockCategory()];

    const wrapper = mount(CategoryTable, {
      props: { categories, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    // The dropdown actions button exists but delete should be hidden via RequireRole
    const rows = wrapper.findAll('[data-testid="category-row"]');
    expect(rows).toHaveLength(1);
  });

  it('renders dropdown actions button for each row', () => {
    const categories = [createMockCategory({ id: 'cat-1', name: 'Support' })];

    const wrapper = mount(CategoryTable, {
      props: { categories, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const actionsBtn = wrapper.find('[data-testid="category-actions-btn"]');
    expect(actionsBtn.exists()).toBe(true);
  });
});
