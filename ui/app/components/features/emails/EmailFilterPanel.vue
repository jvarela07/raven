<script setup lang="ts">
import type { EmailSearchFilters, ChildEmailDto, CategoryDto, DatePreset } from '~/types/emails';
import { DATE_PRESETS } from '~/types/emails';
import { useDebounceFn } from '@vueuse/core';
import { Input } from '~/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { Button } from '~/components/ui/button';
import { Search, X } from 'lucide-vue-next';

const props = defineProps<{
  filters: EmailSearchFilters;
  childEmails: ChildEmailDto[];
  categories: CategoryDto[];
  isLoadingChildEmails: boolean;
  isLoadingCategories: boolean;
}>();

const emit = defineEmits<{
  'update:filters': [filters: EmailSearchFilters];
}>();

// --- Local state for controlled inputs ---
const localKeyword = ref(props.filters.keyword ?? '');
const localChildEmailId = ref(props.filters.childEmailId ?? '');
const localCategoryId = ref(props.filters.categoryId ?? '');
const localDateFrom = ref(props.filters.dateFrom ?? '');
const localDateTo = ref(props.filters.dateTo ?? '');
const activePreset = ref<DatePreset | null>(null);

const showCustomDates = computed(
  () => activePreset.value === DATE_PRESETS.CUSTOM || (localDateFrom.value && !activePreset.value),
);

const hasActiveFilters = computed(
  () =>
    localKeyword.value !== '' ||
    localChildEmailId.value !== '' ||
    localCategoryId.value !== '' ||
    localDateFrom.value !== '' ||
    localDateTo.value !== '',
);

// --- Debounced keyword emit ---
const emitFilterUpdate = useDebounceFn(() => {
  emit('update:filters', buildFilters());
}, 300);

function buildFilters(): EmailSearchFilters {
  return {
    keyword: localKeyword.value || undefined,
    childEmailId: localChildEmailId.value || undefined,
    categoryId: localCategoryId.value || undefined,
    dateFrom: localDateFrom.value || undefined,
    dateTo: localDateTo.value || undefined,
  };
}

function emitFiltersImmediate() {
  emit('update:filters', buildFilters());
}

watch(localKeyword, () => {
  emitFilterUpdate();
});

function handleChildEmailChange(value: string) {
  localChildEmailId.value = value;
  emitFiltersImmediate();
}

function handleCategoryChange(value: string) {
  localCategoryId.value = value;
  emitFiltersImmediate();
}

watch(localDateFrom, () => {
  emitFiltersImmediate();
});

watch(localDateTo, () => {
  emitFiltersImmediate();
});

// --- Date presets ---
const datePresetButtons = [
  { value: DATE_PRESETS.TODAY, label: 'Today' },
  { value: DATE_PRESETS.LAST_7_DAYS, label: '7 days' },
  { value: DATE_PRESETS.LAST_30_DAYS, label: '30 days' },
  { value: DATE_PRESETS.CUSTOM, label: 'Custom' },
] as const;

function formatDate(date: Date): string {
  return date.toISOString().split('T')[0]!;
}

function applyDatePreset(preset: DatePreset) {
  activePreset.value = preset;
  const today = new Date();

  if (preset === DATE_PRESETS.TODAY) {
    localDateFrom.value = formatDate(today);
    localDateTo.value = formatDate(today);
  } else if (preset === DATE_PRESETS.LAST_7_DAYS) {
    const from = new Date(today);
    from.setDate(from.getDate() - 7);
    localDateFrom.value = formatDate(from);
    localDateTo.value = formatDate(today);
  } else if (preset === DATE_PRESETS.LAST_30_DAYS) {
    const from = new Date(today);
    from.setDate(from.getDate() - 30);
    localDateFrom.value = formatDate(from);
    localDateTo.value = formatDate(today);
  }
  // CUSTOM: just show the date inputs, don't change values
}

function clearAllFilters() {
  localKeyword.value = '';
  localChildEmailId.value = '';
  localCategoryId.value = '';
  localDateFrom.value = '';
  localDateTo.value = '';
  activePreset.value = null;
  emit('update:filters', {});
}
</script>

<template>
  <div data-testid="email-filter-panel" class="space-y-4 mb-6">
    <!-- Row 1: Keyword + Child email + Category -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <!-- Keyword search -->
      <div class="relative">
        <Search class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          v-model="localKeyword"
          data-testid="email-keyword-input"
          placeholder="Search subject & body..."
          class="pl-9"
        />
      </div>

      <!-- Child email dropdown -->
      <Select :model-value="localChildEmailId || undefined" @update:model-value="handleChildEmailChange">
        <SelectTrigger data-testid="email-child-email-select">
          <SelectValue placeholder="All child emails" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem
            v-for="ce in childEmails"
            :key="ce.id"
            :value="ce.id"
          >
            {{ ce.address }}{{ ce.displayName ? ` (${ce.displayName})` : '' }}
          </SelectItem>
        </SelectContent>
      </Select>

      <!-- Category dropdown -->
      <Select :model-value="localCategoryId || undefined" @update:model-value="handleCategoryChange">
        <SelectTrigger data-testid="email-category-select">
          <SelectValue placeholder="All categories" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem
            v-for="cat in categories"
            :key="cat.id"
            :value="cat.id"
          >
            {{ cat.name }}
          </SelectItem>
        </SelectContent>
      </Select>
    </div>

    <!-- Row 2: Date presets + custom inputs + clear -->
    <div class="flex flex-wrap items-center gap-3">
      <!-- Date preset buttons -->
      <div class="flex gap-1">
        <Button
          v-for="preset in datePresetButtons"
          :key="preset.value"
          :variant="activePreset === preset.value ? 'default' : 'outline'"
          size="sm"
          :data-testid="`date-preset-${preset.value}`"
          @click="applyDatePreset(preset.value)"
        >
          {{ preset.label }}
        </Button>
      </div>

      <!-- Custom date inputs -->
      <template v-if="showCustomDates">
        <Input
          v-model="localDateFrom"
          type="date"
          data-testid="email-date-from"
          class="w-auto"
        />
        <span class="text-sm text-muted-foreground">to</span>
        <Input
          v-model="localDateTo"
          type="date"
          data-testid="email-date-to"
          class="w-auto"
        />
      </template>

      <!-- Clear all filters -->
      <Button
        v-if="hasActiveFilters"
        variant="ghost"
        size="sm"
        data-testid="clear-filters-btn"
        @click="clearAllFilters"
      >
        <X class="h-4 w-4 mr-1" />
        Clear filters
      </Button>
    </div>
  </div>
</template>
