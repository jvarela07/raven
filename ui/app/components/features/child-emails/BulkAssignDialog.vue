<script setup lang="ts">
import type { CategoryDto } from '~/types/emails';
import { Button } from '~/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';

const props = defineProps<{
  open: boolean;
  selectedCount: number;
  categories: CategoryDto[];
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  confirm: [categoryId: string];
}>();

const selectedCategoryId = ref('');

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) {
      selectedCategoryId.value = '';
    }
  },
);
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent data-testid="bulk-assign-dialog">
      <DialogHeader>
        <DialogTitle>Assign to Category</DialogTitle>
        <DialogDescription>
          Assign {{ selectedCount }} child email(s) to a category.
        </DialogDescription>
      </DialogHeader>

      <div class="py-4">
        <Select
          v-model="selectedCategoryId"
          data-testid="bulk-assign-category-select"
        >
          <SelectTrigger>
            <SelectValue placeholder="Select a category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem
              v-for="category in categories"
              :key="category.id"
              :value="category.id"
            >
              {{ category.name }}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DialogFooter>
        <Button
          variant="outline"
          data-testid="bulk-assign-cancel-btn"
          @click="emit('update:open', false)"
        >
          Cancel
        </Button>
        <Button
          :disabled="!selectedCategoryId"
          data-testid="bulk-assign-confirm-btn"
          @click="emit('confirm', selectedCategoryId)"
        >
          Assign
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
