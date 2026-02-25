import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import AdminUserTable from '../AdminUserTable.vue';
import type { AdminUserDto } from '~/types/admin-users';

let mockAuthStore = {
  user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
  isAuthenticated: true,
  isSuperAdmin: true,
  username: 'admin',
};

vi.stubGlobal('useAuthStore', vi.fn(() => mockAuthStore));

function createMockUser(overrides: Partial<AdminUserDto> = {}): AdminUserDto {
  return {
    id: 'user-1',
    username: 'testadmin',
    role: 'SUPER_ADMIN',
    isActive: true,
    lastLoginAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('AdminUserTable', () => {
  beforeEach(() => {
    mockAuthStore = {
      user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
      isAuthenticated: true,
      isSuperAdmin: true,
      username: 'admin',
    };
    vi.mocked(useAuthStore as ReturnType<typeof vi.fn>).mockReturnValue(mockAuthStore);
  });

  it('renders user rows with correct data', () => {
    const users = [
      createMockUser({ id: 'user-1', username: 'admin_one', role: 'SUPER_ADMIN' }),
      createMockUser({ id: 'user-2', username: 'viewer_two', role: 'VIEWER' }),
    ];

    const wrapper = mount(AdminUserTable, {
      props: { users, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const rows = wrapper.findAll('[data-testid="admin-user-row"]');
    expect(rows).toHaveLength(2);
    expect(wrapper.text()).toContain('admin_one');
    expect(wrapper.text()).toContain('viewer_two');
  });

  it('shows empty state when no users', () => {
    const wrapper = mount(AdminUserTable, {
      props: { users: [], isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="empty-state"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('No admin users');
  });

  it('renders dropdown actions button for each row', () => {
    const users = [
      createMockUser({ id: 'user-1', username: 'admin_one' }),
    ];

    const wrapper = mount(AdminUserTable, {
      props: { users, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const actionButtons = wrapper.findAll('[data-testid="user-actions-btn"]');
    expect(actionButtons).toHaveLength(1);
  });

  it('displays correct avatar initials', () => {
    const users = [
      createMockUser({ id: 'user-1', username: 'devops_admin' }),
    ];

    const wrapper = mount(AdminUserTable, {
      props: { users, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const avatar = wrapper.find('[data-testid="user-avatar"]');
    expect(avatar.text()).toBe('DE');
  });

  it('shows role and status badges correctly', () => {
    const users = [
      createMockUser({ id: 'user-1', username: 'admin_one', role: 'SUPER_ADMIN', isActive: true }),
      createMockUser({ id: 'user-2', username: 'viewer_two', role: 'VIEWER', isActive: false }),
    ];

    const wrapper = mount(AdminUserTable, {
      props: { users, isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.text()).toContain('Super Admin');
    expect(wrapper.text()).toContain('Viewer');
    expect(wrapper.text()).toContain('Active');
    expect(wrapper.text()).toContain('Inactive');
  });
});
