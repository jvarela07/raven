<script setup lang="ts">
import type { CreateExternalEntityInput } from '~/types/external-entities';
import ExternalEntityForm from '~/components/features/external-entities/ExternalEntityForm.vue';
import ApiKeyModal from '~/components/features/external-entities/ApiKeyModal.vue';

definePageMeta({ middleware: ['super-admin'] });

const { createEntity, isCreating } = useExternalEntities();

const apiKeyModalOpen = ref(false);
const createdApiKey = ref('');
const createdEntityName = ref('');
const createdEntityId = ref('');

async function handleSubmit(data: CreateExternalEntityInput) {
  const result = await createEntity(data);
  createdApiKey.value = result.apiKey;
  createdEntityName.value = result.entity.name;
  createdEntityId.value = result.entity.id;
  apiKeyModalOpen.value = true;
}

function handleApiKeyModalClose(open: boolean) {
  if (!open) {
    apiKeyModalOpen.value = false;
    navigateTo(`/dashboard/external-entities/${createdEntityId.value}`);
  }
}
</script>

<template>
  <div class="max-w-2xl">
    <h1 class="text-2xl font-semibold text-foreground mb-6">Add External Entity</h1>
    <ExternalEntityForm
      :is-edit="false"
      :is-submitting="isCreating"
      @submit="handleSubmit"
      @cancel="navigateTo('/dashboard/external-entities')"
    />

    <ApiKeyModal
      :open="apiKeyModalOpen"
      :api-key="createdApiKey"
      :entity-name="createdEntityName"
      @update:open="handleApiKeyModalClose"
    />
  </div>
</template>
