/**
 * Branded types prevent accidental misuse of primitive values.
 * e.g., passing an ImapAccountId where a ChildEmailId is expected.
 */

declare const __brand: unique symbol;

type Brand<T, B extends string> = T & { readonly [__brand]: B };

export type ImapAccountId = Brand<string, 'ImapAccountId'>;
export type ChildEmailId = Brand<string, 'ChildEmailId'>;
export type IngestedEmailId = Brand<string, 'IngestedEmailId'>;
export type RoutingRuleId = Brand<string, 'RoutingRuleId'>;
export type CategoryId = Brand<string, 'CategoryId'>;
export type ExternalEntityId = Brand<string, 'ExternalEntityId'>;
export type RuleDispatchLogId = Brand<string, 'RuleDispatchLogId'>;
export type CorrelationId = Brand<string, 'CorrelationId'>;
export type AuditLogId = Brand<string, 'AuditLogId'>;
export type AdminUserId = Brand<string, 'AdminUserId'>;
export type AdminSessionId = Brand<string, 'AdminSessionId'>;

export function createImapAccountId(id: string): ImapAccountId {
  return id as ImapAccountId;
}

export function createChildEmailId(id: string): ChildEmailId {
  return id as ChildEmailId;
}

export function createIngestedEmailId(id: string): IngestedEmailId {
  return id as IngestedEmailId;
}

export function createRoutingRuleId(id: string): RoutingRuleId {
  return id as RoutingRuleId;
}

export function createCategoryId(id: string): CategoryId {
  return id as CategoryId;
}

export function createExternalEntityId(id: string): ExternalEntityId {
  return id as ExternalEntityId;
}

export function createRuleDispatchLogId(id: string): RuleDispatchLogId {
  return id as RuleDispatchLogId;
}

export function createCorrelationId(id: string): CorrelationId {
  return id as CorrelationId;
}

export function createAuditLogId(id: string): AuditLogId {
  return id as AuditLogId;
}

export function createAdminUserId(id: string): AdminUserId {
  return id as AdminUserId;
}

export function createAdminSessionId(id: string): AdminSessionId {
  return id as AdminSessionId;
}
