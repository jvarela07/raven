import type { ChildEmailId, ImapAccountId } from '../../shared/types/index.js';
import type { ChildEmail, CreateChildEmailInput } from '../entities/index.js';
import type { EmailAddress } from '../value-objects/index.js';

export interface ChildEmailRepository {
  findById(id: ChildEmailId): Promise<ChildEmail | null>;
  findAll(): Promise<ReadonlyArray<ChildEmail>>;
  findByAddress(address: EmailAddress): Promise<ChildEmail | null>;
  findByImapAccount(imapAccountId: ImapAccountId): Promise<ReadonlyArray<ChildEmail>>;
  findOrCreateByAddress(address: EmailAddress, imapAccountId: ImapAccountId): Promise<ChildEmail>;
  create(input: CreateChildEmailInput): Promise<ChildEmail>;
  update(id: ChildEmailId, input: Partial<Pick<ChildEmail, 'displayName' | 'notes' | 'isActive'>>): Promise<ChildEmail>;
  delete(id: ChildEmailId): Promise<void>;
}
