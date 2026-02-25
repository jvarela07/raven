<script setup lang="ts">
import type { AdminUserDto } from '~/types/admin-users';
import { useTimeAgo } from '@vueuse/core';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Button } from '~/components/ui/button';
import { Pencil, KeyRound, Trash2 } from 'lucide-vue-next';
import StatusBadge from '~/components/shared/StatusBadge.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';
import ConfirmDialog from '~/components/shared/ConfirmDialog.vue';
import ChangePasswordDialog from '~/components/features/admin-users/ChangePasswordDialog.vue';
import RequireRole from '~/components/shared/RequireRole.vue';

definePageMeta({
  middleware: ['super-admin'],
});

const route = useRoute();
const userId = route.params.id as string;

const { deleteUser } = useAdminUsers();

const { data: user, status, refresh } = await useAsyncData(`admin-user-${userId}`, () =>
  useApi<AdminUserDto>(`/api/admin-users/${userId}`),
);

const isLoading = computed(() => status.value === 'pending');

const deleteDialogOpen = ref(false);
const passwordDialogOpen = ref(false);

function getInitials(username: string): string {
  return username.substring(0, 2).toUpperCase();
}

function formatRelativeDate(isoString: string | null): string {
  if (!isoString) return 'Never';
  return useTimeAgo(new Date(isoString)).value;
}

function formatAbsoluteDate(isoString: string): string {
  return new Date(isoString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function handleDelete() {
  try {
    await deleteUser(userId);
    deleteDialogOpen.value = false;
    navigateTo('/dashboard/admin-users');
  } catch {
    // Error toast handled by composable
  }
}
</script>

<template>
  <div>
    <div class="mb-6">
      <NuxtLink
        to="/dashboard/admin-users"
        class="text-sm text-muted-foreground hover:text-foreground mb-2 inline-block"
      >
        &larr; Back to Admin Users
      </NuxtLink>
    </div>

    <LoadingSkeleton v-if="isLoading" variant="card" />

    <div v-else-if="user" class="max-w-xl">
      <!-- Header -->
      <div class="flex items-start justify-between mb-6">
        <div class="flex items-center gap-4">
          <div
            class="flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold"
            :class="user.role === 'SUPER_ADMIN'
              ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400'
              : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'"
          >
            {{ getInitials(user.username) }}
          </div>
          <div>
            <h1 class="text-2xl font-semibold text-foreground">{{ user.username }}</h1>
            <div class="flex items-center gap-2 mt-1">
              <StatusBadge
                :status="user.role === 'SUPER_ADMIN' ? 'active' : 'inactive'"
                :label="user.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Viewer'"
              />
              <StatusBadge
                :status="user.isActive ? 'success' : 'inactive'"
                :label="user.isActive ? 'Active' : 'Inactive'"
              />
            </div>
          </div>
        </div>
        <RequireRole role="SUPER_ADMIN">
          <div class="flex gap-2">
            <NuxtLink :to="`/dashboard/admin-users/${user.id}/edit`">
              <Button variant="outline" size="sm" data-testid="edit-btn">
                <Pencil class="h-4 w-4 mr-2" />
                Edit
              </Button>
            </NuxtLink>
            <Button
              variant="outline"
              size="sm"
              data-testid="change-password-btn"
              @click="passwordDialogOpen = true"
            >
              <KeyRound class="h-4 w-4 mr-2" />
              Change Password
            </Button>
            <Button
              variant="destructive"
              size="sm"
              data-testid="delete-btn"
              @click="deleteDialogOpen = true"
            >
              <Trash2 class="h-4 w-4 mr-2" />
              Delete
            </Button>
          </div>
        </RequireRole>
      </div>

      <!-- Details -->
      <Card>
        <CardHeader>
          <CardTitle>User Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div class="grid grid-cols-[140px_1fr] gap-3 text-sm">
            <span class="text-muted-foreground font-medium">Username</span>
            <span>{{ user.username }}</span>
            <span class="text-muted-foreground font-medium">Role</span>
            <span>{{ user.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Viewer' }}</span>
            <span class="text-muted-foreground font-medium">Status</span>
            <span>{{ user.isActive ? 'Active' : 'Inactive' }}</span>
            <span class="text-muted-foreground font-medium">Last Login</span>
            <span class="text-muted-foreground">{{ formatRelativeDate(user.lastLoginAt) }}</span>
            <span class="text-muted-foreground font-medium">Created</span>
            <span class="text-muted-foreground">{{ formatAbsoluteDate(user.createdAt) }}</span>
            <span class="text-muted-foreground font-medium">Updated</span>
            <span class="text-muted-foreground">{{ formatAbsoluteDate(user.updatedAt) }}</span>
          </div>
        </CardContent>
      </Card>
    </div>

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete Admin User"
      description="Are you sure you want to delete this admin user? This action cannot be undone."
      confirm-label="Delete"
      variant="danger"
      @confirm="handleDelete"
    />

    <ChangePasswordDialog
      v-model:open="passwordDialogOpen"
      :user-id="userId"
      @success="refresh()"
    />
  </div>
</template>
