<script setup lang="ts">
import type { CategoryDto } from '~/types/categories';
import type { ChildEmailDto } from '~/types/emails';
import CategoryDetail from '~/components/features/categories/CategoryDetail.vue';
import AddMembersDialog from '~/components/features/categories/AddMembersDialog.vue';
import ConfirmDialog from '~/components/shared/ConfirmDialog.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';
import { ArrowLeft } from 'lucide-vue-next';

const route = useRoute();
const id = computed(() => route.params.id as string);

const { deleteCategory, addMembers, removeMembers } = useCategories();

const [
  { data: category, status },
  { data: members, refresh: refreshMembers },
  { data: allChildEmails },
] = await Promise.all([
  useAsyncData(
    `category-${id.value}`,
    () => useApi<CategoryDto>(`/api/categories/${id.value}`),
  ),
  useAsyncData(
    `category-members-${id.value}`,
    () => useApi<ChildEmailDto[]>(`/api/categories/${id.value}/members`),
  ),
  useAsyncData('all-child-emails', () =>
    useApi<ChildEmailDto[]>('/api/child-emails', { params: { limit: 500, offset: 0 } }),
  ),
]);

const isLoading = computed(() => status.value === 'pending');

const availableChildEmails = computed(() => {
  const memberIds = new Set((members.value ?? []).map((m) => m.id));
  return (allChildEmails.value ?? []).filter((ce) => !memberIds.has(ce.id));
});

const deleteDialogOpen = ref(false);
const addMembersDialogOpen = ref(false);

function openAddMembers() {
  addMembersDialogOpen.value = true;
}

async function handleRemoveMember(childEmailId: string) {
  await removeMembers(id.value, [childEmailId]);
  await refreshMembers();
}

async function handleAddMembers(childEmailIds: string[]) {
  await addMembers(id.value, childEmailIds);
  addMembersDialogOpen.value = false;
  await refreshMembers();
}

async function handleDelete() {
  await deleteCategory(id.value);
  deleteDialogOpen.value = false;
  await navigateTo('/dashboard/categories');
}
</script>

<template>
  <div>
    <div class="mb-6">
      <NuxtLink to="/dashboard/categories" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft class="h-4 w-4" />
        Back to Categories
      </NuxtLink>
    </div>

    <LoadingSkeleton v-if="isLoading" variant="card" :lines="6" />

    <CategoryDetail
      v-else-if="category"
      :category="category"
      :members="members ?? []"
      :available-child-emails="availableChildEmails"
      @remove-member="handleRemoveMember"
      @add-members="openAddMembers"
      @delete="deleteDialogOpen = true"
    />

    <AddMembersDialog
      v-model:open="addMembersDialogOpen"
      :available-child-emails="availableChildEmails"
      @confirm="handleAddMembers"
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
