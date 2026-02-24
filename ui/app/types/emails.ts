// --- DTO shape (matches backend toIngestedEmailDto() exactly) ---

export interface IngestedEmailDto {
  readonly id: string;
  readonly imapAccountId: string;
  readonly childEmailId: string;
  readonly messageId: string;
  readonly subject: string;
  readonly sender: string;
  readonly recipients: readonly string[];
  readonly dateReceived: string;
  readonly bodyText: string | null;
  readonly bodyHtml: string | null;
  readonly attachmentsRef: readonly string[];
  readonly headers: Readonly<Record<string, string>>;
  readonly ingestedAt: string;
  readonly deletedFromImapAt: string | null;
}

// --- Filter/search state matching backend query params ---

export interface EmailSearchFilters {
  readonly childEmailId?: string;
  readonly categoryId?: string;
  readonly imapAccountId?: string;
  readonly dateFrom?: string;
  readonly dateTo?: string;
  readonly keyword?: string;
}

// --- Helper DTOs for filter dropdowns ---

export interface ChildEmailDto {
  readonly id: string;
  readonly address: string;
  readonly displayName: string | null;
  readonly notes: string | null;
  readonly imapAccountId: string;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CategoryDto {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly metadata: Readonly<Record<string, unknown>>;
  readonly createdAt: string;
  readonly updatedAt: string;
}

// --- Page size options (as const, not TS enum) ---

export const EMAIL_PAGE_SIZES = [25, 50, 100] as const;
export type EmailPageSize = (typeof EMAIL_PAGE_SIZES)[number];

// --- Date preset options (as const, not TS enum) ---

export const DATE_PRESETS = {
  TODAY: 'TODAY',
  LAST_7_DAYS: 'LAST_7_DAYS',
  LAST_30_DAYS: 'LAST_30_DAYS',
  CUSTOM: 'CUSTOM',
} as const;
export type DatePreset = (typeof DATE_PRESETS)[keyof typeof DATE_PRESETS];
