<script setup lang="ts">
import type { CategoryDto } from '~/types/emails';
import CategoryTable from '~/components/features/categories/CategoryTable.vue';
import ConfirmDialog from '~/components/shared/ConfirmDialog.vue';
import RequireRole from '~/components/shared/RequireRole.vue';
import { Button } from '~/components/ui/button';
import { Plus } from 'lucide-vue-next';

const { deleteCategory } = useCategories();

const { data: categories, status, refresh } = useAsyncData('categories', () =>
  useApi<CategoryDto[]>('/api/categories'),
  { lazy: true },
);

const isLoading = computed(() => status.value === 'pending' || status.value === 'idle');

const deleteDialogOpen = ref(false);
const categoryToDelete = ref<string | null>(null);

function confirmDelete(id: string) {
  categoryToDelete.value = id;
  deleteDialogOpen.value = true;
}

async function handleDelete() {
  if (!categoryToDelete.value) return;
  await deleteCategory(categoryToDelete.value);
  deleteDialogOpen.value = false;
  categoryToDelete.value = null;
  await refresh();
}
</script>

<template>
  <div>
    <div class="flex items-center justify-between mb-6">
      <h1 class="text-2xl font-semibold text-foreground">Categories</h1>
      <RequireRole role="SUPER_ADMIN">
        <NuxtLink to="/dashboard/categories/new">
          <Button data-testid="create-category-btn">
            <Plus class="h-4 w-4 mr-2" />
            Create Category
          </Button>
        </NuxtLink>
      </RequireRole>
    </div>

    <CategoryTable
      :categories="categories ?? []"
      :is-loading="isLoading"
      @delete="confirmDelete"
    />

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete Category"
      description="This will permanently delete this category and remove all child email memberships. This action cannot be undone."
      confirm-label="Delete"
      variant="danger"
      @confirm="handleDelete"
    />
  </div>
</template>
