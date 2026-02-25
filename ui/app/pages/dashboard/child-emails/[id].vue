<script setup lang="ts">
import type { ChildEmailDto, CategoryDto } from '~/types/emails';
import ChildEmailDetail from '~/components/features/child-emails/ChildEmailDetail.vue';
import LoadingSkeleton from '~/components/shared/LoadingSkeleton.vue';
import { Button } from '~/components/ui/button';
import { ArrowLeft } from 'lucide-vue-next';

const route = useRoute();
const id = computed(() => route.params.id as string);

const { addMembers, removeMembers } = useCategories();

const [
  { data: childEmail, status },
  { data: allCategories },
] = await Promise.all([
  useAsyncData(
    `child-email-${id.value}`,
    () => useApi<ChildEmailDto>(`/api/child-emails/${id.value}`),
  ),
  useAsyncData('all-categories', () =>
    useApi<CategoryDto[]>('/api/categories'),
  ),
]);

// Fetch member categories (depends on allCategories — must stay sequential)
const { data: memberCategories, refresh: refreshMemberships } = await useAsyncData(
  `child-email-categories-${id.value}`,
  async () => {
    const categories = allCategories.value ?? [];
    if (categories.length === 0) return [];

    const results = await Promise.all(
      categories.map(async (cat) => {
        try {
          const members = await useApi<ChildEmailDto[]>(`/api/categories/${cat.id}/members`);
          const isMember = members.some((m) => m.id === id.value);
          return isMember ? cat : null;
        } catch {
          return null;
        }
      }),
    );
    return results.filter((c): c is CategoryDto => c !== null);
  },
);

const isLoading = computed(() => status.value === 'pending');

async function handleAddToCategory(categoryId: string) {
  await addMembers(categoryId, [id.value]);
  await refreshMemberships();
}

async function handleRemoveFromCategory(categoryId: string) {
  await removeMembers(categoryId, [id.value]);
  await refreshMemberships();
}
</script>

<template>
  <div>
    <div class="mb-6">
      <NuxtLink to="/dashboard/child-emails" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft class="h-4 w-4" />
        Back to Child Emails
      </NuxtLink>
    </div>

    <LoadingSkeleton v-if="isLoading" variant="card" :lines="6" />

    <ChildEmailDetail
      v-else-if="childEmail"
      :child-email="childEmail"
      :categories="allCategories ?? []"
      :member-categories="memberCategories ?? []"
      @add-to-category="handleAddToCategory"
      @remove-from-category="handleRemoveFromCategory"
    />
  </div>
</template>
