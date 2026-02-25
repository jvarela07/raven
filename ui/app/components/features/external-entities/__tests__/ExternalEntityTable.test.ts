import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import ExternalEntityTable from '../ExternalEntityTable.vue';
import type { ExternalEntityDto } from '~/types/external-entities';

let mockAuthStore = {
  user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
  isAuthenticated: true,
  isSuperAdmin: true,
  username: 'admin',
};

vi.stubGlobal('useAuthStore', vi.fn(() => mockAuthStore));

function createMockEntity(overrides: Partial<ExternalEntityDto> = {}): ExternalEntityDto {
  return {
    id: 'ent-1',
    name: 'Test Entity',
    webhookUrl: 'https://example.com/webhook',
    contactInfo: 'team@example.com',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('ExternalEntityTable', () => {
  beforeEach(() => {
    mockAuthStore = {
      user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
      isAuthenticated: true,
      isSuperAdmin: true,
      username: 'admin',
    };
    vi.mocked(useAuthStore as ReturnType<typeof vi.fn>).mockReturnValue(mockAuthStore);
  });

  it('renders entity rows with correct data', () => {
    const entities = [
      createMockEntity({ id: 'ent-1', name: 'Entity One', contactInfo: 'one@test.com' }),
      createMockEntity({ id: 'ent-2', name: 'Entity Two', contactInfo: 'two@test.com' }),
    ];

    const wrapper = mount(ExternalEntityTable, {
      props: { entities, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const rows = wrapper.findAll('[data-testid="external-entity-row"]');
    expect(rows).toHaveLength(2);
    expect(wrapper.text()).toContain('Entity One');
    expect(wrapper.text()).toContain('Entity Two');
    expect(wrapper.text()).toContain('one@test.com');
  });

  it('shows empty state when no entities', () => {
    const wrapper = mount(ExternalEntityTable, {
      props: { entities: [], isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="empty-state"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('No external entities yet');
  });

  it('filters entities by search query', async () => {
    vi.useFakeTimers();

    const entities = [
      createMockEntity({ id: 'ent-1', name: 'Analytics Service' }),
      createMockEntity({ id: 'ent-2', name: 'Billing System' }),
    ];

    const wrapper = mount(ExternalEntityTable, {
      props: { entities, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const searchInput = wrapper.find('[data-testid="entity-search-input"]');
    await searchInput.setValue('Analytics');

    vi.advanceTimersByTime(350);
    await wrapper.vm.$nextTick();

    const rows = wrapper.findAll('[data-testid="external-entity-row"]');
    expect(rows).toHaveLength(1);
    expect(wrapper.text()).toContain('Analytics Service');
    expect(wrapper.text()).not.toContain('Billing System');

    vi.useRealTimers();
  });

  it('sorts entities by name when column header clicked', async () => {
    const entities = [
      createMockEntity({ id: 'ent-1', name: 'Beta Entity' }),
      createMockEntity({ id: 'ent-2', name: 'Alpha Entity' }),
    ];

    const wrapper = mount(ExternalEntityTable, {
      props: { entities, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    // Default sort is name ascending
    let rows = wrapper.findAll('[data-testid="external-entity-row"]');
    expect(rows[0]?.text()).toContain('Alpha Entity');
    expect(rows[1]?.text()).toContain('Beta Entity');

    // Click to sort descending
    const sortButton = wrapper.find('[data-testid="sort-name"]');
    await sortButton.trigger('click');

    rows = wrapper.findAll('[data-testid="external-entity-row"]');
    expect(rows[0]?.text()).toContain('Beta Entity');
    expect(rows[1]?.text()).toContain('Alpha Entity');
  });

  it('renders dropdown actions button for each row', () => {
    const entities = [
      createMockEntity({ id: 'ent-1', name: 'Entity One' }),
    ];

    const wrapper = mount(ExternalEntityTable, {
      props: { entities, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const actionButtons = wrapper.findAll('[data-testid="entity-actions-btn"]');
    expect(actionButtons).toHaveLength(1);
  });
});
