<script setup lang="ts">
import { InboxIcon } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';

defineProps<{
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
}>();
</script>

<template>
  <div
    data-testid="empty-state"
    class="flex flex-col items-center justify-center rounded-lg border border-dashed border-border p-12 text-center"
  >
    <InboxIcon class="h-12 w-12 text-muted-foreground mb-4" />
    <h3 class="text-lg font-medium text-foreground mb-1">{{ title }}</h3>
    <p class="text-sm text-muted-foreground max-w-sm">{{ description }}</p>
    <NuxtLink v-if="actionLabel && actionTo" :to="actionTo" class="mt-4">
      <Button>{{ actionLabel }}</Button>
    </NuxtLink>
  </div>
</template>
