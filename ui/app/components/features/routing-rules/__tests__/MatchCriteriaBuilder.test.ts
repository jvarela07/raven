import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import MatchCriteriaBuilder from '../MatchCriteriaBuilder.vue';

vi.stubGlobal('useAppToast', vi.fn(() => ({ toast: { success: vi.fn(), error: vi.fn() } })));
vi.stubGlobal(
  'useAuthStore',
  vi.fn(() => ({ clearSession: vi.fn(), user: null, isAuthenticated: false })),
);

const defaultCriteria = {
  operator: 'AND' as const,
  conditions: [
    { field: 'SENDER' as const, matchType: 'CONTAINS' as const, value: 'test@example.com' },
  ],
};

describe('MatchCriteriaBuilder', () => {
  it('renders initial conditions', () => {
    const wrapper = mount(MatchCriteriaBuilder, {
      props: { modelValue: defaultCriteria },
    });

    expect(wrapper.findAll('[data-testid="condition-row"]')).toHaveLength(1);
    expect(wrapper.find('[data-testid="match-criteria-builder"]').exists()).toBe(true);
  });

  it('adds a new condition row when add button is clicked', async () => {
    const wrapper = mount(MatchCriteriaBuilder, {
      props: { modelValue: defaultCriteria },
    });

    expect(wrapper.findAll('[data-testid="condition-row"]')).toHaveLength(1);

    await wrapper.find('[data-testid="add-condition-btn"]').trigger('click');

    expect(wrapper.findAll('[data-testid="condition-row"]')).toHaveLength(2);
    expect(wrapper.emitted('update:modelValue')).toBeTruthy();
  });

  it('removes a condition row when remove button is clicked', async () => {
    const twoCriteria = {
      operator: 'AND' as const,
      conditions: [
        { field: 'SENDER' as const, matchType: 'CONTAINS' as const, value: 'test1' },
        { field: 'SUBJECT' as const, matchType: 'EXACT' as const, value: 'test2' },
      ],
    };

    const wrapper = mount(MatchCriteriaBuilder, {
      props: { modelValue: twoCriteria },
    });

    expect(wrapper.findAll('[data-testid="condition-row"]')).toHaveLength(2);

    const removeButtons = wrapper.findAll('[data-testid="remove-condition-btn"]');
    await removeButtons[0]!.trigger('click');

    expect(wrapper.findAll('[data-testid="condition-row"]')).toHaveLength(1);
  });

  it('disables remove button when only one condition exists', () => {
    const wrapper = mount(MatchCriteriaBuilder, {
      props: { modelValue: defaultCriteria },
    });

    const removeBtn = wrapper.find('[data-testid="remove-condition-btn"]');
    expect(removeBtn.attributes('disabled')).toBeDefined();
  });
});
