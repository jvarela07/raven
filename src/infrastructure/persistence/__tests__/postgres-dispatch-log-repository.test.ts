import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { setupTestDatabase, teardownTestDatabase, cleanDatabase } from './setup.js';
import { PostgresImapAccountRepository } from '../repositories/postgres-imap-account-repository.js';
import { PostgresChildEmailRepository } from '../repositories/postgres-child-email-repository.js';
import { PostgresIngestedEmailRepository } from '../repositories/postgres-ingested-email-repository.js';
import { PostgresRoutingRuleRepository } from '../repositories/postgres-routing-rule-repository.js';
import { PostgresDispatchLogRepository } from '../repositories/postgres-dispatch-log-repository.js';
import {
  buildCreateImapAccountInput,
  buildCreateChildEmailInput,
  buildCreateIngestedEmailInput,
  buildCreateRoutingRuleInput,
  buildCreateDispatchLogInput,
} from './test-factories.js';
import { createLogger } from '../../../shared/logger/index.js';
import { createRuleDispatchLogId } from '../../../shared/types/index.js';
import type { IngestedEmailId, RoutingRuleId } from '../../../shared/types/index.js';

describe('PostgresDispatchLogRepository', () => {
  let imapRepo: PostgresImapAccountRepository;
  let childRepo: PostgresChildEmailRepository;
  let emailRepo: PostgresIngestedEmailRepository;
  let ruleRepo: PostgresRoutingRuleRepository;
  let repo: PostgresDispatchLogRepository;
  let emailId: IngestedEmailId;
  let ruleId: RoutingRuleId;

  beforeAll(async () => {
    const { db } = await setupTestDatabase();
    const logger = createLogger({ level: 'error', service: 'test' });
    imapRepo = new PostgresImapAccountRepository(db, logger);
    childRepo = new PostgresChildEmailRepository(db, logger);
    emailRepo = new PostgresIngestedEmailRepository(db, logger);
    ruleRepo = new PostgresRoutingRuleRepository(db, logger);
    repo = new PostgresDispatchLogRepository(db, logger);
  }, 60_000);

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await cleanDatabase();

    const account = await imapRepo.create(buildCreateImapAccountInput());
    const child = await childRepo.create(buildCreateChildEmailInput(account.id));
    const email = await emailRepo.create(
      buildCreateIngestedEmailInput(account.id, child.id),
    );
    const rule = await ruleRepo.create(buildCreateRoutingRuleInput());

    emailId = email.id;
    ruleId = rule.id;
  });

  it('should create and retrieve a dispatch log', async () => {
    const input = buildCreateDispatchLogInput(emailId, ruleId);
    const created = await repo.create(input);

    expect(created.id).toBeDefined();
    expect(created.ingestedEmailId).toBe(emailId);
    expect(created.routingRuleId).toBe(ruleId);
    expect(created.status).toBe('SUCCESS');
    expect(created.httpStatusCode).toBe(200);
    expect(created.latencyMs).toBe(150);
    expect(created.responseSummary).toBe('OK');
    expect(created.attemptNumber).toBe(1);
    expect(created.dispatchedAt).toBeInstanceOf(Date);

    const found = await repo.findById(created.id);
    expect(found).not.toBeNull();
    expect(found!.status).toBe('SUCCESS');
  });

  it('should return null for non-existent ID', async () => {
    const found = await repo.findById(
      createRuleDispatchLogId('00000000-0000-0000-0000-000000000000'),
    );
    expect(found).toBeNull();
  });

  it('should find logs by email ID', async () => {
    await repo.create(buildCreateDispatchLogInput(emailId, ruleId, { attemptNumber: 1 }));
    await repo.create(
      buildCreateDispatchLogInput(emailId, ruleId, {
        attemptNumber: 2,
        status: 'FAILED',
        errorMessage: 'Timeout',
      }),
    );

    const logs = await repo.findByEmailId(emailId);
    expect(logs).toHaveLength(2);
  });

  it('should find logs by rule ID', async () => {
    await repo.create(buildCreateDispatchLogInput(emailId, ruleId));

    const logs = await repo.findByRuleId(ruleId);
    expect(logs).toHaveLength(1);
    expect(logs[0]!.routingRuleId).toBe(ruleId);
  });

  it('should create log with FAILED status', async () => {
    const created = await repo.create(
      buildCreateDispatchLogInput(emailId, ruleId, {
        status: 'FAILED',
        httpStatusCode: 500,
        errorMessage: 'Internal Server Error',
        responseSummary: null,
      }),
    );

    expect(created.status).toBe('FAILED');
    expect(created.httpStatusCode).toBe(500);
    expect(created.errorMessage).toBe('Internal Server Error');
  });

  it('should create log with DEAD_LETTERED status', async () => {
    const created = await repo.create(
      buildCreateDispatchLogInput(emailId, ruleId, {
        status: 'DEAD_LETTERED',
        attemptNumber: 3,
        errorMessage: 'Max retries exceeded',
      }),
    );

    expect(created.status).toBe('DEAD_LETTERED');
    expect(created.attemptNumber).toBe(3);
  });

  it('should create log with nullable fields as null', async () => {
    const created = await repo.create({
      ingestedEmailId: emailId,
      routingRuleId: ruleId,
      status: 'RETRYING',
      attemptNumber: 1,
    });

    expect(created.httpStatusCode).toBeNull();
    expect(created.latencyMs).toBeNull();
    expect(created.responseSummary).toBeNull();
    expect(created.errorMessage).toBeNull();
  });
});
