<script setup lang="ts">
import type { RoutingRuleDto } from '~/types/routing-rules';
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
import { Badge } from '~/components/ui/badge';
import { Switch } from '~/components/ui/switch';
import StatusBadge from '~/components/shared/StatusBadge.vue';
import EmptyState from '~/components/shared/EmptyState.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';
import RequireRole from '~/components/shared/RequireRole.vue';
import { Search, MoreHorizontal, Eye, Pencil, Trash2, ArrowUpDown } from 'lucide-vue-next';

const props = defineProps<{
  rules: RoutingRuleDto[];
  isLoading: boolean;
}>();

const emit = defineEmits<{
  delete: [id: string];
  'toggle-active': [id: string, isActive: boolean];
}>();

type SortField = 'priority' | 'name' | 'updatedAt';

const searchQuery = ref('');
const debouncedQuery = ref('');
const sortField = ref<SortField>('priority');
const sortDirection = ref<'asc' | 'desc'>('asc');

const updateDebouncedQuery = useDebounceFn((value: string) => {
  debouncedQuery.value = value;
}, 300);

watch(searchQuery, (value) => {
  updateDebouncedQuery(value);
});

function toggleSort(field: SortField) {
  if (sortField.value === field) {
    sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortField.value = field;
    sortDirection.value = 'asc';
  }
}

function formatTime(isoString: string): string {
  return formatTimeAgo(isoString);
}

function getScopeLabel(rule: RoutingRuleDto): string {
  if (rule.scopeImapAccountId) return 'Account';
  if (rule.scopeCategoryId) return 'Category';
  return 'Global';
}

function getScopeBadgeVariant(rule: RoutingRuleDto): string {
  if (rule.scopeImapAccountId) return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
  if (rule.scopeCategoryId) return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400';
  return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400';
}

function getMatchSummary(rule: RoutingRuleDto): string {
  const count = rule.matchCriteria.conditions.length;
  const op = rule.matchCriteria.operator;
  return `${count} condition${count !== 1 ? 's' : ''} (${op})`;
}

function truncateUrl(url: string, maxLength: number = 40): string {
  if (url.length <= maxLength) return url;
  return url.substring(0, maxLength) + '...';
}

const filteredAndSortedRules = computed(() => {
  const query = debouncedQuery.value.toLowerCase();

  let filtered = props.rules;
  if (query) {
    filtered = filtered.filter(
      (r) =>
        r.name.toLowerCase().includes(query) ||
        r.targetEndpoint.url.toLowerCase().includes(query),
    );
  }

  return [...filtered].sort((a, b) => {
    const dir = sortDirection.value === 'asc' ? 1 : -1;

    switch (sortField.value) {
      case 'priority':
        return (a.priority - b.priority) * dir;
      case 'name':
        return a.name.localeCompare(b.name) * dir;
      case 'updatedAt': {
        const aTime = new Date(a.updatedAt).getTime();
        const bTime = new Date(b.updatedAt).getTime();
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
      v-else-if="rules.length === 0"
      title="No routing rules yet"
      description="Routing rules match incoming emails and dispatch them to external endpoints."
      action-label="Create Routing Rule"
      action-to="/dashboard/routing-rules/new"
    />

    <!-- Table -->
    <div v-else>
      <div class="mb-4">
        <div class="relative">
          <Search class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            v-model="searchQuery"
            data-testid="rule-search-input"
            placeholder="Search by name or target URL..."
            class="pl-9"
          />
        </div>
      </div>

      <!-- No results after filtering -->
      <div
        v-if="filteredAndSortedRules.length === 0"
        data-testid="no-results"
        class="text-center py-8 text-sm text-muted-foreground"
      >
        No rules match your search.
      </div>

      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead>
              <button
                class="flex items-center gap-1 hover:text-foreground"
                data-testid="sort-priority"
                @click="toggleSort('priority')"
              >
                Priority
                <ArrowUpDown class="h-3.5 w-3.5" />
              </button>
            </TableHead>
            <TableHead>
              <button
                class="flex items-center gap-1 hover:text-foreground"
                data-testid="sort-name"
                @click="toggleSort('name')"
              >
                Name
                <ArrowUpDown class="h-3.5 w-3.5" />
              </button>
            </TableHead>
            <TableHead>Active</TableHead>
            <TableHead>Scope</TableHead>
            <TableHead>Match</TableHead>
            <TableHead>Target</TableHead>
            <TableHead>
              <button
                class="flex items-center gap-1 hover:text-foreground"
                data-testid="sort-updated"
                @click="toggleSort('updatedAt')"
              >
                Updated
                <ArrowUpDown class="h-3.5 w-3.5" />
              </button>
            </TableHead>
            <TableHead class="w-[50px]" />
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="rule in filteredAndSortedRules"
            :key="rule.id"
            data-testid="routing-rule-row"
          >
            <TableCell class="text-sm font-mono">{{ rule.priority }}</TableCell>
            <TableCell>
              <NuxtLink
                :to="`/dashboard/routing-rules/${rule.id}`"
                class="font-medium hover:underline"
              >
                {{ rule.name }}
              </NuxtLink>
            </TableCell>
            <TableCell>
              <RequireRole role="SUPER_ADMIN" mode="disable">
                <template #default="{ disabled }">
                  <Switch
                    :checked="rule.isActive"
                    :disabled="disabled"
                    data-testid="rule-active-toggle"
                    @update:checked="(checked: boolean) => emit('toggle-active', rule.id, checked)"
                  />
                </template>
              </RequireRole>
            </TableCell>
            <TableCell>
              <Badge
                variant="outline"
                class="font-medium border-0"
                :class="getScopeBadgeVariant(rule)"
                data-testid="rule-scope-badge"
              >
                {{ getScopeLabel(rule) }}
              </Badge>
            </TableCell>
            <TableCell class="text-sm text-muted-foreground">
              {{ getMatchSummary(rule) }}
            </TableCell>
            <TableCell>
              <div>
                <span class="text-sm font-mono">{{ rule.targetEndpoint.method }}</span>
                <p class="text-xs text-muted-foreground">{{ truncateUrl(rule.targetEndpoint.url) }}</p>
              </div>
            </TableCell>
            <TableCell class="text-sm text-muted-foreground">
              {{ formatTime(rule.updatedAt) }}
            </TableCell>
            <TableCell>
              <DropdownMenu>
                <DropdownMenuTrigger as-child>
                  <Button variant="ghost" size="sm" data-testid="rule-actions-btn">
                    <MoreHorizontal class="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem as-child>
                    <NuxtLink :to="`/dashboard/routing-rules/${rule.id}`" class="flex items-center">
                      <Eye class="h-4 w-4 mr-2" />
                      View
                    </NuxtLink>
                  </DropdownMenuItem>
                  <RequireRole role="SUPER_ADMIN">
                    <DropdownMenuItem as-child>
                      <NuxtLink :to="`/dashboard/routing-rules/${rule.id}/edit`" class="flex items-center">
                        <Pencil class="h-4 w-4 mr-2" />
                        Edit
                      </NuxtLink>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      class="text-destructive focus:text-destructive"
                      @click="emit('delete', rule.id)"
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
