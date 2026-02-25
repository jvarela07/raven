<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Button } from '~/components/ui/button';

const {
  healthLabel,
  healthColor,
  healthDotColor,
  activeRulesCount,
  totalEntities,
  activeEntities,
  inactiveEntities,
  emailCount,
  deadLetterCount,
  imapAccounts,
  recentEmails,
  routingRules,
  getAccountHealthDot,
  getAccountStatusText,
  formatPollTime,
  formatEmailTime,
  getEmailRecipient,
} = await useDashboard();
</script>

<template>
  <div>
    <div class="flex items-start justify-between mb-8">
      <div>
        <h1 class="text-2xl font-semibold text-foreground">Dashboard</h1>
        <p class="mt-1 text-sm text-muted-foreground">
          Email ingestion overview and recent activity
        </p>
      </div>
      <div class="flex items-center gap-2">
        <span
          class="inline-block h-2.5 w-2.5 rounded-full"
          :class="healthDotColor"
          data-testid="health-dot"
        />
        <span class="text-sm font-semibold" :class="healthColor" data-testid="health-label">
          {{ healthLabel }}
        </span>
      </div>
    </div>

    <!-- Stat Cards -->
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
      <Card data-testid="stat-emails">
        <CardHeader class="flex flex-row items-center justify-between pb-2">
          <CardTitle class="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Emails Ingested (24h)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div class="text-2xl font-bold">{{ emailCount.toLocaleString() }}</div>
          <p v-if="emailCount > 0" class="text-xs text-green-600 dark:text-green-400 mt-1">
            {{ recentEmails?.length ?? 0 }} recent
          </p>
        </CardContent>
      </Card>

      <Card data-testid="stat-rules">
        <CardHeader class="flex flex-row items-center justify-between pb-2">
          <CardTitle class="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Active Routing Rules
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div class="text-2xl font-bold">{{ activeRulesCount }}</div>
          <p class="text-xs text-primary mt-1">
            {{ routingRules?.length ?? 0 }} total rules
          </p>
        </CardContent>
      </Card>

      <Card data-testid="stat-entities">
        <CardHeader class="flex flex-row items-center justify-between pb-2">
          <CardTitle class="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            External Entities
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div class="text-2xl font-bold">{{ totalEntities }}</div>
          <p class="text-xs text-muted-foreground mt-1">
            {{ activeEntities }} active, {{ inactiveEntities }} inactive
          </p>
        </CardContent>
      </Card>

      <Card data-testid="stat-dead-letters">
        <CardHeader class="flex flex-row items-center justify-between pb-2">
          <CardTitle class="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Dead Letters (24h)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div class="text-2xl font-bold" :class="deadLetterCount > 0 ? 'text-destructive' : ''">
            {{ deadLetterCount }}
          </div>
          <p v-if="deadLetterCount > 0" class="text-xs text-destructive mt-1">
            Needs attention
          </p>
        </CardContent>
      </Card>
    </div>

    <!-- Two-column: IMAP Status + Recent Emails -->
    <div class="grid gap-6 lg:grid-cols-2">
      <!-- IMAP Account Status -->
      <NuxtErrorBoundary>
        <Card data-testid="imap-status">
          <CardHeader>
            <CardTitle class="text-sm font-semibold">IMAP Account Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div v-if="!imapAccounts || imapAccounts.length === 0" class="text-sm text-muted-foreground">
              No IMAP accounts configured
            </div>
            <div v-else class="flex flex-col gap-2.5">
              <NuxtLink
                v-for="account in imapAccounts"
                :key="account.id"
                :to="`/dashboard/imap-accounts/${account.id}`"
                class="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5 hover:bg-muted transition-colors"
                :data-testid="`imap-row-${account.id}`"
              >
                <div class="flex items-center gap-2.5">
                  <span
                    class="inline-block h-2 w-2 rounded-full"
                    :class="getAccountHealthDot(account)"
                  />
                  <span class="text-sm font-medium">{{ account.connectionConfig.username }}</span>
                </div>
                <span
                  v-if="getAccountStatusText(account)"
                  class="text-xs"
                  :class="account.health.connectionState === 'ERROR' ? 'text-yellow-600 dark:text-yellow-400' : 'text-muted-foreground'"
                >
                  {{ getAccountStatusText(account) }}
                </span>
                <span v-else class="text-xs text-muted-foreground">
                  {{ formatPollTime(account.health.lastSuccessfulPoll) }}
                </span>
              </NuxtLink>
            </div>
          </CardContent>
        </Card>
        <template #error="{ error, clearError }">
          <Card data-testid="imap-status-error">
            <CardContent class="p-6 text-center">
              <p class="text-sm text-destructive">Failed to load IMAP status</p>
              <p class="text-xs text-muted-foreground mt-1">{{ error.message }}</p>
              <Button variant="outline" size="sm" class="mt-2" @click="clearError">Retry</Button>
            </CardContent>
          </Card>
        </template>
      </NuxtErrorBoundary>

      <!-- Recently Ingested Emails -->
      <NuxtErrorBoundary>
        <Card data-testid="recent-emails">
          <CardHeader>
            <CardTitle class="text-sm font-semibold">Recently Ingested Emails</CardTitle>
          </CardHeader>
          <CardContent>
            <div v-if="!recentEmails || recentEmails.length === 0" class="text-sm text-muted-foreground">
              No recent emails
            </div>
            <div v-else class="flex flex-col gap-3">
              <div
                v-for="email in recentEmails"
                :key="email.id"
                class="flex gap-3"
                :data-testid="`email-row-${email.id}`"
              >
                <span class="text-xs text-muted-foreground whitespace-nowrap pt-0.5 w-16 shrink-0">
                  {{ formatEmailTime(email.ingestedAt) }}
                </span>
                <div class="min-w-0">
                  <div class="text-sm font-medium truncate">{{ email.subject }}</div>
                  <div class="text-xs text-muted-foreground truncate">
                    {{ email.sender }} → {{ getEmailRecipient(email) }}
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
        <template #error="{ error, clearError }">
          <Card data-testid="recent-emails-error">
            <CardContent class="p-6 text-center">
              <p class="text-sm text-destructive">Failed to load recent emails</p>
              <p class="text-xs text-muted-foreground mt-1">{{ error.message }}</p>
              <Button variant="outline" size="sm" class="mt-2" @click="clearError">Retry</Button>
            </CardContent>
          </Card>
        </template>
      </NuxtErrorBoundary>
    </div>
  </div>
</template>
