import { simpleParser } from 'mailparser';
import { randomUUID } from 'node:crypto';
import type { EmailParser, ParsedEmail, ParsedAttachment } from '../../application/ports/index.js';
import type { Logger } from '../../shared/logger/index.js';
import { EmailParseError } from '../../shared/errors/index.js';
import { success, failure } from '../../shared/result/index.js';
import type { Result } from '../../shared/result/index.js';
import { detectForwardedEmail } from './forwarded-email-detector.js';

function extractAddresses(
  addressField: Awaited<ReturnType<typeof simpleParser>>['to'],
): string[] {
  if (!addressField) return [];
  const list = Array.isArray(addressField) ? addressField : [addressField];
  const result: string[] = [];
  for (const group of list) {
    for (const entry of group.value) {
      if (entry.address) {
        result.push(entry.address);
      }
    }
  }
  return result;
}

function headerValueToString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'text' in value) {
    return String((value as { text: unknown }).text);
  }
  return JSON.stringify(value);
}

export class MailparserEmailParser implements EmailParser {
  private readonly logger: Logger;

  constructor(logger: Logger) {
    this.logger = logger.child({ service: 'MailparserEmailParser' });
  }

  async parse(rawSource: Buffer): Promise<Result<ParsedEmail, EmailParseError>> {
    try {
      const parsed = await simpleParser(rawSource);

      const messageId = parsed.messageId ?? `<generated-${randomUUID()}@raven.local>`;
      const sender = parsed.from?.value[0]?.address ?? '';
      const recipients = [
        ...extractAddresses(parsed.to),
        ...extractAddresses(parsed.cc),
      ];

      const headers: Record<string, string> = {};
      for (const [key, value] of parsed.headers) {
        headers[key] = headerValueToString(value);
      }

      const forwardedInfo = detectForwardedEmail(headers, parsed.text ?? null);

      const attachments: ParsedAttachment[] = parsed.attachments.map((att) => ({
        filename: att.filename ?? 'unnamed',
        contentType: att.contentType,
        size: att.size,
        content: att.content,
      }));

      const email: ParsedEmail = {
        messageId,
        subject: parsed.subject ?? '(no subject)',
        sender,
        recipients,
        dateReceived: parsed.date ?? new Date(),
        bodyText: parsed.text ?? null,
        bodyHtml: typeof parsed.html === 'string' ? parsed.html : null,
        attachments,
        headers,
        originalSender: forwardedInfo.originalSender,
        originalRecipients: forwardedInfo.originalRecipients,
      };

      this.logger.debug('Email parsed successfully', {
        messageId: email.messageId,
        subject: email.subject,
        sender: email.sender,
        recipientCount: recipients.length,
        attachmentCount: attachments.length,
        isForwarded: forwardedInfo.originalSender !== null || forwardedInfo.originalRecipients.length > 0,
      });

      return success(email);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown parsing error';
      this.logger.error('Email parsing failed', { error: message });
      return failure(
        new EmailParseError(message, error instanceof Error ? error : undefined),
      );
    }
  }
}
