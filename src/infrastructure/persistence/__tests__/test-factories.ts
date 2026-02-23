import { v7 as uuidv7 } from 'uuid';
import { EmailAddress } from '../../../domain/value-objects/index.js';
import type {
  CreateImapAccountInput,
  CreateChildEmailInput,
  CreateIngestedEmailInput,
  CreateCategoryInput,
  CreateExternalEntityInput,
  CreateRoutingRuleInput,
  CreateDispatchLogInput,
  CreateAuditLogInput,
} from '../../../domain/entities/index.js';
import type {
  ImapAccountId,
  ChildEmailId,
  IngestedEmailId,
  RoutingRuleId,
} from '../../../shared/types/index.js';

let counter = 0;
function uniqueSuffix(): string {
  counter++;
  return `${Date.now()}-${counter}`;
}

export function buildCreateImapAccountInput(
  overrides?: Partial<CreateImapAccountInput>,
): CreateImapAccountInput {
  return {
    name: `Test Account ${uniqueSuffix()}`,
    connectionConfig: {
      host: 'imap.example.com',
      port: 993,
      tls: true,
      username: 'test@example.com',
      encryptedPassword: 'encrypted:test-password',
      pollingStrategy: 'INTERVAL',
      pollingIntervalMs: 60000,
      fetchStrategy: 'UNSEEN',
    },
    ...overrides,
  };
}

export function buildCreateChildEmailInput(
  imapAccountId: ImapAccountId,
  overrides?: Partial<CreateChildEmailInput>,
): CreateChildEmailInput {
  return {
    address: EmailAddress.create(`child-${uniqueSuffix()}@example.com`),
    imapAccountId,
    ...overrides,
  };
}

export function buildCreateIngestedEmailInput(
  imapAccountId: ImapAccountId,
  childEmailId: ChildEmailId,
  overrides?: Partial<CreateIngestedEmailInput>,
): CreateIngestedEmailInput {
  return {
    imapAccountId,
    childEmailId,
    messageId: `<${uuidv7()}@example.com>`,
    subject: 'Test Email Subject',
    sender: 'sender@example.com',
    recipients: ['recipient@example.com'],
    dateReceived: new Date(),
    bodyText: 'This is a test email body',
    bodyHtml: '<p>This is a test email body</p>',
    attachmentsRef: [],
    headers: { 'x-test': 'true' },
    rawSource: null,
    ...overrides,
  };
}

export function buildCreateCategoryInput(
  overrides?: Partial<CreateCategoryInput>,
): CreateCategoryInput {
  return {
    name: `Category ${uniqueSuffix()}`,
    description: 'A test category',
    metadata: { source: 'test' },
    ...overrides,
  };
}

export function buildCreateExternalEntityInput(
  overrides?: Partial<CreateExternalEntityInput & { apiKeyHash: string }>,
): CreateExternalEntityInput & { apiKeyHash: string } {
  return {
    name: `Entity ${uniqueSuffix()}`,
    webhookUrl: 'https://webhook.example.com/hook',
    contactInfo: 'test@example.com',
    apiKeyHash: `hash-${uuidv7()}`,
    ...overrides,
  };
}

export function buildCreateRoutingRuleInput(
  overrides?: Partial<CreateRoutingRuleInput>,
): CreateRoutingRuleInput {
  return {
    name: `Rule ${uniqueSuffix()}`,
    matchCriteria: {
      operator: 'AND',
      conditions: [
        {
          field: 'SUBJECT',
          matchType: 'CONTAINS',
          value: 'test',
        },
      ],
    },
    payloadTemplate: '{"subject": "{{email.subject}}"}',
    targetEndpoint: {
      url: 'https://api.example.com/webhook',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      timeoutMs: 5000,
      maxRetries: 3,
    },
    priority: 10,
    ...overrides,
  };
}

export function buildCreateDispatchLogInput(
  ingestedEmailId: IngestedEmailId,
  routingRuleId: RoutingRuleId,
  overrides?: Partial<CreateDispatchLogInput>,
): CreateDispatchLogInput {
  return {
    ingestedEmailId,
    routingRuleId,
    status: 'SUCCESS',
    httpStatusCode: 200,
    latencyMs: 150,
    responseSummary: 'OK',
    attemptNumber: 1,
    ...overrides,
  };
}

export function buildCreateAuditLogInput(
  overrides?: Partial<CreateAuditLogInput>,
): CreateAuditLogInput {
  return {
    actor: `actor-${uniqueSuffix()}`,
    action: 'ACCESS_STATUS_CHANGED',
    resourceType: 'CategoryEntityAccess',
    resourceId: `resource-${uniqueSuffix()}`,
    previousValue: { status: 'HELD' },
    newValue: { status: 'RELEASED' },
    ...overrides,
  };
}
