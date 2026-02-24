<script setup lang="ts">
import EmptyState from '~/components/shared/EmptyState.vue';
</script>

<template>
  <div>
    <h1 class="text-2xl font-semibold text-foreground mb-6">Routing Rules</h1>
    <EmptyState
      title="No routing rules yet"
      description="Define rules to match and dispatch emails to external endpoints. This page will be implemented in Phase 9.5."
    />
  </div>
</template>
