<script setup lang="ts">
import type { ExternalEntityDto, UpdateExternalEntityInput } from '~/types/external-entities';
import ExternalEntityForm from '~/components/features/external-entities/ExternalEntityForm.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';

definePageMeta({ middleware: ['super-admin'] });

const route = useRoute();
const id = computed(() => route.params.id as string);

const { updateEntity, isUpdating } = useExternalEntities();

const { data: entity, status } = await useAsyncData(
  `entity-edit-${id.value}`,
  () => useApi<ExternalEntityDto>(`/api/external-entities/${id.value}`),
);

const isLoading = computed(() => status.value === 'pending');

async function handleSubmit(data: UpdateExternalEntityInput) {
  await updateEntity(id.value, data);
  await navigateTo(`/dashboard/external-entities/${id.value}`);
}
</script>

<template>
  <div class="max-w-2xl">
    <h1 class="text-2xl font-semibold text-foreground mb-6">Edit External Entity</h1>
    <LoadingSkeleton v-if="isLoading" variant="card" />
    <ExternalEntityForm
      v-else-if="entity"
      :initial-values="entity"
      :is-edit="true"
      :is-submitting="isUpdating"
      @submit="handleSubmit"
      @cancel="navigateTo(`/dashboard/external-entities/${id}`)"
    />
  </div>
</template>
