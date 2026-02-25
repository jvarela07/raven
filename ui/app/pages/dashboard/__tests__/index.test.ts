import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { ref, computed, defineComponent, Suspense, h, onMounted, onUnmounted } from 'vue';

vi.stubGlobal('onMounted', onMounted);
vi.stubGlobal('onUnmounted', onUnmounted);

import DashboardPage from '../index.vue';

const mockImapAccounts = ref([
  {
    id: 'acc-1',
    name: 'Prod Account',
    connectionConfig: { host: 'imap.test.com', port: 993, tls: true, username: 'intake@test.com', pollingStrategy: 'INTERVAL', pollingIntervalMs: 60000, fetchStrategy: 'UNSEEN' },
    health: { connectionState: 'CONNECTED', lastSuccessfulPoll: new Date().toISOString(), consecutiveErrors: 0, lastError: null },
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
]);

const mockRecentEmails = ref([
  {
    id: 'email-1',
    imapAccountId: 'acc-1',
    childEmailId: 'child-1',
    messageId: 'msg-1',
    subject: 'Test Email Subject',
    sender: 'sender@test.com',
    recipients: ['recipient@test.com'],
    dateReceived: new Date().toISOString(),
    bodyText: 'body',
    bodyHtml: null,
    attachmentsRef: [],
    headers: {},
    ingestedAt: new Date().toISOString(),
    deletedFromImapAt: null,
  },
]);

const mockRoutingRules = ref([
  { id: 'rule-1', name: 'Rule 1', isActive: true, priority: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: 'rule-2', name: 'Rule 2', isActive: false, priority: 2, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
]);

vi.stubGlobal('useAuthStore', vi.fn(() => ({
  user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' },
  isAuthenticated: true,
  isSuperAdmin: true,
  username: 'admin',
  clearSession: vi.fn(),
})));

vi.stubGlobal('useDashboard', vi.fn(() => ({
  // Raw data
  imapAccounts: mockImapAccounts,
  recentEmails: mockRecentEmails,
  routingRules: mockRoutingRules,

  // Health status
  healthLabel: computed(() => 'All Systems Healthy'),
  healthColor: computed(() => 'text-green-600 dark:text-green-400'),
  healthDotColor: computed(() => 'bg-green-500'),

  // Stat cards
  activeRulesCount: computed(() => 1),
  totalEntities: computed(() => 2),
  activeEntities: computed(() => 1),
  inactiveEntities: computed(() => 1),
  emailCount: computed(() => 1),
  deadLetterCount: computed(() => 0),

  // Helpers
  getAccountHealthDot: () => 'bg-green-500',
  getAccountStatusText: () => null,
  formatPollTime: () => 'Polled 2 minutes ago',
  formatEmailTime: () => '3 minutes ago',
  getEmailRecipient: (email: { recipients: string[] }) => email.recipients[0] ?? 'unknown',
})));

function mountWithSuspense() {
  return mount(
    defineComponent({
      render() {
        return h(Suspense, null, {
          default: () => h(DashboardPage),
        });
      },
    }),
    {
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    },
  );
}

describe('Dashboard Page', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('renders stat cards with correct data', async () => {
    const wrapper = mountWithSuspense();
    await flushPromises();

    expect(wrapper.find('[data-testid="stat-emails"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="stat-rules"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="stat-entities"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="stat-dead-letters"]').exists()).toBe(true);

    // Active rules: 1
    expect(wrapper.find('[data-testid="stat-rules"]').text()).toContain('1');

    // Entities: 2 total, 1 active, 1 inactive
    expect(wrapper.find('[data-testid="stat-entities"]').text()).toContain('2');
    expect(wrapper.find('[data-testid="stat-entities"]').text()).toContain('1 active');
    expect(wrapper.find('[data-testid="stat-entities"]').text()).toContain('1 inactive');
  });

  it('renders IMAP account status with health dots', async () => {
    const wrapper = mountWithSuspense();
    await flushPromises();

    const imapSection = wrapper.find('[data-testid="imap-status"]');
    expect(imapSection.exists()).toBe(true);
    expect(imapSection.text()).toContain('intake@test.com');
  });

  it('renders recent emails section', async () => {
    const wrapper = mountWithSuspense();
    await flushPromises();

    const emailSection = wrapper.find('[data-testid="recent-emails"]');
    expect(emailSection.exists()).toBe(true);
    expect(emailSection.text()).toContain('Test Email Subject');
    expect(emailSection.text()).toContain('sender@test.com');
  });

  it('shows correct system health status', async () => {
    const wrapper = mountWithSuspense();
    await flushPromises();

    expect(wrapper.find('[data-testid="health-label"]').text()).toBe('All Systems Healthy');
  });
});
