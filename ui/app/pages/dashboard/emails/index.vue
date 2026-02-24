<script setup lang="ts">
import EmptyState from '~/components/shared/EmptyState.vue';
</script>

<template>
  <div>
    <h1 class="text-2xl font-semibold text-foreground mb-6">Emails</h1>
    <EmptyState
      title="No emails found"
      description="Browse and search ingested emails. This page will be implemented in Phase 9.3."
    />
  </div>
</template>
