<script setup lang="ts">
import type { ExternalEntityDto, CategoryEntityAccessDto, CategoryAccessRow } from '~/types/external-entities';
import type { AccessStatus } from '~/types/external-entities';
import type { CategoryDto } from '~/types/emails';
import ExternalEntityDetail from '~/components/features/external-entities/ExternalEntityDetail.vue';
import ConfirmDialog from '~/components/shared/ConfirmDialog.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';

const route = useRoute();
const id = computed(() => route.params.id as string);

const { deleteEntity, setCategoryAccess } = useExternalEntities();

const [
  { data: entity, status },
  { data: categoryAccessList, refresh: refreshAccess },
  { data: allCategories },
] = await Promise.all([
  useAsyncData(
    `entity-${id.value}`,
    () => useApi<ExternalEntityDto>(`/api/external-entities/${id.value}`),
  ),
  useAsyncData(
    `entity-access-${id.value}`,
    () => useApi<CategoryEntityAccessDto[]>(`/api/external-entities/${id.value}/categories/access`),
  ),
  useAsyncData('all-categories', () =>
    useApi<CategoryDto[]>('/api/categories'),
  ),
]);

const isLoading = computed(() => status.value === 'pending');

const categoryAccessRows = computed<CategoryAccessRow[]>(() => {
  const accessMap = new Map(
    (categoryAccessList.value ?? []).map((a) => [a.categoryId, a]),
  );
  return (allCategories.value ?? []).map((cat) => {
    const access = accessMap.get(cat.id);
    return {
      categoryId: cat.id,
      categoryName: cat.name,
      status: (access?.status ?? 'HELD') as AccessStatus,
      updatedAt: access?.updatedAt ?? null,
      updatedBy: access?.updatedBy ?? null,
    };
  });
});

// Confirmation for release actions
const releaseDialogOpen = ref(false);
const pendingAccessChange = ref<{ categoryId: string; newStatus: AccessStatus } | null>(null);
const deleteDialogOpen = ref(false);

function handleToggleAccess(categoryId: string, newStatus: AccessStatus) {
  if (newStatus === 'RELEASED') {
    pendingAccessChange.value = { categoryId, newStatus };
    releaseDialogOpen.value = true;
  } else {
    executeAccessChange(categoryId, newStatus);
  }
}

async function confirmRelease() {
  if (pendingAccessChange.value) {
    await executeAccessChange(pendingAccessChange.value.categoryId, pendingAccessChange.value.newStatus);
    releaseDialogOpen.value = false;
    pendingAccessChange.value = null;
  }
}

async function executeAccessChange(categoryId: string, newStatus: AccessStatus) {
  await setCategoryAccess(id.value, categoryId, newStatus);
  await refreshAccess();
}

async function handleDelete() {
  await deleteEntity(id.value);
  deleteDialogOpen.value = false;
  await navigateTo('/dashboard/external-entities');
}
</script>

<template>
  <div>
    <LoadingSkeleton v-if="isLoading" variant="card" />

    <ExternalEntityDetail
      v-else-if="entity"
      :entity="entity"
      :category-access-rows="categoryAccessRows"
      @toggle-access="handleToggleAccess"
      @delete="deleteDialogOpen = true"
    />

    <ConfirmDialog
      v-model:open="releaseDialogOpen"
      title="Release Category Access"
      description="This will grant this external entity access to all emails in this category. Are you sure you want to release access?"
      confirm-label="Release"
      @confirm="confirmRelease"
    />

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete External Entity"
      description="This will permanently delete this external entity and revoke its API key. All category access will be removed. This action cannot be undone."
      confirm-label="Delete"
      variant="danger"
      @confirm="handleDelete"
    />
  </div>
</template>
