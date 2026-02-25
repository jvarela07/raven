<script setup lang="ts">
import { useClipboard } from '@vueuse/core';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Button } from '~/components/ui/button';
import { AlertTriangle, Copy, Check } from 'lucide-vue-next';

const props = defineProps<{
  open: boolean;
  apiKey: string;
  entityName: string;
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const { copy, copied } = useClipboard({ copiedDuring: 2000 });

function handleCopy() {
  copy(props.apiKey);
}

function handleDone() {
  emit('update:open', false);
}
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent class="sm:max-w-lg" data-testid="api-key-modal">
      <DialogHeader>
        <div class="flex items-center gap-2">
          <AlertTriangle class="h-5 w-5 text-warning" />
          <DialogTitle>Save Your API Key</DialogTitle>
        </div>
        <DialogDescription>
          The API key for <strong>{{ entityName }}</strong> is shown below. This is the only time it will be displayed.
          Copy it now and store it securely.
        </DialogDescription>
      </DialogHeader>

      <div class="my-4">
        <div class="flex items-center gap-2 p-3 bg-muted rounded-lg border">
          <code
            class="flex-1 text-sm font-mono break-all select-all"
            data-testid="api-key-value"
          >
            {{ apiKey }}
          </code>
          <Button
            variant="outline"
            size="sm"
            data-testid="copy-api-key-btn"
            @click="handleCopy"
          >
            <Check v-if="copied" class="h-4 w-4 mr-1" />
            <Copy v-else class="h-4 w-4 mr-1" />
            {{ copied ? 'Copied!' : 'Copy' }}
          </Button>
        </div>
        <p class="text-xs text-muted-foreground mt-2">
          This key cannot be retrieved again. If lost, you will need to delete and recreate the entity.
        </p>
      </div>

      <DialogFooter>
        <Button data-testid="api-key-done-btn" @click="handleDone">
          Done
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
