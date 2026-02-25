import type {
  CategoryDto,
  CreateCategoryInput,
  UpdateCategoryInput,
  CategoryMembersResult,
} from '~/types/categories';

export function useCategories() {
  const { toast } = useAppToast();

  const isCreating = ref(false);
  const isUpdating = ref(false);
  const isDeleting = ref(false);
  const isAddingMembers = ref(false);
  const isRemovingMembers = ref(false);

  async function createCategory(input: CreateCategoryInput): Promise<CategoryDto> {
    isCreating.value = true;
    try {
      const result = await useApi<CategoryDto>('/api/categories', {
        method: 'POST',
        body: input,
      });
      toast.success('Category created successfully');
      return result;
    } catch (error) {
      toast.error('Failed to create category');
      throw error;
    } finally {
      isCreating.value = false;
    }
  }

  async function updateCategory(id: string, input: UpdateCategoryInput): Promise<CategoryDto> {
    isUpdating.value = true;
    try {
      const result = await useApi<CategoryDto>(`/api/categories/${id}`, {
        method: 'PUT',
        body: input,
      });
      toast.success('Category updated successfully');
      return result;
    } catch (error) {
      toast.error('Failed to update category');
      throw error;
    } finally {
      isUpdating.value = false;
    }
  }

  async function deleteCategory(id: string): Promise<void> {
    isDeleting.value = true;
    try {
      await useApi<void>(`/api/categories/${id}`, { method: 'DELETE' });
      toast.success('Category deleted');
    } catch (error) {
      toast.error('Failed to delete category');
      throw error;
    } finally {
      isDeleting.value = false;
    }
  }

  async function addMembers(
    categoryId: string,
    childEmailIds: string[],
  ): Promise<CategoryMembersResult> {
    isAddingMembers.value = true;
    try {
      const result = await useApi<CategoryMembersResult>(
        `/api/categories/${categoryId}/members`,
        {
          method: 'POST',
          body: { childEmailIds },
        },
      );
      toast.success(`${result.added ?? childEmailIds.length} member(s) added`);
      return result;
    } catch (error) {
      toast.error('Failed to add members');
      throw error;
    } finally {
      isAddingMembers.value = false;
    }
  }

  async function removeMembers(
    categoryId: string,
    childEmailIds: string[],
  ): Promise<CategoryMembersResult> {
    isRemovingMembers.value = true;
    try {
      const result = await useApi<CategoryMembersResult>(
        `/api/categories/${categoryId}/members`,
        {
          method: 'DELETE',
          body: { childEmailIds },
        },
      );
      toast.success(`${result.removed ?? childEmailIds.length} member(s) removed`);
      return result;
    } catch (error) {
      toast.error('Failed to remove members');
      throw error;
    } finally {
      isRemovingMembers.value = false;
    }
  }

  return {
    isCreating: readonly(isCreating),
    isUpdating: readonly(isUpdating),
    isDeleting: readonly(isDeleting),
    isAddingMembers: readonly(isAddingMembers),
    isRemovingMembers: readonly(isRemovingMembers),
    createCategory,
    updateCategory,
    deleteCategory,
    addMembers,
    removeMembers,
  };
}
