export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuthStore();

  // Skip auth check for login page
  if (to.path === '/login') {
    if (auth.isAuthenticated) {
      return navigateTo('/dashboard');
    }
    return;
  }

  // Check session — skip API call if no session hint cookie exists
  if (!auth.isAuthenticated) {
    const sessionHint = useCookie('raven-session-hint');
    if (!sessionHint.value) {
      return navigateTo('/login');
    }
    await auth.fetchMe();
    if (!auth.isAuthenticated) {
      sessionHint.value = null;
      return navigateTo('/login');
    }
  }
});
