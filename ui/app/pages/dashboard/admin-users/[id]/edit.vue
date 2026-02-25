<script setup lang="ts">
import type { AdminUserDto, UpdateAdminUserInput } from '~/types/admin-users';
import AdminUserForm from '~/components/features/admin-users/AdminUserForm.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';

definePageMeta({
  middleware: ['super-admin'],
});

const route = useRoute();
const userId = route.params.id as string;

const { updateUser, isUpdating } = useAdminUsers();

const { data: user, status } = await useAsyncData(`admin-user-edit-${userId}`, () =>
  useApi<AdminUserDto>(`/api/admin-users/${userId}`),
);

const isLoading = computed(() => status.value === 'pending');

async function handleSubmit(data: UpdateAdminUserInput) {
  try {
    await updateUser(userId, data);
    navigateTo(`/dashboard/admin-users/${userId}`);
  } catch {
    // Error toast handled by composable
  }
}
</script>

<template>
  <div>
    <div class="mb-6">
      <NuxtLink
        :to="`/dashboard/admin-users/${userId}`"
        class="text-sm text-muted-foreground hover:text-foreground mb-2 inline-block"
      >
        &larr; Back to User
      </NuxtLink>
      <h1 class="text-2xl font-semibold text-foreground">Edit Admin User</h1>
      <p class="mt-1 text-sm text-muted-foreground">Update user settings</p>
    </div>

    <div class="max-w-xl">
      <LoadingSkeleton v-if="isLoading" variant="card" />
      <AdminUserForm
        v-else-if="user"
        :initial-values="user"
        :is-edit="true"
        :is-submitting="isUpdating"
        @submit="handleSubmit($event as UpdateAdminUserInput)"
        @cancel="navigateTo(`/dashboard/admin-users/${userId}`)"
      />
    </div>
  </div>
</template>
