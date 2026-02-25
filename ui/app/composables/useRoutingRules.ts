import type {
  RoutingRuleDto,
  CreateRoutingRuleInput,
  UpdateRoutingRuleInput,
  TestRuleInput,
  TestRuleResult,
} from '~/types/routing-rules';

export function useRoutingRules() {
  const { toast } = useAppToast();

  const isCreating = ref(false);
  const isUpdating = ref(false);
  const isDeleting = ref(false);
  const isTesting = ref(false);

  async function createRule(input: CreateRoutingRuleInput): Promise<RoutingRuleDto> {
    isCreating.value = true;
    try {
      const result = await useApi<RoutingRuleDto>('/api/routing-rules', {
        method: 'POST',
        body: input,
      });
      toast.success('Routing rule created successfully');
      return result;
    } catch (error) {
      toast.error('Failed to create routing rule');
      throw error;
    } finally {
      isCreating.value = false;
    }
  }

  async function updateRule(id: string, input: UpdateRoutingRuleInput): Promise<RoutingRuleDto> {
    isUpdating.value = true;
    try {
      const result = await useApi<RoutingRuleDto>(`/api/routing-rules/${id}`, {
        method: 'PUT',
        body: input,
      });
      toast.success('Routing rule updated successfully');
      return result;
    } catch (error) {
      toast.error('Failed to update routing rule');
      throw error;
    } finally {
      isUpdating.value = false;
    }
  }

  async function deleteRule(id: string): Promise<void> {
    isDeleting.value = true;
    try {
      await useApi<void>(`/api/routing-rules/${id}`, { method: 'DELETE' });
      toast.success('Routing rule deleted');
    } catch (error) {
      toast.error('Failed to delete routing rule');
      throw error;
    } finally {
      isDeleting.value = false;
    }
  }

  async function testRule(id: string, input: TestRuleInput): Promise<TestRuleResult> {
    isTesting.value = true;
    try {
      const result = await useApi<TestRuleResult>(`/api/routing-rules/${id}/test`, {
        method: 'POST',
        body: input,
      });
      if (result.matched) {
        toast.success('Rule matched the sample email');
      } else {
        toast.info('Rule did not match the sample email');
      }
      return result;
    } catch (error) {
      toast.error('Failed to test routing rule');
      throw error;
    } finally {
      isTesting.value = false;
    }
  }

  async function toggleActive(id: string, isActive: boolean): Promise<RoutingRuleDto> {
    isUpdating.value = true;
    try {
      const result = await useApi<RoutingRuleDto>(`/api/routing-rules/${id}`, {
        method: 'PUT',
        body: { isActive },
      });
      toast.success(`Routing rule ${isActive ? 'activated' : 'deactivated'}`);
      return result;
    } catch (error) {
      toast.error(`Failed to ${isActive ? 'activate' : 'deactivate'} routing rule`);
      throw error;
    } finally {
      isUpdating.value = false;
    }
  }

  return {
    isCreating: readonly(isCreating),
    isUpdating: readonly(isUpdating),
    isDeleting: readonly(isDeleting),
    isTesting: readonly(isTesting),
    createRule,
    updateRule,
    deleteRule,
    testRule,
    toggleActive,
  };
}
