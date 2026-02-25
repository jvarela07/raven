<script setup lang="ts">
import type { IngestedEmailDto, ChildEmailDto, CategoryDto, EmailSearchFilters } from '~/types/emails';
import EmailFilterPanel from '~/components/features/emails/EmailFilterPanel.vue';
import EmailList from '~/components/features/emails/EmailList.vue';

const route = useRoute();

// --- Parse filters from URL query params ---
const filters = computed<EmailSearchFilters>(() => ({
  childEmailId: (route.query.childEmailId as string) || undefined,
  categoryId: (route.query.categoryId as string) || undefined,
  imapAccountId: (route.query.imapAccountId as string) || undefined,
  dateFrom: (route.query.dateFrom as string) || undefined,
  dateTo: (route.query.dateTo as string) || undefined,
  keyword: (route.query.keyword as string) || undefined,
}));

const limit = computed(() => {
  const val = Number(route.query.limit);
  return [25, 50, 100].includes(val) ? val : 25;
});

const offset = computed(() => {
  const val = Number(route.query.offset);
  return val >= 0 ? val : 0;
});

// --- Fetch filter dropdown data (lazy — don't block navigation) ---
const { data: childEmails, status: childEmailsStatus } = useAsyncData(
  'child-emails-for-filter',
  () => useApi<ChildEmailDto[]>('/api/child-emails', { params: { limit: 100, offset: 0 } }),
  { lazy: true },
);

const { data: categories, status: categoriesStatus } = useAsyncData(
  'categories-for-filter',
  () => useApi<CategoryDto[]>('/api/categories'),
  { lazy: true },
);

// --- Fetch emails (reactive to route query changes) ---
const apiParams = computed(() => {
  const params: Record<string, string | number | undefined> = {
    limit: limit.value,
    offset: offset.value,
  };
  if (filters.value.childEmailId) params.childEmailId = filters.value.childEmailId;
  if (filters.value.categoryId) params.categoryId = filters.value.categoryId;
  if (filters.value.imapAccountId) params.imapAccountId = filters.value.imapAccountId;
  if (filters.value.dateFrom) params.dateFrom = filters.value.dateFrom;
  if (filters.value.dateTo) params.dateTo = filters.value.dateTo;
  if (filters.value.keyword) params.keyword = filters.value.keyword;
  return params;
});

const { data: emails, status: emailsStatus } = useAsyncData(
  'emails',
  () => useApi<IngestedEmailDto[]>('/api/emails', { params: apiParams.value }),
  { lazy: true, watch: [() => route.query] },
);

const isLoading = computed(() => emailsStatus.value === 'pending' || emailsStatus.value === 'idle');
const hasMore = computed(() => (emails.value?.length ?? 0) >= limit.value);

// --- URL sync helpers ---
function updateQueryParams(updates: Record<string, string | undefined>) {
  const query: Record<string, string> = {};
  // Preserve existing params
  for (const [key, value] of Object.entries(route.query)) {
    if (value) query[key] = String(value);
  }
  // Apply updates
  for (const [key, value] of Object.entries(updates)) {
    if (value === undefined || value === '') {
      delete query[key];
    } else {
      query[key] = value;
    }
  }
  navigateTo({ path: route.path, query });
}

function handleFilterChange(newFilters: EmailSearchFilters) {
  updateQueryParams({
    childEmailId: newFilters.childEmailId,
    categoryId: newFilters.categoryId,
    imapAccountId: newFilters.imapAccountId,
    dateFrom: newFilters.dateFrom,
    dateTo: newFilters.dateTo,
    keyword: newFilters.keyword,
    offset: '0',
  });
}

function handleLimitChange(newLimit: number) {
  updateQueryParams({ limit: String(newLimit), offset: '0' });
}

function handleOffsetChange(newOffset: number) {
  updateQueryParams({ offset: String(newOffset) });
}
</script>

<template>
  <div>
    <h1 class="text-2xl font-semibold text-foreground mb-6">Emails</h1>

    <EmailFilterPanel
      :filters="filters"
      :child-emails="childEmails ?? []"
      :categories="categories ?? []"
      :is-loading-child-emails="childEmailsStatus === 'pending'"
      :is-loading-categories="categoriesStatus === 'pending'"
      @update:filters="handleFilterChange"
    />

    <EmailList
      :emails="emails ?? []"
      :is-loading="isLoading"
      :limit="limit"
      :offset="offset"
      :has-more="hasMore"
      @update:limit="handleLimitChange"
      @update:offset="handleOffsetChange"
    />
  </div>
</template>
