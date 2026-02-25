<script setup lang="ts">
import type { CreateRoutingRuleInput } from '~/types/routing-rules';
import type { ImapAccountDto } from '~/types/imap-accounts';
import type { CategoryDto } from '~/types/emails';
import RoutingRuleForm from '~/components/features/routing-rules/RoutingRuleForm.vue';

definePageMeta({ middleware: ['super-admin'] });

const { createRule, isCreating } = useRoutingRules();

const [
  { data: imapAccounts },
  { data: categories },
] = await Promise.all([
  useAsyncData('imap-accounts-for-scope', () =>
    useApi<ImapAccountDto[]>('/api/imap-accounts'),
  ),
  useAsyncData('categories-for-scope', () =>
    useApi<CategoryDto[]>('/api/categories'),
  ),
]);

const scopeAccounts = computed(() =>
  (imapAccounts.value ?? []).map((a) => ({ id: a.id, name: a.name })),
);
const scopeCategories = computed(() =>
  (categories.value ?? []).map((c) => ({ id: c.id, name: c.name })),
);

async function handleSubmit(data: CreateRoutingRuleInput) {
  const created = await createRule(data);
  await navigateTo(`/dashboard/routing-rules/${created.id}`);
}
</script>

<template>
  <div class="max-w-2xl">
    <h1 class="text-2xl font-semibold text-foreground mb-6">Create Routing Rule</h1>
    <RoutingRuleForm
      :is-edit="false"
      :is-submitting="isCreating"
      :imap-accounts="scopeAccounts"
      :categories="scopeCategories"
      @submit="handleSubmit"
      @cancel="navigateTo('/dashboard/routing-rules')"
    />
  </div>
</template>
