<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Button } from '~/components/ui/button';
import RequireRole from '~/components/shared/RequireRole.vue';
import ConfirmDialog from '~/components/shared/ConfirmDialog.vue';

const {
  healthDetailed,
  overallStatus,
  uptimeFormatted,
  activePollerCount,
  totalAccountCount,
  retryingAccounts,
  serviceRows,
  getImapDot,
  getImapStatusText,
  getImapStatusColor,
  isPurging,
  triggerPurge,
  refreshAll,
} = await useSystemHealth();

// Page-local UI state
const purgeDialogOpen = ref(false);
const lastPurgeResult = ref<{ totalDeleted: number; accountCount: number; timestamp: string } | null>(null);

async function handlePurge() {
  try {
    const result = await triggerPurge();
    lastPurgeResult.value = {
      totalDeleted: result.totalDeleted,
      accountCount: result.accountResults.length,
      timestamp: new Date().toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    purgeDialogOpen.value = false;
  } catch {
    // Error toast handled by composable
  }
}
</script>

<template>
  <div>
    <div class="flex items-start justify-between mb-8">
      <div>
        <h1 class="text-2xl font-semibold text-foreground">System Health</h1>
        <p class="mt-1 text-sm text-muted-foreground">
          Infrastructure status, IMAP connections, and ingestion metrics
        </p>
      </div>
      <div class="flex gap-2">
        <Button variant="outline" size="sm" data-testid="refresh-btn" @click="refreshAll">
          Refresh
        </Button>
      </div>
    </div>

    <!-- Stat Cards -->
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
      <Card data-testid="stat-overall">
        <CardHeader class="pb-2">
          <CardTitle class="text-sm font-medium text-muted-foreground">Overall Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div class="flex items-center gap-2 mt-1">
            <span class="inline-block h-3 w-3 rounded-full" :class="overallStatus.dot" />
            <span class="text-lg font-bold" :class="overallStatus.color">
              {{ overallStatus.label }}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card data-testid="stat-uptime">
        <CardHeader class="pb-2">
          <CardTitle class="text-sm font-medium text-muted-foreground">Uptime</CardTitle>
        </CardHeader>
        <CardContent>
          <div class="text-xl font-bold">{{ uptimeFormatted }}</div>
        </CardContent>
      </Card>

      <Card data-testid="stat-database">
        <CardHeader class="pb-2">
          <CardTitle class="text-sm font-medium text-muted-foreground">Database</CardTitle>
        </CardHeader>
        <CardContent>
          <div class="text-xl font-bold">
            {{ healthDetailed?.database === 'ok' ? 'Connected' : 'Degraded' }}
          </div>
          <p class="text-xs text-muted-foreground mt-1">PostgreSQL</p>
        </CardContent>
      </Card>

      <Card data-testid="stat-pollers">
        <CardHeader class="pb-2">
          <CardTitle class="text-sm font-medium text-muted-foreground">Active IMAP Pollers</CardTitle>
        </CardHeader>
        <CardContent>
          <div class="text-xl font-bold">{{ activePollerCount }} / {{ totalAccountCount }}</div>
          <p v-if="retryingAccounts.length > 0" class="text-xs text-yellow-600 dark:text-yellow-400 mt-1">
            {{ retryingAccounts.length }} retrying
          </p>
        </CardContent>
      </Card>
    </div>

    <!-- Two-column: Service Health + IMAP Account Health -->
    <div class="grid gap-6 lg:grid-cols-2 mb-6">
      <!-- Service Health -->
      <Card data-testid="service-health">
        <CardHeader>
          <CardTitle class="text-sm font-semibold">Service Health</CardTitle>
        </CardHeader>
        <CardContent>
          <div class="flex flex-col">
            <div
              v-for="(service, index) in serviceRows"
              :key="service.name"
              class="flex items-center justify-between py-2.5"
              :class="index < serviceRows.length - 1 ? 'border-b border-border' : ''"
              :data-testid="`service-row-${index}`"
            >
              <div class="flex items-center gap-2">
                <span class="inline-block h-2 w-2 rounded-full" :class="service.dot" />
                <span class="text-sm font-medium">{{ service.name }}</span>
              </div>
              <span class="text-xs" :class="service.statusColor">{{ service.status }}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <!-- IMAP Account Health -->
      <Card data-testid="imap-health">
        <CardHeader>
          <CardTitle class="text-sm font-semibold">IMAP Account Health</CardTitle>
        </CardHeader>
        <CardContent>
          <div v-if="!healthDetailed?.imapAccounts.length" class="text-sm text-muted-foreground">
            No IMAP accounts configured
          </div>
          <div v-else class="flex flex-col">
            <div
              v-for="(account, index) in healthDetailed.imapAccounts"
              :key="account.id"
              class="flex items-center justify-between py-2.5"
              :class="index < healthDetailed.imapAccounts.length - 1 ? 'border-b border-border' : ''"
              :data-testid="`imap-health-row-${account.id}`"
            >
              <div class="flex items-center gap-2">
                <span class="inline-block h-2 w-2 rounded-full" :class="getImapDot(account)" />
                <span class="text-sm font-medium">{{ account.name }}</span>
              </div>
              <span class="text-xs" :class="getImapStatusColor(account)">
                {{ getImapStatusText(account) }}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>

    <!-- Retention & Purge -->
    <Card data-testid="retention-purge">
      <CardHeader class="flex flex-row items-center justify-between">
        <CardTitle class="text-sm font-semibold">Retention & Purge</CardTitle>
        <RequireRole role="SUPER_ADMIN">
          <Button
            variant="destructive"
            size="sm"
            :disabled="isPurging"
            data-testid="purge-btn"
            @click="purgeDialogOpen = true"
          >
            {{ isPurging ? 'Purging...' : 'Run Purge Now' }}
          </Button>
        </RequireRole>
      </CardHeader>
      <CardContent>
        <div class="grid grid-cols-[140px_1fr] gap-3 text-sm max-w-md">
          <span class="text-muted-foreground font-medium">Global TTL</span>
          <span>90 days <span class="text-xs text-muted-foreground">(configured on server)</span></span>
          <span class="text-muted-foreground font-medium">Last Purge</span>
          <span class="text-muted-foreground">
            {{ lastPurgeResult?.timestamp ?? '—' }}
          </span>
          <span class="text-muted-foreground font-medium">Emails Purged</span>
          <span class="text-muted-foreground">
            <template v-if="lastPurgeResult">
              {{ lastPurgeResult.totalDeleted }} ingested emails across {{ lastPurgeResult.accountCount }} accounts
            </template>
            <template v-else>—</template>
          </span>
        </div>
      </CardContent>
    </Card>

    <ConfirmDialog
      v-model:open="purgeDialogOpen"
      title="Run Retention Purge"
      description="This will permanently delete emails older than the configured TTL. This action cannot be undone."
      confirm-label="Run Purge"
      variant="danger"
      @confirm="handlePurge"
    />
  </div>
</template>
