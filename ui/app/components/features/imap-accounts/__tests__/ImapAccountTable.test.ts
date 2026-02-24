import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import ImapAccountTable from '../ImapAccountTable.vue';
import type { ImapAccountDto } from '~/types/imap-accounts';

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

function createMockAccount(overrides: Partial<ImapAccountDto> = {}): ImapAccountDto {
  return {
    id: 'acc-1',
    name: 'Test Account',
    connectionConfig: {
      host: 'imap.example.com',
      port: 993,
      tls: true,
      username: 'user@example.com',
      pollingStrategy: 'INTERVAL',
      pollingIntervalMs: 60000,
      fetchStrategy: 'UNSEEN',
    },
    health: {
      connectionState: 'CONNECTED',
      lastSuccessfulPoll: new Date().toISOString(),
      consecutiveErrors: 0,
      lastError: null,
    },
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('ImapAccountTable', () => {
  beforeEach(() => {
    mockAuthStore = {
      user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
      isAuthenticated: true,
      isSuperAdmin: true,
      username: 'admin',
    };
    vi.mocked(useAuthStore as ReturnType<typeof vi.fn>).mockReturnValue(mockAuthStore);
  });

  it('renders account rows with correct data', () => {
    const accounts = [
      createMockAccount({ id: 'acc-1', name: 'Account One' }),
      createMockAccount({ id: 'acc-2', name: 'Account Two' }),
    ];

    const wrapper = mount(ImapAccountTable, {
      props: { accounts, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const rows = wrapper.findAll('[data-testid="imap-account-row"]');
    expect(rows).toHaveLength(2);
    expect(wrapper.text()).toContain('Account One');
    expect(wrapper.text()).toContain('Account Two');
    expect(wrapper.text()).toContain('imap.example.com');
  });

  it('shows empty state when no accounts', () => {
    const wrapper = mount(ImapAccountTable, {
      props: { accounts: [], isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="empty-state"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('No IMAP accounts yet');
  });

  it('filters accounts by search query', async () => {
    vi.useFakeTimers();

    const accounts = [
      createMockAccount({ id: 'acc-1', name: 'Production Server' }),
      createMockAccount({
        id: 'acc-2',
        name: 'Staging Server',
        connectionConfig: {
          host: 'staging.example.com',
          port: 993,
          tls: true,
          username: 'staging@example.com',
          pollingStrategy: 'INTERVAL',
          pollingIntervalMs: 60000,
          fetchStrategy: 'UNSEEN',
        },
      }),
    ];

    const wrapper = mount(ImapAccountTable, {
      props: { accounts, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const searchInput = wrapper.find('[data-testid="imap-search-input"]');
    await searchInput.setValue('Production');

    // Advance past debounce (300ms)
    vi.advanceTimersByTime(350);
    await wrapper.vm.$nextTick();

    const rows = wrapper.findAll('[data-testid="imap-account-row"]');
    expect(rows).toHaveLength(1);
    expect(wrapper.text()).toContain('Production Server');
    expect(wrapper.text()).not.toContain('Staging Server');

    vi.useRealTimers();
  });

  it('sorts accounts by name when column header clicked', async () => {
    const accounts = [
      createMockAccount({ id: 'acc-1', name: 'Beta Account' }),
      createMockAccount({ id: 'acc-2', name: 'Alpha Account' }),
    ];

    const wrapper = mount(ImapAccountTable, {
      props: { accounts, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    // Default sort is name ascending
    let rows = wrapper.findAll('[data-testid="imap-account-row"]');
    expect(rows[0]?.text()).toContain('Alpha Account');
    expect(rows[1]?.text()).toContain('Beta Account');

    // Click to sort descending
    const sortButton = wrapper.find('[data-testid="sort-name"]');
    await sortButton.trigger('click');

    rows = wrapper.findAll('[data-testid="imap-account-row"]');
    expect(rows[0]?.text()).toContain('Beta Account');
    expect(rows[1]?.text()).toContain('Alpha Account');
  });
});
