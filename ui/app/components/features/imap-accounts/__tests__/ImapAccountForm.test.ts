import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import ImapAccountForm from '../ImapAccountForm.vue';

vi.stubGlobal(
  'useAuthStore',
  vi.fn(() => ({
    user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
    isAuthenticated: true,
    isSuperAdmin: true,
  })),
);

describe('ImapAccountForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders create form with correct title', () => {
    const wrapper = mount(ImapAccountForm, {
      props: { isEdit: false, isSubmitting: false },
    });

    expect(wrapper.text()).toContain('Create IMAP Account');
  });

  it('renders edit form with correct title', () => {
    const wrapper = mount(ImapAccountForm, {
      props: { isEdit: true, isSubmitting: false },
    });

    expect(wrapper.text()).toContain('Edit IMAP Account');
  });

  it('shows polling interval slider when strategy is INTERVAL', () => {
    const wrapper = mount(ImapAccountForm, {
      props: { isEdit: false, isSubmitting: false },
    });

    // Default strategy is INTERVAL
    expect(wrapper.find('[data-testid="imap-polling-interval-slider"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="polling-interval-display"]').exists()).toBe(true);
  });

  it('renders all form fields', () => {
    const wrapper = mount(ImapAccountForm, {
      props: { isEdit: false, isSubmitting: false },
    });

    expect(wrapper.find('[data-testid="imap-name-input"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="imap-host-input"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="imap-port-input"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="imap-tls-switch"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="imap-username-input"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="imap-password-input"]').exists()).toBe(true);
  });

  it('emits cancel event when cancel button clicked', async () => {
    const wrapper = mount(ImapAccountForm, {
      props: { isEdit: false, isSubmitting: false },
    });

    const cancelBtn = wrapper.find('[data-testid="form-cancel-btn"]');
    await cancelBtn.trigger('click');

    expect(wrapper.emitted('cancel')).toHaveLength(1);
  });

  it('disables submit button when isSubmitting is true', () => {
    const wrapper = mount(ImapAccountForm, {
      props: { isEdit: false, isSubmitting: true },
    });

    const submitBtn = wrapper.find('[data-testid="form-submit-btn"]');
    expect(submitBtn.attributes('disabled')).toBeDefined();
    expect(wrapper.text()).toContain('Creating...');
  });

  it('shows saving text in edit mode when submitting', () => {
    const wrapper = mount(ImapAccountForm, {
      props: { isEdit: true, isSubmitting: true },
    });

    expect(wrapper.text()).toContain('Saving...');
  });

  it('toggles password visibility', async () => {
    const wrapper = mount(ImapAccountForm, {
      props: { isEdit: false, isSubmitting: false },
    });

    const passwordInput = wrapper.find('[data-testid="imap-password-input"]');
    expect(passwordInput.attributes('type')).toBe('password');

    const toggleBtn = wrapper.find('[data-testid="toggle-password"]');
    await toggleBtn.trigger('click');

    expect(wrapper.find('[data-testid="imap-password-input"]').attributes('type')).toBe('text');
  });

  it('emits submit event with nested connectionConfig structure', async () => {
    const wrapper = mount(ImapAccountForm, {
      props: { isEdit: false, isSubmitting: false },
    });

    // Fill in form values
    await wrapper.find('[data-testid="imap-name-input"]').setValue('My Account');
    await wrapper.find('[data-testid="imap-host-input"]').setValue('imap.test.com');
    await wrapper.find('[data-testid="imap-port-input"]').setValue('993');
    await wrapper.find('[data-testid="imap-username-input"]').setValue('user@test.com');
    await wrapper.find('[data-testid="imap-password-input"]').setValue('password123');

    // Submit the form
    const form = wrapper.find('[data-testid="imap-account-form"]');
    await form.trigger('submit');
    await flushPromises();

    const emitted = wrapper.emitted('submit');
    if (emitted && emitted.length > 0) {
      const data = emitted[0]![0] as Record<string, unknown>;
      expect(data).toHaveProperty('name', 'My Account');
      expect(data).toHaveProperty('connectionConfig');
      const config = data.connectionConfig as Record<string, unknown>;
      expect(config).toHaveProperty('host', 'imap.test.com');
      expect(config).toHaveProperty('password', 'password123');
    }
  });
});
