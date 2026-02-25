<script setup lang="ts">
import type { CategoryDto } from '~/types/emails';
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
import EmptyState from '~/components/shared/EmptyState.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';
import RequireRole from '~/components/shared/RequireRole.vue';
import { Search, MoreHorizontal, Eye, Pencil, Trash2, ArrowUpDown } from 'lucide-vue-next';

const props = defineProps<{
  categories: CategoryDto[];
  isLoading: boolean;
}>();

const emit = defineEmits<{
  delete: [id: string];
}>();

type SortField = 'name' | 'createdAt';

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

function truncate(text: string | null, maxLength: number): string {
  if (!text) return '—';
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
}

const filteredAndSorted = computed(() => {
  const query = debouncedQuery.value.toLowerCase();

  let filtered = props.categories;
  if (query) {
    filtered = filtered.filter(
      (c) =>
        c.name.toLowerCase().includes(query) ||
        (c.description && c.description.toLowerCase().includes(query)),
    );
  }

  return [...filtered].sort((a, b) => {
    const dir = sortDirection.value === 'asc' ? 1 : -1;

    switch (sortField.value) {
      case 'name':
        return a.name.localeCompare(b.name) * dir;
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
</script>

<template>
  <div>
    <!-- Loading -->
    <LoadingSkeleton v-if="isLoading" variant="table" :lines="5" />

    <!-- Empty State -->
    <EmptyState
      v-else-if="categories.length === 0"
      title="No categories yet"
      description="Categories group child emails for access control and routing."
      action-label="Create your first category"
      action-to="/dashboard/categories/new"
    />

    <!-- Table -->
    <div v-else>
      <div class="mb-4">
        <div class="relative">
          <Search class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            v-model="searchQuery"
            data-testid="category-search-input"
            placeholder="Search by name or description..."
            class="pl-9"
          />
        </div>
      </div>

      <!-- No results after filtering -->
      <div
        v-if="filteredAndSorted.length === 0"
        data-testid="no-results"
        class="text-center py-8 text-sm text-muted-foreground"
      >
        No categories match your search.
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
                Name
                <ArrowUpDown class="h-3.5 w-3.5" />
              </button>
            </TableHead>
            <TableHead>Description</TableHead>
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
            <TableHead class="w-[50px]" />
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="category in filteredAndSorted"
            :key="category.id"
            data-testid="category-row"
          >
            <TableCell>
              <NuxtLink
                :to="`/dashboard/categories/${category.id}`"
                class="font-medium hover:underline"
              >
                {{ category.name }}
              </NuxtLink>
            </TableCell>
            <TableCell class="text-sm text-muted-foreground">
              {{ truncate(category.description, 80) }}
            </TableCell>
            <TableCell class="text-sm text-muted-foreground">
              {{ formatDate(category.createdAt) }}
            </TableCell>
            <TableCell>
              <DropdownMenu>
                <DropdownMenuTrigger as-child>
                  <Button variant="ghost" size="sm" data-testid="category-actions-btn">
                    <MoreHorizontal class="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem as-child>
                    <NuxtLink :to="`/dashboard/categories/${category.id}`" class="flex items-center">
                      <Eye class="h-4 w-4 mr-2" />
                      View
                    </NuxtLink>
                  </DropdownMenuItem>
                  <RequireRole role="SUPER_ADMIN">
                    <DropdownMenuItem as-child>
                      <NuxtLink :to="`/dashboard/categories/${category.id}/edit`" class="flex items-center">
                        <Pencil class="h-4 w-4 mr-2" />
                        Edit
                      </NuxtLink>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      class="text-destructive focus:text-destructive"
                      @click="emit('delete', category.id)"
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
