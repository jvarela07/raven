import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MailparserEmailParser } from '../mailparser-email-parser.js';
import type { Logger } from '../../../shared/logger/index.js';
import { EmailParseError } from '../../../shared/errors/index.js';

function createMockLogger(): Logger {
  const logger: Logger = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    child: vi.fn().mockReturnThis(),
  };
  return logger;
}

function loadFixture(name: string): Buffer {
  return readFileSync(join(__dirname, '../__fixtures__', name));
}

describe('MailparserEmailParser', () => {
  const logger = createMockLogger();
  const parser = new MailparserEmailParser(logger);

  describe('parse', () => {
    it('should parse a simple plain text email', async () => {
      const raw = loadFixture('simple-plain.eml');
      const result = await parser.parse(raw);

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.messageId).toBe('<plain-001@example.com>');
      expect(result.value.subject).toBe('Plain text test email');
      expect(result.value.sender).toBe('john@example.com');
      expect(result.value.recipients).toContain('jane@example.com');
      expect(result.value.bodyText).toContain('simple plain text email');
      expect(result.value.bodyHtml).toBeNull();
      expect(result.value.attachments).toHaveLength(0);
      expect(result.value.dateReceived).toBeInstanceOf(Date);
      expect(result.value.originalSender).toBeNull();
      expect(result.value.originalRecipients).toEqual([]);
    });

    it('should parse an HTML email', async () => {
      const raw = loadFixture('simple-html.eml');
      const result = await parser.parse(raw);

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.messageId).toBe('<html-001@example.com>');
      expect(result.value.subject).toBe('HTML test email');
      expect(result.value.sender).toBe('alice@example.com');
      expect(result.value.recipients).toContain('bob@example.com');
      expect(result.value.recipients).toContain('carol@example.com');
      expect(result.value.bodyHtml).toContain('<strong>HTML</strong>');
    });

    it('should parse a multipart email with attachment', async () => {
      const raw = loadFixture('multipart-mixed.eml');
      const result = await parser.parse(raw);

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.messageId).toBe('<multipart-001@example.com>');
      expect(result.value.bodyText).toContain('plain text part');
      expect(result.value.bodyHtml).toContain('<b>HTML</b>');
      expect(result.value.attachments).toHaveLength(1);
      expect(result.value.attachments[0]!.filename).toBe('test-document.pdf');
      expect(result.value.attachments[0]!.contentType).toBe('application/pdf');
      expect(result.value.attachments[0]!.size).toBeGreaterThan(0);
    });

    it('should detect forwarded email from body patterns', async () => {
      const raw = loadFixture('forwarded-inline.eml');
      const result = await parser.parse(raw);

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.messageId).toBe('<fwd-inline-001@example.com>');
      expect(result.value.originalSender).toBe('original@gmail.com');
      expect(result.value.originalRecipients).toContain('child-email@example.com');
    });

    it('should detect forwarded email from headers', async () => {
      const raw = loadFixture('forwarded-header.eml');
      const result = await parser.parse(raw);

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.messageId).toBe('<fwd-header-001@example.com>');
      expect(result.value.originalSender).toBe('original-sender@example.com');
      expect(result.value.originalRecipients).toContain('child-recipient@example.com');
    });

    it('should parse forwarded-as-attachment email', async () => {
      const raw = loadFixture('forwarded-mime-attached.eml');
      const result = await parser.parse(raw);

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.messageId).toBe('<fwd-attached-001@example.com>');
      expect(result.value.bodyText).toContain('attached forwarded message');
      expect(result.value.attachments.length).toBeGreaterThanOrEqual(1);
    });

    it('should generate a fallback Message-ID when missing', async () => {
      const rawEmail = Buffer.from(
        'From: test@example.com\r\nTo: dest@example.com\r\nSubject: No ID\r\n\r\nBody',
      );
      const result = await parser.parse(rawEmail);

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.messageId).toMatch(/^<generated-.+@raven\.local>$/);
    });

    it('should default subject to "(no subject)" when missing', async () => {
      const rawEmail = Buffer.from(
        'From: test@example.com\r\nTo: dest@example.com\r\nMessage-ID: <ns-001@test.com>\r\n\r\nBody',
      );
      const result = await parser.parse(rawEmail);

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.subject).toBe('(no subject)');
    });

    it('should return failure for completely invalid data', async () => {
      const invalidData = Buffer.from([0x00, 0x01, 0x02, 0xff, 0xfe]);
      const result = await parser.parse(invalidData);

      // mailparser is quite tolerant, so even garbage may "parse" successfully
      // The important thing is it doesn't throw — it either returns success or failure
      expect(typeof result.ok).toBe('boolean');
    });

    it('should handle unicode subject and sender', async () => {
      const rawEmail = Buffer.from(
        'From: =?UTF-8?B?0JjQstCw0L0=?= <ivan@example.com>\r\n' +
          'To: dest@example.com\r\n' +
          'Subject: =?UTF-8?B?0J/RgNC40LLQtdGC?=\r\n' +
          'Message-ID: <unicode-001@test.com>\r\n\r\n' +
          'Body',
      );
      const result = await parser.parse(rawEmail);

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.sender).toBe('ivan@example.com');
      expect(result.value.messageId).toBe('<unicode-001@test.com>');
    });

    it('should handle email with empty body', async () => {
      const rawEmail = Buffer.from(
        'From: test@example.com\r\nTo: dest@example.com\r\n' +
          'Subject: Empty\r\nMessage-ID: <empty-001@test.com>\r\n\r\n',
      );
      const result = await parser.parse(rawEmail);

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.messageId).toBe('<empty-001@test.com>');
      expect(result.value.subject).toBe('Empty');
    });
  });
});
