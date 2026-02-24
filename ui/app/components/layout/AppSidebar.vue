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
  ChevronLeft,
  ChevronRight,
} from 'lucide-vue-next';

const auth = useAuthStore();
const ui = useUiStore();
const route = useRoute();

const navItems = computed(() => {
  const items = [
    { label: 'Dashboard', icon: LayoutDashboard, to: '/dashboard', exact: true },
    { label: 'IMAP Accounts', icon: Mail, to: '/dashboard/imap-accounts' },
    { label: 'Emails', icon: Inbox, to: '/dashboard/emails' },
    { label: 'Child Emails', icon: AtSign, to: '/dashboard/child-emails' },
    { label: 'Categories', icon: Tag, to: '/dashboard/categories' },
    { label: 'Routing Rules', icon: Route, to: '/dashboard/routing-rules' },
    { label: 'External Entities', icon: Users, to: '/dashboard/external-entities' },
    { label: 'System Health', icon: Activity, to: '/dashboard/health' },
  ];

  if (auth.isSuperAdmin) {
    items.push({ label: 'Admin Users', icon: Shield, to: '/dashboard/admin-users' });
  }

  return items;
});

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
    <div class="flex items-center h-16 px-4 border-b border-sidebar-border">
      <template v-if="!ui.sidebarCollapsed">
        <span class="text-lg font-semibold text-sidebar-foreground">Raven</span>
      </template>
    </div>

    <nav class="flex-1 overflow-y-auto py-4">
      <ul class="space-y-1 px-2">
        <li v-for="item in navItems" :key="item.to">
          <NuxtLink
            :to="item.to"
            :data-testid="`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`"
            class="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors"
            :class="
              isActive(item)
                ? 'bg-sidebar-accent text-sidebar-primary'
                : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
            "
            :title="ui.sidebarCollapsed ? item.label : undefined"
          >
            <component :is="item.icon" class="h-5 w-5 shrink-0" />
            <span v-if="!ui.sidebarCollapsed">{{ item.label }}</span>
          </NuxtLink>
        </li>
      </ul>
    </nav>

    <div class="border-t border-sidebar-border p-2">
      <button
        data-testid="sidebar-toggle"
        class="flex w-full items-center justify-center rounded-md p-2 text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
        @click="ui.toggleSidebar()"
      >
        <ChevronLeft v-if="!ui.sidebarCollapsed" class="h-4 w-4" />
        <ChevronRight v-else class="h-4 w-4" />
      </button>
    </div>
  </aside>
</template>
