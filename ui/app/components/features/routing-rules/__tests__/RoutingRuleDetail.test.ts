import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import RoutingRuleDetail from '../RoutingRuleDetail.vue';
import type { RoutingRuleDto, DispatchLogDto } from '~/types/routing-rules';

vi.stubGlobal('useAppToast', vi.fn(() => ({ toast: { success: vi.fn(), error: vi.fn() } })));
vi.stubGlobal(
  'useAuthStore',
  vi.fn(() => ({
    user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' },
    isAuthenticated: true,
    isSuperAdmin: true,
    clearSession: vi.fn(),
  })),
);

const mockRule: RoutingRuleDto = {
  id: 'rule-1',
  name: 'Support Webhook',
  matchCriteria: {
    operator: 'AND',
    conditions: [
      { field: 'SENDER', matchType: 'CONTAINS', value: 'support@example.com' },
      { field: 'SUBJECT', matchType: 'REGEX', value: 'urgent|critical' },
    ],
  },
  payloadTemplate: '{"subject": "{{subject}}"}',
  targetEndpoint: {
    url: 'https://webhook.example.com/support',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    timeoutMs: 5000,
    maxRetries: 3,
  },
  isActive: true,
  priority: 10,
  scopeImapAccountId: null,
  scopeCategoryId: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const mockLogs: DispatchLogDto[] = [
  {
    id: 'log-1',
    ingestedEmailId: 'email-1',
    routingRuleId: 'rule-1',
    status: 'SUCCESS',
    httpStatusCode: 200,
    latencyMs: 150,
    responseSummary: 'OK',
    errorMessage: null,
    attemptNumber: 1,
    dispatchedAt: new Date().toISOString(),
  },
  {
    id: 'log-2',
    ingestedEmailId: 'email-2',
    routingRuleId: 'rule-1',
    status: 'FAILED',
    httpStatusCode: 500,
    latencyMs: 3000,
    responseSummary: null,
    errorMessage: 'Internal Server Error',
    attemptNumber: 1,
    dispatchedAt: new Date().toISOString(),
  },
];

describe('RoutingRuleDetail', () => {
  it('renders rule name, priority, and status', () => {
    const wrapper = mount(RoutingRuleDetail, {
      props: { rule: mockRule, dispatchLogs: [], isLoadingLogs: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="detail-name"]').text()).toBe('Support Webhook');
    expect(wrapper.find('[data-testid="detail-priority"]').text()).toBe('10');
    expect(wrapper.text()).toContain('Active');
  });

  it('renders target endpoint information', () => {
    const wrapper = mount(RoutingRuleDetail, {
      props: { rule: mockRule, dispatchLogs: [], isLoadingLogs: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="detail-target-url"]').text()).toBe('https://webhook.example.com/support');
    expect(wrapper.find('[data-testid="detail-target-method"]').text()).toBe('POST');
    expect(wrapper.text()).toContain('5000ms');
    expect(wrapper.text()).toContain('Content-Type');
  });

  it('renders match criteria conditions as readable text', () => {
    const wrapper = mount(RoutingRuleDetail, {
      props: { rule: mockRule, dispatchLogs: [], isLoadingLogs: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const criteriaDisplay = wrapper.find('[data-testid="match-criteria-display"]');
    expect(criteriaDisplay.exists()).toBe(true);
    expect(criteriaDisplay.text()).toContain('SENDER contains "support@example.com"');
    expect(criteriaDisplay.text()).toContain('SUBJECT matches regex "urgent|critical"');
  });

  it('renders dispatch log rows when logs provided', () => {
    const wrapper = mount(RoutingRuleDetail, {
      props: { rule: mockRule, dispatchLogs: mockLogs, isLoadingLogs: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const logRows = wrapper.findAll('[data-testid="dispatch-log-row"]');
    expect(logRows).toHaveLength(2);
    expect(wrapper.text()).toContain('SUCCESS');
    expect(wrapper.text()).toContain('FAILED');
    expect(wrapper.text()).toContain('200');
    expect(wrapper.text()).toContain('150ms');
  });
});
