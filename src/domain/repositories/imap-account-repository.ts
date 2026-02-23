import type { ImapAccountId } from '../../shared/types/index.js';
import type { ImapAccount, CreateImapAccountInput, UpdateImapAccountInput, ImapAccountHealth } from '../entities/index.js';

export interface ImapAccountRepository {
  findById(id: ImapAccountId): Promise<ImapAccount | null>;
  findAll(): Promise<ReadonlyArray<ImapAccount>>;
  findAllActive(): Promise<ReadonlyArray<ImapAccount>>;
  create(input: CreateImapAccountInput): Promise<ImapAccount>;
  update(id: ImapAccountId, input: UpdateImapAccountInput): Promise<ImapAccount>;
  updateHealth(id: ImapAccountId, health: ImapAccountHealth): Promise<void>;
  delete(id: ImapAccountId): Promise<void>;
}
