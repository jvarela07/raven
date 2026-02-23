import type { IngestedEmailId, ImapAccountId, ChildEmailId } from '../../shared/types/index.js';

export interface IngestedEmail {
  readonly id: IngestedEmailId;
  readonly imapAccountId: ImapAccountId;
  readonly childEmailId: ChildEmailId;
  readonly messageId: string;
  readonly subject: string;
  readonly sender: string;
  readonly recipients: ReadonlyArray<string>;
  readonly dateReceived: Date;
  readonly bodyText: string | null;
  readonly bodyHtml: string | null;
  readonly attachmentsRef: ReadonlyArray<string>;
  readonly headers: Readonly<Record<string, string>>;
  readonly rawSource: string | null;
  readonly ingestedAt: Date;
  readonly deletedFromImapAt: Date | null;
}

export interface CreateIngestedEmailInput {
  readonly imapAccountId: ImapAccountId;
  readonly childEmailId: ChildEmailId;
  readonly messageId: string;
  readonly subject: string;
  readonly sender: string;
  readonly recipients: ReadonlyArray<string>;
  readonly dateReceived: Date;
  readonly bodyText: string | null;
  readonly bodyHtml: string | null;
  readonly attachmentsRef: ReadonlyArray<string>;
  readonly headers: Readonly<Record<string, string>>;
  readonly rawSource: string | null;
}
