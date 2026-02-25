<script setup lang="ts">
import type { CreateAdminUserInput } from '~/types/admin-users';
import AdminUserForm from '~/components/features/admin-users/AdminUserForm.vue';

definePageMeta({
  middleware: ['super-admin'],
});

const { createUser, isCreating } = useAdminUsers();

async function handleSubmit(data: CreateAdminUserInput) {
  try {
    await createUser(data);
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
      <h1 class="text-2xl font-semibold text-foreground">Create Admin User</h1>
      <p class="mt-1 text-sm text-muted-foreground">Add a new administrator account</p>
    </div>

    <div class="max-w-xl">
      <AdminUserForm
        :is-edit="false"
        :is-submitting="isCreating"
        @submit="handleSubmit($event as CreateAdminUserInput)"
        @cancel="navigateTo('/dashboard/admin-users')"
      />
    </div>
  </div>
</template>
