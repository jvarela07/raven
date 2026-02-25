<script setup lang="ts">
import { useForm } from 'vee-validate';
import { toTypedSchema } from '@vee-validate/zod';
import { z } from 'zod';
import type { CategoryDto, CreateCategoryInput, UpdateCategoryInput } from '~/types/categories';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Textarea } from '~/components/ui/textarea';
import { Plus, Trash2 } from 'lucide-vue-next';

const props = withDefaults(
  defineProps<{
    initialValues?: Partial<CategoryDto>;
    isEdit: boolean;
    isSubmitting: boolean;
  }>(),
  {
    initialValues: undefined,
  },
);

const emit = defineEmits<{
  submit: [data: CreateCategoryInput | UpdateCategoryInput];
  cancel: [];
}>();

interface MetadataRow {
  id: string;
  key: string;
  value: string;
}

let nextRowId = 0;
function createRowId(): string {
  return `row-${nextRowId++}`;
}

const metadataRows = ref<MetadataRow[]>([]);

// Initialize metadata rows from initialValues
if (props.initialValues?.metadata) {
  metadataRows.value = Object.entries(props.initialValues.metadata).map(([key, value]) => ({
    id: createRowId(),
    key,
    value: String(value),
  }));
}

function addMetadataRow() {
  metadataRows.value.push({ id: createRowId(), key: '', value: '' });
}

function removeMetadataRow(index: number) {
  metadataRows.value.splice(index, 1);
}

const schema = toTypedSchema(
  z.object({
    name: z.string().min(1, 'Name is required').max(255, 'Name must be 255 characters or less'),
    description: z.string().max(1000, 'Description must be 1000 characters or less').optional().or(z.literal('')),
  }),
);

const { handleSubmit, errors, defineField } = useForm({
  validationSchema: schema,
  initialValues: {
    name: props.initialValues?.name ?? '',
    description: props.initialValues?.description ?? '',
  },
});

const [name, nameAttrs] = defineField('name');
const [description, descriptionAttrs] = defineField('description');

const onSubmit = handleSubmit((formValues) => {
  const metadata: Record<string, unknown> = {};
  for (const row of metadataRows.value) {
    if (row.key.trim()) {
      metadata[row.key.trim()] = row.value;
    }
  }

  const data: CreateCategoryInput | UpdateCategoryInput = {
    name: formValues.name,
    ...(formValues.description ? { description: formValues.description } : {}),
    ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
  };

  emit('submit', data);
});
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>{{ isEdit ? 'Edit Category' : 'Create Category' }}</CardTitle>
    </CardHeader>
    <CardContent>
      <form class="space-y-6" data-testid="category-form" @submit.prevent="onSubmit">
        <!-- Name -->
        <div class="space-y-2">
          <Label for="category-name">Name</Label>
          <Input
            id="category-name"
            v-model="name"
            v-bind="nameAttrs"
            data-testid="category-name-input"
            placeholder="e.g. Support Emails"
          />
          <p v-if="errors.name" class="text-sm text-destructive" data-testid="error-name">{{ errors.name }}</p>
        </div>

        <!-- Description -->
        <div class="space-y-2">
          <Label for="category-description">Description</Label>
          <Textarea
            id="category-description"
            v-model="description"
            v-bind="descriptionAttrs"
            data-testid="category-description-input"
            placeholder="Describe this category..."
            rows="3"
          />
          <p v-if="errors.description" class="text-sm text-destructive" data-testid="error-description">{{ errors.description }}</p>
        </div>

        <!-- Metadata (Key-Value Pairs) -->
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <Label>Metadata</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="add-metadata-btn"
              @click="addMetadataRow"
            >
              <Plus class="h-4 w-4 mr-1" />
              Add Field
            </Button>
          </div>
          <p v-if="metadataRows.length === 0" class="text-sm text-muted-foreground">
            No metadata fields. Click "Add Field" to add key-value pairs.
          </p>
          <div
            v-for="(row, index) in metadataRows"
            :key="row.id"
            class="flex items-center gap-2"
          >
            <Input
              v-model="row.key"
              data-testid="metadata-key-input"
              placeholder="Key"
              class="flex-1"
            />
            <Input
              v-model="row.value"
              data-testid="metadata-value-input"
              placeholder="Value"
              class="flex-1"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-testid="remove-metadata-btn"
              @click="removeMetadataRow(index)"
            >
              <Trash2 class="h-4 w-4 text-muted-foreground hover:text-destructive" />
            </Button>
          </div>
        </div>

        <!-- Actions -->
        <div class="flex justify-end gap-3 pt-4 border-t">
          <Button
            type="button"
            variant="outline"
            data-testid="form-cancel-btn"
            @click="emit('cancel')"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            :disabled="isSubmitting"
            data-testid="form-submit-btn"
          >
            {{ isSubmitting ? (isEdit ? 'Saving...' : 'Creating...') : (isEdit ? 'Save Changes' : 'Create Category') }}
          </Button>
        </div>
      </form>
    </CardContent>
  </Card>
</template>
