import { describe, it, expect } from 'vitest';
import { evaluateMatchCriteria } from '../match-strategy.js';
import { MatchField, MatchType, LogicalOperator } from '../../value-objects/index.js';
import type { IngestedEmail } from '../../entities/index.js';
import type { MatchCriteria } from '../../value-objects/index.js';
import { createIngestedEmailId, createImapAccountId, createChildEmailId } from '../../../shared/types/index.js';

function createTestEmail(overrides: Partial<IngestedEmail> = {}): IngestedEmail {
  return {
    id: createIngestedEmailId('test-email-id'),
    imapAccountId: createImapAccountId('test-account-id'),
    childEmailId: createChildEmailId('test-child-id'),
    messageId: '<test@example.com>',
    subject: 'Invoice #1234',
    sender: 'billing@acme.com',
    recipients: ['inbox@mycompany.com'],
    dateReceived: new Date('2024-01-15'),
    bodyText: 'Please find attached your invoice for January.',
    bodyHtml: null,
    attachmentsRef: [],
    headers: { 'x-priority': '1' },
    rawSource: null,
    ingestedAt: new Date(),
    deletedFromImapAt: null,
    ...overrides,
  };
}

describe('evaluateMatchCriteria', () => {
  it('should match exact sender', () => {
    const email = createTestEmail();
    const criteria: MatchCriteria = {
      operator: LogicalOperator.AND,
      conditions: [
        { field: MatchField.SENDER, matchType: MatchType.EXACT, value: 'billing@acme.com' },
      ],
    };
    expect(evaluateMatchCriteria(email, criteria)).toBe(true);
  });

  it('should match case-insensitive', () => {
    const email = createTestEmail();
    const criteria: MatchCriteria = {
      operator: LogicalOperator.AND,
      conditions: [
        { field: MatchField.SENDER, matchType: MatchType.EXACT, value: 'BILLING@ACME.COM' },
      ],
    };
    expect(evaluateMatchCriteria(email, criteria)).toBe(true);
  });

  it('should match subject contains', () => {
    const email = createTestEmail();
    const criteria: MatchCriteria = {
      operator: LogicalOperator.AND,
      conditions: [
        { field: MatchField.SUBJECT, matchType: MatchType.CONTAINS, value: 'Invoice' },
      ],
    };
    expect(evaluateMatchCriteria(email, criteria)).toBe(true);
  });

  it('should match body regex', () => {
    const email = createTestEmail();
    const criteria: MatchCriteria = {
      operator: LogicalOperator.AND,
      conditions: [
        { field: MatchField.BODY, matchType: MatchType.REGEX, value: 'invoice.*january' },
      ],
    };
    expect(evaluateMatchCriteria(email, criteria)).toBe(true);
  });

  it('should match header value', () => {
    const email = createTestEmail();
    const criteria: MatchCriteria = {
      operator: LogicalOperator.AND,
      conditions: [
        {
          field: MatchField.HEADER,
          matchType: MatchType.EXACT,
          value: '1',
          headerName: 'x-priority',
        },
      ],
    };
    expect(evaluateMatchCriteria(email, criteria)).toBe(true);
  });

  it('should require all conditions for AND operator', () => {
    const email = createTestEmail();
    const criteria: MatchCriteria = {
      operator: LogicalOperator.AND,
      conditions: [
        { field: MatchField.SENDER, matchType: MatchType.EXACT, value: 'billing@acme.com' },
        { field: MatchField.SUBJECT, matchType: MatchType.CONTAINS, value: 'MISSING' },
      ],
    };
    expect(evaluateMatchCriteria(email, criteria)).toBe(false);
  });

  it('should require any condition for OR operator', () => {
    const email = createTestEmail();
    const criteria: MatchCriteria = {
      operator: LogicalOperator.OR,
      conditions: [
        { field: MatchField.SENDER, matchType: MatchType.EXACT, value: 'wrong@example.com' },
        { field: MatchField.SUBJECT, matchType: MatchType.CONTAINS, value: 'Invoice' },
      ],
    };
    expect(evaluateMatchCriteria(email, criteria)).toBe(true);
  });

  it('should return false for empty conditions', () => {
    const email = createTestEmail();
    const criteria: MatchCriteria = {
      operator: LogicalOperator.AND,
      conditions: [],
    };
    expect(evaluateMatchCriteria(email, criteria)).toBe(false);
  });

  it('should not match when value differs', () => {
    const email = createTestEmail();
    const criteria: MatchCriteria = {
      operator: LogicalOperator.AND,
      conditions: [
        { field: MatchField.SENDER, matchType: MatchType.EXACT, value: 'other@example.com' },
      ],
    };
    expect(evaluateMatchCriteria(email, criteria)).toBe(false);
  });
});
