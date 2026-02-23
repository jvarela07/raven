import type { IngestedEmailId, ImapAccountId, ChildEmailId, CorrelationId } from '../../shared/types/index.js';
import type { DomainEvent } from './domain-event.js';

export interface EmailIngestedEvent extends DomainEvent {
  readonly type: 'EMAIL_INGESTED';
  readonly emailId: IngestedEmailId;
  readonly imapAccountId: ImapAccountId;
  readonly childEmailId: ChildEmailId;
  readonly messageId: string;
}

export function createEmailIngestedEvent(
  emailId: IngestedEmailId,
  imapAccountId: ImapAccountId,
  childEmailId: ChildEmailId,
  messageId: string,
  correlationId: CorrelationId,
): EmailIngestedEvent {
  return {
    type: 'EMAIL_INGESTED',
    emailId,
    imapAccountId,
    childEmailId,
    messageId,
    occurredAt: new Date(),
    correlationId,
  };
}
