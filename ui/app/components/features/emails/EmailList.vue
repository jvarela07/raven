<script setup lang="ts">
import type { IngestedEmailDto } from '~/types/emails';
import { EMAIL_PAGE_SIZES } from '~/types/emails';
import { useTimeAgo } from '@vueuse/core';
import { Card, CardContent } from '~/components/ui/card';
import { Button } from '~/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';
import EmptyState from '~/components/shared/EmptyState.vue';
import { Paperclip, ChevronLeft, ChevronRight } from 'lucide-vue-next';

const props = defineProps<{
  emails: IngestedEmailDto[];
  isLoading: boolean;
  limit: number;
  offset: number;
  hasMore: boolean;
}>();

const emit = defineEmits<{
  'update:limit': [limit: number];
  'update:offset': [offset: number];
}>();

const route = useRoute();

function truncateText(text: string | null, maxLength: number): string {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '...';
}

function formatRelativeDate(isoString: string): string {
  return useTimeAgo(new Date(isoString)).value;
}

function formatAbsoluteDate(isoString: string): string {
  return new Date(isoString).toLocaleString();
}

function emailDetailLink(id: string): string {
  const params = new URLSearchParams();
  const query = route.query;
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, String(value));
  }
  const qs = params.toString();
  return `/dashboard/emails/${id}${qs ? `?${qs}` : ''}`;
}

function goToNextPage() {
  emit('update:offset', props.offset + props.limit);
}

function goToPreviousPage() {
  emit('update:offset', Math.max(0, props.offset - props.limit));
}

function handlePageSizeChange(value: string) {
  emit('update:limit', Number(value));
  emit('update:offset', 0);
}
</script>

<template>
  <div data-testid="email-list">
    <!-- Loading skeleton -->
    <LoadingSkeleton v-if="isLoading" variant="card" :lines="5" />

    <!-- Empty state -->
    <EmptyState
      v-else-if="emails.length === 0"
      data-testid="email-empty-state"
      title="No emails found"
      description="Try adjusting your search filters or broadening your date range."
    />

    <!-- Email cards -->
    <div v-else class="space-y-3">
      <div
        class="text-sm text-muted-foreground mb-2"
        data-testid="results-summary"
      >
        Showing {{ offset + 1 }}&ndash;{{ offset + emails.length }} results
      </div>

      <NuxtLink
        v-for="email in emails"
        :key="email.id"
        :to="emailDetailLink(email.id)"
        class="block"
      >
        <Card
          data-testid="email-card"
          class="hover:bg-accent/50 transition-colors cursor-pointer"
        >
          <CardContent class="p-4">
            <div class="flex items-start justify-between">
              <div class="flex-1 min-w-0">
                <!-- Subject -->
                <h3
                  class="font-medium text-sm truncate"
                  data-testid="email-subject"
                >
                  {{ email.subject || '(no subject)' }}
                </h3>
                <!-- Sender -->
                <p
                  class="text-xs text-muted-foreground mt-0.5"
                  data-testid="email-sender"
                >
                  {{ email.sender }}
                </p>
                <!-- Body snippet -->
                <p
                  class="text-xs text-muted-foreground mt-1 line-clamp-2"
                  data-testid="email-snippet"
                >
                  {{ truncateText(email.bodyText, 120) }}
                </p>
              </div>
              <!-- Date -->
              <div
                class="text-xs text-muted-foreground ml-4 whitespace-nowrap"
                :title="formatAbsoluteDate(email.dateReceived)"
                data-testid="email-date"
              >
                {{ formatRelativeDate(email.dateReceived) }}
              </div>
            </div>
            <!-- Attachments indicator -->
            <div
              v-if="email.attachmentsRef.length > 0"
              class="flex items-center gap-1 mt-2 text-xs text-muted-foreground"
              data-testid="email-attachments"
            >
              <Paperclip class="h-3 w-3" />
              {{ email.attachmentsRef.length }} attachment{{ email.attachmentsRef.length > 1 ? 's' : '' }}
            </div>
          </CardContent>
        </Card>
      </NuxtLink>

      <!-- Pagination controls -->
      <div
        class="flex items-center justify-between pt-4 border-t"
        data-testid="pagination-controls"
      >
        <div class="flex items-center gap-2">
          <span class="text-sm text-muted-foreground">Per page:</span>
          <Select
            :model-value="String(limit)"
            @update:model-value="handlePageSizeChange"
          >
            <SelectTrigger class="w-[80px]" data-testid="page-size-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                v-for="size in EMAIL_PAGE_SIZES"
                :key="size"
                :value="String(size)"
              >
                {{ size }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div class="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            :disabled="offset === 0"
            data-testid="prev-page-btn"
            @click="goToPreviousPage"
          >
            <ChevronLeft class="h-4 w-4 mr-1" />
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            :disabled="!hasMore"
            data-testid="next-page-btn"
            @click="goToNextPage"
          >
            Next
            <ChevronRight class="h-4 w-4 ml-1" />
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>
