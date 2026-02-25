<script setup lang="ts">
import type { AdminUserDto } from '~/types/admin-users';
import { useTimeAgo } from '@vueuse/core';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import StatusBadge from '~/components/shared/StatusBadge.vue';
import EmptyState from '~/components/shared/EmptyState.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';
import RequireRole from '~/components/shared/RequireRole.vue';
import { MoreHorizontal, Eye, Pencil, KeyRound, Trash2 } from 'lucide-vue-next';

defineProps<{
  users: AdminUserDto[];
  isLoading: boolean;
}>();

const emit = defineEmits<{
  delete: [id: string];
  changePassword: [id: string];
}>();

function getInitials(username: string): string {
  return username.substring(0, 2).toUpperCase();
}

function formatDate(isoString: string | null): string {
  if (!isoString) return 'Never';
  return useTimeAgo(new Date(isoString)).value;
}

function formatAbsoluteDate(isoString: string): string {
  return new Date(isoString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
</script>

<template>
  <div>
    <!-- Loading -->
    <LoadingSkeleton v-if="isLoading" variant="table" :lines="5" />

    <!-- Empty State -->
    <EmptyState
      v-else-if="users.length === 0"
      data-testid="empty-state"
      title="No admin users"
      description="Create your first admin user to manage the dashboard."
      action-label="Create User"
      action-to="/dashboard/admin-users/new"
    />

    <!-- Table -->
    <Table v-else>
      <TableHeader>
        <TableRow>
          <TableHead>Username</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Last Login</TableHead>
          <TableHead>Created</TableHead>
          <TableHead class="w-[50px]" />
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow
          v-for="user in users"
          :key="user.id"
          data-testid="admin-user-row"
        >
          <TableCell>
            <div class="flex items-center gap-3">
              <div
                data-testid="user-avatar"
                class="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold"
                :class="user.role === 'SUPER_ADMIN'
                  ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400'
                  : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'"
              >
                {{ getInitials(user.username) }}
              </div>
              <NuxtLink
                :to="`/dashboard/admin-users/${user.id}`"
                class="font-medium hover:underline"
              >
                {{ user.username }}
              </NuxtLink>
            </div>
          </TableCell>
          <TableCell>
            <StatusBadge
              :status="user.role === 'SUPER_ADMIN' ? 'active' : 'inactive'"
              :label="user.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Viewer'"
            />
          </TableCell>
          <TableCell>
            <StatusBadge
              :status="user.isActive ? 'success' : 'inactive'"
              :label="user.isActive ? 'Active' : 'Inactive'"
            />
          </TableCell>
          <TableCell class="text-sm text-muted-foreground">
            {{ formatDate(user.lastLoginAt) }}
          </TableCell>
          <TableCell class="text-sm text-muted-foreground">
            {{ formatAbsoluteDate(user.createdAt) }}
          </TableCell>
          <TableCell>
            <DropdownMenu>
              <DropdownMenuTrigger as-child>
                <Button variant="ghost" size="sm" data-testid="user-actions-btn">
                  <MoreHorizontal class="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem as-child>
                  <NuxtLink :to="`/dashboard/admin-users/${user.id}`" class="flex items-center">
                    <Eye class="h-4 w-4 mr-2" />
                    View
                  </NuxtLink>
                </DropdownMenuItem>
                <RequireRole role="SUPER_ADMIN">
                  <DropdownMenuItem as-child>
                    <NuxtLink :to="`/dashboard/admin-users/${user.id}/edit`" class="flex items-center">
                      <Pencil class="h-4 w-4 mr-2" />
                      Edit
                    </NuxtLink>
                  </DropdownMenuItem>
                  <DropdownMenuItem @click="emit('changePassword', user.id)">
                    <KeyRound class="h-4 w-4 mr-2" />
                    Change Password
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    class="text-destructive focus:text-destructive"
                    @click="emit('delete', user.id)"
                  >
                    <Trash2 class="h-4 w-4 mr-2" />
                    Delete
                  </DropdownMenuItem>
                </RequireRole>
              </DropdownMenuContent>
            </DropdownMenu>
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </div>
</template>
