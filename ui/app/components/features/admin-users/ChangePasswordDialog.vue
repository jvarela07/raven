<script setup lang="ts">
import { useForm } from 'vee-validate';
import { toTypedSchema } from '@vee-validate/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';

const props = defineProps<{
  open: boolean;
  userId: string;
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  success: [];
}>();

const { changePassword, isChangingPassword } = useAdminUsers();

const schema = toTypedSchema(
  z.object({
    newPassword: z
      .string()
      .min(12, 'Password must be at least 12 characters')
      .max(128, 'Password must be 128 characters or less'),
  }),
);

const { handleSubmit, errors, defineField, resetForm } = useForm({
  validationSchema: schema,
  initialValues: { newPassword: '' },
});

const [newPassword, newPasswordAttrs] = defineField('newPassword');

const onSubmit = handleSubmit(async (values) => {
  try {
    await changePassword(props.userId, { newPassword: values.newPassword });
    resetForm();
    emit('update:open', false);
    emit('success');
  } catch {
    // Error toast handled by composable
  }
});
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Change Password</DialogTitle>
        <DialogDescription>
          Enter a new password. The user will be logged out of all sessions.
        </DialogDescription>
      </DialogHeader>
      <form data-testid="change-password-form" @submit.prevent="onSubmit">
        <div class="space-y-4 py-4">
          <div class="space-y-2">
            <Label for="new-password">New Password</Label>
            <Input
              id="new-password"
              v-model="newPassword"
              v-bind="newPasswordAttrs"
              type="password"
              data-testid="new-password-input"
              placeholder="Minimum 12 characters"
            />
            <p v-if="errors.newPassword" class="text-sm text-destructive" data-testid="error-password">
              {{ errors.newPassword }}
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            @click="emit('update:open', false)"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            :disabled="isChangingPassword"
            data-testid="change-password-btn"
          >
            {{ isChangingPassword ? 'Changing...' : 'Change Password' }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
