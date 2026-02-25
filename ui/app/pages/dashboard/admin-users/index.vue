<script setup lang="ts">
import type { AdminUserDto } from '~/types/admin-users';
import { Button } from '~/components/ui/button';
import { Plus } from 'lucide-vue-next';
import AdminUserTable from '~/components/features/admin-users/AdminUserTable.vue';
import ChangePasswordDialog from '~/components/features/admin-users/ChangePasswordDialog.vue';
import ConfirmDialog from '~/components/shared/ConfirmDialog.vue';
import RequireRole from '~/components/shared/RequireRole.vue';

definePageMeta({
  middleware: ['super-admin'],
});

const { deleteUser } = useAdminUsers();

const { data: users, status, refresh } = useAsyncData('admin-users', () =>
  useApi<AdminUserDto[]>('/api/admin-users'),
  { lazy: true },
);

const isLoading = computed(() => status.value === 'pending' || status.value === 'idle');

const deleteDialogOpen = ref(false);
const deleteTargetId = ref('');

const passwordDialogOpen = ref(false);
const passwordTargetId = ref('');

function handleDeleteRequest(id: string) {
  deleteTargetId.value = id;
  deleteDialogOpen.value = true;
}

async function handleDeleteConfirm() {
  try {
    await deleteUser(deleteTargetId.value);
    deleteDialogOpen.value = false;
    await refresh();
  } catch {
    // Error toast handled by composable
  }
}

function handleChangePasswordRequest(id: string) {
  passwordTargetId.value = id;
  passwordDialogOpen.value = true;
}
</script>

<template>
  <div>
    <div class="flex items-center justify-between mb-6">
      <div>
        <h1 class="text-2xl font-semibold text-foreground">Admin Users</h1>
        <p class="mt-1 text-sm text-muted-foreground">Manage dashboard administrator accounts</p>
      </div>
      <RequireRole role="SUPER_ADMIN">
        <NuxtLink to="/dashboard/admin-users/new">
          <Button data-testid="create-user-btn">
            <Plus class="h-4 w-4 mr-2" />
            Create User
          </Button>
        </NuxtLink>
      </RequireRole>
    </div>

    <AdminUserTable
      :users="users ?? []"
      :is-loading="isLoading"
      @delete="handleDeleteRequest"
      @change-password="handleChangePasswordRequest"
    />

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete Admin User"
      description="Are you sure you want to delete this admin user? This action cannot be undone."
      confirm-label="Delete"
      variant="danger"
      @confirm="handleDeleteConfirm"
    />

    <ChangePasswordDialog
      v-model:open="passwordDialogOpen"
      :user-id="passwordTargetId"
      @success="refresh()"
    />
  </div>
</template>
