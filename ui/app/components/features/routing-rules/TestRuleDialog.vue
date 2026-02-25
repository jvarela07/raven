<script setup lang="ts">
import type { TestRuleInput } from '~/types/routing-rules';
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
import { Textarea } from '~/components/ui/textarea';
import StatusBadge from '~/components/shared/StatusBadge.vue';
import { Plus, Trash2 } from 'lucide-vue-next';

const props = defineProps<{
  open: boolean;
  ruleId: string;
  isTesting: boolean;
  testResult: boolean | null;
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  test: [input: TestRuleInput];
}>();

interface HeaderRow {
  id: string;
  key: string;
  value: string;
}

let nextRowId = 0;
function createRowId(): string {
  return `test-header-${nextRowId++}`;
}

const subject = ref('');
const sender = ref('');
const recipients = ref('');
const bodyText = ref('');
const headerRows = ref<HeaderRow[]>([]);

function addHeaderRow() {
  headerRows.value.push({ id: createRowId(), key: '', value: '' });
}

function removeHeaderRow(index: number) {
  headerRows.value.splice(index, 1);
}

function handleTest() {
  const headers: Record<string, string> = {};
  for (const row of headerRows.value) {
    if (row.key.trim()) {
      headers[row.key.trim()] = row.value;
    }
  }

  const recipientList = recipients.value
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean);

  const input: TestRuleInput = {
    subject: subject.value,
    sender: sender.value,
    recipients: recipientList,
    ...(bodyText.value ? { bodyText: bodyText.value } : {}),
    ...(Object.keys(headers).length > 0 ? { headers } : {}),
  };

  emit('test', input);
}

function resetForm() {
  subject.value = '';
  sender.value = '';
  recipients.value = '';
  bodyText.value = '';
  headerRows.value = [];
}

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) {
      resetForm();
    }
  },
);
</script>

<template>
  <Dialog :open="open" @update:open="(v: boolean) => emit('update:open', v)">
    <DialogContent class="max-w-lg" data-testid="test-rule-dialog">
      <DialogHeader>
        <DialogTitle>Test Routing Rule</DialogTitle>
        <DialogDescription>
          Provide sample email data to test if this rule's match criteria would match.
        </DialogDescription>
      </DialogHeader>

      <div class="space-y-4 py-4">
        <div class="space-y-2">
          <Label for="test-subject">Subject</Label>
          <Input
            id="test-subject"
            v-model="subject"
            data-testid="test-subject-input"
            placeholder="Email subject"
          />
        </div>

        <div class="space-y-2">
          <Label for="test-sender">Sender</Label>
          <Input
            id="test-sender"
            v-model="sender"
            data-testid="test-sender-input"
            placeholder="sender@example.com"
          />
        </div>

        <div class="space-y-2">
          <Label for="test-recipients">Recipients</Label>
          <Input
            id="test-recipients"
            v-model="recipients"
            data-testid="test-recipients-input"
            placeholder="recipient1@example.com, recipient2@example.com"
          />
          <p class="text-xs text-muted-foreground">Comma-separated email addresses</p>
        </div>

        <div class="space-y-2">
          <Label for="test-body">Body Text</Label>
          <Textarea
            id="test-body"
            v-model="bodyText"
            data-testid="test-body-input"
            placeholder="Email body content..."
            rows="3"
          />
        </div>

        <!-- Optional Headers -->
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <Label>Headers (optional)</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="test-add-header-btn"
              @click="addHeaderRow"
            >
              <Plus class="h-4 w-4 mr-1" />
              Add
            </Button>
          </div>
          <div
            v-for="(row, index) in headerRows"
            :key="row.id"
            class="flex items-center gap-2"
          >
            <Input v-model="row.key" placeholder="Header Name" class="flex-1" />
            <Input v-model="row.value" placeholder="Header Value" class="flex-1" />
            <Button type="button" variant="ghost" size="sm" @click="removeHeaderRow(index)">
              <Trash2 class="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
        </div>

        <!-- Test Result -->
        <div v-if="testResult !== null" class="pt-2" data-testid="test-result">
          <StatusBadge
            v-if="testResult"
            status="success"
            label="Matched"
          />
          <StatusBadge
            v-else
            status="inactive"
            label="Not Matched"
          />
        </div>
      </div>

      <DialogFooter>
        <Button
          variant="outline"
          @click="emit('update:open', false)"
        >
          Close
        </Button>
        <Button
          :disabled="isTesting || !subject || !sender"
          data-testid="test-match-btn"
          @click="handleTest"
        >
          {{ isTesting ? 'Testing...' : 'Test Match' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
