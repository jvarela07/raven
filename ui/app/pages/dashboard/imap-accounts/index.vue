<script setup lang="ts">
import type { ImapAccountDto } from '~/types/imap-accounts';
import ImapAccountTable from '~/components/features/imap-accounts/ImapAccountTable.vue';
import ConfirmDialog from '~/components/shared/ConfirmDialog.vue';
import RequireRole from '~/components/shared/RequireRole.vue';
import { Button } from '~/components/ui/button';
import { Plus } from 'lucide-vue-next';

const { deleteAccount, testConnection, triggerPoll } = useImapAccounts();

const { data: accounts, status, refresh } = useAsyncData('imap-accounts', () =>
  useApi<ImapAccountDto[]>('/api/imap-accounts'),
  { lazy: true },
);

const isLoading = computed(() => status.value === 'pending' || status.value === 'idle');

const deleteDialogOpen = ref(false);
const accountToDelete = ref<string | null>(null);

function confirmDelete(id: string) {
  accountToDelete.value = id;
  deleteDialogOpen.value = true;
}

async function handleDelete() {
  if (!accountToDelete.value) return;
  await deleteAccount(accountToDelete.value);
  deleteDialogOpen.value = false;
  accountToDelete.value = null;
  await refresh();
}

async function handleTestConnection(id: string) {
  await testConnection(id);
}

async function handleTriggerPoll(id: string) {
  await triggerPoll(id);
  await refresh();
}
</script>

<template>
  <div>
    <div class="flex items-center justify-between mb-6">
      <h1 class="text-2xl font-semibold text-foreground">IMAP Accounts</h1>
      <RequireRole role="SUPER_ADMIN">
        <NuxtLink to="/dashboard/imap-accounts/new">
          <Button data-testid="create-account-btn">
            <Plus class="h-4 w-4 mr-2" />
            Add Account
          </Button>
        </NuxtLink>
      </RequireRole>
    </div>

    <ImapAccountTable
      :accounts="accounts ?? []"
      :is-loading="isLoading"
      @delete="confirmDelete"
      @test-connection="handleTestConnection"
      @trigger-poll="handleTriggerPoll"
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
