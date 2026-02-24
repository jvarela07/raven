<script setup lang="ts">
import type { IngestedEmailDto } from '~/types/emails';
import EmailDetailView from '~/components/features/emails/EmailDetailView.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';
import { ArrowLeft } from 'lucide-vue-next';

const route = useRoute();
const id = computed(() => route.params.id as string);

const { data: email, status } = await useAsyncData(
  `email-${id.value}`,
  () => useApi<IngestedEmailDto>(`/api/emails/${id.value}`),
);

const isLoading = computed(() => status.value === 'pending');

// Construct back link preserving filter query params
const backLink = computed(() => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(route.query)) {
    if (value) params.set(key, String(value));
  }
  const qs = params.toString();
  return `/dashboard/emails${qs ? `?${qs}` : ''}`;
});
</script>

<template>
  <div>
    <!-- Back button with preserved filters -->
    <NuxtLink
      :to="backLink"
      class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
      data-testid="back-to-emails"
    >
      <ArrowLeft class="h-4 w-4" />
      Back to emails
    </NuxtLink>

    <LoadingSkeleton v-if="isLoading" variant="card" />

    <EmailDetailView v-else-if="email" :email="email" />

    <!-- Not found state -->
    <div
      v-else
      class="text-center py-12 text-muted-foreground"
      data-testid="email-not-found"
    >
      Email not found.
    </div>
  </div>
</template>
