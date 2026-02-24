import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import EmailList from '../EmailList.vue';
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
    messageId: '<msg-1@example.com>',
    subject: 'Test Email Subject',
    sender: 'sender@example.com',
    recipients: ['recipient@example.com'],
    dateReceived: new Date().toISOString(),
    bodyText: 'This is the plain text body of the email for testing purposes.',
    bodyHtml: null,
    attachmentsRef: [],
    headers: { From: 'sender@example.com', To: 'recipient@example.com' },
    ingestedAt: new Date().toISOString(),
    deletedFromImapAt: null,
    ...overrides,
  };
}

const defaultProps = {
  emails: [] as IngestedEmailDto[],
  isLoading: false,
  limit: 25,
  offset: 0,
  hasMore: false,
};

describe('EmailList', () => {
  beforeEach(() => {
    mockAuthStore = {
      user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
      isAuthenticated: true,
      isSuperAdmin: true,
      username: 'admin',
    };
    vi.mocked(useAuthStore as ReturnType<typeof vi.fn>).mockReturnValue(mockAuthStore);
  });

  it('renders email cards with correct data', () => {
    const emails = [
      createMockEmail({ id: 'email-1', subject: 'First Email', sender: 'alice@example.com' }),
      createMockEmail({ id: 'email-2', subject: 'Second Email', sender: 'bob@example.com' }),
    ];

    const wrapper = mount(EmailList, {
      props: { ...defaultProps, emails },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const cards = wrapper.findAll('[data-testid="email-card"]');
    expect(cards).toHaveLength(2);
    expect(wrapper.text()).toContain('First Email');
    expect(wrapper.text()).toContain('Second Email');
    expect(wrapper.text()).toContain('alice@example.com');
    expect(wrapper.text()).toContain('bob@example.com');
  });

  it('shows empty state when no emails', () => {
    const wrapper = mount(EmailList, {
      props: { ...defaultProps, emails: [], isLoading: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.text()).toContain('No emails found');
    expect(wrapper.text()).toContain('Try adjusting your search filters');
  });

  it('shows loading skeleton when loading', () => {
    const wrapper = mount(EmailList, {
      props: { ...defaultProps, isLoading: true },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.findAll('[data-testid="email-card"]')).toHaveLength(0);
    expect(wrapper.find('[data-testid="empty-state"]').exists()).toBe(false);
  });

  it('shows attachment indicator for emails with attachments', () => {
    const emails = [
      createMockEmail({
        id: 'email-1',
        attachmentsRef: ['document.pdf', 'image.png'],
      }),
    ];

    const wrapper = mount(EmailList, {
      props: { ...defaultProps, emails },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="email-attachments"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('2 attachments');
  });

  it('shows results summary with correct offset', () => {
    const emails = [
      createMockEmail({ id: 'email-1' }),
      createMockEmail({ id: 'email-2' }),
    ];

    const wrapper = mount(EmailList, {
      props: { ...defaultProps, emails, offset: 25 },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="results-summary"]').exists()).toBe(true);
  });

  it('emits update:offset on next page click', async () => {
    const emails = Array.from({ length: 25 }, (_, i) =>
      createMockEmail({ id: `email-${i}` }),
    );

    const wrapper = mount(EmailList, {
      props: { ...defaultProps, emails, hasMore: true, limit: 25, offset: 0 },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const nextBtn = wrapper.find('[data-testid="next-page-btn"]');
    expect(nextBtn.attributes('disabled')).toBeUndefined();

    await nextBtn.trigger('click');

    const emitted = wrapper.emitted('update:offset');
    expect(emitted).toBeDefined();
    expect(emitted![0]![0]).toBe(25);
  });

  it('disables previous button on first page', () => {
    const emails = [createMockEmail()];

    const wrapper = mount(EmailList, {
      props: { ...defaultProps, emails, offset: 0 },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const prevBtn = wrapper.find('[data-testid="prev-page-btn"]');
    expect(prevBtn.attributes('disabled')).toBeDefined();
  });

  it('disables next button when no more results', () => {
    const emails = [createMockEmail()];

    const wrapper = mount(EmailList, {
      props: { ...defaultProps, emails, hasMore: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    const nextBtn = wrapper.find('[data-testid="next-page-btn"]');
    expect(nextBtn.attributes('disabled')).toBeDefined();
  });
});
