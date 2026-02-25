import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ref, onMounted, onUnmounted } from 'vue';
import { useDashboard } from '../useDashboard';

vi.stubGlobal('onMounted', onMounted);
vi.stubGlobal('onUnmounted', onUnmounted);

const mockHealthReady = ref({ ready: true, checks: { database: 'ok', pollers: 'ok' } });
const mockImapAccounts = ref([
  {
    id: 'acc-1',
    connectionConfig: { username: 'intake@test.com' },
    health: { connectionState: 'CONNECTED', lastSuccessfulPoll: new Date().toISOString(), consecutiveErrors: 0, lastError: null },
    isActive: true,
  },
  {
    id: 'acc-2',
    connectionConfig: { username: 'intake-hr@test.com' },
    health: { connectionState: 'ERROR', lastSuccessfulPoll: null, consecutiveErrors: 3, lastError: 'timeout' },
    isActive: true,
  },
]);
const mockEmails = ref([
  {
    id: 'email-1',
    subject: 'Test Email',
    sender: 'sender@test.com',
    recipients: ['recipient@test.com'],
    ingestedAt: new Date().toISOString(),
  },
]);
const mockRules = ref([
  { id: 'rule-1', name: 'Rule 1', isActive: true },
  { id: 'rule-2', name: 'Rule 2', isActive: false },
]);
const mockEntities = ref([
  { id: 'ent-1', name: 'Entity 1', isActive: true },
  { id: 'ent-2', name: 'Entity 2', isActive: false },
]);

vi.stubGlobal('useAsyncData', vi.fn((key: string) => {
  if (key === 'dashboard-health') return { data: mockHealthReady, status: ref('success'), refresh: vi.fn() };
  if (key === 'dashboard-imap') return { data: mockImapAccounts, status: ref('success'), refresh: vi.fn() };
  if (key === 'dashboard-emails') return { data: mockEmails, status: ref('success'), refresh: vi.fn() };
  if (key === 'dashboard-rules') return { data: mockRules, status: ref('success'), refresh: vi.fn() };
  if (key === 'dashboard-entities') return { data: mockEntities, status: ref('success'), refresh: vi.fn() };
  return { data: ref(null), status: ref('success'), refresh: vi.fn() };
}));

vi.stubGlobal('useApi', vi.fn());

describe('useDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns health status for healthy system', async () => {
    const result = await useDashboard();
    expect(result.healthLabel.value).toBe('All Systems Healthy');
    expect(result.healthDotColor.value).toBe('bg-green-500');
  });

  it('returns degraded health when not ready', async () => {
    mockHealthReady.value = { ready: false, checks: { database: 'ok', pollers: 'error' } };
    const result = await useDashboard();
    expect(result.healthLabel.value).toBe('Degraded');
    mockHealthReady.value = { ready: true, checks: { database: 'ok', pollers: 'ok' } };
  });

  it('computes active rules count', async () => {
    const result = await useDashboard();
    expect(result.activeRulesCount.value).toBe(1);
  });

  it('computes entity counts', async () => {
    const result = await useDashboard();
    expect(result.totalEntities.value).toBe(2);
    expect(result.activeEntities.value).toBe(1);
    expect(result.inactiveEntities.value).toBe(1);
  });

  it('computes email count', async () => {
    const result = await useDashboard();
    expect(result.emailCount.value).toBe(1);
  });

  it('returns green dot for connected IMAP accounts', async () => {
    const result = await useDashboard();
    const account = mockImapAccounts.value[0];
    expect(result.getAccountHealthDot(account as any)).toBe('bg-green-500');
  });

  it('returns yellow dot for erroring IMAP accounts', async () => {
    const result = await useDashboard();
    const account = mockImapAccounts.value[1];
    expect(result.getAccountHealthDot(account as any)).toBe('bg-yellow-500');
  });

  it('returns retry text for erroring accounts', async () => {
    const result = await useDashboard();
    const account = mockImapAccounts.value[1];
    expect(result.getAccountStatusText(account as any)).toContain('3 consecutive errors');
  });

  it('returns null status text for connected accounts with poll time', async () => {
    const result = await useDashboard();
    const account = mockImapAccounts.value[0];
    expect(result.getAccountStatusText(account as any)).toBeNull();
  });

  it('formats poll time', async () => {
    const result = await useDashboard();
    expect(result.formatPollTime(null)).toBe('Never polled');
    expect(result.formatPollTime(new Date().toISOString())).toContain('Polled');
  });

  it('extracts email recipient', async () => {
    const result = await useDashboard();
    expect(result.getEmailRecipient({ recipients: ['test@test.com'] } as any)).toBe('test@test.com');
    expect(result.getEmailRecipient({ recipients: [] } as any)).toBe('unknown');
  });
});
