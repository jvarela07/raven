<script setup lang="ts">
import type { CreateCategoryInput } from '~/types/categories';
import CategoryForm from '~/components/features/categories/CategoryForm.vue';

definePageMeta({ middleware: ['super-admin'] });

const { createCategory, isCreating } = useCategories();

async function handleSubmit(data: CreateCategoryInput) {
  const created = await createCategory(data);
  await navigateTo(`/dashboard/categories/${created.id}`);
}

function handleCancel() {
  navigateTo('/dashboard/categories');
}
</script>

<template>
  <div>
    <h1 class="text-2xl font-semibold text-foreground mb-6">Create Category</h1>
    <CategoryForm
      :is-edit="false"
      :is-submitting="isCreating"
      @submit="handleSubmit"
      @cancel="handleCancel"
    />
  </div>
</template>
