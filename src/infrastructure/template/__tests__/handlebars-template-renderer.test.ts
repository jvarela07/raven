import { describe, it, expect } from 'vitest';
import { HandlebarsTemplateRenderer } from '../handlebars-template-renderer.js';
import { RoutingRuleError } from '../../../shared/errors/index.js';
import type { TemplateContext } from '../../../application/ports/index.js';
import type { IngestedEmail } from '../../../domain/entities/index.js';
import type { IngestedEmailId, ImapAccountId, ChildEmailId } from '../../../shared/types/index.js';

function createTestEmail(overrides?: Partial<IngestedEmail>): IngestedEmail {
  return {
    id: 'email-1' as IngestedEmailId,
    imapAccountId: 'account-1' as ImapAccountId,
    childEmailId: 'child-1' as ChildEmailId,
    messageId: '<msg-1@test.com>',
    subject: 'Invoice #123',
    sender: 'billing@acme.com',
    recipients: ['inbox@example.com', 'cc@example.com'],
    dateReceived: new Date('2025-01-15T10:00:00Z'),
    bodyText: 'Your invoice is attached.',
    bodyHtml: '<p>Your <b>invoice</b> is attached.</p>',
    attachmentsRef: ['invoice.pdf'],
    headers: { 'x-custom': 'custom-value', 'x-priority': '1' },
    rawSource: null,
    ingestedAt: new Date('2025-01-15T10:01:00Z'),
    deletedFromImapAt: null,
    ...overrides,
  };
}

function createContext(overrides?: Partial<TemplateContext>): TemplateContext {
  return {
    email: createTestEmail(),
    metadata: {},
    ...overrides,
  };
}

describe('HandlebarsTemplateRenderer', () => {
  const renderer = new HandlebarsTemplateRenderer();

  it('should render basic email fields', () => {
    const result = renderer.render('Subject: {{email.subject}}, From: {{email.sender}}', createContext());
    expect(result).toBe('Subject: Invoice #123, From: billing@acme.com');
  });

  it('should render nested header access', () => {
    const result = renderer.render('Custom: {{email.headers.x-custom}}', createContext());
    expect(result).toBe('Custom: custom-value');
  });

  it('should render empty string for missing fields', () => {
    const result = renderer.render('Missing: {{email.nonexistent}}', createContext());
    expect(result).toBe('Missing: ');
  });

  it('should HTML-escape output by default', () => {
    const email = createTestEmail({ subject: '<script>alert("xss")</script>' });
    const result = renderer.render('{{email.subject}}', createContext({ email }));
    expect(result).toBe('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
  });

  it('should allow raw output with triple-stache', () => {
    const result = renderer.render('{{{email.bodyHtml}}}', createContext());
    expect(result).toBe('<p>Your <b>invoice</b> is attached.</p>');
  });

  it('should render metadata fields', () => {
    const context = createContext({ metadata: { correlationId: 'corr-123', env: 'prod' } });
    const result = renderer.render('CID: {{metadata.correlationId}}, Env: {{metadata.env}}', context);
    expect(result).toBe('CID: corr-123, Env: prod');
  });

  it('should render JSON payload templates', () => {
    const template = '{"subject": "{{email.subject}}", "from": "{{email.sender}}"}';
    const result = renderer.render(template, createContext());
    expect(result).toBe('{"subject": "Invoice #123", "from": "billing@acme.com"}');
  });

  it('should throw RoutingRuleError for invalid template syntax', () => {
    expect(() => renderer.render('{{#if}}missing close{{', createContext())).toThrow(RoutingRuleError);
  });

  it('should render array fields', () => {
    const result = renderer.render('Recipients: {{email.recipients}}', createContext());
    expect(result).toBe('Recipients: inbox@example.com,cc@example.com');
  });
});
