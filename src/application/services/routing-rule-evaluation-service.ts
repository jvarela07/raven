import type { RoutingRuleRepository } from '../../domain/repositories/index.js';
import type { IngestedEmailRepository } from '../../domain/repositories/index.js';
import type { DispatchLogRepository } from '../../domain/repositories/index.js';
import type { CategoryRepository } from '../../domain/repositories/index.js';
import type { EventBus, EmailIngestedEvent } from '../../domain/events/index.js';
import type { TemplateRenderer, HttpDispatcher, MetricsCollector, CircuitBreakerRegistry } from '../ports/index.js';
import type { IngestedEmail, RoutingRule } from '../../domain/entities/index.js';
import { DispatchStatus } from '../../domain/entities/index.js';
import { evaluateMatchCriteria } from '../../domain/services/match-strategy.js';
import type { CorrelationId } from '../../shared/types/index.js';
import type { Logger } from '../../shared/logger/index.js';

const RETRY_BASE_DELAY_MS = 1000;
const RETRY_MAX_DELAY_MS = 30_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class RoutingRuleEvaluationService {
  private readonly logger: Logger;
  private inFlightCount = 0;

  constructor(
    private readonly routingRuleRepository: RoutingRuleRepository,
    private readonly ingestedEmailRepository: IngestedEmailRepository,
    private readonly dispatchLogRepository: DispatchLogRepository,
    private readonly categoryRepository: CategoryRepository,
    private readonly templateRenderer: TemplateRenderer,
    private readonly httpDispatcher: HttpDispatcher,
    private readonly eventBus: EventBus,
    private readonly metricsCollector: MetricsCollector,
    private readonly circuitBreakerRegistry: CircuitBreakerRegistry,
    logger: Logger,
  ) {
    this.logger = logger.child({ service: 'RoutingRuleEvaluationService' });
  }

  getInFlightCount(): number {
    return this.inFlightCount;
  }

  async waitForDrain(timeoutMs: number): Promise<void> {
    const start = Date.now();
    while (this.inFlightCount > 0 && Date.now() - start < timeoutMs) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  initialize(): void {
    this.eventBus.subscribe<EmailIngestedEvent>('EMAIL_INGESTED', (event) =>
      this.handleEmailIngested(event),
    );
    this.logger.info('Routing rule evaluation service initialized');
  }

  private async handleEmailIngested(event: EmailIngestedEvent): Promise<void> {
    const { emailId, correlationId } = event;

    const email = await this.ingestedEmailRepository.findById(emailId);
    if (!email) {
      this.logger.warn('Email not found for rule evaluation, may have been deleted', {
        emailId,
        correlationId,
      });
      return;
    }

    const activeRules = await this.routingRuleRepository.findAllActive();
    if (activeRules.length === 0) {
      this.logger.debug('No active routing rules to evaluate', { correlationId });
      return;
    }

    const applicableRules = await this.filterByScope(activeRules, email);

    let matchCount = 0;
    for (const rule of applicableRules) {
      const isMatch = evaluateMatchCriteria(email, rule.matchCriteria);
      if (isMatch) {
        matchCount++;
        this.metricsCollector.incrementRuleMatch(rule.id);
        await this.dispatchWithRetry(email, rule, correlationId);
      }
    }

    this.logger.info('Rule evaluation completed', {
      emailId,
      correlationId,
      rulesEvaluated: applicableRules.length,
      matchCount,
    });
  }

  private async filterByScope(
    rules: ReadonlyArray<RoutingRule>,
    email: IngestedEmail,
  ): Promise<ReadonlyArray<RoutingRule>> {
    const filtered: RoutingRule[] = [];

    for (const rule of rules) {
      if (!rule.scopeImapAccountId && !rule.scopeCategoryId) {
        filtered.push(rule);
        continue;
      }

      if (rule.scopeImapAccountId && rule.scopeImapAccountId !== email.imapAccountId) {
        continue;
      }

      if (rule.scopeCategoryId) {
        const childEmailIds = await this.categoryRepository.getChildEmailIds(rule.scopeCategoryId);
        if (!childEmailIds.includes(email.childEmailId)) {
          continue;
        }
      }

      filtered.push(rule);
    }

    return filtered;
  }

  private async dispatchWithRetry(
    email: IngestedEmail,
    rule: RoutingRule,
    correlationId: CorrelationId,
  ): Promise<void> {
    let payload: string;
    try {
      payload = this.templateRenderer.render(rule.payloadTemplate, {
        email,
        metadata: { correlationId },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error('Template rendering failed', {
        ruleId: rule.id,
        emailId: email.id,
        correlationId,
        error: message,
      });

      await this.dispatchLogRepository.create({
        ingestedEmailId: email.id,
        routingRuleId: rule.id,
        status: DispatchStatus.FAILED,
        errorMessage: `Template render error: ${message}`,
        attemptNumber: 1,
      });
      return;
    }

    const maxAttempts = rule.targetEndpoint.maxRetries + 1;
    const hostname = new URL(rule.targetEndpoint.url).hostname;
    const breaker = this.circuitBreakerRegistry.getBreaker(hostname);

    if (!breaker.isAvailable()) {
      this.logger.warn('Circuit breaker open, skipping dispatch', {
        ruleId: rule.id,
        emailId: email.id,
        correlationId,
        hostname,
      });

      this.metricsCollector.incrementCircuitBreakerTrip(hostname);
      this.metricsCollector.incrementDispatchFailure(rule.id);

      await this.dispatchLogRepository.create({
        ingestedEmailId: email.id,
        routingRuleId: rule.id,
        status: DispatchStatus.FAILED,
        errorMessage: `Circuit breaker open for host: ${hostname}`,
        attemptNumber: 1,
      });
      return;
    }

    this.inFlightCount++;

    try {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const result = await this.httpDispatcher.dispatch(rule.targetEndpoint, payload);

      if (result.ok) {
        const { statusCode, body, latencyMs } = result.value;

        if (statusCode >= 200 && statusCode < 300) {
          await this.dispatchLogRepository.create({
            ingestedEmailId: email.id,
            routingRuleId: rule.id,
            status: DispatchStatus.SUCCESS,
            httpStatusCode: statusCode,
            latencyMs,
            responseSummary: body,
            attemptNumber: attempt,
          });

          breaker.recordSuccess();
          this.metricsCollector.incrementDispatchSuccess(rule.id);
          this.logger.info('Dispatch succeeded', {
            ruleId: rule.id,
            emailId: email.id,
            correlationId,
            statusCode,
            attempt,
          });
          return;
        }

        if (statusCode >= 400 && statusCode < 500) {
          await this.dispatchLogRepository.create({
            ingestedEmailId: email.id,
            routingRuleId: rule.id,
            status: DispatchStatus.FAILED,
            httpStatusCode: statusCode,
            latencyMs,
            responseSummary: body,
            errorMessage: `Client error: HTTP ${statusCode}`,
            attemptNumber: attempt,
          });

          this.metricsCollector.incrementDispatchFailure(rule.id);
          this.logger.warn('Dispatch failed with client error, not retrying', {
            ruleId: rule.id,
            emailId: email.id,
            correlationId,
            statusCode,
          });
          return;
        }

        // 5xx — retryable
        breaker.recordFailure();
        if (attempt < maxAttempts) {
          await this.dispatchLogRepository.create({
            ingestedEmailId: email.id,
            routingRuleId: rule.id,
            status: DispatchStatus.RETRYING,
            httpStatusCode: statusCode,
            latencyMs,
            responseSummary: body,
            errorMessage: `Server error: HTTP ${statusCode}, retrying`,
            attemptNumber: attempt,
          });

          const delay = Math.min(RETRY_MAX_DELAY_MS, RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1));
          this.logger.warn('Dispatch returned server error, retrying', {
            ruleId: rule.id,
            emailId: email.id,
            correlationId,
            statusCode,
            attempt,
            nextRetryMs: delay,
          });
          await sleep(delay);
        } else {
          await this.dispatchLogRepository.create({
            ingestedEmailId: email.id,
            routingRuleId: rule.id,
            status: DispatchStatus.DEAD_LETTERED,
            httpStatusCode: statusCode,
            latencyMs,
            responseSummary: body,
            errorMessage: `Server error: HTTP ${statusCode}, max retries exhausted`,
            attemptNumber: attempt,
          });

          this.metricsCollector.incrementDispatchDeadLettered(rule.id);
          this.logger.error('Dispatch dead-lettered after max retries', {
            ruleId: rule.id,
            emailId: email.id,
            correlationId,
            statusCode,
            attempts: attempt,
          });
        }
      } else {
        // Network/timeout error
        breaker.recordFailure();
        const errorMessage = result.error.message;

        if (attempt < maxAttempts) {
          await this.dispatchLogRepository.create({
            ingestedEmailId: email.id,
            routingRuleId: rule.id,
            status: DispatchStatus.RETRYING,
            errorMessage: `Network error: ${errorMessage}, retrying`,
            attemptNumber: attempt,
          });

          const delay = Math.min(RETRY_MAX_DELAY_MS, RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1));
          this.logger.warn('Dispatch failed with network error, retrying', {
            ruleId: rule.id,
            emailId: email.id,
            correlationId,
            error: errorMessage,
            attempt,
            nextRetryMs: delay,
          });
          await sleep(delay);
        } else {
          await this.dispatchLogRepository.create({
            ingestedEmailId: email.id,
            routingRuleId: rule.id,
            status: DispatchStatus.DEAD_LETTERED,
            errorMessage: `Network error: ${errorMessage}, max retries exhausted`,
            attemptNumber: attempt,
          });

          this.metricsCollector.incrementDispatchDeadLettered(rule.id);
          this.logger.error('Dispatch dead-lettered after max retries (network)', {
            ruleId: rule.id,
            emailId: email.id,
            correlationId,
            error: errorMessage,
            attempts: attempt,
          });
        }
      }
    }
    } finally {
      this.inFlightCount--;
    }
  }
}
