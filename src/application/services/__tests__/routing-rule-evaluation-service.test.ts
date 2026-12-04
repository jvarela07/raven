import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { RoutingRuleEvaluationService } from '../routing-rule-evaluation-service.js';
import type { RoutingRuleRepository } from '../../../domain/repositories/index.js';
import type { IngestedEmailRepository } from '../../../domain/repositories/index.js';
import type { DispatchLogRepository } from '../../../domain/repositories/index.js';
import type { CategoryRepository } from '../../../domain/repositories/index.js';
import type { EventBus, EmailIngestedEvent } from '../../../domain/events/index.js';
import type { TemplateRenderer, MetricsCollector, CircuitBreakerRegistry } from '../../ports/index.js';
import type { HttpDispatcher, DispatchResponse } from '../../ports/index.js';
import type { IngestedEmail, RoutingRule } from '../../../domain/entities/index.js';
import { DispatchStatus } from '../../../domain/entities/index.js';
import type { Logger } from '../../../shared/logger/index.js';
import type {
  IngestedEmailId,
  ImapAccountId,
  ChildEmailId,
  RoutingRuleId,
  CategoryId,
  CorrelationId,
} from '../../../shared/types/index.js';
import { success, failure } from '../../../shared/result/index.js';
import { DispatchError, RoutingRuleError } from '../../../shared/errors/index.js';

// --- Mocks ---

function createMockMetricsCollector(): MetricsCollector {
  return {
    incrementEmailsIngested: vi.fn(),
    incrementRuleMatch: vi.fn(),
    incrementDispatchSuccess: vi.fn(),
    incrementDispatchFailure: vi.fn(),
    incrementDispatchDeadLettered: vi.fn(),
    incrementCircuitBreakerTrip: vi.fn(),
    observeImapPollDuration: vi.fn(),
    observeApiRequestLatency: vi.fn(),
    setActiveImapConnections: vi.fn(),
    getMetricsContentType: vi.fn().mockReturnValue('text/plain'),
    getMetrics: vi.fn().mockResolvedValue(''),
  };
}

function createMockLogger(): Logger {
  const logger: Logger = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    child: vi.fn().mockReturnThis(),
  };
  return logger;
}

function createTestEmail(overrides?: Partial<IngestedEmail>): IngestedEmail {
  return {
    id: 'email-1' as IngestedEmailId,
    imapAccountId: 'account-1' as ImapAccountId,
    childEmailId: 'child-1' as ChildEmailId,
    messageId: '<msg-1@test.com>',
    subject: 'Invoice #123',
    sender: 'billing@acme.com',
    recipients: ['inbox@example.com'],
    dateReceived: new Date('2025-01-15T10:00:00Z'),
    bodyText: 'Your invoice is attached.',
    bodyHtml: null,
    attachmentsRef: [],
    headers: {},
    rawSource: null,
    ingestedAt: new Date('2025-01-15T10:01:00Z'),
    deletedFromImapAt: null,
    ...overrides,
  };
}

function createTestRule(overrides?: Partial<RoutingRule>): RoutingRule {
  return {
    id: 'rule-1' as RoutingRuleId,
    name: 'Test Rule',
    matchCriteria: {
      operator: 'AND',
      conditions: [{ field: 'SUBJECT', matchType: 'CONTAINS', value: 'Invoice' }],
    },
    payloadTemplate: '{"subject": "{{email.subject}}"}',
    targetEndpoint: {
      url: 'https://api.example.com/webhook',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      timeoutMs: 5000,
      maxRetries: 2,
    },
    isActive: true,
    priority: 10,
    scopeImapAccountId: null,
    scopeCategoryId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function createEvent(overrides?: Partial<EmailIngestedEvent>): EmailIngestedEvent {
  return {
    type: 'EMAIL_INGESTED',
    emailId: 'email-1' as IngestedEmailId,
    imapAccountId: 'account-1' as ImapAccountId,
    childEmailId: 'child-1' as ChildEmailId,
    messageId: '<msg-1@test.com>',
    occurredAt: new Date(),
    correlationId: 'corr-1' as CorrelationId,
    ...overrides,
  };
}

function successResponse(statusCode = 200, body = 'OK'): DispatchResponse {
  return { statusCode, body, latencyMs: 50 };
}

describe('RoutingRuleEvaluationService', () => {
  let service: RoutingRuleEvaluationService;
  let logger: Logger;
  let routingRuleRepo: RoutingRuleRepository;
  let ingestedEmailRepo: IngestedEmailRepository;
  let dispatchLogRepo: DispatchLogRepository;
  let categoryRepo: CategoryRepository;
  let templateRenderer: TemplateRenderer;
  let httpDispatcher: HttpDispatcher;
  let eventBus: EventBus;
  let mockMetricsCollector: MetricsCollector;
  let circuitBreakerRegistry: CircuitBreakerRegistry;
  let subscribedHandler: ((event: EmailIngestedEvent) => Promise<void>) | null;

  beforeEach(() => {
    vi.useFakeTimers();
    logger = createMockLogger();
    subscribedHandler = null;

    routingRuleRepo = {
      findById: vi.fn(),
      findAllActive: vi.fn().mockResolvedValue([]),
      findAll: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    };

    ingestedEmailRepo = {
      findById: vi.fn().mockResolvedValue(createTestEmail()),
      findByMessageId: vi.fn(),
      search: vi.fn(),
      create: vi.fn(),
      markDeletedFromImap: vi.fn(),
      delete: vi.fn(),
      countByChildEmail: vi.fn(),
      deleteExpiredEmails: vi.fn().mockResolvedValue(0),
    };

    dispatchLogRepo = {
      findById: vi.fn(),
      findByEmailId: vi.fn(),
      findByRuleId: vi.fn(),
      countByStatusSince: vi.fn().mockResolvedValue(0),
      create: vi.fn().mockResolvedValue({}),
    };

    categoryRepo = {
      findById: vi.fn(),
      findAll: vi.fn(),
      findByChildEmail: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      addChildEmails: vi.fn(),
      removeChildEmails: vi.fn(),
      getChildEmailIds: vi.fn().mockResolvedValue([]),
    };

    templateRenderer = {
      render: vi.fn().mockReturnValue('{"rendered": true}'),
    };

    httpDispatcher = {
      dispatch: vi.fn().mockResolvedValue(success(successResponse())),
    };

    eventBus = {
      publish: vi.fn(),
      subscribe: vi.fn().mockImplementation((_type: string, handler: (event: EmailIngestedEvent) => Promise<void>) => {
        subscribedHandler = handler;
      }),
    };

    mockMetricsCollector = createMockMetricsCollector();

    circuitBreakerRegistry = {
      getBreaker: vi.fn().mockReturnValue({
        isAvailable: vi.fn().mockReturnValue(true),
        recordSuccess: vi.fn(),
        recordFailure: vi.fn(),
        state: 'CLOSED',
      }),
    };

    service = new RoutingRuleEvaluationService(
      routingRuleRepo,
      ingestedEmailRepo,
      dispatchLogRepo,
      categoryRepo,
      templateRenderer,
      httpDispatcher,
      eventBus,
      mockMetricsCollector,
      circuitBreakerRegistry,
      logger,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should subscribe to EMAIL_INGESTED events on initialize', () => {
    service.initialize();
    expect(eventBus.subscribe).toHaveBeenCalledWith('EMAIL_INGESTED', expect.any(Function));
  });

  it('should skip processing when email is not found', async () => {
    vi.mocked(ingestedEmailRepo.findById).mockResolvedValue(null);
    service.initialize();

    await subscribedHandler!(createEvent());

    expect(routingRuleRepo.findAllActive).not.toHaveBeenCalled();
    expect(httpDispatcher.dispatch).not.toHaveBeenCalled();
  });

  it('should do nothing when there are no active rules', async () => {
    vi.mocked(routingRuleRepo.findAllActive).mockResolvedValue([]);
    service.initialize();

    await subscribedHandler!(createEvent());

    expect(httpDispatcher.dispatch).not.toHaveBeenCalled();
    expect(dispatchLogRepo.create).not.toHaveBeenCalled();
  });

  it('should dispatch and log SUCCESS for a matching rule', async () => {
    const rule = createTestRule();
    vi.mocked(routingRuleRepo.findAllActive).mockResolvedValue([rule]);
    service.initialize();

    await subscribedHandler!(createEvent());

    expect(templateRenderer.render).toHaveBeenCalledWith(
      rule.payloadTemplate,
      expect.objectContaining({ email: expect.objectContaining({ subject: 'Invoice #123' }) }),
    );
    expect(httpDispatcher.dispatch).toHaveBeenCalledWith(rule.targetEndpoint, '{"rendered": true}');
    expect(dispatchLogRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        status: DispatchStatus.SUCCESS,
        httpStatusCode: 200,
        attemptNumber: 1,
      }),
    );
  });

  it('should not dispatch when rule does not match the email', async () => {
    const rule = createTestRule({
      matchCriteria: {
        operator: 'AND',
        conditions: [{ field: 'SUBJECT', matchType: 'CONTAINS', value: 'NONEXISTENT' }],
      },
    });
    vi.mocked(routingRuleRepo.findAllActive).mockResolvedValue([rule]);
    service.initialize();

    await subscribedHandler!(createEvent());

    expect(httpDispatcher.dispatch).not.toHaveBeenCalled();
    expect(dispatchLogRepo.create).not.toHaveBeenCalled();
  });

  it('should dispatch to all matching rules', async () => {
    const rule1 = createTestRule({ id: 'rule-1' as RoutingRuleId });
    const rule2 = createTestRule({
      id: 'rule-2' as RoutingRuleId,
      matchCriteria: {
        operator: 'AND',
        conditions: [{ field: 'SENDER', matchType: 'CONTAINS', value: 'acme.com' }],
      },
    });
    vi.mocked(routingRuleRepo.findAllActive).mockResolvedValue([rule1, rule2]);
    service.initialize();

    await subscribedHandler!(createEvent());

    expect(httpDispatcher.dispatch).toHaveBeenCalledTimes(2);
    expect(dispatchLogRepo.create).toHaveBeenCalledTimes(2);
  });

  it('should skip rules scoped to a different IMAP account', async () => {
    const rule = createTestRule({
      scopeImapAccountId: 'other-account' as ImapAccountId,
    });
    vi.mocked(routingRuleRepo.findAllActive).mockResolvedValue([rule]);
    service.initialize();

    await subscribedHandler!(createEvent());

    expect(httpDispatcher.dispatch).not.toHaveBeenCalled();
  });

  it('should include rules scoped to the matching IMAP account', async () => {
    const rule = createTestRule({
      scopeImapAccountId: 'account-1' as ImapAccountId,
    });
    vi.mocked(routingRuleRepo.findAllActive).mockResolvedValue([rule]);
    service.initialize();

    await subscribedHandler!(createEvent());

    expect(httpDispatcher.dispatch).toHaveBeenCalledTimes(1);
  });

  it('should skip rules scoped to a category the child email is not in', async () => {
    const rule = createTestRule({
      scopeCategoryId: 'cat-1' as CategoryId,
    });
    vi.mocked(routingRuleRepo.findAllActive).mockResolvedValue([rule]);
    vi.mocked(categoryRepo.getChildEmailIds).mockResolvedValue(['other-child' as ChildEmailId]);
    service.initialize();

    await subscribedHandler!(createEvent());

    expect(httpDispatcher.dispatch).not.toHaveBeenCalled();
  });

  it('should include rules scoped to a category the child email is in', async () => {
    const rule = createTestRule({
      scopeCategoryId: 'cat-1' as CategoryId,
    });
    vi.mocked(routingRuleRepo.findAllActive).mockResolvedValue([rule]);
    vi.mocked(categoryRepo.getChildEmailIds).mockResolvedValue(['child-1' as ChildEmailId]);
    service.initialize();

    await subscribedHandler!(createEvent());

    expect(httpDispatcher.dispatch).toHaveBeenCalledTimes(1);
  });

  it('should log FAILED and not retry on 4xx response', async () => {
    const rule = createTestRule();
    vi.mocked(routingRuleRepo.findAllActive).mockResolvedValue([rule]);
    vi.mocked(httpDispatcher.dispatch).mockResolvedValue(
      success(successResponse(400, 'Bad Request')),
    );
    service.initialize();

    await subscribedHandler!(createEvent());

    expect(httpDispatcher.dispatch).toHaveBeenCalledTimes(1);
    expect(dispatchLogRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        status: DispatchStatus.FAILED,
        httpStatusCode: 400,
        attemptNumber: 1,
      }),
    );
  });

  it('should retry on 5xx and succeed on second attempt', async () => {
    const rule = createTestRule();
    vi.mocked(routingRuleRepo.findAllActive).mockResolvedValue([rule]);
    vi.mocked(httpDispatcher.dispatch)
      .mockResolvedValueOnce(success(successResponse(503, 'Service Unavailable')))
      .mockResolvedValueOnce(success(successResponse(200, 'OK')));
    service.initialize();

    const handlerPromise = subscribedHandler!(createEvent());

    // Advance past the first retry delay (1000ms)
    await vi.advanceTimersByTimeAsync(1000);
    await handlerPromise;

    expect(httpDispatcher.dispatch).toHaveBeenCalledTimes(2);

    const createCalls = vi.mocked(dispatchLogRepo.create).mock.calls;
    expect(createCalls).toHaveLength(2);
    expect(createCalls[0]![0]).toEqual(
      expect.objectContaining({ status: DispatchStatus.RETRYING, attemptNumber: 1 }),
    );
    expect(createCalls[1]![0]).toEqual(
      expect.objectContaining({ status: DispatchStatus.SUCCESS, attemptNumber: 2 }),
    );
  });

  it('should dead-letter after max retries exhausted on 5xx', async () => {
    const rule = createTestRule({
      targetEndpoint: {
        url: 'https://api.example.com/webhook',
        method: 'POST',
        headers: {},
        timeoutMs: 5000,
        maxRetries: 1,
      },
    });
    vi.mocked(routingRuleRepo.findAllActive).mockResolvedValue([rule]);
    vi.mocked(httpDispatcher.dispatch).mockResolvedValue(
      success(successResponse(500, 'Internal Server Error')),
    );
    service.initialize();

    const handlerPromise = subscribedHandler!(createEvent());

    // Advance past retry delay
    await vi.advanceTimersByTimeAsync(1000);
    await handlerPromise;

    expect(httpDispatcher.dispatch).toHaveBeenCalledTimes(2);

    const createCalls = vi.mocked(dispatchLogRepo.create).mock.calls;
    expect(createCalls).toHaveLength(2);
    expect(createCalls[0]![0]).toEqual(
      expect.objectContaining({ status: DispatchStatus.RETRYING, attemptNumber: 1 }),
    );
    expect(createCalls[1]![0]).toEqual(
      expect.objectContaining({ status: DispatchStatus.DEAD_LETTERED, attemptNumber: 2 }),
    );
  });

  it('should retry on network error and dead-letter when exhausted', async () => {
    const rule = createTestRule({
      targetEndpoint: {
        url: 'https://api.example.com/webhook',
        method: 'POST',
        headers: {},
        timeoutMs: 5000,
        maxRetries: 0,
      },
    });
    vi.mocked(routingRuleRepo.findAllActive).mockResolvedValue([rule]);
    vi.mocked(httpDispatcher.dispatch).mockResolvedValue(
      failure(new DispatchError('https://api.example.com/webhook', undefined, 'fetch failed')),
    );
    service.initialize();

    await subscribedHandler!(createEvent());

    expect(httpDispatcher.dispatch).toHaveBeenCalledTimes(1);
    expect(dispatchLogRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        status: DispatchStatus.DEAD_LETTERED,
        attemptNumber: 1,
      }),
    );
  });

  it('should log FAILED when template rendering fails', async () => {
    const rule = createTestRule();
    vi.mocked(routingRuleRepo.findAllActive).mockResolvedValue([rule]);
    vi.mocked(templateRenderer.render).mockImplementation(() => {
      throw new RoutingRuleError('template', 'Invalid template');
    });
    service.initialize();

    await subscribedHandler!(createEvent());

    expect(httpDispatcher.dispatch).not.toHaveBeenCalled();
    expect(dispatchLogRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        status: DispatchStatus.FAILED,
        attemptNumber: 1,
        errorMessage: expect.stringContaining('Template render error'),
      }),
    );
  });
});
