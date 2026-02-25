import type {
  ExternalEntityDto,
  CreateExternalEntityInput,
  CreateExternalEntityResult,
  UpdateExternalEntityInput,
  CategoryEntityAccessDto,
} from '~/types/external-entities';
import type { AccessStatus } from '~/types/external-entities';

export function useExternalEntities() {
  const { toast } = useAppToast();

  const isCreating = ref(false);
  const isUpdating = ref(false);
  const isDeleting = ref(false);
  const isSettingAccess = ref(false);

  async function createEntity(input: CreateExternalEntityInput): Promise<CreateExternalEntityResult> {
    isCreating.value = true;
    try {
      const result = await useApi<CreateExternalEntityResult>('/api/external-entities', {
        method: 'POST',
        body: input,
      });
      toast.success('External entity created successfully');
      return result;
    } catch (error) {
      toast.error('Failed to create external entity');
      throw error;
    } finally {
      isCreating.value = false;
    }
  }

  async function updateEntity(id: string, input: UpdateExternalEntityInput): Promise<ExternalEntityDto> {
    isUpdating.value = true;
    try {
      const result = await useApi<ExternalEntityDto>(`/api/external-entities/${id}`, {
        method: 'PUT',
        body: input,
      });
      toast.success('External entity updated successfully');
      return result;
    } catch (error) {
      toast.error('Failed to update external entity');
      throw error;
    } finally {
      isUpdating.value = false;
    }
  }

  async function deleteEntity(id: string): Promise<void> {
    isDeleting.value = true;
    try {
      await useApi<void>(`/api/external-entities/${id}`, { method: 'DELETE' });
      toast.success('External entity deleted');
    } catch (error) {
      toast.error('Failed to delete external entity');
      throw error;
    } finally {
      isDeleting.value = false;
    }
  }

  async function setCategoryAccess(
    entityId: string,
    categoryId: string,
    status: AccessStatus,
  ): Promise<CategoryEntityAccessDto> {
    isSettingAccess.value = true;
    try {
      const result = await useApi<CategoryEntityAccessDto>(
        `/api/external-entities/${entityId}/categories/${categoryId}/access`,
        {
          method: 'PUT',
          body: { status },
        },
      );
      toast.success(`Category access ${status === 'RELEASED' ? 'released' : 'held'}`);
      return result;
    } catch (error) {
      toast.error('Failed to update category access');
      throw error;
    } finally {
      isSettingAccess.value = false;
    }
  }

  return {
    isCreating: readonly(isCreating),
    isUpdating: readonly(isUpdating),
    isDeleting: readonly(isDeleting),
    isSettingAccess: readonly(isSettingAccess),
    createEntity,
    updateEntity,
    deleteEntity,
    setCategoryAccess,
  };
}
