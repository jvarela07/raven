import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';

// We need to import the store factory after setting up the pinia
// Import directly since auto-imports are mocked in test-setup
import { useAuthStore } from '../auth';

describe('useAuthStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.mocked($fetch).mockReset();
    vi.mocked(navigateTo).mockReset();
  });

  it('starts with no user', () => {
    const auth = useAuthStore();

    expect(auth.user).toBeNull();
    expect(auth.isAuthenticated).toBe(false);
    expect(auth.isSuperAdmin).toBe(false);
    expect(auth.username).toBe('');
  });

  it('login sets user on success', async () => {
    const mockUser = { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const };
    vi.mocked($fetch).mockResolvedValueOnce({ data: { user: mockUser } });

    const auth = useAuthStore();
    await auth.login({ username: 'admin', password: 'password123456' });

    expect(auth.user).toEqual(mockUser);
    expect(auth.isAuthenticated).toBe(true);
    expect(auth.isSuperAdmin).toBe(true);
    expect(auth.username).toBe('admin');
  });

  it('login throws on invalid credentials', async () => {
    vi.mocked($fetch).mockRejectedValueOnce(new Error('Invalid credentials'));

    const auth = useAuthStore();
    await expect(auth.login({ username: 'admin', password: 'wrong' })).rejects.toThrow(
      'Invalid credentials',
    );

    expect(auth.user).toBeNull();
    expect(auth.isAuthenticated).toBe(false);
  });

  it('logout clears user and navigates to login', async () => {
    const mockUser = { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const };
    vi.mocked($fetch).mockResolvedValueOnce({ data: { user: mockUser } });

    const auth = useAuthStore();
    await auth.login({ username: 'admin', password: 'password123456' });

    vi.mocked($fetch).mockResolvedValueOnce({});
    await auth.logout();

    expect(auth.user).toBeNull();
    expect(auth.isAuthenticated).toBe(false);
    expect(navigateTo).toHaveBeenCalledWith('/login');
  });

  it('fetchMe sets user on success', async () => {
    const mockUser = { id: '1', username: 'admin', role: 'VIEWER' as const };
    vi.mocked($fetch).mockResolvedValueOnce({ data: { user: mockUser } });

    const auth = useAuthStore();
    await auth.fetchMe();

    expect(auth.user).toEqual(mockUser);
    expect(auth.isAuthenticated).toBe(true);
    expect(auth.isSuperAdmin).toBe(false);
  });

  it('fetchMe clears user on error', async () => {
    vi.mocked($fetch).mockRejectedValueOnce(new Error('Unauthorized'));

    const auth = useAuthStore();
    await auth.fetchMe();

    expect(auth.user).toBeNull();
    expect(auth.isAuthenticated).toBe(false);
  });

  it('clearSession sets user to null', async () => {
    const mockUser = { id: '1', username: 'admin', role: 'SUPER_ADMIN' as const };
    vi.mocked($fetch).mockResolvedValueOnce({ data: { user: mockUser } });

    const auth = useAuthStore();
    await auth.login({ username: 'admin', password: 'password123456' });

    auth.clearSession();

    expect(auth.user).toBeNull();
    expect(auth.isAuthenticated).toBe(false);
  });
});
