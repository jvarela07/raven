<script setup lang="ts">
import { Skeleton } from '~/components/ui/skeleton';

const props = withDefaults(
  defineProps<{
    lines?: number;
    variant?: 'lines' | 'card' | 'table';
  }>(),
  {
    lines: 3,
    variant: 'lines',
  },
);
</script>

<template>
  <div v-if="variant === 'lines'" class="space-y-3">
    <Skeleton v-for="i in lines" :key="i" class="h-4 w-full" :class="i === lines ? 'w-3/4' : ''" />
  </div>

  <div v-else-if="variant === 'card'" class="space-y-4">
    <Skeleton class="h-8 w-48" />
    <Skeleton class="h-4 w-full" />
    <Skeleton class="h-4 w-3/4" />
    <Skeleton class="h-10 w-32" />
  </div>

  <div v-else-if="variant === 'table'" class="space-y-2">
    <Skeleton class="h-10 w-full" />
    <Skeleton v-for="i in lines" :key="i" class="h-12 w-full" />
  </div>
</template>
