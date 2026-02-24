<script setup lang="ts">
import EmptyState from '~/components/shared/EmptyState.vue';
</script>

<template>
  <div>
    <h1 class="text-2xl font-semibold text-foreground mb-6">External Entities</h1>
    <EmptyState
      title="No external entities yet"
      description="External entities are API consumers with scoped access to email data. This page will be implemented in Phase 9.6."
    />
  </div>
</template>
