import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import type { IngestedEmailDto } from '~/types/emails';

const mockToast = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };
vi.stubGlobal('useAppToast', vi.fn(() => ({ toast: mockToast })));

vi.mock('~/composables/useApi', () => ({
  useApi: vi.fn(),
}));

let mockAuthStore = {
  user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
  isAuthenticated: true,
  isSuperAdmin: true,
  username: 'admin',
  clearSession: vi.fn(),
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
    bodyText: 'This is the body text of the test email.',
    bodyHtml: null,
    attachmentsRef: [],
    headers: { From: 'sender@example.com' },
    ingestedAt: new Date().toISOString(),
    deletedFromImapAt: null,
    ...overrides,
  };
}

// Test the page indirectly through its child components
// since the page wraps components with useAsyncData which is hard to mock at page level.
import EmailList from '~/components/features/emails/EmailList.vue';
import EmailFilterPanel from '~/components/features/emails/EmailFilterPanel.vue';

describe('Email List Page', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mockAuthStore = {
      user: { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const },
      isAuthenticated: true,
      isSuperAdmin: true,
      username: 'admin',
      clearSession: vi.fn(),
    };
    vi.mocked(useAuthStore as ReturnType<typeof vi.fn>).mockReturnValue(mockAuthStore);
  });

  it('EmailList renders with mock email data', () => {
    const emails = [
      createMockEmail({ id: 'email-1', subject: 'First Email' }),
      createMockEmail({ id: 'email-2', subject: 'Second Email' }),
    ];

    const wrapper = mount(EmailList, {
      props: { emails, isLoading: false, limit: 25, offset: 0, hasMore: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.findAll('[data-testid="email-card"]')).toHaveLength(2);
    expect(wrapper.text()).toContain('First Email');
    expect(wrapper.text()).toContain('Second Email');
  });

  it('EmailFilterPanel renders with filter dropdown data', () => {
    const wrapper = mount(EmailFilterPanel, {
      props: {
        filters: {},
        childEmails: [
          {
            id: 'ce-1',
            address: 'user@example.com',
            displayName: 'User',
            notes: null,
            imapAccountId: 'acc-1',
            isActive: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
        categories: [
          {
            id: 'cat-1',
            name: 'Support',
            description: null,
            metadata: {},
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
        isLoadingChildEmails: false,
        isLoadingCategories: false,
      },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.find('[data-testid="email-filter-panel"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="email-keyword-input"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="email-child-email-select"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="email-category-select"]').exists()).toBe(true);
  });

  it('EmailList shows empty state when no emails match', () => {
    const wrapper = mount(EmailList, {
      props: { emails: [], isLoading: false, limit: 25, offset: 0, hasMore: false },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    expect(wrapper.text()).toContain('No emails found');
    expect(wrapper.text()).toContain('Try adjusting your search filters');
  });

  it('EmailList pagination emits correct offset values', async () => {
    const emails = Array.from({ length: 25 }, (_, i) =>
      createMockEmail({ id: `email-${i}` }),
    );

    const wrapper = mount(EmailList, {
      props: { emails, isLoading: false, limit: 25, offset: 0, hasMore: true },
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>', props: ['to'] },
        },
      },
    });

    await wrapper.find('[data-testid="next-page-btn"]').trigger('click');

    const emitted = wrapper.emitted('update:offset');
    expect(emitted).toBeDefined();
    expect(emitted![0]![0]).toBe(25);
  });
});
