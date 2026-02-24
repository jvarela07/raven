import type {
  ImapAccountDto,
  CreateImapAccountInput,
  UpdateImapAccountInput,
  TestConnectionResult,
} from '~/types/imap-accounts';

export function useImapAccounts() {
  const { toast } = useAppToast();

  const isCreating = ref(false);
  const isUpdating = ref(false);
  const isDeleting = ref(false);
  const isTesting = ref(false);
  const isPolling = ref(false);

  async function createAccount(input: CreateImapAccountInput): Promise<ImapAccountDto> {
    isCreating.value = true;
    try {
      const result = await useApi<ImapAccountDto>('/api/imap-accounts', {
        method: 'POST',
        body: input,
      });
      toast.success('IMAP account created successfully');
      return result;
    } catch (error) {
      toast.error('Failed to create IMAP account');
      throw error;
    } finally {
      isCreating.value = false;
    }
  }

  async function updateAccount(id: string, input: UpdateImapAccountInput): Promise<ImapAccountDto> {
    isUpdating.value = true;
    try {
      const result = await useApi<ImapAccountDto>(`/api/imap-accounts/${id}`, {
        method: 'PUT',
        body: input,
      });
      toast.success('IMAP account updated successfully');
      return result;
    } catch (error) {
      toast.error('Failed to update IMAP account');
      throw error;
    } finally {
      isUpdating.value = false;
    }
  }

  async function deleteAccount(id: string): Promise<void> {
    isDeleting.value = true;
    try {
      await useApi<void>(`/api/imap-accounts/${id}`, { method: 'DELETE' });
      toast.success('IMAP account deleted');
    } catch (error) {
      toast.error('Failed to delete IMAP account');
      throw error;
    } finally {
      isDeleting.value = false;
    }
  }

  async function testConnection(id: string): Promise<TestConnectionResult> {
    isTesting.value = true;
    try {
      const result = await useApi<TestConnectionResult>(`/api/imap-accounts/${id}/test`, {
        method: 'POST',
      });
      if (result.success) {
        toast.success('Connection test successful');
      } else {
        toast.error(`Connection test failed: ${result.error ?? 'Unknown error'}`);
      }
      return result;
    } catch (error) {
      toast.error('Failed to test connection');
      throw error;
    } finally {
      isTesting.value = false;
    }
  }

  async function triggerPoll(id: string): Promise<void> {
    isPolling.value = true;
    try {
      await useApi<unknown>(`/api/imap-accounts/${id}/poll`, { method: 'POST' });
      toast.success('Poll triggered successfully');
    } catch (error) {
      toast.error('Failed to trigger poll');
      throw error;
    } finally {
      isPolling.value = false;
    }
  }

  return {
    isCreating: readonly(isCreating),
    isUpdating: readonly(isUpdating),
    isDeleting: readonly(isDeleting),
    isTesting: readonly(isTesting),
    isPolling: readonly(isPolling),
    createAccount,
    updateAccount,
    deleteAccount,
    testConnection,
    triggerPoll,
  };
}
