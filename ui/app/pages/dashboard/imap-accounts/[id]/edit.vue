<script setup lang="ts">
import type { ImapAccountDto, UpdateImapAccountInput } from '~/types/imap-accounts';
import ImapAccountForm from '~/components/features/imap-accounts/ImapAccountForm.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';

definePageMeta({ middleware: ['super-admin'] });

const route = useRoute();
const id = computed(() => route.params.id as string);

const { updateAccount, isUpdating } = useImapAccounts();

const { data: account, status } = await useAsyncData(
  `imap-account-edit-${id.value}`,
  () => useApi<ImapAccountDto>(`/api/imap-accounts/${id.value}`),
);

const isLoading = computed(() => status.value === 'pending');

async function handleSubmit(data: UpdateImapAccountInput) {
  await updateAccount(id.value, data);
  await navigateTo(`/dashboard/imap-accounts/${id.value}`);
}
</script>

<template>
  <div class="max-w-2xl">
    <h1 class="text-2xl font-semibold text-foreground mb-6">Edit IMAP Account</h1>
    <LoadingSkeleton v-if="isLoading" variant="card" />
    <ImapAccountForm
      v-else-if="account"
      :initial-values="account"
      :is-edit="true"
      :is-submitting="isUpdating"
      @submit="handleSubmit"
      @cancel="navigateTo(`/dashboard/imap-accounts/${id}`)"
    />
  </div>
</template>
