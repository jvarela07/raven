export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuthStore();

  // Skip auth check for login page
  if (to.path === '/login') {
    if (auth.isAuthenticated) {
      return navigateTo('/dashboard');
    }
    return;
  }

  // Check session on server-side render or if no cached user
  if (!auth.isAuthenticated) {
    await auth.fetchMe();
    if (!auth.isAuthenticated) {
      return navigateTo('/login');
    }
  }
});
