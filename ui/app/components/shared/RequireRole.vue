<script setup lang="ts">
import { type AdminRole, hasMinimumRole } from '~/types/auth';

const props = withDefaults(
  defineProps<{
    role: AdminRole;
    mode?: 'hide' | 'disable';
  }>(),
  {
    mode: 'hide',
  },
);

const auth = useAuthStore();

const hasRole = computed(() => {
  const userRole = auth.user?.role;
  if (!userRole) return false;
  return hasMinimumRole(userRole, props.role);
});
</script>

<template>
  <slot v-if="mode === 'disable'" :disabled="!hasRole" :has-role="hasRole" />
  <slot v-else-if="hasRole" :disabled="false" :has-role="true" />
</template>
