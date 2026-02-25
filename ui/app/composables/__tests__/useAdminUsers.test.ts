import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useAdminUsers } from '../useAdminUsers';

const mockToast = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };
vi.stubGlobal('useAppToast', vi.fn(() => ({ toast: mockToast })));
vi.stubGlobal(
  'useAuthStore',
  vi.fn(() => ({ clearSession: vi.fn(), user: null, isAuthenticated: false })),
);

const mockUseApi = vi.fn();
vi.stubGlobal('useApi', mockUseApi);

describe('useAdminUsers', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mockUseApi.mockReset();
    mockToast.success.mockReset();
    mockToast.error.mockReset();
  });

  it('createUser calls POST and returns user', async () => {
    const mockUser = { id: 'user-1', username: 'testadmin', role: 'SUPER_ADMIN' };
    mockUseApi.mockResolvedValueOnce(mockUser);

    const { createUser } = useAdminUsers();
    const result = await createUser({
      username: 'testadmin',
      password: 'securepassword123',
      role: 'SUPER_ADMIN',
    });

    expect(result).toEqual(mockUser);
    expect(mockUseApi).toHaveBeenCalledWith('/api/admin-users', {
      method: 'POST',
      body: { username: 'testadmin', password: 'securepassword123', role: 'SUPER_ADMIN' },
    });
    expect(mockToast.success).toHaveBeenCalledWith('Admin user created successfully');
  });

  it('deleteUser calls DELETE and shows success toast', async () => {
    mockUseApi.mockResolvedValueOnce(undefined);

    const { deleteUser } = useAdminUsers();
    await deleteUser('user-1');

    expect(mockUseApi).toHaveBeenCalledWith('/api/admin-users/user-1', { method: 'DELETE' });
    expect(mockToast.success).toHaveBeenCalledWith('Admin user deleted');
  });

  it('changePassword calls PUT with correct URL and body', async () => {
    mockUseApi.mockResolvedValueOnce({ message: 'ok' });

    const { changePassword } = useAdminUsers();
    await changePassword('user-1', { newPassword: 'newpassword12345' });

    expect(mockUseApi).toHaveBeenCalledWith('/api/admin-users/user-1/password', {
      method: 'PUT',
      body: { newPassword: 'newpassword12345' },
    });
    expect(mockToast.success).toHaveBeenCalledWith('Password changed successfully');
  });

  it('sets loading state during mutations', async () => {
    let resolvePromise: (value: unknown) => void;
    const promise = new Promise((resolve) => {
      resolvePromise = resolve;
    });
    mockUseApi.mockReturnValueOnce(promise);

    const { createUser, isCreating } = useAdminUsers();
    expect(isCreating.value).toBe(false);

    const createPromise = createUser({
      username: 'test',
      password: 'securepassword123',
      role: 'VIEWER',
    });

    await Promise.resolve();
    expect(isCreating.value).toBe(true);

    resolvePromise!({ id: 'user-1', username: 'test' });
    await createPromise;

    expect(isCreating.value).toBe(false);
  });

  it('shows error toast when createUser fails', async () => {
    mockUseApi.mockRejectedValueOnce(new Error('Network error'));

    const { createUser } = useAdminUsers();

    await expect(
      createUser({ username: 'test', password: 'securepassword123', role: 'VIEWER' }),
    ).rejects.toThrow('Network error');
    expect(mockToast.error).toHaveBeenCalledWith('Failed to create admin user');
  });
});
