import { defineStore } from 'pinia';
import type { AuthUser } from '~/types/auth';
import type { ApiResponse } from '~/types/api';

export const useAuthStore = defineStore('auth', () => {
  // State
  const user = ref<AuthUser | null>(null);

  // Getters
  const isAuthenticated = computed(() => user.value !== null);
  const isSuperAdmin = computed(() => user.value?.role === 'SUPER_ADMIN');
  const username = computed(() => user.value?.username ?? '');

  // Actions
  // Uses $fetch directly to avoid circular dependency (useApi depends on useAuthStore)
  async function login(credentials: { username: string; password: string }) {
    const response = await $fetch<ApiResponse<{ user: AuthUser }>>('/api/auth/login', {
      method: 'POST',
      body: credentials,
      credentials: 'include',
    });
    user.value = response.data.user;
    const sessionHint = useCookie('raven-session-hint', { maxAge: 60 * 60 * 24 });
    sessionHint.value = '1';
  }

  async function logout() {
    try {
      await $fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Logout should clear state even if the request fails
    }
    user.value = null;
    const sessionHint = useCookie('raven-session-hint');
    sessionHint.value = null;
    await navigateTo('/login');
  }

  async function fetchMe() {
    try {
      const response = await $fetch<ApiResponse<{ user: AuthUser }>>('/api/auth/me', {
        credentials: 'include',
      });
      user.value = response.data.user;
    } catch {
      user.value = null;
    }
  }

  function clearSession() {
    user.value = null;
  }

  return {
    user: readonly(user),
    isAuthenticated,
    isSuperAdmin,
    username,
    login,
    logout,
    fetchMe,
    clearSession,
  };
});
