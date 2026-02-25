<script setup lang="ts">
import type { MatchField, MatchType, MatchOperator } from '~/types/routing-rules';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { Plus, Trash2 } from 'lucide-vue-next';

interface ConditionRow {
  id: string;
  field: MatchField;
  matchType: MatchType;
  value: string;
  headerName: string;
}

interface MatchCriteriaValue {
  operator: MatchOperator;
  conditions: {
    field: MatchField;
    matchType: MatchType;
    value: string;
    headerName?: string;
  }[];
}

const props = defineProps<{
  modelValue: MatchCriteriaValue;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: MatchCriteriaValue];
}>();

let nextRowId = 0;
function createRowId(): string {
  return `condition-${nextRowId++}`;
}

const operator = ref<MatchOperator>(props.modelValue.operator);
const conditions = ref<ConditionRow[]>(
  props.modelValue.conditions.map((c) => ({
    id: createRowId(),
    field: c.field,
    matchType: c.matchType,
    value: c.value,
    headerName: c.headerName ?? '',
  })),
);

const regexErrors = ref<Record<string, string>>({});

function validateRegex(rowId: string, value: string) {
  if (!value) {
    delete regexErrors.value[rowId];
    return;
  }
  try {
    new RegExp(value);
    delete regexErrors.value[rowId];
  } catch {
    regexErrors.value[rowId] = 'Invalid regular expression';
  }
}

function emitUpdate() {
  emit('update:modelValue', {
    operator: operator.value,
    conditions: conditions.value.map((c) => ({
      field: c.field,
      matchType: c.matchType,
      value: c.value,
      ...(c.field === 'HEADER' && c.headerName ? { headerName: c.headerName } : {}),
    })),
  });
}

function addCondition() {
  conditions.value.push({
    id: createRowId(),
    field: 'SENDER',
    matchType: 'CONTAINS',
    value: '',
    headerName: '',
  });
  emitUpdate();
}

function removeCondition(index: number) {
  const removed = conditions.value[index];
  if (removed) {
    delete regexErrors.value[removed.id];
  }
  conditions.value.splice(index, 1);
  emitUpdate();
}

function updateOperator(value: string) {
  operator.value = value as MatchOperator;
  emitUpdate();
}

function updateField(index: number, value: string) {
  const row = conditions.value[index];
  if (row) {
    row.field = value as MatchField;
    if (value !== 'HEADER') {
      row.headerName = '';
    }
    emitUpdate();
  }
}

function updateMatchType(index: number, value: string) {
  const row = conditions.value[index];
  if (row) {
    row.matchType = value as MatchType;
    if (value === 'REGEX') {
      validateRegex(row.id, row.value);
    } else {
      delete regexErrors.value[row.id];
    }
    emitUpdate();
  }
}

function updateValue(index: number, value: string) {
  const row = conditions.value[index];
  if (row) {
    row.value = value;
    if (row.matchType === 'REGEX') {
      validateRegex(row.id, value);
    }
    emitUpdate();
  }
}

function updateHeaderName(index: number, value: string) {
  const row = conditions.value[index];
  if (row) {
    row.headerName = value;
    emitUpdate();
  }
}
</script>

<template>
  <div class="space-y-4" data-testid="match-criteria-builder">
    <!-- Operator toggle -->
    <div class="flex items-center gap-3">
      <Label>Match</Label>
      <Select :model-value="operator" @update:model-value="updateOperator">
        <SelectTrigger class="w-24" data-testid="operator-select">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="AND">AND</SelectItem>
          <SelectItem value="OR">OR</SelectItem>
        </SelectContent>
      </Select>
      <span class="text-sm text-muted-foreground">of the following conditions</span>
    </div>

    <!-- Condition rows -->
    <div
      v-for="(row, index) in conditions"
      :key="row.id"
      class="flex flex-wrap items-start gap-2 rounded-md border border-border p-3"
      data-testid="condition-row"
    >
      <!-- Field -->
      <div class="space-y-1">
        <Label class="text-xs text-muted-foreground">Field</Label>
        <Select :model-value="row.field" @update:model-value="(v: string) => updateField(index, v)">
          <SelectTrigger class="w-32" data-testid="condition-field-select">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="SENDER">Sender</SelectItem>
            <SelectItem value="RECIPIENT">Recipient</SelectItem>
            <SelectItem value="SUBJECT">Subject</SelectItem>
            <SelectItem value="BODY">Body</SelectItem>
            <SelectItem value="HEADER">Header</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <!-- Header name (only for HEADER field) -->
      <div v-if="row.field === 'HEADER'" class="space-y-1">
        <Label class="text-xs text-muted-foreground">Header Name</Label>
        <Input
          :model-value="row.headerName"
          placeholder="X-Custom-Header"
          class="w-40"
          data-testid="condition-header-name"
          @update:model-value="(v: string | number) => updateHeaderName(index, String(v))"
        />
      </div>

      <!-- Match type -->
      <div class="space-y-1">
        <Label class="text-xs text-muted-foreground">Match Type</Label>
        <Select :model-value="row.matchType" @update:model-value="(v: string) => updateMatchType(index, v)">
          <SelectTrigger class="w-32" data-testid="condition-matchtype-select">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="EXACT">Exact</SelectItem>
            <SelectItem value="CONTAINS">Contains</SelectItem>
            <SelectItem value="REGEX">Regex</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <!-- Value -->
      <div class="flex-1 min-w-[200px] space-y-1">
        <Label class="text-xs text-muted-foreground">Value</Label>
        <Input
          :model-value="row.value"
          placeholder="Match value..."
          data-testid="condition-value-input"
          @update:model-value="(v: string | number) => updateValue(index, String(v))"
        />
        <p
          v-if="regexErrors[row.id]"
          class="text-xs text-destructive"
          data-testid="regex-error"
        >
          {{ regexErrors[row.id] }}
        </p>
      </div>

      <!-- Remove button -->
      <div class="space-y-1">
        <Label class="text-xs text-transparent">Remove</Label>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          :disabled="conditions.length <= 1"
          data-testid="remove-condition-btn"
          @click="removeCondition(index)"
        >
          <Trash2 class="h-4 w-4 text-muted-foreground hover:text-destructive" />
        </Button>
      </div>
    </div>

    <!-- Add condition button -->
    <Button
      type="button"
      variant="outline"
      size="sm"
      data-testid="add-condition-btn"
      @click="addCondition"
    >
      <Plus class="h-4 w-4 mr-1" />
      Add Condition
    </Button>
  </div>
</template>
