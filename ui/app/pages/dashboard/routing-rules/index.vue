<script setup lang="ts">
import type { RoutingRuleDto } from '~/types/routing-rules';
import RoutingRuleTable from '~/components/features/routing-rules/RoutingRuleTable.vue';
import ConfirmDialog from '~/components/shared/ConfirmDialog.vue';
import RequireRole from '~/components/shared/RequireRole.vue';
import { Button } from '~/components/ui/button';
import { Plus } from 'lucide-vue-next';

const { deleteRule, toggleActive } = useRoutingRules();

const { data: rules, status, refresh } = useAsyncData('routing-rules', () =>
  useApi<RoutingRuleDto[]>('/api/routing-rules'),
  { lazy: true },
);

const isLoading = computed(() => status.value === 'pending' || status.value === 'idle');

const deleteDialogOpen = ref(false);
const ruleToDelete = ref<string | null>(null);

function confirmDelete(id: string) {
  ruleToDelete.value = id;
  deleteDialogOpen.value = true;
}

async function handleDelete() {
  if (!ruleToDelete.value) return;
  await deleteRule(ruleToDelete.value);
  deleteDialogOpen.value = false;
  ruleToDelete.value = null;
  await refresh();
}

async function handleToggleActive(id: string, isActive: boolean) {
  await toggleActive(id, isActive);
  await refresh();
}
</script>

<template>
  <div>
    <div class="flex items-center justify-between mb-6">
      <h1 class="text-2xl font-semibold text-foreground">Routing Rules</h1>
      <RequireRole role="SUPER_ADMIN">
        <NuxtLink to="/dashboard/routing-rules/new">
          <Button data-testid="create-rule-btn">
            <Plus class="h-4 w-4 mr-2" />
            Create Rule
          </Button>
        </NuxtLink>
      </RequireRole>
    </div>

    <RoutingRuleTable
      :rules="rules ?? []"
      :is-loading="isLoading"
      @delete="confirmDelete"
      @toggle-active="handleToggleActive"
    />

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete Routing Rule"
      description="This will permanently delete this routing rule and stop all future dispatches. This action cannot be undone."
      confirm-label="Delete"
      variant="danger"
      @confirm="handleDelete"
    />
  </div>
</template>
