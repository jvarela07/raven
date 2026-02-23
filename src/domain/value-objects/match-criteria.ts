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
  REGEX: 'REGEX',
  CONTAINS: 'CONTAINS',
} as const;

export type MatchType = (typeof MatchType)[keyof typeof MatchType];

export const LogicalOperator = {
  AND: 'AND',
  OR: 'OR',
} as const;

export type LogicalOperator = (typeof LogicalOperator)[keyof typeof LogicalOperator];

export interface MatchCondition {
  readonly field: MatchField;
  readonly matchType: MatchType;
  readonly value: string;
  readonly headerName?: string;
}

export interface MatchCriteria {
  readonly operator: LogicalOperator;
  readonly conditions: ReadonlyArray<MatchCondition>;
}
