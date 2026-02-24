<script setup lang="ts">
import type { CreateImapAccountInput } from '~/types/imap-accounts';
import ImapAccountForm from '~/components/features/imap-accounts/ImapAccountForm.vue';

definePageMeta({ middleware: ['super-admin'] });

const { createAccount, isCreating } = useImapAccounts();

async function handleSubmit(data: CreateImapAccountInput) {
  const created = await createAccount(data);
  await navigateTo(`/dashboard/imap-accounts/${created.id}`);
}
</script>

<template>
  <div class="max-w-2xl">
    <h1 class="text-2xl font-semibold text-foreground mb-6">Add IMAP Account</h1>
    <ImapAccountForm
      :is-edit="false"
      :is-submitting="isCreating"
      @submit="handleSubmit"
      @cancel="navigateTo('/dashboard/imap-accounts')"
    />
  </div>
</template>
