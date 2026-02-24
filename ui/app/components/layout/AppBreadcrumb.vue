<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next';

const route = useRoute();

const LABEL_MAP: Record<string, string> = {
  dashboard: 'Dashboard',
  'imap-accounts': 'IMAP Accounts',
  emails: 'Emails',
  'child-emails': 'Child Emails',
  categories: 'Categories',
  'routing-rules': 'Routing Rules',
  'external-entities': 'External Entities',
  health: 'System Health',
  'admin-users': 'Admin Users',
  new: 'New',
  edit: 'Edit',
};

interface BreadcrumbItem {
  label: string;
  to: string;
}

const crumbs = computed<BreadcrumbItem[]>(() => {
  const segments = route.path.split('/').filter(Boolean);
  const items: BreadcrumbItem[] = [];
  let path = '';

  for (const segment of segments) {
    path += `/${segment}`;
    const label = LABEL_MAP[segment] ?? segment;
    items.push({ label, to: path });
  }

  return items;
});
</script>

<template>
  <nav data-testid="breadcrumb" aria-label="Breadcrumb" class="flex items-center text-sm">
    <ol class="flex items-center gap-1">
      <li v-for="(crumb, index) in crumbs" :key="crumb.to" class="flex items-center gap-1">
        <ChevronRight v-if="index > 0" class="h-3 w-3 text-muted-foreground" />
        <NuxtLink
          v-if="index < crumbs.length - 1"
          :to="crumb.to"
          class="text-muted-foreground hover:text-foreground transition-colors"
        >
          {{ crumb.label }}
        </NuxtLink>
        <span v-else class="text-foreground font-medium">{{ crumb.label }}</span>
      </li>
    </ol>
  </nav>
</template>
