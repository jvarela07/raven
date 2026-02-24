import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import StatusBadge from '../StatusBadge.vue';

describe('StatusBadge', () => {
  it('renders the label text', () => {
    const wrapper = mount(StatusBadge, {
      props: { status: 'connected', label: 'Connected' },
    });

    expect(wrapper.text()).toBe('Connected');
  });

  it('applies green styles for connected status', () => {
    const wrapper = mount(StatusBadge, {
      props: { status: 'connected', label: 'Connected' },
    });

    expect(wrapper.find('[data-testid="status-badge-connected"]').exists()).toBe(true);
    expect(wrapper.html()).toContain('bg-green-100');
  });

  it('applies red styles for error status', () => {
    const wrapper = mount(StatusBadge, {
      props: { status: 'error', label: 'Error' },
    });

    expect(wrapper.find('[data-testid="status-badge-error"]').exists()).toBe(true);
    expect(wrapper.html()).toContain('bg-red-100');
  });

  it('applies amber styles for warning status', () => {
    const wrapper = mount(StatusBadge, {
      props: { status: 'warning', label: 'Warning' },
    });

    expect(wrapper.find('[data-testid="status-badge-warning"]').exists()).toBe(true);
    expect(wrapper.html()).toContain('bg-amber-100');
  });

  it('applies gray styles for inactive status', () => {
    const wrapper = mount(StatusBadge, {
      props: { status: 'inactive', label: 'Inactive' },
    });

    expect(wrapper.find('[data-testid="status-badge-inactive"]').exists()).toBe(true);
    expect(wrapper.html()).toContain('bg-gray-100');
  });
});
