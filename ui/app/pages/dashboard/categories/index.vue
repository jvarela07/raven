<script setup lang="ts">
import EmptyState from '~/components/shared/EmptyState.vue';
</script>

<template>
  <div>
    <h1 class="text-2xl font-semibold text-foreground mb-6">Categories</h1>
    <EmptyState
      title="No categories yet"
      description="Categories group child emails for access control and routing. This page will be implemented in Phase 9.4."
    />
  </div>
</template>
