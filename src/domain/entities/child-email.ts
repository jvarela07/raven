import type { ChildEmailId, ImapAccountId } from '../../shared/types/index.js';
import type { EmailAddress } from '../value-objects/index.js';

export interface ChildEmail {
  readonly id: ChildEmailId;
  readonly address: EmailAddress;
  readonly displayName: string | null;
  readonly notes: string | null;
  readonly imapAccountId: ImapAccountId;
  readonly isActive: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreateChildEmailInput {
  readonly address: EmailAddress;
  readonly displayName?: string;
  readonly notes?: string;
  readonly imapAccountId: ImapAccountId;
}
