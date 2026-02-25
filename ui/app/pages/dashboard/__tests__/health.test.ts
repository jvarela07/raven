import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { ref, computed, defineComponent, Suspense, h } from 'vue';
import HealthPage from '../health.vue';

const mockHealthDetailed = ref({
  status: 'ok',
  timestamp: new Date().toISOString(),
  uptime: 123456,
  database: 'ok',
  activePollers: 2,
  imapAccounts: [
    {
      id: 'acc-1',
      name: 'intake-prod@test.com',
      connectionState: 'CONNECTED',
      lastSuccessfulPoll: new Date().toISOString(),
      consecutiveErrors: 0,
      lastError: null,
      isPolling: true,
    },
    {
      id: 'acc-2',
      name: 'intake-hr@test.com',
      connectionState: 'ERROR',
      lastSuccessfulPoll: null,
      consecutiveErrors: 3,
      lastError: 'auth timeout',
      isPolling: false,
    },
  ],
});

vi.stubGlobal('useAuthStore', vi.fn(() => ({
  user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' },
  isAuthenticated: true,
  isSuperAdmin: true,
  username: 'admin',
  clearSession: vi.fn(),
})));

const mockTriggerPurge = vi.fn();
const mockRefreshAll = vi.fn();

vi.stubGlobal('useSystemHealth', vi.fn(() => ({
  // Raw data
  healthDetailed: mockHealthDetailed,

  // Status
  overallStatus: computed(() => ({
    label: 'Degraded',
    color: 'text-yellow-600 dark:text-yellow-400',
    dot: 'bg-yellow-500',
  })),
  uptimeFormatted: computed(() => '1d 10h 17m'),
  activePollerCount: computed(() => 2),
  totalAccountCount: computed(() => 2),
  retryingAccounts: computed(() => [
    { id: 'acc-2', name: 'intake-hr@test.com', connectionState: 'ERROR', consecutiveErrors: 3 },
  ]),
  activeRulesCount: computed(() => 1),
  serviceRows: computed(() => [
    { name: 'Database (PostgreSQL)', status: 'Connected', dot: 'bg-green-500', statusColor: 'text-green-600 dark:text-green-400' },
    { name: 'Email Ingestion Pipeline', status: 'Running — 2 active pollers', dot: 'bg-green-500', statusColor: 'text-green-600 dark:text-green-400' },
    { name: 'Routing Rules Engine', status: '1 rules active', dot: 'bg-green-500', statusColor: 'text-green-600 dark:text-green-400' },
    { name: 'Scheduler Service', status: 'Running', dot: 'bg-green-500', statusColor: 'text-green-600 dark:text-green-400' },
    { name: 'Session Manager', status: 'Active', dot: 'bg-green-500', statusColor: 'text-green-600 dark:text-green-400' },
  ]),

  // IMAP helpers
  getImapDot: (account: { connectionState: string; consecutiveErrors: number }) => {
    if (account.connectionState === 'CONNECTED') return 'bg-green-500';
    if (account.connectionState === 'ERROR' && account.consecutiveErrors < 5) return 'bg-yellow-500';
    return 'bg-red-500';
  },
  getImapStatusText: (account: { connectionState: string; consecutiveErrors: number; lastError: string | null }) => {
    if (account.connectionState === 'CONNECTED') return '0 errors';
    return `Retrying — ${account.consecutiveErrors} consecutive errors (${account.lastError})`;
  },
  getImapStatusColor: (account: { connectionState: string }) => {
    if (account.connectionState === 'CONNECTED') return 'text-muted-foreground';
    return 'text-yellow-600 dark:text-yellow-400';
  },

  // Purge
  isPurging: ref(false),
  triggerPurge: mockTriggerPurge,

  // Actions
  refreshAll: mockRefreshAll,
})));

function mountWithSuspense() {
  return mount(
    defineComponent({
      render() {
        return h(Suspense, null, {
          default: () => h(HealthPage),
        });
      },
    }),
    {
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
          ConfirmDialog: true,
          RequireRole: { template: '<div><slot /></div>' },
        },
      },
    },
  );
}

describe('Health Page', () => {
  it('renders stat cards with uptime and pollers', async () => {
    const wrapper = mountWithSuspense();
    await flushPromises();

    // Uptime: 1d 10h 17m
    expect(wrapper.find('[data-testid="stat-uptime"]').text()).toContain('1d 10h 17m');

    // Active pollers: 2 / 2
    expect(wrapper.find('[data-testid="stat-pollers"]').text()).toContain('2 / 2');
  });

  it('renders service health rows with correct status', async () => {
    const wrapper = mountWithSuspense();
    await flushPromises();

    const serviceHealth = wrapper.find('[data-testid="service-health"]');
    expect(serviceHealth.exists()).toBe(true);
    expect(serviceHealth.text()).toContain('Database (PostgreSQL)');
    expect(serviceHealth.text()).toContain('Email Ingestion Pipeline');
    expect(serviceHealth.text()).toContain('Routing Rules Engine');
    expect(serviceHealth.text()).toContain('Scheduler Service');
    expect(serviceHealth.text()).toContain('Session Manager');
  });

  it('renders IMAP account health with per-account details', async () => {
    const wrapper = mountWithSuspense();
    await flushPromises();

    const imapHealth = wrapper.find('[data-testid="imap-health"]');
    expect(imapHealth.exists()).toBe(true);
    expect(imapHealth.text()).toContain('intake-prod@test.com');
    expect(imapHealth.text()).toContain('intake-hr@test.com');
    // The erroring account should show retry info
    expect(imapHealth.text()).toContain('3 consecutive errors');
  });

  it('renders overall status as degraded', async () => {
    const wrapper = mountWithSuspense();
    await flushPromises();

    expect(wrapper.find('[data-testid="stat-overall"]').text()).toContain('Degraded');
  });

  it('shows retrying count when accounts are retrying', async () => {
    const wrapper = mountWithSuspense();
    await flushPromises();

    expect(wrapper.find('[data-testid="stat-pollers"]').text()).toContain('1 retrying');
  });

  it('renders retention & purge section', async () => {
    const wrapper = mountWithSuspense();
    await flushPromises();

    const retentionCard = wrapper.find('[data-testid="retention-purge"]');
    expect(retentionCard.exists()).toBe(true);
    expect(retentionCard.text()).toContain('Retention & Purge');
    expect(retentionCard.text()).toContain('90 days');
  });
});
