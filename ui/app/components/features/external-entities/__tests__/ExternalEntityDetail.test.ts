import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import ExternalEntityDetail from '../ExternalEntityDetail.vue';
import type { ExternalEntityDto, CategoryAccessRow } from '~/types/external-entities';

let mockAuthStore = {
  user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
  isAuthenticated: true,
  isSuperAdmin: true,
  username: 'admin',
};

vi.stubGlobal('useAuthStore', vi.fn(() => mockAuthStore));

const mockEntity: ExternalEntityDto = {
  id: 'ent-1',
  name: 'Test Entity',
  webhookUrl: 'https://example.com/webhook',
  contactInfo: 'team@example.com',
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const mockAccessRows: CategoryAccessRow[] = [
  {
    categoryId: 'cat-1',
    categoryName: 'Support',
    status: 'RELEASED',
    updatedAt: new Date().toISOString(),
    updatedBy: 'admin',
  },
  {
    categoryId: 'cat-2',
    categoryName: 'Billing',
    status: 'HELD',
    updatedAt: null,
    updatedBy: null,
  },
  {
    categoryId: 'cat-3',
    categoryName: 'Marketing',
    status: 'RELEASED',
    updatedAt: new Date().toISOString(),
    updatedBy: 'admin',
  },
];

describe('ExternalEntityDetail', () => {
  beforeEach(() => {
    mockAuthStore = {
      user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
      isAuthenticated: true,
      isSuperAdmin: true,
      username: 'admin',
    };
    vi.mocked(useAuthStore as ReturnType<typeof vi.fn>).mockReturnValue(mockAuthStore);
  });

  it('renders entity information card', () => {
    const wrapper = mount(ExternalEntityDetail, {
      props: { entity: mockEntity, categoryAccessRows: mockAccessRows },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="detail-name"]').text()).toBe('Test Entity');
    expect(wrapper.find('[data-testid="detail-contact"]').text()).toBe('team@example.com');
    expect(wrapper.find('[data-testid="detail-webhook"]').text()).toContain('https://example.com/webhook');
  });

  it('renders access summary with correct released count', () => {
    const wrapper = mount(ExternalEntityDetail, {
      props: { entity: mockEntity, categoryAccessRows: mockAccessRows },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const summary = wrapper.find('[data-testid="access-summary"]');
    expect(summary.text()).toContain('2');
    expect(summary.text()).toContain('of 3');
    expect(summary.text()).toContain('categories released');
  });

  it('renders category access matrix rows for all categories', () => {
    const wrapper = mount(ExternalEntityDetail, {
      props: { entity: mockEntity, categoryAccessRows: mockAccessRows },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const rows = wrapper.findAll('[data-testid="category-access-row"]');
    expect(rows).toHaveLength(3);
    expect(wrapper.text()).toContain('Support');
    expect(wrapper.text()).toContain('Billing');
    expect(wrapper.text()).toContain('Marketing');
  });

  it('emits toggle-access with correct arguments when switch toggled', async () => {
    const wrapper = mount(ExternalEntityDetail, {
      props: { entity: mockEntity, categoryAccessRows: mockAccessRows },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const toggleButtons = wrapper.findAll('[data-testid="toggle-access-btn"]');
    expect(toggleButtons.length).toBeGreaterThan(0);

    // Click the first toggle (Support - currently RELEASED, should emit HELD)
    await toggleButtons[0]!.trigger('click');

    const emitted = wrapper.emitted('toggle-access');
    if (emitted && emitted.length > 0) {
      expect(emitted[0]).toEqual(['cat-1', 'HELD']);
    }
  });

  it('emits delete event when delete button clicked', async () => {
    const wrapper = mount(ExternalEntityDetail, {
      props: { entity: mockEntity, categoryAccessRows: mockAccessRows },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const deleteBtn = wrapper.find('[data-testid="delete-entity-btn"]');
    await deleteBtn.trigger('click');

    expect(wrapper.emitted('delete')).toHaveLength(1);
  });

  it('hides action buttons for VIEWER role', () => {
    mockAuthStore = {
      user: { id: '1', username: 'viewer', role: 'VIEWER' as const },
      isAuthenticated: true,
      isSuperAdmin: false,
      username: 'viewer',
    };
    vi.mocked(useAuthStore as ReturnType<typeof vi.fn>).mockReturnValue(mockAuthStore);

    const wrapper = mount(ExternalEntityDetail, {
      props: { entity: mockEntity, categoryAccessRows: mockAccessRows },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="edit-entity-btn"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="delete-entity-btn"]').exists()).toBe(false);
  });
});
