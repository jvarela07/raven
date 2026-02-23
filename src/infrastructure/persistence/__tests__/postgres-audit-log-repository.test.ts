import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { setupTestDatabase, teardownTestDatabase, cleanDatabase } from './setup.js';
import { PostgresAuditLogRepository } from '../repositories/postgres-audit-log-repository.js';
import { buildCreateAuditLogInput } from './test-factories.js';
import { createLogger } from '../../../shared/logger/index.js';
import { createAuditLogId } from '../../../shared/types/index.js';

describe('PostgresAuditLogRepository', () => {
  let repo: PostgresAuditLogRepository;

  beforeAll(async () => {
    const { db } = await setupTestDatabase();
    const logger = createLogger({ level: 'error', service: 'test' });
    repo = new PostgresAuditLogRepository(db, logger);
  }, 60_000);

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await cleanDatabase();
  });

  it('should create and retrieve an audit log entry', async () => {
    const input = buildCreateAuditLogInput();
    const created = await repo.create(input);

    expect(created.id).toBeDefined();
    expect(created.actor).toBe(input.actor);
    expect(created.action).toBe(input.action);
    expect(created.resourceType).toBe(input.resourceType);
    expect(created.resourceId).toBe(input.resourceId);
    expect(created.timestamp).toBeInstanceOf(Date);

    const found = await repo.findById(created.id);
    expect(found).not.toBeNull();
    expect(found!.actor).toBe(input.actor);
  });

  it('should return null for non-existent ID', async () => {
    const found = await repo.findById(
      createAuditLogId('00000000-0000-0000-0000-000000000000'),
    );
    expect(found).toBeNull();
  });

  it('should find audit logs by resource type and resource ID', async () => {
    const resourceType = 'CategoryEntityAccess';
    const resourceId = 'entity-1:cat-1';

    await repo.create(
      buildCreateAuditLogInput({ resourceType, resourceId, actor: 'admin-1' }),
    );
    await repo.create(
      buildCreateAuditLogInput({ resourceType, resourceId, actor: 'admin-2' }),
    );
    await repo.create(
      buildCreateAuditLogInput({ resourceType: 'Other', resourceId: 'other-1' }),
    );

    const results = await repo.findByResource(resourceType, resourceId);
    expect(results).toHaveLength(2);
    const actors = results.map((r) => r.actor);
    expect(actors).toContain('admin-1');
    expect(actors).toContain('admin-2');
  });

  it('should find audit logs by actor', async () => {
    const actor = 'admin-special';

    await repo.create(buildCreateAuditLogInput({ actor }));
    await repo.create(buildCreateAuditLogInput({ actor }));
    await repo.create(buildCreateAuditLogInput({ actor: 'someone-else' }));

    const results = await repo.findByActor(actor);
    expect(results).toHaveLength(2);
    expect(results.every((r) => r.actor === actor)).toBe(true);
  });

  it('should return results ordered by timestamp descending', async () => {
    const resourceType = 'TestResource';
    const resourceId = 'test-ordering';

    const first = await repo.create(
      buildCreateAuditLogInput({ resourceType, resourceId, action: 'FIRST' }),
    );

    // Small delay to ensure different timestamps
    await new Promise((resolve) => setTimeout(resolve, 10));

    const second = await repo.create(
      buildCreateAuditLogInput({ resourceType, resourceId, action: 'SECOND' }),
    );

    const results = await repo.findByResource(resourceType, resourceId);
    expect(results).toHaveLength(2);
    expect(results[0]!.id).toBe(second.id);
    expect(results[1]!.id).toBe(first.id);
  });

  it('should store and retrieve previousValue and newValue as JSON', async () => {
    const previousValue = { status: 'HELD', extra: [1, 2, 3] };
    const newValue = { status: 'RELEASED', extra: [4, 5, 6] };

    const created = await repo.create(
      buildCreateAuditLogInput({ previousValue, newValue }),
    );

    const found = await repo.findById(created.id);
    expect(found).not.toBeNull();
    expect(found!.previousValue).toEqual(previousValue);
    expect(found!.newValue).toEqual(newValue);
  });

  it('should handle null previousValue and newValue', async () => {
    const created = await repo.create(
      buildCreateAuditLogInput({ previousValue: undefined, newValue: undefined }),
    );

    const found = await repo.findById(created.id);
    expect(found).not.toBeNull();
    expect(found!.previousValue).toBeNull();
    expect(found!.newValue).toBeNull();
  });
});
