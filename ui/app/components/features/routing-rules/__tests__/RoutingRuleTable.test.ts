import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import RoutingRuleTable from '../RoutingRuleTable.vue';
import type { RoutingRuleDto } from '~/types/routing-rules';

let mockAuthStore = {
  user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
  isAuthenticated: true,
  isSuperAdmin: true,
  username: 'admin',
};

vi.stubGlobal('useAuthStore', vi.fn(() => mockAuthStore));

function createMockRule(overrides: Partial<RoutingRuleDto> = {}): RoutingRuleDto {
  return {
    id: 'rule-1',
    name: 'Test Rule',
    matchCriteria: {
      operator: 'AND',
      conditions: [
        { field: 'SENDER', matchType: 'CONTAINS', value: 'test@example.com' },
      ],
    },
    payloadTemplate: '{"subject": "{{subject}}"}',
    targetEndpoint: {
      url: 'https://webhook.example.com/endpoint',
      method: 'POST',
      headers: {},
      timeoutMs: 5000,
      maxRetries: 3,
    },
    isActive: true,
    priority: 0,
    scopeImapAccountId: null,
    scopeCategoryId: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('RoutingRuleTable', () => {
  beforeEach(() => {
    mockAuthStore = {
      user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
      isAuthenticated: true,
      isSuperAdmin: true,
      username: 'admin',
    };
    vi.mocked(useAuthStore as ReturnType<typeof vi.fn>).mockReturnValue(mockAuthStore);
  });

  it('renders rule rows with correct data', () => {
    const rules = [
      createMockRule({ id: 'rule-1', name: 'Rule One', priority: 10 }),
      createMockRule({ id: 'rule-2', name: 'Rule Two', priority: 5 }),
    ];

    const wrapper = mount(RoutingRuleTable, {
      props: { rules, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const rows = wrapper.findAll('[data-testid="routing-rule-row"]');
    expect(rows).toHaveLength(2);
    expect(wrapper.text()).toContain('Rule One');
    expect(wrapper.text()).toContain('Rule Two');
  });

  it('shows empty state when no rules', () => {
    const wrapper = mount(RoutingRuleTable, {
      props: { rules: [], isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="empty-state"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('No routing rules yet');
  });

  it('filters rules by search query', async () => {
    vi.useFakeTimers();

    const rules = [
      createMockRule({ id: 'rule-1', name: 'Support Webhook' }),
      createMockRule({ id: 'rule-2', name: 'Billing Notification' }),
    ];

    const wrapper = mount(RoutingRuleTable, {
      props: { rules, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const searchInput = wrapper.find('[data-testid="rule-search-input"]');
    await searchInput.setValue('Support');

    vi.advanceTimersByTime(350);
    await wrapper.vm.$nextTick();

    const rows = wrapper.findAll('[data-testid="routing-rule-row"]');
    expect(rows).toHaveLength(1);
    expect(wrapper.text()).toContain('Support Webhook');
    expect(wrapper.text()).not.toContain('Billing Notification');

    vi.useRealTimers();
  });

  it('sorts rules by priority ascending by default', () => {
    const rules = [
      createMockRule({ id: 'rule-1', name: 'Low Priority', priority: 100 }),
      createMockRule({ id: 'rule-2', name: 'High Priority', priority: 1 }),
    ];

    const wrapper = mount(RoutingRuleTable, {
      props: { rules, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const rows = wrapper.findAll('[data-testid="routing-rule-row"]');
    expect(rows[0]?.text()).toContain('High Priority');
    expect(rows[1]?.text()).toContain('Low Priority');
  });

  it('renders dropdown actions button for each row', () => {
    const rules = [createMockRule()];

    const wrapper = mount(RoutingRuleTable, {
      props: { rules, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="rule-actions-btn"]').exists()).toBe(true);
  });
});
