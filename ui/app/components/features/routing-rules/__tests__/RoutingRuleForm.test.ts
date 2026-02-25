import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import RoutingRuleForm from '../RoutingRuleForm.vue';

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

const defaultProps = {
  isEdit: false,
  isSubmitting: false,
  imapAccounts: [{ id: 'acc-1', name: 'Test Account' }],
  categories: [{ id: 'cat-1', name: 'Support' }],
};

describe('RoutingRuleForm', () => {
  it('renders create form with correct title', () => {
    const wrapper = mount(RoutingRuleForm, {
      props: defaultProps,
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.text()).toContain('Create Routing Rule');
  });

  it('renders edit form with correct title', () => {
    const wrapper = mount(RoutingRuleForm, {
      props: { ...defaultProps, isEdit: true },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.text()).toContain('Edit Routing Rule');
  });

  it('renders all required form fields', () => {
    const wrapper = mount(RoutingRuleForm, {
      props: defaultProps,
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="rule-name-input"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="rule-priority-input"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="target-url-input"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="target-method-select"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="payload-template-input"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="match-criteria-builder"]').exists()).toBe(true);
  });

  it('emits cancel event when cancel button clicked', async () => {
    const wrapper = mount(RoutingRuleForm, {
      props: defaultProps,
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    await wrapper.find('[data-testid="form-cancel-btn"]').trigger('click');
    expect(wrapper.emitted('cancel')).toBeTruthy();
  });

  it('disables submit button while submitting', () => {
    const wrapper = mount(RoutingRuleForm, {
      props: { ...defaultProps, isSubmitting: true },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const submitBtn = wrapper.find('[data-testid="form-submit-btn"]');
    expect(submitBtn.attributes('disabled')).toBeDefined();
    expect(wrapper.text()).toContain('Creating...');
  });
});
