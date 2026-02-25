<script setup lang="ts">
import type { ExternalEntityDto } from '~/types/external-entities';
import ExternalEntityTable from '~/components/features/external-entities/ExternalEntityTable.vue';
import ConfirmDialog from '~/components/shared/ConfirmDialog.vue';
import RequireRole from '~/components/shared/RequireRole.vue';
import { Button } from '~/components/ui/button';
import { Plus } from 'lucide-vue-next';

const { deleteEntity } = useExternalEntities();

const { data: entities, status, refresh } = useAsyncData('external-entities', () =>
  useApi<ExternalEntityDto[]>('/api/external-entities'),
  { lazy: true },
);

const isLoading = computed(() => status.value === 'pending' || status.value === 'idle');

const deleteDialogOpen = ref(false);
const entityToDelete = ref<string | null>(null);

function confirmDelete(id: string) {
  entityToDelete.value = id;
  deleteDialogOpen.value = true;
}

async function handleDelete() {
  if (!entityToDelete.value) return;
  await deleteEntity(entityToDelete.value);
  deleteDialogOpen.value = false;
  entityToDelete.value = null;
  await refresh();
}
</script>

<template>
  <div>
    <div class="flex items-center justify-between mb-6">
      <h1 class="text-2xl font-semibold text-foreground">External Entities</h1>
      <RequireRole role="SUPER_ADMIN">
        <NuxtLink to="/dashboard/external-entities/new">
          <Button data-testid="create-entity-btn">
            <Plus class="h-4 w-4 mr-2" />
            Add Entity
          </Button>
        </NuxtLink>
      </RequireRole>
    </div>

    <ExternalEntityTable
      :entities="entities ?? []"
      :is-loading="isLoading"
      @delete="confirmDelete"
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
