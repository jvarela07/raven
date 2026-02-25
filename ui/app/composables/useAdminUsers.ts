import type {
  AdminUserDto,
  CreateAdminUserInput,
  UpdateAdminUserInput,
  ChangePasswordInput,
} from '~/types/admin-users';

export function useAdminUsers() {
  const { toast } = useAppToast();

  const isCreating = ref(false);
  const isUpdating = ref(false);
  const isDeleting = ref(false);
  const isChangingPassword = ref(false);

  async function createUser(input: CreateAdminUserInput): Promise<AdminUserDto> {
    isCreating.value = true;
    try {
      const result = await useApi<AdminUserDto>('/api/admin-users', {
        method: 'POST',
        body: input,
      });
      toast.success('Admin user created successfully');
      return result;
    } catch (error) {
      toast.error('Failed to create admin user');
      throw error;
    } finally {
      isCreating.value = false;
    }
  }

  async function updateUser(id: string, input: UpdateAdminUserInput): Promise<AdminUserDto> {
    isUpdating.value = true;
    try {
      const result = await useApi<AdminUserDto>(`/api/admin-users/${id}`, {
        method: 'PUT',
        body: input,
      });
      toast.success('Admin user updated successfully');
      return result;
    } catch (error) {
      toast.error('Failed to update admin user');
      throw error;
    } finally {
      isUpdating.value = false;
    }
  }

  async function deleteUser(id: string): Promise<void> {
    isDeleting.value = true;
    try {
      await useApi<void>(`/api/admin-users/${id}`, { method: 'DELETE' });
      toast.success('Admin user deleted');
    } catch (error) {
      toast.error('Failed to delete admin user');
      throw error;
    } finally {
      isDeleting.value = false;
    }
  }

  async function changePassword(id: string, input: ChangePasswordInput): Promise<void> {
    isChangingPassword.value = true;
    try {
      await useApi<{ message: string }>(`/api/admin-users/${id}/password`, {
        method: 'PUT',
        body: input,
      });
      toast.success('Password changed successfully');
    } catch (error) {
      toast.error('Failed to change password');
      throw error;
    } finally {
      isChangingPassword.value = false;
    }
  }

  return {
    isCreating: readonly(isCreating),
    isUpdating: readonly(isUpdating),
    isDeleting: readonly(isDeleting),
    isChangingPassword: readonly(isChangingPassword),
    createUser,
    updateUser,
    deleteUser,
    changePassword,
  };
}
