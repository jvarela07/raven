// --- Value objects (as const, not TS enums) ---

export const AccessStatus = {
  RELEASED: 'RELEASED',
  HELD: 'HELD',
} as const;

export type AccessStatus = (typeof AccessStatus)[keyof typeof AccessStatus];

// --- DTO shape (matches backend toExternalEntityDto() exactly) ---

export interface ExternalEntityDto {
  readonly id: string;
  readonly name: string;
  readonly webhookUrl: string | null;
  readonly contactInfo: string | null;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

// --- Category access DTO (matches backend toCategoryEntityAccessDto()) ---

export interface CategoryEntityAccessDto {
  readonly categoryId: string;
  readonly externalEntityId: string;
  readonly status: AccessStatus;
  readonly updatedAt: string;
  readonly updatedBy: string;
}

// --- Create request body ---

export interface CreateExternalEntityInput {
  name: string;
  contactInfo?: string;
  webhookUrl?: string;
}

// --- Create response (includes one-time API key) ---

export interface CreateExternalEntityResult {
  entity: ExternalEntityDto;
  apiKey: string;
}

// --- Update request body (all fields optional) ---

export interface UpdateExternalEntityInput {
  name?: string;
  webhookUrl?: string | null;
  contactInfo?: string | null;
  isActive?: boolean;
}

// --- UI-derived type for category access matrix display ---

export interface CategoryAccessRow {
  categoryId: string;
  categoryName: string;
  status: AccessStatus;
  updatedAt: string | null;
  updatedBy: string | null;
}
