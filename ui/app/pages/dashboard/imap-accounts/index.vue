<script setup lang="ts">
import EmptyState from '~/components/shared/EmptyState.vue';
</script>

<template>
  <div>
    <h1 class="text-2xl font-semibold text-foreground mb-6">IMAP Accounts</h1>
    <EmptyState
      title="No IMAP accounts yet"
      description="IMAP accounts allow Raven to connect and ingest emails. This page will be implemented in Phase 9.2."
    />
  </div>
</template>
