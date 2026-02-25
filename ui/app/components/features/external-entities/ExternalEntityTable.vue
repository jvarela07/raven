<script setup lang="ts">
import type { ExternalEntityDto } from '~/types/external-entities';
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
import { Search, MoreHorizontal, Eye, Pencil, Trash2, ArrowUpDown } from 'lucide-vue-next';

const props = defineProps<{
  entities: ExternalEntityDto[];
  isLoading: boolean;
}>();

const emit = defineEmits<{
  delete: [id: string];
}>();

const searchQuery = ref('');
const debouncedQuery = ref('');
const sortDirection = ref<'asc' | 'desc'>('asc');

const updateDebouncedQuery = useDebounceFn((value: string) => {
  debouncedQuery.value = value;
}, 300);

watch(searchQuery, (value) => {
  updateDebouncedQuery(value);
});

function toggleSort() {
  sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc';
}

function formatDate(isoString: string): string {
  return formatTimeAgo(isoString);
}

function truncateUrl(url: string | null): string {
  if (!url) return '—';
  if (url.length <= 40) return url;
  return url.substring(0, 40) + '...';
}

const filteredAndSortedEntities = computed(() => {
  const query = debouncedQuery.value.toLowerCase();

  let filtered = props.entities;
  if (query) {
    filtered = filtered.filter(
      (e) =>
        e.name.toLowerCase().includes(query) ||
        (e.contactInfo && e.contactInfo.toLowerCase().includes(query)),
    );
  }

  return [...filtered].sort((a, b) => {
    const dir = sortDirection.value === 'asc' ? 1 : -1;
    return a.name.localeCompare(b.name) * dir;
  });
});
</script>

<template>
  <div>
    <!-- Loading -->
    <LoadingSkeleton v-if="isLoading" variant="table" :lines="5" />

    <!-- Empty State -->
    <EmptyState
      v-else-if="entities.length === 0"
      data-testid="empty-state"
      title="No external entities yet"
      description="External entities are API consumers with scoped access to email data via category-based permissions."
      action-label="Add External Entity"
      action-to="/dashboard/external-entities/new"
    />

    <!-- Table -->
    <div v-else>
      <div class="mb-4">
        <div class="relative">
          <Search class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            v-model="searchQuery"
            data-testid="entity-search-input"
            placeholder="Search by name or contact info..."
            class="pl-9"
          />
        </div>
      </div>

      <!-- No results after filtering -->
      <div
        v-if="filteredAndSortedEntities.length === 0"
        data-testid="no-results"
        class="text-center py-8 text-sm text-muted-foreground"
      >
        No entities match your search.
      </div>

      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead>
              <button
                class="flex items-center gap-1 hover:text-foreground"
                data-testid="sort-name"
                @click="toggleSort()"
              >
                Name
                <ArrowUpDown class="h-3.5 w-3.5" />
              </button>
            </TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Contact Info</TableHead>
            <TableHead>Webhook URL</TableHead>
            <TableHead>Created</TableHead>
            <TableHead class="w-[50px]" />
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="entity in filteredAndSortedEntities"
            :key="entity.id"
            data-testid="external-entity-row"
          >
            <TableCell>
              <NuxtLink
                :to="`/dashboard/external-entities/${entity.id}`"
                class="font-medium hover:underline"
              >
                {{ entity.name }}
              </NuxtLink>
            </TableCell>
            <TableCell>
              <StatusBadge
                :status="entity.isActive ? 'active' : 'inactive'"
                :label="entity.isActive ? 'Active' : 'Inactive'"
              />
            </TableCell>
            <TableCell class="text-sm text-muted-foreground">
              {{ entity.contactInfo ?? '—' }}
            </TableCell>
            <TableCell class="text-sm text-muted-foreground">
              {{ truncateUrl(entity.webhookUrl) }}
            </TableCell>
            <TableCell class="text-sm text-muted-foreground">
              {{ formatDate(entity.createdAt) }}
            </TableCell>
            <TableCell>
              <DropdownMenu>
                <DropdownMenuTrigger as-child>
                  <Button variant="ghost" size="sm" data-testid="entity-actions-btn">
                    <MoreHorizontal class="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem as-child>
                    <NuxtLink :to="`/dashboard/external-entities/${entity.id}`" class="flex items-center">
                      <Eye class="h-4 w-4 mr-2" />
                      View
                    </NuxtLink>
                  </DropdownMenuItem>
                  <RequireRole role="SUPER_ADMIN">
                    <DropdownMenuItem as-child>
                      <NuxtLink :to="`/dashboard/external-entities/${entity.id}/edit`" class="flex items-center">
                        <Pencil class="h-4 w-4 mr-2" />
                        Edit
                      </NuxtLink>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      class="text-destructive focus:text-destructive"
                      @click="emit('delete', entity.id)"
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
