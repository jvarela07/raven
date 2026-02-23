import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getTestDb } from './setup.js';
import { PostgresImapAccountRepository } from '../repositories/postgres-imap-account-repository.js';
import { buildCreateImapAccountInput } from './test-factories.js';
import { createLogger } from '../../../shared/logger/index.js';
import { createImapAccountId } from '../../../shared/types/index.js';
import { ImapAccountNotFoundError } from '../../../shared/errors/index.js';

describe('PostgresImapAccountRepository', () => {
  let repo: PostgresImapAccountRepository;

  beforeAll(async () => {
    const { db } = await setupTestDatabase();
    const logger = createLogger({ level: 'error', service: 'test' });
    repo = new PostgresImapAccountRepository(db, logger);
  }, 60_000);

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await cleanDatabase();
  });

  it('should create and retrieve an IMAP account', async () => {
    const input = buildCreateImapAccountInput();
    const created = await repo.create(input);

    expect(created.id).toBeDefined();
    expect(created.name).toBe(input.name);
    expect(created.connectionConfig.host).toBe('imap.example.com');
    expect(created.connectionConfig.port).toBe(993);
    expect(created.connectionConfig.tls).toBe(true);
    expect(created.health.connectionState).toBe('DISCONNECTED');
    expect(created.health.consecutiveErrors).toBe(0);
    expect(created.isActive).toBe(true);

    const found = await repo.findById(created.id);
    expect(found).not.toBeNull();
    expect(found!.id).toBe(created.id);
    expect(found!.name).toBe(input.name);
  });

  it('should return null for non-existent ID', async () => {
    const found = await repo.findById(createImapAccountId('00000000-0000-0000-0000-000000000000'));
    expect(found).toBeNull();
  });

  it('should find all accounts', async () => {
    await repo.create(buildCreateImapAccountInput());
    await repo.create(buildCreateImapAccountInput());

    const all = await repo.findAll();
    expect(all).toHaveLength(2);
  });

  it('should find only active accounts', async () => {
    const active = await repo.create(buildCreateImapAccountInput());
    await repo.create(buildCreateImapAccountInput());
    await repo.update(active.id, { isActive: false });

    const activeAccounts = await repo.findAllActive();
    expect(activeAccounts).toHaveLength(1);
  });

  it('should update name only', async () => {
    const created = await repo.create(buildCreateImapAccountInput());
    const updated = await repo.update(created.id, { name: 'Updated Name' });

    expect(updated.name).toBe('Updated Name');
    expect(updated.connectionConfig.host).toBe('imap.example.com');
  });

  it('should update partial connectionConfig', async () => {
    const created = await repo.create(buildCreateImapAccountInput());
    const updated = await repo.update(created.id, {
      connectionConfig: { host: 'new-host.example.com', port: 143 },
    });

    expect(updated.connectionConfig.host).toBe('new-host.example.com');
    expect(updated.connectionConfig.port).toBe(143);
    expect(updated.connectionConfig.tls).toBe(true);
  });

  it('should throw ImapAccountNotFoundError when updating non-existent account', async () => {
    const fakeId = createImapAccountId('00000000-0000-0000-0000-000000000000');
    await expect(repo.update(fakeId, { name: 'Nope' })).rejects.toThrow(
      ImapAccountNotFoundError,
    );
  });

  it('should update health fields', async () => {
    const created = await repo.create(buildCreateImapAccountInput());
    const now = new Date();

    await repo.updateHealth(created.id, {
      connectionState: 'CONNECTED',
      lastSuccessfulPoll: now,
      consecutiveErrors: 0,
      lastError: null,
    });

    const found = await repo.findById(created.id);
    expect(found!.health.connectionState).toBe('CONNECTED');
    expect(found!.health.lastSuccessfulPoll).toEqual(now);
    expect(found!.health.consecutiveErrors).toBe(0);
  });

  it('should update health to ERROR state', async () => {
    const created = await repo.create(buildCreateImapAccountInput());

    await repo.updateHealth(created.id, {
      connectionState: 'ERROR',
      lastSuccessfulPoll: null,
      consecutiveErrors: 5,
      lastError: 'Connection timed out',
    });

    const found = await repo.findById(created.id);
    expect(found!.health.connectionState).toBe('ERROR');
    expect(found!.health.consecutiveErrors).toBe(5);
    expect(found!.health.lastError).toBe('Connection timed out');
  });

  it('should delete an account', async () => {
    const created = await repo.create(buildCreateImapAccountInput());
    await repo.delete(created.id);

    const found = await repo.findById(created.id);
    expect(found).toBeNull();
  });
});
