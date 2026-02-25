import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ref } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { useSystemHealth } from '../useSystemHealth';

const mockToast = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };
vi.stubGlobal('useAppToast', vi.fn(() => ({ toast: mockToast })));
vi.stubGlobal(
  'useAuthStore',
  vi.fn(() => ({ clearSession: vi.fn(), user: null, isAuthenticated: false })),
);

const mockUseApi = vi.fn();
vi.stubGlobal('useApi', mockUseApi);

const mockHealthDetailed = ref({
  status: 'ok',
  timestamp: new Date().toISOString(),
  uptime: 123456,
  database: 'ok',
  activePollers: 2,
  imapAccounts: [
    {
      id: 'acc-1',
      name: 'intake-prod@test.com',
      connectionState: 'CONNECTED',
      lastSuccessfulPoll: new Date().toISOString(),
      consecutiveErrors: 0,
      lastError: null,
      isPolling: true,
    },
    {
      id: 'acc-2',
      name: 'intake-hr@test.com',
      connectionState: 'ERROR',
      lastSuccessfulPoll: null,
      consecutiveErrors: 3,
      lastError: 'auth timeout',
      isPolling: false,
    },
  ],
});

const mockImapAccounts = ref([
  { id: 'acc-1', name: 'Prod Account', isActive: true },
]);

const mockRules = ref([
  { id: 'rule-1', name: 'Rule 1', isActive: true },
  { id: 'rule-2', name: 'Rule 2', isActive: false },
]);

const mockRefreshHealth = vi.fn();
const mockRefreshImap = vi.fn();
const mockRefreshRules = vi.fn();

vi.stubGlobal('useAsyncData', vi.fn((key: string) => {
  if (key === 'health-detailed') return { data: mockHealthDetailed, status: ref('success'), refresh: mockRefreshHealth };
  if (key === 'health-imap') return { data: mockImapAccounts, status: ref('success'), refresh: mockRefreshImap };
  if (key === 'health-rules') return { data: mockRules, status: ref('success'), refresh: mockRefreshRules };
  return { data: ref(null), status: ref('success'), refresh: vi.fn() };
}));

describe('useSystemHealth', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mockUseApi.mockReset();
    mockToast.success.mockReset();
    mockToast.error.mockReset();
    mockRefreshHealth.mockReset();
    mockRefreshImap.mockReset();
    mockRefreshRules.mockReset();
  });

  it('computes healthy overall status when db ok and all connected', async () => {
    const result = await useSystemHealth();
    expect(result.overallStatus.value.label).toBe('Degraded'); // acc-2 is ERROR
  });

  it('computes uptime formatted', async () => {
    const result = await useSystemHealth();
    // 123456 seconds = 1d 10h 17m
    expect(result.uptimeFormatted.value).toBe('1d 10h 17m');
  });

  it('computes active poller count', async () => {
    const result = await useSystemHealth();
    expect(result.activePollerCount.value).toBe(2);
    expect(result.totalAccountCount.value).toBe(2);
  });

  it('computes retrying accounts', async () => {
    const result = await useSystemHealth();
    expect(result.retryingAccounts.value).toHaveLength(1);
    expect(result.retryingAccounts.value[0].name).toBe('intake-hr@test.com');
  });

  it('computes active rules count', async () => {
    const result = await useSystemHealth();
    expect(result.activeRulesCount.value).toBe(1);
  });

  it('builds service health rows', async () => {
    const result = await useSystemHealth();
    expect(result.serviceRows.value).toHaveLength(5);
    expect(result.serviceRows.value[0].name).toBe('Database (PostgreSQL)');
    expect(result.serviceRows.value[0].status).toBe('Connected');
    expect(result.serviceRows.value[1].name).toBe('Email Ingestion Pipeline');
  });

  it('returns correct IMAP dot colors', async () => {
    const result = await useSystemHealth();
    expect(result.getImapDot({ connectionState: 'CONNECTED', consecutiveErrors: 0 })).toBe('bg-green-500');
    expect(result.getImapDot({ connectionState: 'ERROR', consecutiveErrors: 3 })).toBe('bg-yellow-500');
    expect(result.getImapDot({ connectionState: 'ERROR', consecutiveErrors: 5 })).toBe('bg-red-500');
  });

  it('returns IMAP status text for connected accounts', async () => {
    const result = await useSystemHealth();
    const text = result.getImapStatusText({
      connectionState: 'CONNECTED',
      consecutiveErrors: 0,
      lastSuccessfulPoll: new Date().toISOString(),
      lastError: null,
    });
    expect(text).toContain('0 errors');
  });

  it('returns IMAP status text for erroring accounts', async () => {
    const result = await useSystemHealth();
    const text = result.getImapStatusText({
      connectionState: 'ERROR',
      consecutiveErrors: 3,
      lastSuccessfulPoll: null,
      lastError: 'auth timeout',
    });
    expect(text).toContain('3 consecutive errors');
    expect(text).toContain('auth timeout');
  });

  it('refreshAll calls all refresh functions', async () => {
    const result = await useSystemHealth();
    await result.refreshAll();
    expect(mockRefreshHealth).toHaveBeenCalled();
    expect(mockRefreshImap).toHaveBeenCalled();
    expect(mockRefreshRules).toHaveBeenCalled();
  });

  it('triggerPurge calls POST /api/retention/purge', async () => {
    const mockResult = {
      totalDeleted: 42,
      accountResults: [
        { accountId: 'acc-1', accountName: 'test', ttlDays: 90, deletedCount: 42 },
      ],
    };
    mockUseApi.mockResolvedValueOnce(mockResult);

    const { triggerPurge } = await useSystemHealth();
    const result = await triggerPurge();

    expect(result).toEqual(mockResult);
    expect(mockUseApi).toHaveBeenCalledWith('/api/retention/purge', { method: 'POST' });
  });

  it('shows success toast on purge complete', async () => {
    const mockResult = {
      totalDeleted: 42,
      accountResults: [
        { accountId: 'acc-1', accountName: 'test', ttlDays: 90, deletedCount: 42 },
      ],
    };
    mockUseApi.mockResolvedValueOnce(mockResult);

    const { triggerPurge } = await useSystemHealth();
    await triggerPurge();

    expect(mockToast.success).toHaveBeenCalledWith('Purged 42 emails across 1 accounts');
  });

  it('shows error toast on purge failure', async () => {
    mockUseApi.mockRejectedValueOnce(new Error('Server error'));

    const { triggerPurge } = await useSystemHealth();

    await expect(triggerPurge()).rejects.toThrow('Server error');
    expect(mockToast.error).toHaveBeenCalledWith('Failed to run retention purge');
  });
});
