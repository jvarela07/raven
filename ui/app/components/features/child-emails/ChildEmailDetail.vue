<script setup lang="ts">
import type { ChildEmailDto } from '~/types/emails';
import type { CategoryDto } from '~/types/categories';
import { useTimeAgo } from '@vueuse/core';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import StatusBadge from '~/components/shared/StatusBadge.vue';
import RequireRole from '~/components/shared/RequireRole.vue';
import { Mail, User, FileText, Clock, X, Plus } from 'lucide-vue-next';

const props = defineProps<{
  childEmail: ChildEmailDto;
  categories: CategoryDto[];
  memberCategories: CategoryDto[];
}>();

const emit = defineEmits<{
  'add-to-category': [categoryId: string];
  'remove-from-category': [categoryId: string];
}>();

const selectedCategoryId = ref('');

const availableCategories = computed(() => {
  const memberIds = new Set(props.memberCategories.map((c) => c.id));
  return props.categories.filter((c) => !memberIds.has(c.id));
});

const createdAgo = computed(() => useTimeAgo(new Date(props.childEmail.createdAt)).value);
const updatedAgo = computed(() => useTimeAgo(new Date(props.childEmail.updatedAt)).value);

function handleAddCategory() {
  if (selectedCategoryId.value) {
    emit('add-to-category', selectedCategoryId.value);
    selectedCategoryId.value = '';
  }
}
</script>

<template>
  <div class="space-y-6" data-testid="child-email-detail">
    <!-- Summary Card -->
    <Card>
      <CardHeader>
        <div class="flex items-center justify-between">
          <CardTitle class="text-lg">Child Email Details</CardTitle>
          <StatusBadge
            :status="childEmail.isActive ? 'active' : 'inactive'"
            :label="childEmail.isActive ? 'Active' : 'Inactive'"
          />
        </div>
      </CardHeader>
      <CardContent class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="flex items-start gap-3">
            <Mail class="h-4 w-4 mt-0.5 text-muted-foreground" />
            <div>
              <p class="text-sm font-medium text-muted-foreground">Address</p>
              <p data-testid="detail-address">{{ childEmail.address }}</p>
            </div>
          </div>
          <div class="flex items-start gap-3">
            <User class="h-4 w-4 mt-0.5 text-muted-foreground" />
            <div>
              <p class="text-sm font-medium text-muted-foreground">Display Name</p>
              <p data-testid="detail-display-name">{{ childEmail.displayName ?? '—' }}</p>
            </div>
          </div>
          <div class="flex items-start gap-3">
            <FileText class="h-4 w-4 mt-0.5 text-muted-foreground" />
            <div>
              <p class="text-sm font-medium text-muted-foreground">Notes</p>
              <p>{{ childEmail.notes ?? '—' }}</p>
            </div>
          </div>
          <div class="flex items-start gap-3">
            <Clock class="h-4 w-4 mt-0.5 text-muted-foreground" />
            <div>
              <p class="text-sm font-medium text-muted-foreground">Created</p>
              <p>{{ createdAgo }}</p>
            </div>
          </div>
        </div>
        <div class="text-xs text-muted-foreground">
          Last updated {{ updatedAgo }}
        </div>
      </CardContent>
    </Card>

    <!-- Category Memberships -->
    <Card>
      <CardHeader>
        <CardTitle class="text-lg">Category Memberships</CardTitle>
      </CardHeader>
      <CardContent>
        <!-- Current memberships -->
        <div v-if="memberCategories.length > 0" class="flex flex-wrap gap-2 mb-4">
          <Badge
            v-for="category in memberCategories"
            :key="category.id"
            variant="secondary"
            class="flex items-center gap-1"
            data-testid="category-pill"
          >
            {{ category.name }}
            <RequireRole role="SUPER_ADMIN">
              <button
                class="ml-1 hover:text-destructive"
                data-testid="remove-category-btn"
                @click="emit('remove-from-category', category.id)"
              >
                <X class="h-3 w-3" />
              </button>
            </RequireRole>
          </Badge>
        </div>
        <p v-else class="text-sm text-muted-foreground mb-4">
          Not a member of any categories.
        </p>

        <!-- Add to category -->
        <RequireRole role="SUPER_ADMIN">
          <div class="flex items-center gap-2">
            <Select
              v-model="selectedCategoryId"
              data-testid="add-category-select"
            >
              <SelectTrigger class="w-[250px]">
                <SelectValue placeholder="Add to category..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="category in availableCategories"
                  :key="category.id"
                  :value="category.id"
                >
                  {{ category.name }}
                </SelectItem>
              </SelectContent>
            </Select>
            <Button
              size="sm"
              :disabled="!selectedCategoryId"
              data-testid="add-category-btn"
              @click="handleAddCategory"
            >
              <Plus class="h-4 w-4 mr-1" />
              Add
            </Button>
          </div>
        </RequireRole>
      </CardContent>
    </Card>
  </div>
</template>
