<script setup lang="ts">
import type { ImapAccountDto } from '~/types/imap-accounts';
import { useDebounceFn } from '@vueuse/core';
import { formatTimeAgo } from '~/utils/formatDate';
import { Input } from '~/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import StatusBadge from '~/components/shared/StatusBadge.vue';
import EmptyState from '~/components/shared/EmptyState.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';
import RequireRole from '~/components/shared/RequireRole.vue';
import { Search, MoreHorizontal, Eye, Pencil, Plug, Play, Trash2, ArrowUpDown } from 'lucide-vue-next';

const props = defineProps<{
  accounts: ImapAccountDto[];
  isLoading: boolean;
}>();

const emit = defineEmits<{
  delete: [id: string];
  'test-connection': [id: string];
  'trigger-poll': [id: string];
}>();

type SortField = 'name' | 'connectionState' | 'lastSuccessfulPoll';

const searchQuery = ref('');
const debouncedQuery = ref('');
const sortField = ref<SortField>('name');
const sortDirection = ref<'asc' | 'desc'>('asc');

const updateDebouncedQuery = useDebounceFn((value: string) => {
  debouncedQuery.value = value;
}, 300);

watch(searchQuery, (value) => {
  updateDebouncedQuery(value);
});

const connectionStateMap: Record<string, 'connected' | 'disconnected' | 'error'> = {
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
  ERROR: 'error',
};

function toggleSort(field: SortField) {
  if (sortField.value === field) {
    sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortField.value = field;
    sortDirection.value = 'asc';
  }
}

function formatLastPoll(isoString: string | null): string {
  if (!isoString) return 'Never';
  return formatTimeAgo(isoString);
}

const filteredAndSortedAccounts = computed(() => {
  const query = debouncedQuery.value.toLowerCase();

  let filtered = props.accounts;
  if (query) {
    filtered = filtered.filter(
      (a) =>
        a.name.toLowerCase().includes(query) ||
        a.connectionConfig.host.toLowerCase().includes(query) ||
        a.connectionConfig.username.toLowerCase().includes(query),
    );
  }

  return [...filtered].sort((a, b) => {
    const dir = sortDirection.value === 'asc' ? 1 : -1;

    switch (sortField.value) {
      case 'name':
        return a.name.localeCompare(b.name) * dir;
      case 'connectionState':
        return a.health.connectionState.localeCompare(b.health.connectionState) * dir;
      case 'lastSuccessfulPoll': {
        const aTime = a.health.lastSuccessfulPoll ? new Date(a.health.lastSuccessfulPoll).getTime() : 0;
        const bTime = b.health.lastSuccessfulPoll ? new Date(b.health.lastSuccessfulPoll).getTime() : 0;
        return (aTime - bTime) * dir;
      }
      default:
        return 0;
    }
  });
});
</script>

<template>
  <div>
    <!-- Loading -->
    <LoadingSkeleton v-if="isLoading" variant="table" :lines="5" />

    <!-- Empty State -->
    <EmptyState
      v-else-if="accounts.length === 0"
      title="No IMAP accounts yet"
      description="IMAP accounts allow Raven to connect to mailboxes and ingest emails."
      action-label="Add IMAP Account"
      action-to="/dashboard/imap-accounts/new"
    />

    <!-- Table -->
    <div v-else>
      <div class="mb-4">
        <div class="relative">
          <Search class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            v-model="searchQuery"
            data-testid="imap-search-input"
            placeholder="Search by name, host, or username..."
            class="pl-9"
          />
        </div>
      </div>

      <!-- No results after filtering -->
      <div
        v-if="filteredAndSortedAccounts.length === 0"
        data-testid="no-results"
        class="text-center py-8 text-sm text-muted-foreground"
      >
        No accounts match your search.
      </div>

      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead>
              <button
                class="flex items-center gap-1 hover:text-foreground"
                data-testid="sort-name"
                @click="toggleSort('name')"
              >
                Name / Host
                <ArrowUpDown class="h-3.5 w-3.5" />
              </button>
            </TableHead>
            <TableHead>Username</TableHead>
            <TableHead>Polling</TableHead>
            <TableHead>
              <button
                class="flex items-center gap-1 hover:text-foreground"
                data-testid="sort-state"
                @click="toggleSort('connectionState')"
              >
                State
                <ArrowUpDown class="h-3.5 w-3.5" />
              </button>
            </TableHead>
            <TableHead>
              <button
                class="flex items-center gap-1 hover:text-foreground"
                data-testid="sort-poll"
                @click="toggleSort('lastSuccessfulPoll')"
              >
                Last Poll
                <ArrowUpDown class="h-3.5 w-3.5" />
              </button>
            </TableHead>
            <TableHead>Errors</TableHead>
            <TableHead class="w-[50px]" />
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="account in filteredAndSortedAccounts"
            :key="account.id"
            data-testid="imap-account-row"
          >
            <TableCell>
              <div>
                <NuxtLink
                  :to="`/dashboard/imap-accounts/${account.id}`"
                  class="font-medium hover:underline"
                >
                  {{ account.name }}
                </NuxtLink>
                <p class="text-xs text-muted-foreground">{{ account.connectionConfig.host }}:{{ account.connectionConfig.port }}</p>
              </div>
            </TableCell>
            <TableCell class="text-sm">{{ account.connectionConfig.username }}</TableCell>
            <TableCell class="text-sm">{{ account.connectionConfig.pollingStrategy }}</TableCell>
            <TableCell>
              <StatusBadge
                :status="connectionStateMap[account.health.connectionState] ?? 'disconnected'"
                :label="account.health.connectionState"
              />
            </TableCell>
            <TableCell class="text-sm text-muted-foreground">
              {{ formatLastPoll(account.health.lastSuccessfulPoll) }}
            </TableCell>
            <TableCell>
              <span
                class="text-sm"
                :class="account.health.consecutiveErrors > 0 ? 'text-destructive font-medium' : 'text-muted-foreground'"
              >
                {{ account.health.consecutiveErrors }}
              </span>
            </TableCell>
            <TableCell>
              <DropdownMenu>
                <DropdownMenuTrigger as-child>
                  <Button variant="ghost" size="sm" data-testid="account-actions-btn">
                    <MoreHorizontal class="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem as-child>
                    <NuxtLink :to="`/dashboard/imap-accounts/${account.id}`" class="flex items-center">
                      <Eye class="h-4 w-4 mr-2" />
                      View
                    </NuxtLink>
                  </DropdownMenuItem>
                  <RequireRole role="SUPER_ADMIN">
                    <DropdownMenuItem as-child>
                      <NuxtLink :to="`/dashboard/imap-accounts/${account.id}/edit`" class="flex items-center">
                        <Pencil class="h-4 w-4 mr-2" />
                        Edit
                      </NuxtLink>
                    </DropdownMenuItem>
                    <DropdownMenuItem @click="emit('test-connection', account.id)">
                      <Plug class="h-4 w-4 mr-2" />
                      Test Connection
                    </DropdownMenuItem>
                    <DropdownMenuItem @click="emit('trigger-poll', account.id)">
                      <Play class="h-4 w-4 mr-2" />
                      Trigger Poll
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      class="text-destructive focus:text-destructive"
                      @click="emit('delete', account.id)"
                    >
                      <Trash2 class="h-4 w-4 mr-2" />
                      Delete
                    </DropdownMenuItem>
                  </RequireRole>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  </div>
</template>
