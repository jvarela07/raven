<script setup lang="ts">
import type { CategoryDto, UpdateCategoryInput } from '~/types/categories';
import CategoryForm from '~/components/features/categories/CategoryForm.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';

definePageMeta({ middleware: ['super-admin'] });

const route = useRoute();
const id = computed(() => route.params.id as string);

const { updateCategory, isUpdating } = useCategories();

const { data: category, status } = await useAsyncData(
  `category-edit-${id.value}`,
  () => useApi<CategoryDto>(`/api/categories/${id.value}`),
);

const isLoading = computed(() => status.value === 'pending');

async function handleSubmit(data: UpdateCategoryInput) {
  await updateCategory(id.value, data);
  await navigateTo(`/dashboard/categories/${id.value}`);
}

function handleCancel() {
  navigateTo(`/dashboard/categories/${id.value}`);
}
</script>

<template>
  <div>
    <h1 class="text-2xl font-semibold text-foreground mb-6">Edit Category</h1>

    <LoadingSkeleton v-if="isLoading" variant="card" :lines="6" />

    <CategoryForm
      v-else-if="category"
      :initial-values="category"
      :is-edit="true"
      :is-submitting="isUpdating"
      @submit="handleSubmit"
      @cancel="handleCancel"
    />
  </div>
</template>
