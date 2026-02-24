import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useImapAccounts } from '../useImapAccounts';

const mockToast = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };
vi.stubGlobal('useAppToast', vi.fn(() => ({ toast: mockToast })));
vi.stubGlobal(
  'useAuthStore',
  vi.fn(() => ({ clearSession: vi.fn(), user: null, isAuthenticated: false })),
);

// useApi is auto-imported globally in Nuxt — stub it as a global
const mockUseApi = vi.fn();
vi.stubGlobal('useApi', mockUseApi);

describe('useImapAccounts', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mockUseApi.mockReset();
    mockToast.success.mockReset();
    mockToast.error.mockReset();
  });

  it('createAccount calls POST and shows success toast', async () => {
    const mockAccount = { id: 'acc-1', name: 'Test Account' };
    mockUseApi.mockResolvedValueOnce(mockAccount);

    const { createAccount } = useImapAccounts();
    const result = await createAccount({
      name: 'Test Account',
      connectionConfig: {
        host: 'imap.example.com',
        port: 993,
        username: 'user@example.com',
        password: 'secret123456',
      },
    });

    expect(result).toEqual(mockAccount);
    expect(mockUseApi).toHaveBeenCalledWith('/api/imap-accounts', {
      method: 'POST',
      body: expect.objectContaining({ name: 'Test Account' }),
    });
    expect(mockToast.success).toHaveBeenCalledWith('IMAP account created successfully');
  });

  it('deleteAccount calls DELETE and shows success toast', async () => {
    mockUseApi.mockResolvedValueOnce(undefined);

    const { deleteAccount } = useImapAccounts();
    await deleteAccount('acc-1');

    expect(mockUseApi).toHaveBeenCalledWith('/api/imap-accounts/acc-1', { method: 'DELETE' });
    expect(mockToast.success).toHaveBeenCalledWith('IMAP account deleted');
  });

  it('testConnection shows success toast when connection succeeds', async () => {
    mockUseApi.mockResolvedValueOnce({ success: true });

    const { testConnection } = useImapAccounts();
    const result = await testConnection('acc-1');

    expect(result).toEqual({ success: true });
    expect(mockUseApi).toHaveBeenCalledWith('/api/imap-accounts/acc-1/test', { method: 'POST' });
    expect(mockToast.success).toHaveBeenCalledWith('Connection test successful');
  });

  it('testConnection shows error toast when connection fails', async () => {
    mockUseApi.mockResolvedValueOnce({ success: false, error: 'Connection refused' });

    const { testConnection } = useImapAccounts();
    const result = await testConnection('acc-1');

    expect(result).toEqual({ success: false, error: 'Connection refused' });
    expect(mockToast.error).toHaveBeenCalledWith('Connection test failed: Connection refused');
  });

  it('sets loading state during mutations', async () => {
    let resolvePromise: (value: unknown) => void;
    const promise = new Promise((resolve) => {
      resolvePromise = resolve;
    });
    mockUseApi.mockReturnValueOnce(promise);

    const { createAccount, isCreating } = useImapAccounts();
    expect(isCreating.value).toBe(false);

    const createPromise = createAccount({
      name: 'Test',
      connectionConfig: {
        host: 'imap.example.com',
        port: 993,
        username: 'user@example.com',
        password: 'secret123456',
      },
    });

    // Need to wait a tick for the async function to start
    await Promise.resolve();
    expect(isCreating.value).toBe(true);

    resolvePromise!({ id: 'acc-1', name: 'Test' });
    await createPromise;

    expect(isCreating.value).toBe(false);
  });
});
