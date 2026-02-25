import type { BulkAssignInput, BulkAssignResult } from '~/types/child-emails';

export function useChildEmails() {
  const { toast } = useAppToast();

  const isBulkAssigning = ref(false);

  async function bulkAssign(input: BulkAssignInput): Promise<BulkAssignResult> {
    isBulkAssigning.value = true;
    try {
      const result = await useApi<BulkAssignResult>('/api/child-emails/bulk-assign', {
        method: 'POST',
        body: input,
      });
      toast.success(`${result.assigned} child email(s) assigned to category`);
      return result;
    } catch (error) {
      toast.error('Failed to assign child emails to category');
      throw error;
    } finally {
      isBulkAssigning.value = false;
    }
  }

  return {
    isBulkAssigning: readonly(isBulkAssigning),
    bulkAssign,
  };
}
