import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { setupTestDatabase, teardownTestDatabase, cleanDatabase } from './setup.js';
import { PostgresRoutingRuleRepository } from '../repositories/postgres-routing-rule-repository.js';
import { buildCreateRoutingRuleInput } from './test-factories.js';
import { createLogger } from '../../../shared/logger/index.js';
import { createRoutingRuleId } from '../../../shared/types/index.js';
import { RoutingRuleNotFoundError } from '../../../shared/errors/index.js';

describe('PostgresRoutingRuleRepository', () => {
  let repo: PostgresRoutingRuleRepository;

  beforeAll(async () => {
    const { db } = await setupTestDatabase();
    const logger = createLogger({ level: 'error', service: 'test' });
    repo = new PostgresRoutingRuleRepository(db, logger);
  }, 60_000);

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await cleanDatabase();
  });

  it('should create and retrieve a routing rule', async () => {
    const input = buildCreateRoutingRuleInput();
    const created = await repo.create(input);

    expect(created.id).toBeDefined();
    expect(created.name).toBe(input.name);
    expect(created.matchCriteria).toEqual(input.matchCriteria);
    expect(created.payloadTemplate).toBe(input.payloadTemplate);
    expect(created.targetEndpoint).toEqual(input.targetEndpoint);
    expect(created.priority).toBe(10);
    expect(created.isActive).toBe(true);
    expect(created.scopeImapAccountId).toBeNull();
    expect(created.scopeCategoryId).toBeNull();

    const found = await repo.findById(created.id);
    expect(found).not.toBeNull();
    expect(found!.matchCriteria).toEqual(input.matchCriteria);
    expect(found!.targetEndpoint).toEqual(input.targetEndpoint);
  });

  it('should return null for non-existent ID', async () => {
    const found = await repo.findById(
      createRoutingRuleId('00000000-0000-0000-0000-000000000000'),
    );
    expect(found).toBeNull();
  });

  it('should find all active rules ordered by priority', async () => {
    await repo.create(buildCreateRoutingRuleInput({ priority: 30 }));
    await repo.create(buildCreateRoutingRuleInput({ priority: 10 }));
    await repo.create(buildCreateRoutingRuleInput({ priority: 20 }));

    const active = await repo.findAllActive();
    expect(active).toHaveLength(3);
    expect(active[0]!.priority).toBe(10);
    expect(active[1]!.priority).toBe(20);
    expect(active[2]!.priority).toBe(30);
  });

  it('should exclude inactive rules from findAllActive', async () => {
    const rule = await repo.create(buildCreateRoutingRuleInput());
    await repo.create(buildCreateRoutingRuleInput());
    await repo.update(rule.id, { isActive: false });

    const active = await repo.findAllActive();
    expect(active).toHaveLength(1);
  });

  it('should find all rules ordered by priority', async () => {
    await repo.create(buildCreateRoutingRuleInput({ priority: 20 }));
    await repo.create(buildCreateRoutingRuleInput({ priority: 5 }));

    const all = await repo.findAll();
    expect(all).toHaveLength(2);
    expect(all[0]!.priority).toBe(5);
    expect(all[1]!.priority).toBe(20);
  });

  it('should update a routing rule', async () => {
    const created = await repo.create(buildCreateRoutingRuleInput());
    const newCriteria = {
      operator: 'OR' as const,
      conditions: [
        { field: 'SENDER' as const, matchType: 'EXACT' as const, value: 'test@example.com' },
      ],
    };

    const updated = await repo.update(created.id, {
      name: 'Updated Rule',
      matchCriteria: newCriteria,
      priority: 99,
    });

    expect(updated.name).toBe('Updated Rule');
    expect(updated.matchCriteria).toEqual(newCriteria);
    expect(updated.priority).toBe(99);
  });

  it('should throw RoutingRuleNotFoundError when updating non-existent rule', async () => {
    const fakeId = createRoutingRuleId('00000000-0000-0000-0000-000000000000');
    await expect(repo.update(fakeId, { name: 'Nope' })).rejects.toThrow(
      RoutingRuleNotFoundError,
    );
  });

  it('should delete a routing rule', async () => {
    const created = await repo.create(buildCreateRoutingRuleInput());
    await repo.delete(created.id);

    const found = await repo.findById(created.id);
    expect(found).toBeNull();
  });

  it('should round-trip JSONB matchCriteria with multiple conditions', async () => {
    const complexCriteria = {
      operator: 'AND' as const,
      conditions: [
        { field: 'SUBJECT' as const, matchType: 'CONTAINS' as const, value: 'invoice' },
        { field: 'SENDER' as const, matchType: 'REGEX' as const, value: '.*@company\\.com' },
        {
          field: 'HEADER' as const,
          matchType: 'EXACT' as const,
          value: 'high',
          headerName: 'X-Priority',
        },
      ],
    };

    const created = await repo.create(
      buildCreateRoutingRuleInput({ matchCriteria: complexCriteria }),
    );
    const found = await repo.findById(created.id);

    expect(found!.matchCriteria).toEqual(complexCriteria);
  });

  it('should round-trip JSONB targetEndpoint', async () => {
    const endpoint = {
      url: 'https://custom-api.example.com/v2/emails',
      method: 'PUT' as const,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer token-123',
        'X-Custom': 'value',
      },
      timeoutMs: 30000,
      maxRetries: 5,
    };

    const created = await repo.create(
      buildCreateRoutingRuleInput({ targetEndpoint: endpoint }),
    );
    const found = await repo.findById(created.id);

    expect(found!.targetEndpoint).toEqual(endpoint);
  });
});
