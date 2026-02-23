import type { RoutingRuleId } from '../../shared/types/index.js';
import type { RoutingRule, CreateRoutingRuleInput, UpdateRoutingRuleInput } from '../entities/index.js';

export interface RoutingRuleRepository {
  findById(id: RoutingRuleId): Promise<RoutingRule | null>;
  findAllActive(): Promise<ReadonlyArray<RoutingRule>>;
  findAll(): Promise<ReadonlyArray<RoutingRule>>;
  create(input: CreateRoutingRuleInput): Promise<RoutingRule>;
  update(id: RoutingRuleId, input: UpdateRoutingRuleInput): Promise<RoutingRule>;
  delete(id: RoutingRuleId): Promise<void>;
}
