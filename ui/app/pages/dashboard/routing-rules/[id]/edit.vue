<script setup lang="ts">
import type { RoutingRuleDto, UpdateRoutingRuleInput } from '~/types/routing-rules';
import type { ImapAccountDto } from '~/types/imap-accounts';
import type { CategoryDto } from '~/types/emails';
import RoutingRuleForm from '~/components/features/routing-rules/RoutingRuleForm.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';

definePageMeta({ middleware: ['super-admin'] });

const route = useRoute();
const id = computed(() => route.params.id as string);

const { updateRule, isUpdating } = useRoutingRules();

const [
  { data: rule, status },
  { data: imapAccounts },
  { data: categories },
] = await Promise.all([
  useAsyncData(
    `routing-rule-edit-${id.value}`,
    () => useApi<RoutingRuleDto>(`/api/routing-rules/${id.value}`),
  ),
  useAsyncData('imap-accounts-for-scope', () =>
    useApi<ImapAccountDto[]>('/api/imap-accounts'),
  ),
  useAsyncData('categories-for-scope', () =>
    useApi<CategoryDto[]>('/api/categories'),
  ),
]);

const isLoading = computed(() => status.value === 'pending');

const scopeAccounts = computed(() =>
  (imapAccounts.value ?? []).map((a) => ({ id: a.id, name: a.name })),
);
const scopeCategories = computed(() =>
  (categories.value ?? []).map((c) => ({ id: c.id, name: c.name })),
);

async function handleSubmit(data: UpdateRoutingRuleInput) {
  await updateRule(id.value, data);
  await navigateTo(`/dashboard/routing-rules/${id.value}`);
}
</script>

<template>
  <div class="max-w-2xl">
    <h1 class="text-2xl font-semibold text-foreground mb-6">Edit Routing Rule</h1>

    <LoadingSkeleton v-if="isLoading" variant="card" />

    <RoutingRuleForm
      v-else-if="rule"
      :initial-values="rule"
      :is-edit="true"
      :is-submitting="isUpdating"
      :imap-accounts="scopeAccounts"
      :categories="scopeCategories"
      @submit="handleSubmit"
      @cancel="navigateTo(`/dashboard/routing-rules/${id}`)"
    />
  </div>
</template>
