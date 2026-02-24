import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import EmailDetailView from '../EmailDetailView.vue';
import type { IngestedEmailDto } from '~/types/emails';

let mockAuthStore = {
  user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
  isAuthenticated: true,
  isSuperAdmin: true,
  username: 'admin',
};

vi.mock('~/stores/auth', () => ({
  useAuthStore: vi.fn(() => mockAuthStore),
}));
vi.stubGlobal('useAuthStore', vi.fn(() => mockAuthStore));

function createMockEmail(overrides: Partial<IngestedEmailDto> = {}): IngestedEmailDto {
  return {
    id: 'email-1',
    imapAccountId: 'acc-1',
    childEmailId: 'ce-1',
    messageId: '<msg-123@example.com>',
    subject: 'Test Email Subject',
    sender: 'sender@example.com',
    recipients: ['recipient@example.com', 'cc@example.com'],
    dateReceived: '2026-02-20T10:30:00.000Z',
    bodyText: 'This is the plain text body content.',
    bodyHtml: '<p>This is the <strong>HTML</strong> body.</p>',
    attachmentsRef: [],
    headers: {
      From: 'sender@example.com',
      To: 'recipient@example.com',
      Subject: 'Test Email Subject',
      'Content-Type': 'text/plain',
    },
    ingestedAt: '2026-02-20T10:31:00.000Z',
    deletedFromImapAt: null,
    ...overrides,
  };
}

describe('EmailDetailView', () => {
  beforeEach(() => {
    mockAuthStore = {
      user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
      isAuthenticated: true,
      isSuperAdmin: true,
      username: 'admin',
    };
    vi.mocked(useAuthStore as ReturnType<typeof vi.fn>).mockReturnValue(mockAuthStore);
  });

  it('renders email metadata correctly', () => {
    const email = createMockEmail();

    const wrapper = mount(EmailDetailView, {
      props: { email },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="detail-subject"]').text()).toBe('Test Email Subject');
    expect(wrapper.find('[data-testid="detail-sender"]').text()).toBe('sender@example.com');
    expect(wrapper.find('[data-testid="detail-recipients"]').text()).toBe(
      'recipient@example.com, cc@example.com',
    );
    expect(wrapper.find('[data-testid="detail-message-id"]').text()).toBe('<msg-123@example.com>');
  });

  it('renders plain text body by default', () => {
    const email = createMockEmail();

    const wrapper = mount(EmailDetailView, {
      props: { email },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="body-text"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="body-text"]').text()).toContain(
      'This is the plain text body content.',
    );
    expect(wrapper.find('[data-testid="body-html-container"]').exists()).toBe(false);
  });

  it('toggles to HTML view in sandboxed iframe', async () => {
    const email = createMockEmail();

    const wrapper = mount(EmailDetailView, {
      props: { email },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    // HTML toggle button should exist since bodyHtml is present
    const htmlBtn = wrapper.find('[data-testid="view-html-btn"]');
    expect(htmlBtn.exists()).toBe(true);

    await htmlBtn.trigger('click');

    // Now HTML view should be shown
    expect(wrapper.find('[data-testid="body-html-container"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="body-text"]').exists()).toBe(false);

    // Check iframe has sandbox="" attribute (no permissions)
    const iframe = wrapper.find('[data-testid="body-html-iframe"]');
    expect(iframe.exists()).toBe(true);
    expect(iframe.attributes('sandbox')).toBe('');
    expect(iframe.attributes('referrerpolicy')).toBe('no-referrer');
  });

  it('hides HTML toggle when no bodyHtml', () => {
    const email = createMockEmail({ bodyHtml: null });

    const wrapper = mount(EmailDetailView, {
      props: { email },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="view-html-btn"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="view-text-btn"]').exists()).toBe(false);
  });

  it('renders attachments list when present', () => {
    const email = createMockEmail({
      attachmentsRef: ['document.pdf', 'image.png', 'spreadsheet.xlsx'],
    });

    const wrapper = mount(EmailDetailView, {
      props: { email },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="attachments-list"]').exists()).toBe(true);

    const items = wrapper.findAll('[data-testid="attachment-item"]');
    expect(items).toHaveLength(3);
    expect(wrapper.text()).toContain('document.pdf');
    expect(wrapper.text()).toContain('image.png');
    expect(wrapper.text()).toContain('spreadsheet.xlsx');
  });

  it('hides attachments section when no attachments', () => {
    const email = createMockEmail({ attachmentsRef: [] });

    const wrapper = mount(EmailDetailView, {
      props: { email },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="attachments-list"]').exists()).toBe(false);
  });

  it('renders collapsible headers section', async () => {
    const email = createMockEmail();

    const wrapper = mount(EmailDetailView, {
      props: { email },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    // Headers should be collapsed by default
    expect(wrapper.find('[data-testid="headers-content"]').exists()).toBe(false);

    // Click to expand
    const headerCard = wrapper.find('[data-testid="headers-toggle-icon"]');
    await headerCard.element.closest('.cursor-pointer')!.dispatchEvent(new Event('click'));
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="headers-content"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('From:');
    expect(wrapper.text()).toContain('sender@example.com');
  });

  it('shows (no subject) for emails without subject', () => {
    const email = createMockEmail({ subject: '' });

    const wrapper = mount(EmailDetailView, {
      props: { email },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="detail-subject"]').text()).toBe('(no subject)');
  });
});
