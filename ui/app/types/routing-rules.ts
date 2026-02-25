// --- Value objects (as const, not TS enums) ---

export const MatchField = {
  SENDER: 'SENDER',
  RECIPIENT: 'RECIPIENT',
  SUBJECT: 'SUBJECT',
  BODY: 'BODY',
  HEADER: 'HEADER',
} as const;
export type MatchField = (typeof MatchField)[keyof typeof MatchField];

export const MatchType = {
  EXACT: 'EXACT',
  CONTAINS: 'CONTAINS',
  REGEX: 'REGEX',
} as const;
export type MatchType = (typeof MatchType)[keyof typeof MatchType];

export const MatchOperator = {
  AND: 'AND',
  OR: 'OR',
} as const;
export type MatchOperator = (typeof MatchOperator)[keyof typeof MatchOperator];

export const HttpMethod = {
  POST: 'POST',
  PUT: 'PUT',
  PATCH: 'PATCH',
} as const;
export type HttpMethod = (typeof HttpMethod)[keyof typeof HttpMethod];

export const DispatchStatus = {
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
  RETRYING: 'RETRYING',
  DEAD_LETTERED: 'DEAD_LETTERED',
} as const;
export type DispatchStatus = (typeof DispatchStatus)[keyof typeof DispatchStatus];

// --- Nested value objects ---

export interface MatchCondition {
  readonly field: MatchField;
  readonly matchType: MatchType;
  readonly value: string;
  readonly headerName?: string;
}

export interface MatchCriteria {
  readonly operator: MatchOperator;
  readonly conditions: readonly MatchCondition[];
}

export interface TargetEndpoint {
  readonly url: string;
  readonly method: HttpMethod;
  readonly headers: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
  readonly maxRetries: number;
}

// --- DTO shape (matches backend response exactly) ---

export interface RoutingRuleDto {
  readonly id: string;
  readonly name: string;
  readonly matchCriteria: MatchCriteria;
  readonly payloadTemplate: string;
  readonly targetEndpoint: TargetEndpoint;
  readonly isActive: boolean;
  readonly priority: number;
  readonly scopeImapAccountId: string | null;
  readonly scopeCategoryId: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

// --- Input types ---

export interface CreateRoutingRuleInput {
  name: string;
  matchCriteria: {
    operator: MatchOperator;
    conditions: {
      field: MatchField;
      matchType: MatchType;
      value: string;
      headerName?: string;
    }[];
  };
  payloadTemplate: string;
  targetEndpoint: {
    url: string;
    method: HttpMethod;
    headers: Record<string, string>;
    timeoutMs?: number;
    maxRetries?: number;
  };
  isActive?: boolean;
  priority?: number;
  scopeImapAccountId?: string;
  scopeCategoryId?: string;
}

export interface UpdateRoutingRuleInput {
  name?: string;
  matchCriteria?: {
    operator: MatchOperator;
    conditions: {
      field: MatchField;
      matchType: MatchType;
      value: string;
      headerName?: string;
    }[];
  };
  payloadTemplate?: string;
  targetEndpoint?: {
    url: string;
    method: HttpMethod;
    headers: Record<string, string>;
    timeoutMs?: number;
    maxRetries?: number;
  };
  isActive?: boolean;
  priority?: number;
}

// --- Test rule types ---

export interface TestRuleInput {
  subject: string;
  sender: string;
  recipients: string[];
  bodyText?: string | null;
  headers?: Record<string, string>;
}

export interface TestRuleResult {
  matched: boolean;
}

// --- Dispatch log types ---

export interface DispatchLogDto {
  readonly id: string;
  readonly ingestedEmailId: string;
  readonly routingRuleId: string;
  readonly status: DispatchStatus;
  readonly httpStatusCode: number | null;
  readonly latencyMs: number | null;
  readonly responseSummary: string | null;
  readonly errorMessage: string | null;
  readonly attemptNumber: number;
  readonly dispatchedAt: string;
}
