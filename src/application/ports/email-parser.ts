import type { Result } from '../../shared/result/index.js';
import type { EmailParseError } from '../../shared/errors/index.js';

export interface ParsedEmail {
  readonly messageId: string;
  readonly subject: string;
  readonly sender: string;
  readonly recipients: ReadonlyArray<string>;
  readonly dateReceived: Date;
  readonly bodyText: string | null;
  readonly bodyHtml: string | null;
  readonly attachments: ReadonlyArray<ParsedAttachment>;
  readonly headers: Readonly<Record<string, string>>;
  readonly originalSender: string | null;
  readonly originalRecipients: ReadonlyArray<string>;
}

export interface ParsedAttachment {
  readonly filename: string;
  readonly contentType: string;
  readonly size: number;
  readonly content: Buffer;
}

export interface EmailParser {
  parse(rawSource: Buffer): Promise<Result<ParsedEmail, EmailParseError>>;
}
