import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createTestServer, ADMIN_AUTH_HEADER, type TestDeps } from './helpers.js';
import type { RoutingRule, RuleDispatchLog } from '../../domain/entities/index.js';
import type { RoutingRuleId, IngestedEmailId, RuleDispatchLogId } from '../../shared/types/index.js';

const mockRule: RoutingRule = {
  id: 'rule-1' as RoutingRuleId,
  name: 'Test Rule',
  matchCriteria: {
    operator: 'AND',
    conditions: [{ field: 'SUBJECT', matchType: 'CONTAINS', value: 'test' }],
  },
  payloadTemplate: '{"subject": "{{email.subject}}"}',
  targetEndpoint: {
    url: 'https://example.com/webhook',
    method: 'POST',
    headers: {},
    timeoutMs: 5000,
    maxRetries: 3,
  },
  isActive: true,
  priority: 0,
  scopeImapAccountId: null,
  scopeCategoryId: null,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
};

const mockDispatchLog: RuleDispatchLog = {
  id: 'log-1' as RuleDispatchLogId,
  ingestedEmailId: 'email-1' as IngestedEmailId,
  routingRuleId: 'rule-1' as RoutingRuleId,
  status: 'SUCCESS',
  httpStatusCode: 200,
  latencyMs: 150,
  responseSummary: 'OK',
  errorMessage: null,
  attemptNumber: 1,
  dispatchedAt: new Date('2025-01-15'),
};

describe('Routing Rules API', () => {
  let server: FastifyInstance;
  let deps: TestDeps;

  beforeAll(async () => {
    ({ server, deps } = await createTestServer());
  });

  afterAll(async () => {
    await server.close();
  });

  it('POST /api/routing-rules should create a rule', async () => {
    vi.mocked(deps.routingRuleRepository.create).mockResolvedValueOnce(mockRule);

    const response = await server.inject({
      method: 'POST',
      url: '/api/routing-rules',
      headers: { authorization: ADMIN_AUTH_HEADER, 'content-type': 'application/json' },
      payload: {
        name: 'Test Rule',
        matchCriteria: {
          operator: 'AND',
          conditions: [{ field: 'SUBJECT', matchType: 'CONTAINS', value: 'test' }],
        },
        payloadTemplate: '{"subject": "{{email.subject}}"}',
        targetEndpoint: {
          url: 'https://example.com/webhook',
          method: 'POST',
        },
      },
    });

    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.data.name).toBe('Test Rule');
  });

  it('GET /api/routing-rules should list rules', async () => {
    vi.mocked(deps.routingRuleRepository.findAll).mockResolvedValueOnce([mockRule]);

    const response = await server.inject({
      method: 'GET',
      url: '/api/routing-rules',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toHaveLength(1);
  });

  it('GET /api/routing-rules/:id should return 404 when not found', async () => {
    vi.mocked(deps.routingRuleRepository.findById).mockResolvedValueOnce(null);

    const response = await server.inject({
      method: 'GET',
      url: '/api/routing-rules/019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(404);
    const body = response.json();
    expect(body.error.code).toBe('ROUTING_RULE_NOT_FOUND');
  });

  it('DELETE /api/routing-rules/:id should delete a rule', async () => {
    const response = await server.inject({
      method: 'DELETE',
      url: '/api/routing-rules/019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(204);
  });

  it('POST /api/routing-rules/:id/test should test a rule against sample email', async () => {
    vi.mocked(deps.routingRuleRepository.findById).mockResolvedValueOnce(mockRule);

    const response = await server.inject({
      method: 'POST',
      url: '/api/routing-rules/019560a0-0000-7000-8000-000000000001/test',
      headers: { authorization: ADMIN_AUTH_HEADER, 'content-type': 'application/json' },
      payload: {
        subject: 'This is a test email',
        sender: 'sender@example.com',
        recipients: ['recipient@example.com'],
      },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.matched).toBe(true);
  });

  it('POST /api/routing-rules/:id/test should return false for non-matching', async () => {
    vi.mocked(deps.routingRuleRepository.findById).mockResolvedValueOnce(mockRule);

    const response = await server.inject({
      method: 'POST',
      url: '/api/routing-rules/019560a0-0000-7000-8000-000000000001/test',
      headers: { authorization: ADMIN_AUTH_HEADER, 'content-type': 'application/json' },
      payload: {
        subject: 'No match here',
        sender: 'sender@example.com',
        recipients: ['recipient@example.com'],
      },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.matched).toBe(false);
  });

  it('GET /api/routing-rules/:id/dispatch-log should return dispatch logs', async () => {
    vi.mocked(deps.routingRuleRepository.findById).mockResolvedValueOnce(mockRule);
    vi.mocked(deps.dispatchLogRepository.findByRuleId).mockResolvedValueOnce([mockDispatchLog]);

    const response = await server.inject({
      method: 'GET',
      url: '/api/routing-rules/019560a0-0000-7000-8000-000000000001/dispatch-log',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].status).toBe('SUCCESS');
  });
});
