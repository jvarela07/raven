import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useExternalEntities } from '../useExternalEntities';

const mockToast = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };
vi.stubGlobal('useAppToast', vi.fn(() => ({ toast: mockToast })));
vi.stubGlobal(
  'useAuthStore',
  vi.fn(() => ({ clearSession: vi.fn(), user: null, isAuthenticated: false })),
);

const mockUseApi = vi.fn();
vi.stubGlobal('useApi', mockUseApi);

describe('useExternalEntities', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mockUseApi.mockReset();
    mockToast.success.mockReset();
    mockToast.error.mockReset();
  });

  it('createEntity calls POST and returns entity with API key', async () => {
    const mockResult = {
      entity: { id: 'ent-1', name: 'Test Entity' },
      apiKey: 'raven_abc123',
    };
    mockUseApi.mockResolvedValueOnce(mockResult);

    const { createEntity } = useExternalEntities();
    const result = await createEntity({ name: 'Test Entity' });

    expect(result).toEqual(mockResult);
    expect(mockUseApi).toHaveBeenCalledWith('/api/external-entities', {
      method: 'POST',
      body: { name: 'Test Entity' },
    });
    expect(mockToast.success).toHaveBeenCalledWith('External entity created successfully');
  });

  it('deleteEntity calls DELETE and shows success toast', async () => {
    mockUseApi.mockResolvedValueOnce(undefined);

    const { deleteEntity } = useExternalEntities();
    await deleteEntity('ent-1');

    expect(mockUseApi).toHaveBeenCalledWith('/api/external-entities/ent-1', { method: 'DELETE' });
    expect(mockToast.success).toHaveBeenCalledWith('External entity deleted');
  });

  it('setCategoryAccess calls PUT with correct URL and body', async () => {
    const mockAccess = { categoryId: 'cat-1', externalEntityId: 'ent-1', status: 'RELEASED' };
    mockUseApi.mockResolvedValueOnce(mockAccess);

    const { setCategoryAccess } = useExternalEntities();
    const result = await setCategoryAccess('ent-1', 'cat-1', 'RELEASED');

    expect(result).toEqual(mockAccess);
    expect(mockUseApi).toHaveBeenCalledWith(
      '/api/external-entities/ent-1/categories/cat-1/access',
      { method: 'PUT', body: { status: 'RELEASED' } },
    );
    expect(mockToast.success).toHaveBeenCalledWith('Category access released');
  });

  it('sets loading state during mutations', async () => {
    let resolvePromise: (value: unknown) => void;
    const promise = new Promise((resolve) => {
      resolvePromise = resolve;
    });
    mockUseApi.mockReturnValueOnce(promise);

    const { createEntity, isCreating } = useExternalEntities();
    expect(isCreating.value).toBe(false);

    const createPromise = createEntity({ name: 'Test' });

    await Promise.resolve();
    expect(isCreating.value).toBe(true);

    resolvePromise!({ entity: { id: 'ent-1' }, apiKey: 'raven_key' });
    await createPromise;

    expect(isCreating.value).toBe(false);
  });

  it('shows error toast when createEntity fails', async () => {
    mockUseApi.mockRejectedValueOnce(new Error('Network error'));

    const { createEntity } = useExternalEntities();

    await expect(createEntity({ name: 'Test' })).rejects.toThrow('Network error');
    expect(mockToast.error).toHaveBeenCalledWith('Failed to create external entity');
  });
});
