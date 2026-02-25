<script setup lang="ts">
import type { ChildEmailDto } from '~/types/emails';
import { useDebounceFn } from '@vueuse/core';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Checkbox } from '~/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Search } from 'lucide-vue-next';

const props = defineProps<{
  open: boolean;
  availableChildEmails: ChildEmailDto[];
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  confirm: [childEmailIds: string[]];
}>();

const searchQuery = ref('');
const debouncedQuery = ref('');
const selectedIds = ref<string[]>([]);

const updateDebouncedQuery = useDebounceFn((value: string) => {
  debouncedQuery.value = value;
}, 300);

watch(searchQuery, (value) => {
  updateDebouncedQuery(value);
});

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) {
      searchQuery.value = '';
      debouncedQuery.value = '';
      selectedIds.value = [];
    }
  },
);

const filteredChildEmails = computed(() => {
  const query = debouncedQuery.value.toLowerCase();
  if (!query) return props.availableChildEmails;
  return props.availableChildEmails.filter(
    (ce) =>
      ce.address.toLowerCase().includes(query) ||
      (ce.displayName && ce.displayName.toLowerCase().includes(query)),
  );
});

function toggleSelect(id: string, checked: boolean) {
  if (checked) {
    selectedIds.value = [...selectedIds.value, id];
  } else {
    selectedIds.value = selectedIds.value.filter((sid) => sid !== id);
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent class="max-w-lg" data-testid="add-members-dialog">
      <DialogHeader>
        <DialogTitle>Add Members</DialogTitle>
        <DialogDescription>
          Select child emails to add to this category.
        </DialogDescription>
      </DialogHeader>

      <div class="space-y-4">
        <!-- Search -->
        <div class="relative">
          <Search class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            v-model="searchQuery"
            data-testid="add-members-search"
            placeholder="Search by address..."
            class="pl-9"
          />
        </div>

        <!-- List -->
        <div class="max-h-[300px] overflow-y-auto space-y-1">
          <p v-if="filteredChildEmails.length === 0" class="text-sm text-muted-foreground text-center py-4">
            No available child emails found.
          </p>
          <label
            v-for="childEmail in filteredChildEmails"
            :key="childEmail.id"
            class="flex items-center gap-3 rounded-md px-3 py-2 hover:bg-muted/50 cursor-pointer"
          >
            <Checkbox
              :checked="selectedIds.includes(childEmail.id)"
              data-testid="add-member-checkbox"
              @update:checked="(checked: boolean) => toggleSelect(childEmail.id, checked)"
            />
            <div class="flex-1 min-w-0">
              <p class="text-sm font-medium truncate">{{ childEmail.address }}</p>
              <p v-if="childEmail.displayName" class="text-xs text-muted-foreground truncate">
                {{ childEmail.displayName }}
              </p>
            </div>
          </label>
        </div>
      </div>

      <DialogFooter>
        <Button
          variant="outline"
          @click="emit('update:open', false)"
        >
          Cancel
        </Button>
        <Button
          :disabled="selectedIds.length === 0"
          data-testid="add-members-confirm-btn"
          @click="emit('confirm', selectedIds)"
        >
          Add {{ selectedIds.length }} member(s)
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
