<script setup lang="ts">
import type { ImapAccountDto } from '~/types/imap-accounts';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Button } from '~/components/ui/button';
import StatusBadge from '~/components/shared/StatusBadge.vue';
import RequireRole from '~/components/shared/RequireRole.vue';
import { Plug, Play, Pencil, Trash2, Clock, AlertTriangle } from 'lucide-vue-next';
import { useTimeAgo } from '@vueuse/core';

const props = defineProps<{
  account: ImapAccountDto;
}>();

const emit = defineEmits<{
  'test-connection': [];
  'trigger-poll': [];
  delete: [];
}>();

const connectionStateMap: Record<string, 'connected' | 'disconnected' | 'error'> = {
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
  ERROR: 'error',
};

const connectionBadgeStatus = computed(
  () => connectionStateMap[props.account.health.connectionState] ?? 'disconnected',
);

const lastPollTimeAgo = computed(() => {
  if (!props.account.health.lastSuccessfulPoll) return 'Never';
  return useTimeAgo(new Date(props.account.health.lastSuccessfulPoll)).value;
});

const pollingIntervalFormatted = computed(() => {
  const ms = props.account.connectionConfig.pollingIntervalMs;
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return remainingSeconds > 0 ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
});
</script>

<template>
  <div data-testid="imap-account-detail">
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      <!-- Account Info -->
      <Card>
        <CardHeader>
          <CardTitle class="text-lg">Account Information</CardTitle>
        </CardHeader>
        <CardContent class="space-y-3">
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Name</span>
            <span class="text-sm font-medium" data-testid="detail-name">{{ account.name }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Host</span>
            <span class="text-sm font-medium">{{ account.connectionConfig.host }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Port</span>
            <span class="text-sm font-medium">{{ account.connectionConfig.port }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">TLS</span>
            <span class="text-sm font-medium">{{ account.connectionConfig.tls ? 'Yes' : 'No' }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Username</span>
            <span class="text-sm font-medium">{{ account.connectionConfig.username }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Polling Strategy</span>
            <span class="text-sm font-medium">{{ account.connectionConfig.pollingStrategy }}</span>
          </div>
          <div v-if="account.connectionConfig.pollingStrategy === 'INTERVAL'" class="flex justify-between">
            <span class="text-sm text-muted-foreground">Polling Interval</span>
            <span class="text-sm font-medium">{{ pollingIntervalFormatted }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Fetch Strategy</span>
            <span class="text-sm font-medium">{{ account.connectionConfig.fetchStrategy }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Status</span>
            <StatusBadge
              :status="account.isActive ? 'active' : 'inactive'"
              :label="account.isActive ? 'Active' : 'Inactive'"
            />
          </div>
        </CardContent>
      </Card>

      <!-- Health Info -->
      <Card>
        <CardHeader>
          <CardTitle class="text-lg">Connection Health</CardTitle>
        </CardHeader>
        <CardContent class="space-y-3">
          <div class="flex justify-between items-center">
            <span class="text-sm text-muted-foreground">Connection State</span>
            <StatusBadge
              :status="connectionBadgeStatus"
              :label="account.health.connectionState"
            />
          </div>
          <div class="flex justify-between items-center">
            <span class="text-sm text-muted-foreground">Last Successful Poll</span>
            <span class="text-sm font-medium flex items-center gap-1">
              <Clock class="h-3.5 w-3.5 text-muted-foreground" />
              {{ lastPollTimeAgo }}
            </span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-sm text-muted-foreground">Consecutive Errors</span>
            <span
              class="text-sm font-medium"
              :class="account.health.consecutiveErrors > 0 ? 'text-destructive' : ''"
            >
              <AlertTriangle
                v-if="account.health.consecutiveErrors > 0"
                class="h-3.5 w-3.5 inline mr-1"
              />
              {{ account.health.consecutiveErrors }}
            </span>
          </div>
          <div v-if="account.health.lastError" class="space-y-1">
            <span class="text-sm text-muted-foreground">Last Error</span>
            <p class="text-sm text-destructive bg-destructive/10 rounded-md p-2">
              {{ account.health.lastError }}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>

    <!-- Actions -->
    <RequireRole role="SUPER_ADMIN">
      <div class="flex flex-wrap gap-3">
        <Button
          variant="outline"
          data-testid="test-connection-btn"
          @click="emit('test-connection')"
        >
          <Plug class="h-4 w-4 mr-2" />
          Test Connection
        </Button>
        <Button
          variant="outline"
          data-testid="trigger-poll-btn"
          @click="emit('trigger-poll')"
        >
          <Play class="h-4 w-4 mr-2" />
          Trigger Poll
        </Button>
        <NuxtLink :to="`/dashboard/imap-accounts/${account.id}/edit`">
          <Button variant="outline" data-testid="edit-account-btn">
            <Pencil class="h-4 w-4 mr-2" />
            Edit
          </Button>
        </NuxtLink>
        <Button
          variant="destructive"
          data-testid="delete-account-btn"
          @click="emit('delete')"
        >
          <Trash2 class="h-4 w-4 mr-2" />
          Delete
        </Button>
      </div>
    </RequireRole>
  </div>
</template>
