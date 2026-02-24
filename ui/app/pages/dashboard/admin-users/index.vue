<script setup lang="ts">
import EmptyState from '~/components/shared/EmptyState.vue';

definePageMeta({
  middleware: ['super-admin'],
});
</script>

<template>
  <div>
    <h1 class="text-2xl font-semibold text-foreground mb-6">Admin Users</h1>
    <EmptyState
      title="Admin user management coming soon"
      description="Create, edit, and manage admin user accounts and roles. This page will be implemented in Phase 9.7."
    />
  </div>
</template>
