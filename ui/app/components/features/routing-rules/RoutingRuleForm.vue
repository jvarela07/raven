<script setup lang="ts">
import { useForm } from 'vee-validate';
import { toTypedSchema } from '@vee-validate/zod';
import { z } from 'zod';
import type {
  RoutingRuleDto,
  CreateRoutingRuleInput,
  UpdateRoutingRuleInput,
  MatchOperator,
  MatchField,
  MatchType,
} from '~/types/routing-rules';
import MatchCriteriaBuilder from './MatchCriteriaBuilder.vue';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Textarea } from '~/components/ui/textarea';
import { Switch } from '~/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { Plus, Trash2 } from 'lucide-vue-next';

const props = withDefaults(
  defineProps<{
    initialValues?: Partial<RoutingRuleDto>;
    isEdit: boolean;
    isSubmitting: boolean;
    imapAccounts: { id: string; name: string }[];
    categories: { id: string; name: string }[];
  }>(),
  {
    initialValues: undefined,
  },
);

const emit = defineEmits<{
  submit: [data: CreateRoutingRuleInput | UpdateRoutingRuleInput];
  cancel: [];
}>();

// --- Header rows (dynamic key-value pairs, same pattern as CategoryForm metadata) ---

interface HeaderRow {
  id: string;
  key: string;
  value: string;
}

let nextHeaderRowId = 0;
function createHeaderRowId(): string {
  return `header-${nextHeaderRowId++}`;
}

const headerRows = ref<HeaderRow[]>([]);

if (props.initialValues?.targetEndpoint?.headers) {
  headerRows.value = Object.entries(props.initialValues.targetEndpoint.headers).map(([key, value]) => ({
    id: createHeaderRowId(),
    key,
    value,
  }));
}

function addHeaderRow() {
  headerRows.value.push({ id: createHeaderRowId(), key: '', value: '' });
}

function removeHeaderRow(index: number) {
  headerRows.value.splice(index, 1);
}

// --- Match criteria (managed outside vee-validate) ---

const matchCriteria = ref<{
  operator: MatchOperator;
  conditions: {
    field: MatchField;
    matchType: MatchType;
    value: string;
    headerName?: string;
  }[];
}>({
  operator: props.initialValues?.matchCriteria?.operator ?? 'AND',
  conditions: props.initialValues?.matchCriteria?.conditions
    ? [...props.initialValues.matchCriteria.conditions].map((c) => ({ ...c }))
    : [{ field: 'SENDER', matchType: 'CONTAINS', value: '' }],
});

// --- Scope type derivation ---

function deriveScopeType(): string {
  if (props.initialValues?.scopeImapAccountId) return 'imapAccount';
  if (props.initialValues?.scopeCategoryId) return 'category';
  return 'global';
}

// --- Form schema ---

const schema = toTypedSchema(
  z.object({
    name: z.string().min(1, 'Name is required').max(255, 'Name must be 255 characters or less'),
    priority: z.coerce.number().int().min(0, 'Priority must be at least 0').max(10000, 'Priority must be at most 10000'),
    isActive: z.boolean(),
    scopeType: z.enum(['global', 'imapAccount', 'category']),
    scopeImapAccountId: z.string().optional().or(z.literal('')),
    scopeCategoryId: z.string().optional().or(z.literal('')),
    targetUrl: z.string().min(1, 'Target URL is required'),
    targetMethod: z.enum(['POST', 'PUT', 'PATCH']),
    targetTimeoutMs: z.coerce.number().int().min(1000, 'Minimum 1000ms').max(30000, 'Maximum 30000ms'),
    targetMaxRetries: z.coerce.number().int().min(0, 'Minimum 0').max(10, 'Maximum 10'),
    payloadTemplate: z.string(),
  }),
);

const { handleSubmit, errors, defineField, values } = useForm({
  validationSchema: schema,
  initialValues: {
    name: props.initialValues?.name ?? '',
    priority: props.initialValues?.priority ?? 0,
    isActive: props.initialValues?.isActive ?? true,
    scopeType: deriveScopeType(),
    scopeImapAccountId: props.initialValues?.scopeImapAccountId ?? '',
    scopeCategoryId: props.initialValues?.scopeCategoryId ?? '',
    targetUrl: props.initialValues?.targetEndpoint?.url ?? '',
    targetMethod: (props.initialValues?.targetEndpoint?.method ?? 'POST') as 'POST' | 'PUT' | 'PATCH',
    targetTimeoutMs: props.initialValues?.targetEndpoint?.timeoutMs ?? 5000,
    targetMaxRetries: props.initialValues?.targetEndpoint?.maxRetries ?? 3,
    payloadTemplate: props.initialValues?.payloadTemplate ?? '',
  },
});

const [name, nameAttrs] = defineField('name');
const [priority, priorityAttrs] = defineField('priority');
const [isActive] = defineField('isActive');
const [scopeType] = defineField('scopeType');
const [scopeImapAccountId] = defineField('scopeImapAccountId');
const [scopeCategoryId] = defineField('scopeCategoryId');
const [targetUrl, targetUrlAttrs] = defineField('targetUrl');
const [targetMethod] = defineField('targetMethod');
const [targetTimeoutMs, targetTimeoutMsAttrs] = defineField('targetTimeoutMs');
const [targetMaxRetries, targetMaxRetriesAttrs] = defineField('targetMaxRetries');
const [payloadTemplate, payloadTemplateAttrs] = defineField('payloadTemplate');

const onSubmit = handleSubmit((formValues) => {
  const headers: Record<string, string> = {};
  for (const row of headerRows.value) {
    if (row.key.trim()) {
      headers[row.key.trim()] = row.value;
    }
  }

  const data: CreateRoutingRuleInput | UpdateRoutingRuleInput = {
    name: formValues.name,
    priority: formValues.priority,
    isActive: formValues.isActive,
    matchCriteria: {
      operator: matchCriteria.value.operator,
      conditions: matchCriteria.value.conditions.map((c) => ({
        field: c.field,
        matchType: c.matchType,
        value: c.value,
        ...(c.field === 'HEADER' && c.headerName ? { headerName: c.headerName } : {}),
      })),
    },
    payloadTemplate: formValues.payloadTemplate,
    targetEndpoint: {
      url: formValues.targetUrl,
      method: formValues.targetMethod,
      headers,
      timeoutMs: formValues.targetTimeoutMs,
      maxRetries: formValues.targetMaxRetries,
    },
    ...(formValues.scopeType === 'imapAccount' && formValues.scopeImapAccountId
      ? { scopeImapAccountId: formValues.scopeImapAccountId }
      : {}),
    ...(formValues.scopeType === 'category' && formValues.scopeCategoryId
      ? { scopeCategoryId: formValues.scopeCategoryId }
      : {}),
  };

  emit('submit', data);
});
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>{{ isEdit ? 'Edit Routing Rule' : 'Create Routing Rule' }}</CardTitle>
    </CardHeader>
    <CardContent>
      <form class="space-y-8" data-testid="routing-rule-form" @submit.prevent="onSubmit">
        <!-- Section: Rule Info -->
        <div class="space-y-4">
          <h3 class="text-sm font-medium text-muted-foreground uppercase tracking-wider">Rule Info</h3>

          <div class="space-y-2">
            <Label for="rule-name">Name</Label>
            <Input
              id="rule-name"
              v-model="name"
              v-bind="nameAttrs"
              data-testid="rule-name-input"
              placeholder="e.g. Forward support emails"
            />
            <p v-if="errors.name" class="text-sm text-destructive" data-testid="error-name">{{ errors.name }}</p>
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div class="space-y-2">
              <Label for="rule-priority">Priority</Label>
              <Input
                id="rule-priority"
                v-model="priority"
                v-bind="priorityAttrs"
                type="number"
                data-testid="rule-priority-input"
                placeholder="0"
              />
              <p class="text-xs text-muted-foreground">Lower numbers are evaluated first</p>
              <p v-if="errors.priority" class="text-sm text-destructive">{{ errors.priority }}</p>
            </div>

            <div class="space-y-2">
              <Label>Active</Label>
              <div class="pt-2">
                <Switch
                  :checked="isActive"
                  data-testid="rule-active-switch"
                  @update:checked="(v: boolean) => (isActive = v)"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- Section: Scope -->
        <div class="space-y-4">
          <h3 class="text-sm font-medium text-muted-foreground uppercase tracking-wider">Scope</h3>

          <div class="space-y-2">
            <Label>Scope Type</Label>
            <Select :model-value="scopeType" @update:model-value="(v: string) => (scopeType = v)">
              <SelectTrigger data-testid="scope-type-select">
                <SelectValue placeholder="Select scope" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="global">Global (all emails)</SelectItem>
                <SelectItem value="imapAccount">IMAP Account</SelectItem>
                <SelectItem value="category">Category</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div v-if="values.scopeType === 'imapAccount'" class="space-y-2" data-testid="scope-imap-account">
            <Label>IMAP Account</Label>
            <Select :model-value="scopeImapAccountId" @update:model-value="(v: string) => (scopeImapAccountId = v)">
              <SelectTrigger>
                <SelectValue placeholder="Select account" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="account in imapAccounts" :key="account.id" :value="account.id">
                  {{ account.name }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div v-if="values.scopeType === 'category'" class="space-y-2" data-testid="scope-category">
            <Label>Category</Label>
            <Select :model-value="scopeCategoryId" @update:model-value="(v: string) => (scopeCategoryId = v)">
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="cat in categories" :key="cat.id" :value="cat.id">
                  {{ cat.name }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <!-- Section: Match Criteria -->
        <div class="space-y-4">
          <h3 class="text-sm font-medium text-muted-foreground uppercase tracking-wider">Match Criteria</h3>
          <MatchCriteriaBuilder v-model="matchCriteria" />
        </div>

        <!-- Section: Target Endpoint -->
        <div class="space-y-4">
          <h3 class="text-sm font-medium text-muted-foreground uppercase tracking-wider">Target Endpoint</h3>

          <div class="space-y-2">
            <Label for="target-url">URL</Label>
            <Input
              id="target-url"
              v-model="targetUrl"
              v-bind="targetUrlAttrs"
              data-testid="target-url-input"
              placeholder="https://example.com/webhook"
            />
            <p v-if="errors.targetUrl" class="text-sm text-destructive">{{ errors.targetUrl }}</p>
          </div>

          <div class="grid grid-cols-3 gap-4">
            <div class="space-y-2">
              <Label>Method</Label>
              <Select :model-value="targetMethod" @update:model-value="(v: string) => (targetMethod = v as 'POST' | 'PUT' | 'PATCH')">
                <SelectTrigger data-testid="target-method-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="POST">POST</SelectItem>
                  <SelectItem value="PUT">PUT</SelectItem>
                  <SelectItem value="PATCH">PATCH</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div class="space-y-2">
              <Label for="target-timeout">Timeout (ms)</Label>
              <Input
                id="target-timeout"
                v-model="targetTimeoutMs"
                v-bind="targetTimeoutMsAttrs"
                type="number"
                data-testid="target-timeout-input"
              />
              <p v-if="errors.targetTimeoutMs" class="text-sm text-destructive">{{ errors.targetTimeoutMs }}</p>
            </div>

            <div class="space-y-2">
              <Label for="target-retries">Max Retries</Label>
              <Input
                id="target-retries"
                v-model="targetMaxRetries"
                v-bind="targetMaxRetriesAttrs"
                type="number"
                data-testid="target-retries-input"
              />
              <p v-if="errors.targetMaxRetries" class="text-sm text-destructive">{{ errors.targetMaxRetries }}</p>
            </div>
          </div>

          <!-- Target Headers -->
          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <Label>Headers</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="add-header-btn"
                @click="addHeaderRow"
              >
                <Plus class="h-4 w-4 mr-1" />
                Add Header
              </Button>
            </div>
            <p v-if="headerRows.length === 0" class="text-sm text-muted-foreground">
              No custom headers. Click "Add Header" to add key-value pairs.
            </p>
            <div
              v-for="(row, index) in headerRows"
              :key="row.id"
              class="flex items-center gap-2"
            >
              <Input
                v-model="row.key"
                data-testid="header-key-input"
                placeholder="Header Name"
                class="flex-1"
              />
              <Input
                v-model="row.value"
                data-testid="header-value-input"
                placeholder="Header Value"
                class="flex-1"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                data-testid="remove-header-btn"
                @click="removeHeaderRow(index)"
              >
                <Trash2 class="h-4 w-4 text-muted-foreground hover:text-destructive" />
              </Button>
            </div>
          </div>
        </div>

        <!-- Section: Payload Template -->
        <div class="space-y-4">
          <h3 class="text-sm font-medium text-muted-foreground uppercase tracking-wider">Payload Template</h3>
          <div class="space-y-2">
            <Textarea
              v-model="payloadTemplate"
              v-bind="payloadTemplateAttrs"
              data-testid="payload-template-input"
              class="font-mono text-sm"
              rows="10"
              placeholder='{"subject": "{{subject}}", "sender": "{{sender}}"}'
            />
            <p class="text-xs text-muted-foreground">
              Use Handlebars syntax. Available variables: {<!-- -->{ subject }<!-- -->}, {<!-- -->{ sender }<!-- -->}, {<!-- -->{ recipients }<!-- -->}, {<!-- -->{ bodyText }<!-- -->}, {<!-- -->{ headers }<!-- -->}
            </p>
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
            {{ isSubmitting ? (isEdit ? 'Saving...' : 'Creating...') : (isEdit ? 'Save Changes' : 'Create Rule') }}
          </Button>
        </div>
      </form>
    </CardContent>
  </Card>
</template>
