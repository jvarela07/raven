import type { RoutingRuleId, ImapAccountId, CategoryId } from '../../shared/types/index.js';
import type { MatchCriteria } from '../value-objects/index.js';

export const HttpMethod = {
  POST: 'POST',
  PUT: 'PUT',
  PATCH: 'PATCH',
} as const;

export type HttpMethod = (typeof HttpMethod)[keyof typeof HttpMethod];

export interface TargetEndpoint {
  readonly url: string;
  readonly method: HttpMethod;
  readonly headers: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
  readonly maxRetries: number;
}

export interface RoutingRule {
  readonly id: RoutingRuleId;
  readonly name: string;
  readonly matchCriteria: MatchCriteria;
  readonly payloadTemplate: string;
  readonly targetEndpoint: TargetEndpoint;
  readonly isActive: boolean;
  readonly priority: number;
  readonly scopeImapAccountId: ImapAccountId | null;
  readonly scopeCategoryId: CategoryId | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreateRoutingRuleInput {
  readonly name: string;
  readonly matchCriteria: MatchCriteria;
  readonly payloadTemplate: string;
  readonly targetEndpoint: TargetEndpoint;
  readonly priority: number;
  readonly scopeImapAccountId?: ImapAccountId;
  readonly scopeCategoryId?: CategoryId;
}

export interface UpdateRoutingRuleInput {
  readonly name?: string;
  readonly matchCriteria?: MatchCriteria;
  readonly payloadTemplate?: string;
  readonly targetEndpoint?: TargetEndpoint;
  readonly isActive?: boolean;
  readonly priority?: number;
}
