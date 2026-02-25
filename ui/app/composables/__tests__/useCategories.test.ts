import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useCategories } from '../useCategories';

const mockToast = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };
vi.stubGlobal('useAppToast', vi.fn(() => ({ toast: mockToast })));
vi.stubGlobal(
  'useAuthStore',
  vi.fn(() => ({ clearSession: vi.fn(), user: null, isAuthenticated: false })),
);

const mockUseApi = vi.fn();
vi.stubGlobal('useApi', mockUseApi);

describe('useCategories', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mockUseApi.mockReset();
    mockToast.success.mockReset();
    mockToast.error.mockReset();
  });

  it('createCategory calls POST and shows success toast', async () => {
    const mockCategory = { id: 'cat-1', name: 'Support' };
    mockUseApi.mockResolvedValueOnce(mockCategory);

    const { createCategory } = useCategories();
    const result = await createCategory({ name: 'Support' });

    expect(result).toEqual(mockCategory);
    expect(mockUseApi).toHaveBeenCalledWith('/api/categories', {
      method: 'POST',
      body: { name: 'Support' },
    });
    expect(mockToast.success).toHaveBeenCalledWith('Category created successfully');
  });

  it('deleteCategory calls DELETE and shows success toast', async () => {
    mockUseApi.mockResolvedValueOnce(undefined);

    const { deleteCategory } = useCategories();
    await deleteCategory('cat-1');

    expect(mockUseApi).toHaveBeenCalledWith('/api/categories/cat-1', { method: 'DELETE' });
    expect(mockToast.success).toHaveBeenCalledWith('Category deleted');
  });

  it('addMembers calls POST to category members endpoint', async () => {
    mockUseApi.mockResolvedValueOnce({ added: 3 });

    const { addMembers } = useCategories();
    const result = await addMembers('cat-1', ['ce-1', 'ce-2', 'ce-3']);

    expect(mockUseApi).toHaveBeenCalledWith('/api/categories/cat-1/members', {
      method: 'POST',
      body: { childEmailIds: ['ce-1', 'ce-2', 'ce-3'] },
    });
    expect(mockToast.success).toHaveBeenCalledWith('3 member(s) added');
    expect(result).toEqual({ added: 3 });
  });

  it('removeMembers calls DELETE to category members endpoint', async () => {
    mockUseApi.mockResolvedValueOnce({ removed: 2 });

    const { removeMembers } = useCategories();
    const result = await removeMembers('cat-1', ['ce-1', 'ce-2']);

    expect(mockUseApi).toHaveBeenCalledWith('/api/categories/cat-1/members', {
      method: 'DELETE',
      body: { childEmailIds: ['ce-1', 'ce-2'] },
    });
    expect(mockToast.success).toHaveBeenCalledWith('2 member(s) removed');
    expect(result).toEqual({ removed: 2 });
  });

  it('sets loading state during mutations', async () => {
    let resolvePromise: (value: unknown) => void;
    const promise = new Promise((resolve) => {
      resolvePromise = resolve;
    });
    mockUseApi.mockReturnValueOnce(promise);

    const { createCategory, isCreating } = useCategories();
    expect(isCreating.value).toBe(false);

    const createPromise = createCategory({ name: 'Test' });

    await Promise.resolve();
    expect(isCreating.value).toBe(true);

    resolvePromise!({ id: 'cat-1', name: 'Test' });
    await createPromise;

    expect(isCreating.value).toBe(false);
  });
});
