<script setup lang="ts">
import type { ImapAccountDto } from '~/types/imap-accounts';
import ImapAccountDetail from '~/components/features/imap-accounts/ImapAccountDetail.vue';
import ConfirmDialog from '~/components/shared/ConfirmDialog.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';

const route = useRoute();
const id = computed(() => route.params.id as string);

const { deleteAccount, testConnection, triggerPoll } = useImapAccounts();

const { data: account, status } = await useAsyncData(
  `imap-account-${id.value}`,
  () => useApi<ImapAccountDto>(`/api/imap-accounts/${id.value}`),
);

const isLoading = computed(() => status.value === 'pending');

const deleteDialogOpen = ref(false);

async function handleDelete() {
  await deleteAccount(id.value);
  deleteDialogOpen.value = false;
  await navigateTo('/dashboard/imap-accounts');
}

async function handleTestConnection() {
  await testConnection(id.value);
}

async function handleTriggerPoll() {
  await triggerPoll(id.value);
}
</script>

<template>
  <div>
    <LoadingSkeleton v-if="isLoading" variant="card" />

    <ImapAccountDetail
      v-else-if="account"
      :account="account"
      @test-connection="handleTestConnection"
      @trigger-poll="handleTriggerPoll"
      @delete="deleteDialogOpen = true"
    />

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete IMAP Account"
      description="This will permanently delete this IMAP account and stop all polling. This action cannot be undone."
      confirm-label="Delete"
      variant="danger"
      @confirm="handleDelete"
    />
  </div>
</template>
