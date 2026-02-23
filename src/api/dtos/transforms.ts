/* eslint-disable @typescript-eslint/explicit-function-return-type */
import type { ImapAccount } from '../../domain/entities/index.js';
import type { ChildEmail } from '../../domain/entities/index.js';
import type { IngestedEmail } from '../../domain/entities/index.js';
import type { Category } from '../../domain/entities/index.js';
import type { ExternalEntity } from '../../domain/entities/index.js';
import type { RoutingRule } from '../../domain/entities/index.js';
import type { RuleDispatchLog } from '../../domain/entities/index.js';
import type { CategoryEntityAccess } from '../../domain/entities/index.js';
import type { AuditLog } from '../../domain/entities/index.js';

export function toImapAccountDto(account: ImapAccount) {
  return {
    id: account.id,
    name: account.name,
    connectionConfig: {
      host: account.connectionConfig.host,
      port: account.connectionConfig.port,
      tls: account.connectionConfig.tls,
      username: account.connectionConfig.username,
      pollingStrategy: account.connectionConfig.pollingStrategy,
      pollingIntervalMs: account.connectionConfig.pollingIntervalMs,
      fetchStrategy: account.connectionConfig.fetchStrategy,
    },
    health: {
      connectionState: account.health.connectionState,
      lastSuccessfulPoll: account.health.lastSuccessfulPoll?.toISOString() ?? null,
      consecutiveErrors: account.health.consecutiveErrors,
      lastError: account.health.lastError,
    },
    isActive: account.isActive,
    createdAt: account.createdAt.toISOString(),
    updatedAt: account.updatedAt.toISOString(),
  };
}

export function toChildEmailDto(childEmail: ChildEmail) {
  return {
    id: childEmail.id,
    address: childEmail.address.value,
    displayName: childEmail.displayName,
    notes: childEmail.notes,
    imapAccountId: childEmail.imapAccountId,
    isActive: childEmail.isActive,
    createdAt: childEmail.createdAt.toISOString(),
    updatedAt: childEmail.updatedAt.toISOString(),
  };
}

export function toIngestedEmailDto(email: IngestedEmail) {
  return {
    id: email.id,
    imapAccountId: email.imapAccountId,
    childEmailId: email.childEmailId,
    messageId: email.messageId,
    subject: email.subject,
    sender: email.sender,
    recipients: [...email.recipients],
    dateReceived: email.dateReceived.toISOString(),
    bodyText: email.bodyText,
    bodyHtml: email.bodyHtml,
    attachmentsRef: [...email.attachmentsRef],
    headers: { ...email.headers },
    ingestedAt: email.ingestedAt.toISOString(),
    deletedFromImapAt: email.deletedFromImapAt?.toISOString() ?? null,
  };
}

export function toCategoryDto(category: Category) {
  return {
    id: category.id,
    name: category.name,
    description: category.description,
    metadata: { ...category.metadata },
    createdAt: category.createdAt.toISOString(),
    updatedAt: category.updatedAt.toISOString(),
  };
}

export function toExternalEntityDto(entity: ExternalEntity) {
  return {
    id: entity.id,
    name: entity.name,
    webhookUrl: entity.webhookUrl,
    contactInfo: entity.contactInfo,
    isActive: entity.isActive,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}

export function toRoutingRuleDto(rule: RoutingRule) {
  return {
    id: rule.id,
    name: rule.name,
    matchCriteria: rule.matchCriteria,
    payloadTemplate: rule.payloadTemplate,
    targetEndpoint: rule.targetEndpoint,
    isActive: rule.isActive,
    priority: rule.priority,
    scopeImapAccountId: rule.scopeImapAccountId,
    scopeCategoryId: rule.scopeCategoryId,
    createdAt: rule.createdAt.toISOString(),
    updatedAt: rule.updatedAt.toISOString(),
  };
}

export function toDispatchLogDto(log: RuleDispatchLog) {
  return {
    id: log.id,
    ingestedEmailId: log.ingestedEmailId,
    routingRuleId: log.routingRuleId,
    status: log.status,
    httpStatusCode: log.httpStatusCode,
    latencyMs: log.latencyMs,
    responseSummary: log.responseSummary,
    errorMessage: log.errorMessage,
    attemptNumber: log.attemptNumber,
    dispatchedAt: log.dispatchedAt.toISOString(),
  };
}

export function toCategoryEntityAccessDto(access: CategoryEntityAccess) {
  return {
    categoryId: access.categoryId,
    externalEntityId: access.externalEntityId,
    status: access.status,
    updatedAt: access.updatedAt.toISOString(),
    updatedBy: access.updatedBy,
  };
}

export function toAuditLogDto(log: AuditLog) {
  return {
    id: log.id,
    actor: log.actor,
    action: log.action,
    resourceType: log.resourceType,
    resourceId: log.resourceId,
    previousValue: log.previousValue,
    newValue: log.newValue,
    timestamp: log.timestamp.toISOString(),
  };
}
