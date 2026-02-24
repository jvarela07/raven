<script setup lang="ts">
import { Toaster } from '~/components/ui/sonner';
</script>

<template>
  <NuxtRouteAnnouncer />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <Toaster position="top-right" :duration="4000" />
</template>
