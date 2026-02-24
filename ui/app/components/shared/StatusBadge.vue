<script setup lang="ts">
import { Badge } from '~/components/ui/badge';

const props = defineProps<{
  status: 'connected' | 'disconnected' | 'error' | 'active' | 'inactive' | 'success' | 'warning' | 'retrying' | 'dead_lettered';
  label: string;
}>();

const variantMap: Record<string, string> = {
  connected: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  active: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  success: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  disconnected: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400',
  inactive: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400',
  error: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  dead_lettered: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  warning: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  retrying: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
};

const badgeClass = computed(() => variantMap[props.status] ?? '');
</script>

<template>
  <Badge
    variant="outline"
    :data-testid="`status-badge-${status}`"
    class="font-medium border-0"
    :class="badgeClass"
  >
    {{ label }}
  </Badge>
</template>
