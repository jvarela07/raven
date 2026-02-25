import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import AdminUserForm from '../AdminUserForm.vue';

vi.stubGlobal('useAuthStore', vi.fn(() => ({
  user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
  isAuthenticated: true,
  isSuperAdmin: true,
  username: 'admin',
  clearSession: vi.fn(),
})));

describe('AdminUserForm', () => {
  it('renders create form with correct title and fields', () => {
    const wrapper = mount(AdminUserForm, {
      props: { isEdit: false, isSubmitting: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.text()).toContain('Create Admin User');
    expect(wrapper.find('[data-testid="username-input"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="password-field"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="role-select"]').exists()).toBe(true);
  });

  it('renders edit form with initial values', () => {
    const wrapper = mount(AdminUserForm, {
      props: {
        isEdit: true,
        isSubmitting: false,
        initialValues: {
          id: 'user-1',
          username: 'existinguser',
          role: 'SUPER_ADMIN' as const,
          isActive: true,
          lastLoginAt: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.text()).toContain('Edit Admin User');
    const usernameInput = wrapper.find('[data-testid="username-input"]');
    expect((usernameInput.element as HTMLInputElement).value).toBe('existinguser');
  });

  it('hides password field in edit mode', () => {
    const wrapper = mount(AdminUserForm, {
      props: { isEdit: true, isSubmitting: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="password-field"]').exists()).toBe(false);
  });

  it('shows active switch in edit mode only', () => {
    const createWrapper = mount(AdminUserForm, {
      props: { isEdit: false, isSubmitting: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });
    expect(createWrapper.find('[data-testid="active-field"]').exists()).toBe(false);

    const editWrapper = mount(AdminUserForm, {
      props: { isEdit: true, isSubmitting: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });
    expect(editWrapper.find('[data-testid="active-field"]').exists()).toBe(true);
  });

  it('shows correct submit button labels', () => {
    const createWrapper = mount(AdminUserForm, {
      props: { isEdit: false, isSubmitting: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });
    expect(createWrapper.find('[data-testid="form-submit-btn"]').text()).toBe('Create User');

    const editWrapper = mount(AdminUserForm, {
      props: { isEdit: true, isSubmitting: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });
    expect(editWrapper.find('[data-testid="form-submit-btn"]').text()).toBe('Save Changes');

    const submittingWrapper = mount(AdminUserForm, {
      props: { isEdit: false, isSubmitting: true },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });
    expect(submittingWrapper.find('[data-testid="form-submit-btn"]').text()).toBe('Creating...');
  });
});
