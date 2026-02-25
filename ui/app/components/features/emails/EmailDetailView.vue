<script setup lang="ts">
import type { IngestedEmailDto } from '~/types/emails';
import { formatTimeAgo } from '~/utils/formatDate';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Button } from '~/components/ui/button';
import { ShieldAlert, Paperclip, FileText, ChevronDown } from 'lucide-vue-next';

const props = defineProps<{
  email: IngestedEmailDto;
}>();

const showHtml = ref(false);
const showHeaders = ref(false);

function formatFullDate(isoString: string): string {
  return new Date(isoString).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRelativeDate(isoString: string): string {
  return formatTimeAgo(isoString);
}

const HTML_PREFIX = `<!DOCTYPE html>
<html>
<head>
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:;">
  <style>body { font-family: sans-serif; font-size: 14px; margin: 8px; color: #111827; }</style>
</head>
<body>`;
const HTML_SUFFIX = `</body></html>`;

const sanitizedHtml = computed(() => {
  if (!props.email.bodyHtml) return '';
  return HTML_PREFIX + props.email.bodyHtml + HTML_SUFFIX;
});

const headerEntries = computed(() => Object.entries(props.email.headers));
</script>

<template>
  <div data-testid="email-detail-view">
    <!-- Metadata header -->
    <Card class="mb-6">
      <CardContent class="p-6 space-y-3">
        <h1
          class="text-xl font-semibold"
          data-testid="detail-subject"
        >
          {{ email.subject || '(no subject)' }}
        </h1>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          <div class="flex gap-2">
            <span class="text-muted-foreground font-medium">From:</span>
            <span data-testid="detail-sender">{{ email.sender }}</span>
          </div>
          <div class="flex gap-2">
            <span class="text-muted-foreground font-medium">To:</span>
            <span data-testid="detail-recipients">{{ email.recipients.join(', ') }}</span>
          </div>
          <div class="flex gap-2">
            <span class="text-muted-foreground font-medium">Date:</span>
            <span data-testid="detail-date">{{ formatFullDate(email.dateReceived) }}</span>
          </div>
          <div class="flex gap-2 min-w-0">
            <span class="text-muted-foreground font-medium shrink-0">Message-ID:</span>
            <span
              class="truncate font-mono text-xs"
              data-testid="detail-message-id"
            >
              {{ email.messageId }}
            </span>
          </div>
        </div>
        <!-- Ingestion metadata -->
        <div class="text-xs text-muted-foreground pt-2 border-t flex flex-wrap gap-4">
          <span>Ingested: {{ formatRelativeDate(email.ingestedAt) }}</span>
          <span v-if="email.deletedFromImapAt">
            Deleted from IMAP: {{ formatRelativeDate(email.deletedFromImapAt) }}
          </span>
        </div>
      </CardContent>
    </Card>

    <!-- Body section with text/html toggle -->
    <Card class="mb-6">
      <CardHeader>
        <div class="flex items-center justify-between">
          <CardTitle class="text-lg">Body</CardTitle>
          <div v-if="email.bodyHtml" class="flex gap-2">
            <Button
              :variant="!showHtml ? 'default' : 'outline'"
              size="sm"
              data-testid="view-text-btn"
              @click="showHtml = false"
            >
              Plain Text
            </Button>
            <Button
              :variant="showHtml ? 'default' : 'outline'"
              size="sm"
              data-testid="view-html-btn"
              @click="showHtml = true"
            >
              HTML
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <!-- Plain text view (default) -->
        <pre
          v-if="!showHtml"
          class="whitespace-pre-wrap text-sm font-sans bg-muted/50 rounded-md p-4 max-h-[600px] overflow-auto"
          data-testid="body-text"
        >{{ email.bodyText ?? '(no text body)' }}</pre>

        <!-- HTML view (sandboxed iframe) -->
        <div v-else data-testid="body-html-container">
          <div class="text-xs text-muted-foreground mb-2 flex items-center gap-1">
            <ShieldAlert class="h-3 w-3" />
            HTML rendered in sandboxed iframe. Scripts and external resources are blocked.
          </div>
          <iframe
            :srcdoc="sanitizedHtml"
            sandbox=""
            referrerpolicy="no-referrer"
            class="w-full min-h-[400px] border rounded-md bg-white"
            data-testid="body-html-iframe"
            title="Email HTML body"
          />
        </div>
      </CardContent>
    </Card>

    <!-- Attachments section -->
    <Card v-if="email.attachmentsRef.length > 0" class="mb-6">
      <CardHeader>
        <CardTitle class="text-lg flex items-center gap-2">
          <Paperclip class="h-4 w-4" />
          Attachments ({{ email.attachmentsRef.length }})
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul class="space-y-2" data-testid="attachments-list">
          <li
            v-for="attachmentRef in email.attachmentsRef"
            :key="attachmentRef"
            class="flex items-center gap-2 text-sm"
            data-testid="attachment-item"
          >
            <FileText class="h-4 w-4 text-muted-foreground" />
            <span>{{ attachmentRef }}</span>
          </li>
        </ul>
        <p class="text-xs text-muted-foreground mt-2">
          Attachment references only. Files are stored in the backend.
        </p>
      </CardContent>
    </Card>

    <!-- Headers section (collapsible) -->
    <Card>
      <CardHeader class="cursor-pointer" @click="showHeaders = !showHeaders">
        <div class="flex items-center justify-between">
          <CardTitle class="text-lg">Headers</CardTitle>
          <ChevronDown
            class="h-4 w-4 transition-transform"
            :class="showHeaders ? 'rotate-180' : ''"
            data-testid="headers-toggle-icon"
          />
        </div>
      </CardHeader>
      <CardContent v-if="showHeaders">
        <div
          class="bg-muted/50 rounded-md p-4 max-h-[400px] overflow-auto"
          data-testid="headers-content"
        >
          <div
            v-for="[key, value] in headerEntries"
            :key="key"
            class="flex gap-2 text-xs font-mono py-0.5"
          >
            <span class="text-muted-foreground font-semibold whitespace-nowrap">{{ key }}:</span>
            <span class="break-all">{{ value }}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  </div>
</template>
