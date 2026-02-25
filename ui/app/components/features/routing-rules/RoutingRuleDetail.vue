<script setup lang="ts">
import type { RoutingRuleDto, DispatchLogDto, DispatchStatus } from '~/types/routing-rules';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Button } from '~/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { Switch } from '~/components/ui/switch';
import StatusBadge from '~/components/shared/StatusBadge.vue';
import RequireRole from '~/components/shared/RequireRole.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';
import { Pencil, Trash2, FlaskConical, Clock } from 'lucide-vue-next';
import { useTimeAgo } from '@vueuse/core';

const props = defineProps<{
  rule: RoutingRuleDto;
  dispatchLogs: DispatchLogDto[];
  isLoadingLogs: boolean;
}>();

const emit = defineEmits<{
  delete: [];
  'test-rule': [];
  'toggle-active': [isActive: boolean];
  'load-more-logs': [];
  'filter-logs': [status: DispatchStatus | null];
}>();

const dispatchStatusMap: Record<string, 'success' | 'error' | 'retrying' | 'dead_lettered'> = {
  SUCCESS: 'success',
  FAILED: 'error',
  RETRYING: 'retrying',
  DEAD_LETTERED: 'dead_lettered',
};

const logStatusFilter = ref<string>('all');

function handleLogFilter(value: string) {
  logStatusFilter.value = value;
  emit('filter-logs', value === 'all' ? null : (value as DispatchStatus));
}

function formatTime(isoString: string): string {
  return useTimeAgo(new Date(isoString)).value;
}

const scopeDisplay = computed(() => {
  if (props.rule.scopeImapAccountId) return `Account: ${props.rule.scopeImapAccountId.substring(0, 8)}...`;
  if (props.rule.scopeCategoryId) return `Category: ${props.rule.scopeCategoryId.substring(0, 8)}...`;
  return 'Global';
});

function formatCondition(condition: { field: string; matchType: string; value: string; headerName?: string }): string {
  const field = condition.field === 'HEADER' && condition.headerName
    ? `HEADER[${condition.headerName}]`
    : condition.field;

  const matchLabel = condition.matchType === 'EXACT'
    ? 'equals'
    : condition.matchType === 'CONTAINS'
      ? 'contains'
      : 'matches regex';

  return `${field} ${matchLabel} "${condition.value}"`;
}

const headerEntries = computed(() =>
  Object.entries(props.rule.targetEndpoint.headers),
);

const filteredLogs = computed(() => {
  if (logStatusFilter.value === 'all') return props.dispatchLogs;
  return props.dispatchLogs.filter((log) => log.status === logStatusFilter.value);
});
</script>

<template>
  <div data-testid="routing-rule-detail">
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      <!-- Rule Summary -->
      <Card>
        <CardHeader>
          <CardTitle class="text-lg">Rule Summary</CardTitle>
        </CardHeader>
        <CardContent class="space-y-3">
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Name</span>
            <span class="text-sm font-medium" data-testid="detail-name">{{ rule.name }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Priority</span>
            <span class="text-sm font-mono" data-testid="detail-priority">{{ rule.priority }}</span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-sm text-muted-foreground">Status</span>
            <StatusBadge
              :status="rule.isActive ? 'active' : 'inactive'"
              :label="rule.isActive ? 'Active' : 'Inactive'"
              data-testid="detail-status"
            />
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Scope</span>
            <span class="text-sm font-medium">{{ scopeDisplay }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Created</span>
            <span class="text-sm text-muted-foreground flex items-center gap-1">
              <Clock class="h-3.5 w-3.5" />
              {{ formatTime(rule.createdAt) }}
            </span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Updated</span>
            <span class="text-sm text-muted-foreground flex items-center gap-1">
              <Clock class="h-3.5 w-3.5" />
              {{ formatTime(rule.updatedAt) }}
            </span>
          </div>

          <!-- Match Criteria -->
          <div class="pt-3 border-t">
            <p class="text-sm text-muted-foreground mb-2">Match Criteria ({{ rule.matchCriteria.operator }})</p>
            <ul class="space-y-1" data-testid="match-criteria-display">
              <li
                v-for="condition in rule.matchCriteria.conditions"
                :key="`${condition.field}-${condition.matchType}-${condition.value}`"
                class="text-sm bg-muted/50 rounded px-2 py-1 font-mono text-xs"
              >
                {{ formatCondition(condition) }}
              </li>
            </ul>
          </div>

          <!-- Payload Template -->
          <div class="pt-3 border-t">
            <p class="text-sm text-muted-foreground mb-2">Payload Template</p>
            <pre
              class="text-xs font-mono bg-muted/50 rounded p-3 max-h-32 overflow-auto whitespace-pre-wrap"
              data-testid="payload-template-display"
            >{{ rule.payloadTemplate }}</pre>
          </div>
        </CardContent>
      </Card>

      <!-- Target Endpoint -->
      <Card>
        <CardHeader>
          <CardTitle class="text-lg">Target Endpoint</CardTitle>
        </CardHeader>
        <CardContent class="space-y-3">
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">URL</span>
            <span class="text-sm font-medium break-all" data-testid="detail-target-url">{{ rule.targetEndpoint.url }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Method</span>
            <span class="text-sm font-mono" data-testid="detail-target-method">{{ rule.targetEndpoint.method }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Timeout</span>
            <span class="text-sm font-medium">{{ rule.targetEndpoint.timeoutMs }}ms</span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Max Retries</span>
            <span class="text-sm font-medium">{{ rule.targetEndpoint.maxRetries }}</span>
          </div>

          <div v-if="headerEntries.length > 0" class="pt-3 border-t">
            <p class="text-sm text-muted-foreground mb-2">Headers</p>
            <div
              v-for="[key, value] in headerEntries"
              :key="key"
              class="flex justify-between text-sm"
            >
              <span class="font-mono text-xs">{{ key }}</span>
              <span class="text-muted-foreground text-xs">{{ value }}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>

    <!-- Actions -->
    <RequireRole role="SUPER_ADMIN">
      <div class="flex flex-wrap gap-3 mb-8">
        <NuxtLink :to="`/dashboard/routing-rules/${rule.id}/edit`">
          <Button variant="outline" data-testid="edit-rule-btn">
            <Pencil class="h-4 w-4 mr-2" />
            Edit
          </Button>
        </NuxtLink>
        <Button
          variant="outline"
          data-testid="test-rule-btn"
          @click="emit('test-rule')"
        >
          <FlaskConical class="h-4 w-4 mr-2" />
          Test Rule
        </Button>
        <div class="flex items-center gap-2">
          <span class="text-sm text-muted-foreground">Active:</span>
          <Switch
            :checked="rule.isActive"
            data-testid="toggle-active-switch"
            @update:checked="(v: boolean) => emit('toggle-active', v)"
          />
        </div>
        <Button
          variant="destructive"
          data-testid="delete-rule-btn"
          @click="emit('delete')"
        >
          <Trash2 class="h-4 w-4 mr-2" />
          Delete
        </Button>
      </div>
    </RequireRole>

    <!-- Dispatch Log -->
    <div class="space-y-4">
      <div class="flex items-center justify-between">
        <h3 class="text-lg font-semibold" data-testid="dispatch-log-heading">Dispatch Log</h3>
        <Select :model-value="logStatusFilter" @update:model-value="handleLogFilter">
          <SelectTrigger class="w-40" data-testid="log-status-filter">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="SUCCESS">Success</SelectItem>
            <SelectItem value="FAILED">Failed</SelectItem>
            <SelectItem value="RETRYING">Retrying</SelectItem>
            <SelectItem value="DEAD_LETTERED">Dead Lettered</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <LoadingSkeleton v-if="isLoadingLogs" variant="table" :lines="3" />

      <div v-else-if="filteredLogs.length === 0" class="text-center py-8 text-sm text-muted-foreground">
        No dispatch logs found.
      </div>

      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead>Time</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>HTTP</TableHead>
            <TableHead>Latency</TableHead>
            <TableHead>Attempt</TableHead>
            <TableHead>Details</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="log in filteredLogs"
            :key="log.id"
            data-testid="dispatch-log-row"
          >
            <TableCell class="text-sm text-muted-foreground">
              {{ formatTime(log.dispatchedAt) }}
            </TableCell>
            <TableCell>
              <StatusBadge
                :status="dispatchStatusMap[log.status] ?? 'error'"
                :label="log.status"
              />
            </TableCell>
            <TableCell class="text-sm font-mono">
              {{ log.httpStatusCode ?? '-' }}
            </TableCell>
            <TableCell class="text-sm">
              {{ log.latencyMs !== null ? `${log.latencyMs}ms` : '-' }}
            </TableCell>
            <TableCell class="text-sm">
              {{ log.attemptNumber }}
            </TableCell>
            <TableCell class="text-sm text-muted-foreground max-w-[200px] truncate">
              {{ log.errorMessage ?? log.responseSummary ?? '-' }}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>

      <div v-if="filteredLogs.length > 0" class="flex justify-center pt-2">
        <Button
          variant="outline"
          size="sm"
          data-testid="load-more-logs-btn"
          @click="emit('load-more-logs')"
        >
          Load More
        </Button>
      </div>
    </div>
  </div>
</template>
