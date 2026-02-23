import type { IngestedEmailId, RoutingRuleId, RuleDispatchLogId } from '../../shared/types/index.js';
import type { RuleDispatchLog, CreateDispatchLogInput } from '../entities/index.js';

export interface DispatchLogRepository {
  findById(id: RuleDispatchLogId): Promise<RuleDispatchLog | null>;
  findByEmailId(emailId: IngestedEmailId): Promise<ReadonlyArray<RuleDispatchLog>>;
  findByRuleId(ruleId: RoutingRuleId): Promise<ReadonlyArray<RuleDispatchLog>>;
  create(input: CreateDispatchLogInput): Promise<RuleDispatchLog>;
  countByStatusSince(status: string, since: Date): Promise<number>;
}
