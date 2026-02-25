<script setup lang="ts">
import {
  LayoutDashboard,
  Mail,
  Inbox,
  AtSign,
  Tag,
  Route,
  Users,
  Activity,
  Shield,
  Send,
} from 'lucide-vue-next';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '~/components/ui/sheet';

const auth = useAuthStore();
const route = useRoute();

const mobileMenuOpen = ref(false);

const mainNavItems = [
  { label: 'Dashboard', icon: LayoutDashboard, to: '/dashboard', exact: true },
  { label: 'IMAP Accounts', icon: Mail, to: '/dashboard/imap-accounts' },
  { label: 'Emails', icon: Inbox, to: '/dashboard/emails' },
  { label: 'Child Emails', icon: AtSign, to: '/dashboard/child-emails' },
  { label: 'Categories', icon: Tag, to: '/dashboard/categories' },
  { label: 'Routing Rules', icon: Route, to: '/dashboard/routing-rules' },
  { label: 'External Entities', icon: Users, to: '/dashboard/external-entities' },
];

const adminNavItems = computed(() => {
  const items = [
    ...(auth.isSuperAdmin
      ? [{ label: 'Admin Users', icon: Shield, to: '/dashboard/admin-users' }]
      : []),
    { label: 'System Health', icon: Activity, to: '/dashboard/health' },
  ];
  return items;
});

function isActive(item: { to: string; exact?: boolean }): boolean {
  if (item.exact) {
    return route.path === item.to;
  }
  return route.path.startsWith(item.to);
}

// Close mobile menu on navigation
watch(() => route.path, () => {
  mobileMenuOpen.value = false;
});
</script>

<template>
  <NuxtLoadingIndicator color="hsl(var(--primary))" />
  <div class="flex h-screen overflow-hidden">
    <AppSidebar />

    <!-- Mobile sidebar -->
    <Sheet v-model:open="mobileMenuOpen">
      <SheetContent side="left" class="w-64 p-0">
        <SheetHeader class="h-16 flex items-center gap-2 px-4 border-b border-border">
          <Send class="h-5 w-5 shrink-0 text-primary" />
          <SheetTitle class="text-lg font-bold tracking-tight">Raven</SheetTitle>
        </SheetHeader>

        <nav class="py-4">
          <ul class="space-y-0.5 px-2">
            <li v-for="item in mainNavItems" :key="item.to">
              <NuxtLink
                :to="item.to"
                class="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors"
                :class="
                  isActive(item)
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                "
              >
                <component :is="item.icon" class="h-4 w-4 shrink-0" />
                <span>{{ item.label }}</span>
              </NuxtLink>
            </li>

            <!-- Administration section -->
            <li class="pt-4 pb-1 px-3">
              <span class="text-[0.6rem] font-semibold uppercase tracking-widest text-muted-foreground">
                Administration
              </span>
            </li>

            <li v-for="item in adminNavItems" :key="item.to">
              <NuxtLink
                :to="item.to"
                class="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors"
                :class="
                  isActive(item)
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                "
              >
                <component :is="item.icon" class="h-4 w-4 shrink-0" />
                <span>{{ item.label }}</span>
              </NuxtLink>
            </li>
          </ul>
        </nav>
      </SheetContent>
    </Sheet>

    <div class="flex flex-1 flex-col overflow-hidden">
      <AppTopBar @toggle-mobile-sidebar="mobileMenuOpen = true" />

      <main class="flex-1 overflow-y-auto p-6">
        <NuxtErrorBoundary>
          <slot />

          <template #error="{ error, clearError }">
            <div class="flex flex-col items-center justify-center gap-4 py-16">
              <p class="text-lg font-medium text-destructive">Something went wrong</p>
              <p class="text-sm text-muted-foreground">{{ error.message }}</p>
              <Button variant="outline" @click="clearError">Try again</Button>
            </div>
          </template>
        </NuxtErrorBoundary>
      </main>
    </div>
  </div>
</template>
