<script setup lang="ts">
import { useForm } from 'vee-validate';
import { toTypedSchema } from '@vee-validate/zod';
import { z } from 'zod';
import type { AdminUserDto, CreateAdminUserInput, UpdateAdminUserInput } from '~/types/admin-users';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Switch } from '~/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';

const props = withDefaults(
  defineProps<{
    initialValues?: Partial<AdminUserDto>;
    isEdit: boolean;
    isSubmitting: boolean;
  }>(),
  {
    initialValues: undefined,
  },
);

const emit = defineEmits<{
  submit: [data: CreateAdminUserInput | UpdateAdminUserInput];
  cancel: [];
}>();

const createSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(255, 'Username must be 255 characters or less')
    .regex(/^[a-zA-Z0-9_.\-]+$/, 'Username can only contain letters, numbers, _, ., -'),
  password: z
    .string()
    .min(12, 'Password must be at least 12 characters')
    .max(128, 'Password must be 128 characters or less'),
  role: z.enum(['SUPER_ADMIN', 'VIEWER']),
});

const editSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(255, 'Username must be 255 characters or less')
    .regex(/^[a-zA-Z0-9_.\-]+$/, 'Username can only contain letters, numbers, _, ., -'),
  role: z.enum(['SUPER_ADMIN', 'VIEWER']),
});

const schema = toTypedSchema(props.isEdit ? editSchema : createSchema);

const { handleSubmit, errors, defineField } = useForm({
  validationSchema: schema,
  initialValues: {
    username: props.initialValues?.username ?? '',
    ...(!props.isEdit ? { password: '' } : {}),
    role: props.initialValues?.role ?? 'VIEWER',
  },
});

const [username, usernameAttrs] = defineField('username');
const [role, roleAttrs] = defineField('role');

const passwordField = !props.isEdit ? defineField('password') : null;
const password = passwordField ? passwordField[0] : ref('');
const passwordAttrs = passwordField ? passwordField[1] : {};

const isActive = ref(props.initialValues?.isActive ?? true);

const onSubmit = handleSubmit((formValues) => {
  if (props.isEdit) {
    const data: UpdateAdminUserInput = {
      username: formValues.username,
      role: formValues.role as 'SUPER_ADMIN' | 'VIEWER',
      isActive: isActive.value,
    };
    emit('submit', data);
  } else {
    const data: CreateAdminUserInput = {
      username: formValues.username,
      password: (formValues as { password: string }).password,
      role: formValues.role as 'SUPER_ADMIN' | 'VIEWER',
    };
    emit('submit', data);
  }
});
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>{{ isEdit ? 'Edit Admin User' : 'Create Admin User' }}</CardTitle>
    </CardHeader>
    <CardContent>
      <form class="space-y-6" data-testid="admin-user-form" @submit.prevent="onSubmit">
        <!-- Username -->
        <div class="space-y-2">
          <Label for="admin-username">Username</Label>
          <Input
            id="admin-username"
            v-model="username"
            v-bind="usernameAttrs"
            data-testid="username-input"
            placeholder="e.g. j.devops"
          />
          <p v-if="errors.username" class="text-sm text-destructive" data-testid="error-username">{{ errors.username }}</p>
        </div>

        <!-- Password (create mode only) -->
        <div v-if="!isEdit" class="space-y-2" data-testid="password-field">
          <Label for="admin-password">Password</Label>
          <Input
            id="admin-password"
            v-model="password"
            v-bind="passwordAttrs"
            type="password"
            data-testid="password-input"
            placeholder="Minimum 12 characters"
          />
          <p v-if="errors.password" class="text-sm text-destructive" data-testid="error-password">{{ errors.password }}</p>
        </div>

        <!-- Role -->
        <div class="space-y-2">
          <Label for="admin-role">Role</Label>
          <Select v-model="role" v-bind="roleAttrs">
            <SelectTrigger data-testid="role-select">
              <SelectValue placeholder="Select a role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="SUPER_ADMIN">Super Admin</SelectItem>
              <SelectItem value="VIEWER">Viewer</SelectItem>
            </SelectContent>
          </Select>
          <p v-if="errors.role" class="text-sm text-destructive" data-testid="error-role">{{ errors.role }}</p>
          <p class="text-xs text-muted-foreground">
            Super Admins can manage all settings. Viewers can only read data.
          </p>
        </div>

        <!-- Active Status (edit mode only) -->
        <div v-if="isEdit" class="flex items-center justify-between" data-testid="active-field">
          <div>
            <Label>Active Status</Label>
            <p class="text-sm text-muted-foreground">Inactive users cannot log in to the dashboard.</p>
          </div>
          <Switch
            :checked="isActive"
            data-testid="active-switch"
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
            {{ isSubmitting ? (isEdit ? 'Saving...' : 'Creating...') : (isEdit ? 'Save Changes' : 'Create User') }}
          </Button>
        </div>
      </form>
    </CardContent>
  </Card>
</template>
