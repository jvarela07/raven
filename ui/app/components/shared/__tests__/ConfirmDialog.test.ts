import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import ConfirmDialog from '../ConfirmDialog.vue';

describe('ConfirmDialog', () => {
  it('accepts required props', () => {
    const wrapper = mount(ConfirmDialog, {
      props: {
        open: true,
        title: 'Delete account?',
        description: 'This action cannot be undone.',
        confirmLabel: 'Delete',
        variant: 'danger',
      },
      attachTo: document.body,
    });

    // Component mounts without error
    expect(wrapper.exists()).toBe(true);
    wrapper.unmount();
  });

  it('defaults confirmLabel to Confirm and variant to default', () => {
    const wrapper = mount(ConfirmDialog, {
      props: {
        open: false,
        title: 'Test',
        description: 'Test description',
      },
    });

    expect(wrapper.props('confirmLabel')).toBe('Confirm');
    expect(wrapper.props('variant')).toBe('default');
  });

  it('emits update:open with false when handleConfirm is called', async () => {
    const wrapper = mount(ConfirmDialog, {
      props: {
        open: true,
        title: 'Delete?',
        description: 'Are you sure?',
        confirmLabel: 'Delete',
      },
      attachTo: document.body,
    });

    // Call the internal method directly via the component instance
    // since AlertDialog teleports content making DOM testing unreliable
    (wrapper.vm as unknown as { handleConfirm: () => void }).handleConfirm();
    await wrapper.vm.$nextTick();

    expect(wrapper.emitted('confirm')).toHaveLength(1);
    expect(wrapper.emitted('update:open')).toBeTruthy();
    expect(wrapper.emitted('update:open')![0]).toEqual([false]);

    wrapper.unmount();
  });

  it('emits update:open with false when handleCancel is called', async () => {
    const wrapper = mount(ConfirmDialog, {
      props: {
        open: true,
        title: 'Delete?',
        description: 'Are you sure?',
      },
      attachTo: document.body,
    });

    (wrapper.vm as unknown as { handleCancel: () => void }).handleCancel();
    await wrapper.vm.$nextTick();

    expect(wrapper.emitted('cancel')).toHaveLength(1);
    expect(wrapper.emitted('update:open')).toBeTruthy();
    expect(wrapper.emitted('update:open')![0]).toEqual([false]);

    wrapper.unmount();
  });
});
