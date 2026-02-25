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
  ChevronLeft,
  ChevronRight,
} from 'lucide-vue-next';

const auth = useAuthStore();
const ui = useUiStore();
const route = useRoute();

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

const userInitials = computed(() =>
  (auth.username ?? '').substring(0, 2).toUpperCase(),
);

const userRoleLabel = computed(() =>
  auth.user?.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Viewer',
);

function isActive(item: { to: string; exact?: boolean }): boolean {
  if (item.exact) {
    return route.path === item.to;
  }
  return route.path.startsWith(item.to);
}
</script>

<template>
  <aside
    data-testid="sidebar"
    class="hidden lg:flex flex-col border-r border-sidebar-border bg-sidebar-background transition-all duration-200"
    :class="ui.sidebarCollapsed ? 'w-16' : 'w-64'"
  >
    <div class="flex items-center gap-2 h-16 px-4 border-b border-sidebar-border">
      <Send class="h-5 w-5 shrink-0 text-primary" />
      <span v-if="!ui.sidebarCollapsed" class="text-lg font-bold tracking-tight text-sidebar-foreground">
        Raven
      </span>
    </div>

    <nav class="flex-1 overflow-y-auto py-4">
      <ul class="space-y-0.5 px-2">
        <li v-for="item in mainNavItems" :key="item.to">
          <NuxtLink
            :to="item.to"
            :data-testid="`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`"
            class="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors"
            :class="
              isActive(item)
                ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
            "
            :title="ui.sidebarCollapsed ? item.label : undefined"
          >
            <component :is="item.icon" class="h-4 w-4 shrink-0" />
            <span v-if="!ui.sidebarCollapsed">{{ item.label }}</span>
          </NuxtLink>
        </li>

        <!-- Administration section -->
        <li v-if="!ui.sidebarCollapsed" class="pt-4 pb-1 px-3">
          <span class="text-[0.6rem] font-semibold uppercase tracking-widest text-muted-foreground">
            Administration
          </span>
        </li>

        <li v-for="item in adminNavItems" :key="item.to">
          <NuxtLink
            :to="item.to"
            :data-testid="`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`"
            class="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors"
            :class="
              isActive(item)
                ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
            "
            :title="ui.sidebarCollapsed ? item.label : undefined"
          >
            <component :is="item.icon" class="h-4 w-4 shrink-0" />
            <span v-if="!ui.sidebarCollapsed">{{ item.label }}</span>
          </NuxtLink>
        </li>
      </ul>
    </nav>

    <!-- User footer -->
    <div v-if="!ui.sidebarCollapsed" class="border-t border-sidebar-border px-3 py-3">
      <div class="flex items-center gap-2.5">
        <div
          class="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary text-[0.65rem] font-bold"
        >
          {{ userInitials }}
        </div>
        <div class="min-w-0">
          <div class="text-[0.78rem] font-semibold text-sidebar-foreground truncate">
            {{ auth.username }}
          </div>
          <span class="text-[0.55rem] font-semibold uppercase tracking-wide rounded-full bg-primary/10 text-primary px-1.5 py-0.5">
            {{ userRoleLabel }}
          </span>
        </div>
      </div>
    </div>

    <div class="border-t border-sidebar-border p-2">
      <button
        data-testid="sidebar-toggle"
        class="flex w-full items-center justify-center rounded-md p-2 text-muted-foreground hover:bg-sidebar-accent transition-colors"
        @click="ui.toggleSidebar()"
      >
        <ChevronLeft v-if="!ui.sidebarCollapsed" class="h-4 w-4" />
        <ChevronRight v-else class="h-4 w-4" />
      </button>
    </div>
  </aside>
</template>
