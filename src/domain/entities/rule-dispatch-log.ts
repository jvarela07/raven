import type {
  RuleDispatchLogId,
  IngestedEmailId,
  RoutingRuleId,
} from '../../shared/types/index.js';

export const DispatchStatus = {
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
  RETRYING: 'RETRYING',
  DEAD_LETTERED: 'DEAD_LETTERED',
} as const;

export type DispatchStatus = (typeof DispatchStatus)[keyof typeof DispatchStatus];

export interface RuleDispatchLog {
  readonly id: RuleDispatchLogId;
  readonly ingestedEmailId: IngestedEmailId;
  readonly routingRuleId: RoutingRuleId;
  readonly status: DispatchStatus;
  readonly httpStatusCode: number | null;
  readonly latencyMs: number | null;
  readonly responseSummary: string | null;
  readonly errorMessage: string | null;
  readonly attemptNumber: number;
  readonly dispatchedAt: Date;
}

export interface CreateDispatchLogInput {
  readonly ingestedEmailId: IngestedEmailId;
  readonly routingRuleId: RoutingRuleId;
  readonly status: DispatchStatus;
  readonly httpStatusCode?: number;
  readonly latencyMs?: number;
  readonly responseSummary?: string;
  readonly errorMessage?: string;
  readonly attemptNumber: number;
}
