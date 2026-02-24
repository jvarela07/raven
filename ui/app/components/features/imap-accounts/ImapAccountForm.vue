<script setup lang="ts">
import { useForm } from 'vee-validate';
import { toTypedSchema } from '@vee-validate/zod';
import { z } from 'zod';
import type { ImapAccountDto, CreateImapAccountInput, UpdateImapAccountInput } from '~/types/imap-accounts';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Switch } from '~/components/ui/switch';
import { Slider } from '~/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { Eye, EyeOff } from 'lucide-vue-next';

const props = withDefaults(
  defineProps<{
    initialValues?: Partial<ImapAccountDto>;
    isEdit: boolean;
    isSubmitting: boolean;
  }>(),
  {
    initialValues: undefined,
  },
);

const emit = defineEmits<{
  submit: [data: CreateImapAccountInput | UpdateImapAccountInput];
  cancel: [];
}>();

const showPassword = ref(false);

const baseSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  host: z.string().min(1, 'Host is required').max(255),
  port: z.coerce.number().int().min(1, 'Port must be at least 1').max(65535, 'Port must be at most 65535'),
  tls: z.boolean(),
  username: z.string().min(1, 'Username is required').max(255),
  password: z.string().max(1024),
  pollingStrategy: z.enum(['INTERVAL', 'IDLE']),
  pollingIntervalMs: z.coerce.number().int().min(10000, 'Minimum interval is 10 seconds'),
  fetchStrategy: z.enum(['UNSEEN', 'ALL']),
});

const createSchema = baseSchema.extend({
  password: z.string().min(1, 'Password is required').max(1024),
});

const editSchema = baseSchema.extend({
  password: z.string().max(1024).optional().or(z.literal('')),
});

const schema = toTypedSchema(props.isEdit ? editSchema : createSchema);

const { handleSubmit, errors, defineField, setFieldValue, values } = useForm({
  validationSchema: schema,
  initialValues: {
    name: props.initialValues?.name ?? '',
    host: props.initialValues?.connectionConfig?.host ?? '',
    port: props.initialValues?.connectionConfig?.port ?? 993,
    tls: props.initialValues?.connectionConfig?.tls ?? true,
    username: props.initialValues?.connectionConfig?.username ?? '',
    password: '',
    pollingStrategy: props.initialValues?.connectionConfig?.pollingStrategy ?? 'INTERVAL',
    pollingIntervalMs: props.initialValues?.connectionConfig?.pollingIntervalMs ?? 60000,
    fetchStrategy: props.initialValues?.connectionConfig?.fetchStrategy ?? 'UNSEEN',
  },
});

const [name, nameAttrs] = defineField('name');
const [host, hostAttrs] = defineField('host');
const [port, portAttrs] = defineField('port');
const [username, usernameAttrs] = defineField('username');
const [password, passwordAttrs] = defineField('password');

const pollingIntervalFormatted = computed(() => {
  const ms = values.pollingIntervalMs ?? 60000;
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return remainingSeconds > 0 ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
});

const onSubmit = handleSubmit((formValues) => {
  const connectionConfig: Record<string, unknown> = {
    host: formValues.host,
    port: formValues.port,
    tls: formValues.tls,
    username: formValues.username,
    pollingStrategy: formValues.pollingStrategy,
    pollingIntervalMs: formValues.pollingIntervalMs,
    fetchStrategy: formValues.fetchStrategy,
  };

  if (formValues.password) {
    connectionConfig.password = formValues.password;
  }

  if (props.isEdit) {
    const data: UpdateImapAccountInput = {
      name: formValues.name,
      connectionConfig: connectionConfig as UpdateImapAccountInput['connectionConfig'],
    };
    emit('submit', data);
  } else {
    const data: CreateImapAccountInput = {
      name: formValues.name,
      connectionConfig: connectionConfig as CreateImapAccountInput['connectionConfig'],
    };
    emit('submit', data);
  }
});
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>{{ isEdit ? 'Edit IMAP Account' : 'Create IMAP Account' }}</CardTitle>
    </CardHeader>
    <CardContent>
      <form class="space-y-6" data-testid="imap-account-form" @submit.prevent="onSubmit">
        <!-- Name -->
        <div class="space-y-2">
          <Label for="imap-name">Account Name</Label>
          <Input
            id="imap-name"
            v-model="name"
            v-bind="nameAttrs"
            data-testid="imap-name-input"
            placeholder="My IMAP Account"
          />
          <p v-if="errors.name" class="text-sm text-destructive" data-testid="error-name">{{ errors.name }}</p>
        </div>

        <!-- Host & Port -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="sm:col-span-2 space-y-2">
            <Label for="imap-host">IMAP Host</Label>
            <Input
              id="imap-host"
              v-model="host"
              v-bind="hostAttrs"
              data-testid="imap-host-input"
              placeholder="imap.example.com"
            />
            <p v-if="errors.host" class="text-sm text-destructive" data-testid="error-host">{{ errors.host }}</p>
          </div>
          <div class="space-y-2">
            <Label for="imap-port">Port</Label>
            <Input
              id="imap-port"
              v-model="port"
              v-bind="portAttrs"
              type="number"
              data-testid="imap-port-input"
              placeholder="993"
            />
            <p v-if="errors.port" class="text-sm text-destructive" data-testid="error-port">{{ errors.port }}</p>
          </div>
        </div>

        <!-- TLS -->
        <div class="flex items-center justify-between">
          <div class="space-y-0.5">
            <Label for="imap-tls">TLS / SSL</Label>
            <p class="text-xs text-muted-foreground">Encrypt the connection to the IMAP server</p>
          </div>
          <Switch
            id="imap-tls"
            :checked="values.tls"
            data-testid="imap-tls-switch"
            @update:checked="setFieldValue('tls', $event)"
          />
        </div>

        <!-- Username & Password -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="space-y-2">
            <Label for="imap-username">Username</Label>
            <Input
              id="imap-username"
              v-model="username"
              v-bind="usernameAttrs"
              data-testid="imap-username-input"
              placeholder="user@example.com"
              autocomplete="off"
            />
            <p v-if="errors.username" class="text-sm text-destructive" data-testid="error-username">{{ errors.username }}</p>
          </div>
          <div class="space-y-2">
            <Label for="imap-password">Password</Label>
            <div class="relative">
              <Input
                id="imap-password"
                v-model="password"
                v-bind="passwordAttrs"
                :type="showPassword ? 'text' : 'password'"
                data-testid="imap-password-input"
                :placeholder="isEdit ? 'Leave blank to keep current' : 'Enter password'"
                autocomplete="new-password"
              />
              <button
                type="button"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                data-testid="toggle-password"
                @click="showPassword = !showPassword"
              >
                <EyeOff v-if="showPassword" class="h-4 w-4" />
                <Eye v-else class="h-4 w-4" />
              </button>
            </div>
            <p v-if="errors.password" class="text-sm text-destructive" data-testid="error-password">{{ errors.password }}</p>
          </div>
        </div>

        <!-- Polling Strategy -->
        <div class="space-y-2">
          <Label for="imap-polling-strategy">Polling Strategy</Label>
          <Select
            :model-value="values.pollingStrategy"
            data-testid="imap-polling-strategy-select"
            @update:model-value="setFieldValue('pollingStrategy', $event)"
          >
            <SelectTrigger id="imap-polling-strategy">
              <SelectValue placeholder="Select polling strategy" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="INTERVAL">Interval</SelectItem>
              <SelectItem value="IDLE">IDLE (Push)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <!-- Polling Interval (only for INTERVAL strategy) -->
        <div v-if="values.pollingStrategy === 'INTERVAL'" class="space-y-2">
          <div class="flex items-center justify-between">
            <Label>Polling Interval</Label>
            <span class="text-sm font-medium text-muted-foreground" data-testid="polling-interval-display">
              {{ pollingIntervalFormatted }}
            </span>
          </div>
          <Slider
            :model-value="[values.pollingIntervalMs ?? 60000]"
            :min="10000"
            :max="600000"
            :step="5000"
            data-testid="imap-polling-interval-slider"
            @update:model-value="setFieldValue('pollingIntervalMs', $event[0])"
          />
          <div class="flex justify-between text-xs text-muted-foreground">
            <span>10s</span>
            <span>10m</span>
          </div>
          <p v-if="errors.pollingIntervalMs" class="text-sm text-destructive">{{ errors.pollingIntervalMs }}</p>
        </div>

        <!-- Fetch Strategy -->
        <div class="space-y-2">
          <Label for="imap-fetch-strategy">Fetch Strategy</Label>
          <Select
            :model-value="values.fetchStrategy"
            data-testid="imap-fetch-strategy-select"
            @update:model-value="setFieldValue('fetchStrategy', $event)"
          >
            <SelectTrigger id="imap-fetch-strategy">
              <SelectValue placeholder="Select fetch strategy" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="UNSEEN">Unseen Only</SelectItem>
              <SelectItem value="ALL">All Emails</SelectItem>
            </SelectContent>
          </Select>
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
            {{ isSubmitting ? (isEdit ? 'Saving...' : 'Creating...') : (isEdit ? 'Save Changes' : 'Create Account') }}
          </Button>
        </div>
      </form>
    </CardContent>
  </Card>
</template>
