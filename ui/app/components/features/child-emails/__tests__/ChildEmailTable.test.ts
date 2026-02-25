import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import ChildEmailTable from '../ChildEmailTable.vue';
import type { ChildEmailDto } from '~/types/emails';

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

describe('ChildEmailTable', () => {
  beforeEach(() => {
    mockAuthStore = {
      user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
      isAuthenticated: true,
      isSuperAdmin: true,
      username: 'admin',
    };
    vi.mocked(useAuthStore as ReturnType<typeof vi.fn>).mockReturnValue(mockAuthStore);
  });

  it('renders child email rows with correct data', () => {
    const childEmails = [
      createMockChildEmail({ id: 'ce-1', address: 'alice@example.com', displayName: 'Alice' }),
      createMockChildEmail({ id: 'ce-2', address: 'bob@example.com', displayName: 'Bob' }),
    ];

    const wrapper = mount(ChildEmailTable, {
      props: { childEmails, isLoading: false, selectedIds: [] },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const rows = wrapper.findAll('[data-testid="child-email-row"]');
    expect(rows).toHaveLength(2);
    expect(wrapper.text()).toContain('alice@example.com');
    expect(wrapper.text()).toContain('bob@example.com');
    expect(wrapper.text()).toContain('Alice');
    expect(wrapper.text()).toContain('Bob');
  });

  it('shows empty state when no child emails', () => {
    const wrapper = mount(ChildEmailTable, {
      props: { childEmails: [], isLoading: false, selectedIds: [] },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="empty-state"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('No child emails yet');
  });

  it('filters child emails by search query', async () => {
    vi.useFakeTimers();

    const childEmails = [
      createMockChildEmail({ id: 'ce-1', address: 'alice@example.com', displayName: 'Alice' }),
      createMockChildEmail({ id: 'ce-2', address: 'bob@other.com', displayName: 'Bob' }),
    ];

    const wrapper = mount(ChildEmailTable, {
      props: { childEmails, isLoading: false, selectedIds: [] },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const searchInput = wrapper.find('[data-testid="child-email-search-input"]');
    await searchInput.setValue('alice');

    vi.advanceTimersByTime(350);
    await wrapper.vm.$nextTick();

    const rows = wrapper.findAll('[data-testid="child-email-row"]');
    expect(rows).toHaveLength(1);
    expect(wrapper.text()).toContain('alice@example.com');
    expect(wrapper.text()).not.toContain('bob@other.com');

    vi.useRealTimers();
  });

  it('renders select-all checkbox and individual checkboxes', () => {
    const childEmails = [
      createMockChildEmail({ id: 'ce-1', address: 'alice@example.com' }),
      createMockChildEmail({ id: 'ce-2', address: 'bob@example.com' }),
    ];

    const wrapper = mount(ChildEmailTable, {
      props: { childEmails, isLoading: false, selectedIds: [] },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    // Select-all checkbox renders
    const selectAll = wrapper.find('[data-testid="child-email-select-all"]');
    expect(selectAll.exists()).toBe(true);

    // Per-row checkboxes render
    const rowCheckboxes = wrapper.findAll('[data-testid="child-email-select-row"]');
    expect(rowCheckboxes).toHaveLength(2);
  });

  it('shows bulk assign button when items are selected', () => {
    const childEmails = [
      createMockChildEmail({ id: 'ce-1', address: 'alice@example.com' }),
    ];

    const wrapper = mount(ChildEmailTable, {
      props: { childEmails, isLoading: false, selectedIds: ['ce-1'] },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="bulk-action-bar"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="bulk-assign-btn"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('1 selected');
  });
});
