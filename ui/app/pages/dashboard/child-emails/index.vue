<script setup lang="ts">
import type { ChildEmailDto, CategoryDto } from '~/types/emails';
import ChildEmailTable from '~/components/features/child-emails/ChildEmailTable.vue';
import BulkAssignDialog from '~/components/features/child-emails/BulkAssignDialog.vue';

const { bulkAssign } = useChildEmails();

const { data: childEmails, status, refresh } = useAsyncData('child-emails', () =>
  useApi<ChildEmailDto[]>('/api/child-emails', { params: { limit: 200, offset: 0 } }),
  { lazy: true },
);

const { data: categories } = useAsyncData('categories-for-assign', () =>
  useApi<CategoryDto[]>('/api/categories'),
  { lazy: true },
);

const isLoading = computed(() => status.value === 'pending' || status.value === 'idle');

const selectedIds = ref<string[]>([]);
const bulkAssignDialogOpen = ref(false);

function openBulkAssign() {
  bulkAssignDialogOpen.value = true;
}

async function handleBulkAssign(categoryId: string) {
  await bulkAssign({ categoryId, childEmailIds: selectedIds.value });
  bulkAssignDialogOpen.value = false;
  selectedIds.value = [];
  await refresh();
}
</script>

<template>
  <div>
    <h1 class="text-2xl font-semibold text-foreground mb-6">Child Emails</h1>

    <ChildEmailTable
      :child-emails="childEmails ?? []"
      :is-loading="isLoading"
      :selected-ids="selectedIds"
      @update:selected-ids="selectedIds = $event"
      @bulk-assign="openBulkAssign"
    />

    <BulkAssignDialog
      v-model:open="bulkAssignDialogOpen"
      :selected-count="selectedIds.length"
      :categories="categories ?? []"
      @confirm="handleBulkAssign"
    />
  </div>
</template>
