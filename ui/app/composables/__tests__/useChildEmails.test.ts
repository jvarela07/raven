import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useChildEmails } from '../useChildEmails';

const mockToast = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };
vi.stubGlobal('useAppToast', vi.fn(() => ({ toast: mockToast })));
vi.stubGlobal(
  'useAuthStore',
  vi.fn(() => ({ clearSession: vi.fn(), user: null, isAuthenticated: false })),
);

const mockUseApi = vi.fn();
vi.stubGlobal('useApi', mockUseApi);

describe('useChildEmails', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mockUseApi.mockReset();
    mockToast.success.mockReset();
    mockToast.error.mockReset();
  });

  it('bulkAssign calls POST with correct body and shows success toast', async () => {
    mockUseApi.mockResolvedValueOnce({ assigned: 5 });

    const { bulkAssign } = useChildEmails();
    const result = await bulkAssign({
      categoryId: 'cat-1',
      childEmailIds: ['ce-1', 'ce-2', 'ce-3', 'ce-4', 'ce-5'],
    });

    expect(result).toEqual({ assigned: 5 });
    expect(mockUseApi).toHaveBeenCalledWith('/api/child-emails/bulk-assign', {
      method: 'POST',
      body: {
        categoryId: 'cat-1',
        childEmailIds: ['ce-1', 'ce-2', 'ce-3', 'ce-4', 'ce-5'],
      },
    });
    expect(mockToast.success).toHaveBeenCalledWith('5 child email(s) assigned to category');
  });

  it('bulkAssign shows error toast on failure', async () => {
    mockUseApi.mockRejectedValueOnce(new Error('Network error'));

    const { bulkAssign } = useChildEmails();

    await expect(
      bulkAssign({ categoryId: 'cat-1', childEmailIds: ['ce-1'] }),
    ).rejects.toThrow('Network error');

    expect(mockToast.error).toHaveBeenCalledWith('Failed to assign child emails to category');
  });

  it('sets isBulkAssigning loading state during mutation', async () => {
    let resolvePromise: (value: unknown) => void;
    const promise = new Promise((resolve) => {
      resolvePromise = resolve;
    });
    mockUseApi.mockReturnValueOnce(promise);

    const { bulkAssign, isBulkAssigning } = useChildEmails();
    expect(isBulkAssigning.value).toBe(false);

    const assignPromise = bulkAssign({
      categoryId: 'cat-1',
      childEmailIds: ['ce-1'],
    });

    await Promise.resolve();
    expect(isBulkAssigning.value).toBe(true);

    resolvePromise!({ assigned: 1 });
    await assignPromise;

    expect(isBulkAssigning.value).toBe(false);
  });
});
