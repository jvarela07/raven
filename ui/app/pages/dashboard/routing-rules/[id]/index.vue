<script setup lang="ts">
import type { RoutingRuleDto, DispatchLogDto, TestRuleInput, DispatchStatus } from '~/types/routing-rules';
import RoutingRuleDetail from '~/components/features/routing-rules/RoutingRuleDetail.vue';
import TestRuleDialog from '~/components/features/routing-rules/TestRuleDialog.vue';
import ConfirmDialog from '~/components/shared/ConfirmDialog.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';
import { Button } from '~/components/ui/button';
import { ArrowLeft } from 'lucide-vue-next';

const route = useRoute();
const id = computed(() => route.params.id as string);

const { deleteRule, testRule, toggleActive, isTesting } = useRoutingRules();

const { data: rule, status } = await useAsyncData(
  `routing-rule-${id.value}`,
  () => useApi<RoutingRuleDto>(`/api/routing-rules/${id.value}`),
);

const isLoading = computed(() => status.value === 'pending');

// Dispatch log state
const logLimit = 20;
const allLogs = ref<DispatchLogDto[]>([]);
const logOffset = ref(0);
const isLoadingLogs = ref(false);

async function fetchLogs() {
  isLoadingLogs.value = true;
  try {
    const logs = await useApi<DispatchLogDto[]>(
      `/api/routing-rules/${id.value}/dispatch-log`,
      { params: { limit: logLimit, offset: logOffset.value } },
    );
    if (logOffset.value === 0) {
      allLogs.value = logs;
    } else {
      allLogs.value = [...allLogs.value, ...logs];
    }
  } finally {
    isLoadingLogs.value = false;
  }
}

// Initial load
await fetchLogs();

// Dialog states
const deleteDialogOpen = ref(false);
const testDialogOpen = ref(false);
const testResult = ref<boolean | null>(null);

async function handleDelete() {
  await deleteRule(id.value);
  deleteDialogOpen.value = false;
  await navigateTo('/dashboard/routing-rules');
}

async function handleTestRule(input: TestRuleInput) {
  const result = await testRule(id.value, input);
  testResult.value = result.matched;
}

async function handleToggleActive(isActive: boolean) {
  await toggleActive(id.value, isActive);
}

function handleLoadMoreLogs() {
  logOffset.value += logLimit;
  fetchLogs();
}

function handleFilterLogs(_status: DispatchStatus | null) {
  // Client-side filtering handled by the detail component
}
</script>

<template>
  <div>
    <div class="mb-6">
      <NuxtLink
        to="/dashboard/routing-rules"
        class="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
      >
        <ArrowLeft class="h-4 w-4" />
        Back to Routing Rules
      </NuxtLink>
    </div>

    <LoadingSkeleton v-if="isLoading" variant="card" />

    <div v-else-if="rule">
      <h1 class="text-2xl font-semibold text-foreground mb-6">{{ rule.name }}</h1>

      <RoutingRuleDetail
        :rule="rule"
        :dispatch-logs="allLogs"
        :is-loading-logs="isLoadingLogs"
        @delete="deleteDialogOpen = true"
        @test-rule="testResult = null; testDialogOpen = true"
        @toggle-active="handleToggleActive"
        @load-more-logs="handleLoadMoreLogs"
        @filter-logs="handleFilterLogs"
      />
    </div>

    <TestRuleDialog
      v-model:open="testDialogOpen"
      :rule-id="id"
      :is-testing="isTesting"
      :test-result="testResult"
      @test="handleTestRule"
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
