import type { IngestedEmailId, ImapAccountId, ChildEmailId } from '../../shared/types/index.js';
import type { IngestedEmail, CreateIngestedEmailInput } from '../entities/index.js';

export interface EmailSearchCriteria {
  readonly childEmailId?: ChildEmailId;
  readonly childEmailIds?: ReadonlyArray<ChildEmailId>;
  readonly imapAccountId?: ImapAccountId;
  readonly dateFrom?: Date;
  readonly dateTo?: Date;
  readonly keyword?: string;
  readonly limit?: number;
  readonly offset?: number;
}

export interface IngestedEmailRepository {
  findById(id: IngestedEmailId): Promise<IngestedEmail | null>;
  findByMessageId(messageId: string): Promise<IngestedEmail | null>;
  search(criteria: EmailSearchCriteria): Promise<ReadonlyArray<IngestedEmail>>;
  create(input: CreateIngestedEmailInput): Promise<IngestedEmail>;
  markDeletedFromImap(id: IngestedEmailId): Promise<void>;
  delete(id: IngestedEmailId): Promise<void>;
  countByChildEmail(childEmailId: ChildEmailId): Promise<number>;
  deleteExpiredEmails(olderThan: Date, imapAccountId?: ImapAccountId): Promise<number>;
}
