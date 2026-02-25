<script setup lang="ts">
import type { ChildEmailDto } from '~/types/emails';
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
import { Checkbox } from '~/components/ui/checkbox';
import StatusBadge from '~/components/shared/StatusBadge.vue';
import EmptyState from '~/components/shared/EmptyState.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';
import RequireRole from '~/components/shared/RequireRole.vue';
import { Search, ArrowUpDown, Tags } from 'lucide-vue-next';

const props = defineProps<{
  childEmails: ChildEmailDto[];
  isLoading: boolean;
  selectedIds: string[];
}>();

const emit = defineEmits<{
  'update:selectedIds': [ids: string[]];
  'bulk-assign': [];
}>();

type SortField = 'address' | 'createdAt';

const searchQuery = ref('');
const debouncedQuery = ref('');
const sortField = ref<SortField>('address');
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

function formatDate(isoString: string): string {
  return formatTimeAgo(isoString);
}

const filteredAndSorted = computed(() => {
  const query = debouncedQuery.value.toLowerCase();

  let filtered = props.childEmails;
  if (query) {
    filtered = filtered.filter(
      (ce) =>
        ce.address.toLowerCase().includes(query) ||
        (ce.displayName && ce.displayName.toLowerCase().includes(query)),
    );
  }

  return [...filtered].sort((a, b) => {
    const dir = sortDirection.value === 'asc' ? 1 : -1;

    switch (sortField.value) {
      case 'address':
        return a.address.localeCompare(b.address) * dir;
      case 'createdAt': {
        const aTime = new Date(a.createdAt).getTime();
        const bTime = new Date(b.createdAt).getTime();
        return (aTime - bTime) * dir;
      }
      default:
        return 0;
    }
  });
});

const allSelected = computed(
  () => filteredAndSorted.value.length > 0 && props.selectedIds.length === filteredAndSorted.value.length,
);

function toggleSelectAll(checked: boolean) {
  if (checked) {
    emit('update:selectedIds', filteredAndSorted.value.map((ce) => ce.id));
  } else {
    emit('update:selectedIds', []);
  }
}

function toggleSelect(id: string, checked: boolean) {
  if (checked) {
    emit('update:selectedIds', [...props.selectedIds, id]);
  } else {
    emit('update:selectedIds', props.selectedIds.filter((sid) => sid !== id));
  }
}
</script>

<template>
  <div>
    <!-- Loading -->
    <LoadingSkeleton v-if="isLoading" variant="table" :lines="5" />

    <!-- Empty State -->
    <EmptyState
      v-else-if="childEmails.length === 0"
      title="No child emails yet"
      description="Child emails are discovered automatically when IMAP accounts ingest emails."
    />

    <!-- Table -->
    <div v-else>
      <div class="mb-4">
        <div class="relative">
          <Search class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            v-model="searchQuery"
            data-testid="child-email-search-input"
            placeholder="Search by address or display name..."
            class="pl-9"
          />
        </div>
      </div>

      <!-- Bulk action bar -->
      <div
        v-if="selectedIds.length > 0"
        data-testid="bulk-action-bar"
        class="mb-4 flex items-center gap-3 rounded-lg border bg-muted/50 px-4 py-3"
      >
        <span class="text-sm font-medium">
          {{ selectedIds.length }} selected
        </span>
        <RequireRole role="SUPER_ADMIN">
          <Button
            size="sm"
            data-testid="bulk-assign-btn"
            @click="emit('bulk-assign')"
          >
            <Tags class="h-4 w-4 mr-2" />
            Assign to Category
          </Button>
        </RequireRole>
      </div>

      <!-- No results after filtering -->
      <div
        v-if="filteredAndSorted.length === 0"
        data-testid="no-results"
        class="text-center py-8 text-sm text-muted-foreground"
      >
        No child emails match your search.
      </div>

      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead class="w-[40px]">
              <Checkbox
                :checked="allSelected"
                data-testid="child-email-select-all"
                @update:checked="toggleSelectAll"
              />
            </TableHead>
            <TableHead>
              <button
                class="flex items-center gap-1 hover:text-foreground"
                data-testid="sort-address"
                @click="toggleSort('address')"
              >
                Address
                <ArrowUpDown class="h-3.5 w-3.5" />
              </button>
            </TableHead>
            <TableHead>Display Name</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>
              <button
                class="flex items-center gap-1 hover:text-foreground"
                data-testid="sort-created"
                @click="toggleSort('createdAt')"
              >
                Created
                <ArrowUpDown class="h-3.5 w-3.5" />
              </button>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="childEmail in filteredAndSorted"
            :key="childEmail.id"
            data-testid="child-email-row"
          >
            <TableCell>
              <Checkbox
                :checked="selectedIds.includes(childEmail.id)"
                data-testid="child-email-select-row"
                @update:checked="(checked: boolean) => toggleSelect(childEmail.id, checked)"
              />
            </TableCell>
            <TableCell>
              <NuxtLink
                :to="`/dashboard/child-emails/${childEmail.id}`"
                class="font-medium hover:underline"
              >
                {{ childEmail.address }}
              </NuxtLink>
            </TableCell>
            <TableCell class="text-sm text-muted-foreground">
              {{ childEmail.displayName ?? '—' }}
            </TableCell>
            <TableCell>
              <StatusBadge
                :status="childEmail.isActive ? 'active' : 'inactive'"
                :label="childEmail.isActive ? 'Active' : 'Inactive'"
              />
            </TableCell>
            <TableCell class="text-sm text-muted-foreground">
              {{ formatDate(childEmail.createdAt) }}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  </div>
</template>
