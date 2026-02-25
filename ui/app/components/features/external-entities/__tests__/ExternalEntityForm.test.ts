import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import ExternalEntityForm from '../ExternalEntityForm.vue';

vi.stubGlobal(
  'useAuthStore',
  vi.fn(() => ({
    user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
    isAuthenticated: true,
    isSuperAdmin: true,
  })),
);

describe('ExternalEntityForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders create form with correct title and fields', () => {
    const wrapper = mount(ExternalEntityForm, {
      props: { isEdit: false, isSubmitting: false },
    });

    expect(wrapper.text()).toContain('Create External Entity');
    expect(wrapper.find('[data-testid="entity-name-input"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="entity-contact-input"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="entity-webhook-input"]').exists()).toBe(true);
  });

  it('renders edit form with active status switch and pre-populated values', () => {
    const wrapper = mount(ExternalEntityForm, {
      props: {
        isEdit: true,
        isSubmitting: false,
        initialValues: {
          name: 'Existing Entity',
          contactInfo: 'contact@test.com',
          webhookUrl: 'https://test.com/hook',
          isActive: true,
        },
      },
    });

    expect(wrapper.text()).toContain('Edit External Entity');
    expect(wrapper.find('[data-testid="entity-active-field"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="entity-active-switch"]').exists()).toBe(true);
  });

  it('hides active status switch in create mode', () => {
    const wrapper = mount(ExternalEntityForm, {
      props: { isEdit: false, isSubmitting: false },
    });

    expect(wrapper.find('[data-testid="entity-active-field"]').exists()).toBe(false);
  });

  it('emits cancel event when cancel button clicked', async () => {
    const wrapper = mount(ExternalEntityForm, {
      props: { isEdit: false, isSubmitting: false },
    });

    const cancelBtn = wrapper.find('[data-testid="form-cancel-btn"]');
    await cancelBtn.trigger('click');

    expect(wrapper.emitted('cancel')).toHaveLength(1);
  });

  it('shows correct submit button text based on isEdit and isSubmitting', () => {
    const createWrapper = mount(ExternalEntityForm, {
      props: { isEdit: false, isSubmitting: false },
    });
    expect(createWrapper.find('[data-testid="form-submit-btn"]').text()).toBe('Create Entity');

    const creatingWrapper = mount(ExternalEntityForm, {
      props: { isEdit: false, isSubmitting: true },
    });
    expect(creatingWrapper.find('[data-testid="form-submit-btn"]').text()).toBe('Creating...');
    expect(creatingWrapper.find('[data-testid="form-submit-btn"]').attributes('disabled')).toBeDefined();

    const editWrapper = mount(ExternalEntityForm, {
      props: { isEdit: true, isSubmitting: false },
    });
    expect(editWrapper.find('[data-testid="form-submit-btn"]').text()).toBe('Save Changes');

    const savingWrapper = mount(ExternalEntityForm, {
      props: { isEdit: true, isSubmitting: true },
    });
    expect(savingWrapper.find('[data-testid="form-submit-btn"]').text()).toBe('Saving...');
  });
});
