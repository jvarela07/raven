import type { ExternalEntityId } from '../../shared/types/index.js';

export interface ExternalEntity {
  readonly id: ExternalEntityId;
  readonly name: string;
  readonly apiKeyHash: string;
  readonly webhookUrl: string | null;
  readonly contactInfo: string | null;
  readonly isActive: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreateExternalEntityInput {
  readonly name: string;
  readonly webhookUrl?: string;
  readonly contactInfo?: string;
}

export interface UpdateExternalEntityInput {
  readonly name?: string;
  readonly webhookUrl?: string;
  readonly contactInfo?: string;
  readonly isActive?: boolean;
}
