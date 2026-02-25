<script setup lang="ts">
import { useForm } from 'vee-validate';
import { toTypedSchema } from '@vee-validate/zod';
import { z } from 'zod';
import type { ExternalEntityDto, CreateExternalEntityInput, UpdateExternalEntityInput } from '~/types/external-entities';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Switch } from '~/components/ui/switch';

const props = withDefaults(
  defineProps<{
    initialValues?: Partial<ExternalEntityDto>;
    isEdit: boolean;
    isSubmitting: boolean;
  }>(),
  {
    initialValues: undefined,
  },
);

const emit = defineEmits<{
  submit: [data: CreateExternalEntityInput | UpdateExternalEntityInput];
  cancel: [];
}>();

const schema = toTypedSchema(
  z.object({
    name: z.string().min(1, 'Name is required').max(255, 'Name must be 255 characters or less'),
    contactInfo: z.string().max(500, 'Contact info must be 500 characters or less').optional().or(z.literal('')),
    webhookUrl: z
      .string()
      .url('Must be a valid URL')
      .optional()
      .or(z.literal('')),
  }),
);

const { handleSubmit, errors, defineField } = useForm({
  validationSchema: schema,
  initialValues: {
    name: props.initialValues?.name ?? '',
    contactInfo: props.initialValues?.contactInfo ?? '',
    webhookUrl: props.initialValues?.webhookUrl ?? '',
  },
});

const [name, nameAttrs] = defineField('name');
const [contactInfo, contactInfoAttrs] = defineField('contactInfo');
const [webhookUrl, webhookUrlAttrs] = defineField('webhookUrl');

const isActive = ref(props.initialValues?.isActive ?? true);

const onSubmit = handleSubmit((formValues) => {
  const data: CreateExternalEntityInput | UpdateExternalEntityInput = {
    name: formValues.name,
    ...(formValues.contactInfo ? { contactInfo: formValues.contactInfo } : {}),
    ...(formValues.webhookUrl ? { webhookUrl: formValues.webhookUrl } : {}),
    ...(props.isEdit ? { isActive: isActive.value } : {}),
  };

  emit('submit', data);
});
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>{{ isEdit ? 'Edit External Entity' : 'Create External Entity' }}</CardTitle>
    </CardHeader>
    <CardContent>
      <form class="space-y-6" data-testid="entity-form" @submit.prevent="onSubmit">
        <!-- Name -->
        <div class="space-y-2">
          <Label for="entity-name">Name</Label>
          <Input
            id="entity-name"
            v-model="name"
            v-bind="nameAttrs"
            data-testid="entity-name-input"
            placeholder="e.g. Analytics Service"
          />
          <p v-if="errors.name" class="text-sm text-destructive" data-testid="error-name">{{ errors.name }}</p>
        </div>

        <!-- Contact Info -->
        <div class="space-y-2">
          <Label for="entity-contact">Contact Info</Label>
          <Input
            id="entity-contact"
            v-model="contactInfo"
            v-bind="contactInfoAttrs"
            data-testid="entity-contact-input"
            placeholder="e.g. team@example.com"
          />
          <p v-if="errors.contactInfo" class="text-sm text-destructive" data-testid="error-contact">{{ errors.contactInfo }}</p>
        </div>

        <!-- Webhook URL -->
        <div class="space-y-2">
          <Label for="entity-webhook">Webhook URL</Label>
          <Input
            id="entity-webhook"
            v-model="webhookUrl"
            v-bind="webhookUrlAttrs"
            data-testid="entity-webhook-input"
            placeholder="https://example.com/webhook"
          />
          <p v-if="errors.webhookUrl" class="text-sm text-destructive" data-testid="error-webhook">{{ errors.webhookUrl }}</p>
        </div>

        <!-- Active Status (edit mode only) -->
        <div v-if="isEdit" class="flex items-center justify-between" data-testid="entity-active-field">
          <div>
            <Label>Active Status</Label>
            <p class="text-sm text-muted-foreground">Inactive entities cannot authenticate with the API.</p>
          </div>
          <Switch
            :checked="isActive"
            data-testid="entity-active-switch"
            @update:checked="isActive = $event"
          />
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
            {{ isSubmitting ? (isEdit ? 'Saving...' : 'Creating...') : (isEdit ? 'Save Changes' : 'Create Entity') }}
          </Button>
        </div>
      </form>
    </CardContent>
  </Card>
</template>
