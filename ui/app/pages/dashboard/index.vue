<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Mail, Inbox, Tag, Route, Users, Activity } from 'lucide-vue-next';

const auth = useAuthStore();

const statCards = [
  { label: 'IMAP Accounts', icon: Mail, value: '—', to: '/dashboard/imap-accounts' },
  { label: 'Emails Ingested', icon: Inbox, value: '—', to: '/dashboard/emails' },
  { label: 'Categories', icon: Tag, value: '—', to: '/dashboard/categories' },
  { label: 'Routing Rules', icon: Route, value: '—', to: '/dashboard/routing-rules' },
  { label: 'External Entities', icon: Users, value: '—', to: '/dashboard/external-entities' },
  { label: 'System Health', icon: Activity, value: '—', to: '/dashboard/health' },
];
</script>

<template>
  <div>
    <div class="mb-8">
      <h1 class="text-2xl font-semibold text-foreground">Welcome back, {{ auth.username }}</h1>
      <p class="mt-1 text-sm text-muted-foreground">
        Raven Admin Dashboard
      </p>
    </div>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <NuxtLink v-for="card in statCards" :key="card.label" :to="card.to">
        <Card class="hover:border-primary/50 transition-colors cursor-pointer">
          <CardHeader class="flex flex-row items-center justify-between pb-2">
            <CardTitle class="text-sm font-medium text-muted-foreground">
              {{ card.label }}
            </CardTitle>
            <component :is="card.icon" class="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div class="text-2xl font-bold">{{ card.value }}</div>
          </CardContent>
        </Card>
      </NuxtLink>
    </div>
  </div>
</template>
