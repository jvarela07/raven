import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getTestDb } from './setup.js';
import { PostgresImapAccountRepository } from '../repositories/postgres-imap-account-repository.js';
import { PostgresChildEmailRepository } from '../repositories/postgres-child-email-repository.js';
import { buildCreateImapAccountInput, buildCreateChildEmailInput } from './test-factories.js';
import { createLogger } from '../../../shared/logger/index.js';
import { createChildEmailId } from '../../../shared/types/index.js';
import { EmailAddress } from '../../../domain/value-objects/index.js';
import type { ImapAccountId } from '../../../shared/types/index.js';

describe('PostgresChildEmailRepository', () => {
  let imapRepo: PostgresImapAccountRepository;
  let repo: PostgresChildEmailRepository;
  let accountId: ImapAccountId;

  beforeAll(async () => {
    const { db } = await setupTestDatabase();
    const logger = createLogger({ level: 'error', service: 'test' });
    imapRepo = new PostgresImapAccountRepository(db, logger);
    repo = new PostgresChildEmailRepository(db, logger);
  }, 60_000);

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await cleanDatabase();
    const account = await imapRepo.create(buildCreateImapAccountInput());
    accountId = account.id;
  });

  it('should create and retrieve a child email', async () => {
    const input = buildCreateChildEmailInput(accountId, {
      displayName: 'Test Child',
      notes: 'Some notes',
    });
    const created = await repo.create(input);

    expect(created.id).toBeDefined();
    expect(created.address.value).toBe(input.address.value);
    expect(created.displayName).toBe('Test Child');
    expect(created.notes).toBe('Some notes');
    expect(created.imapAccountId).toBe(accountId);
    expect(created.isActive).toBe(true);

    const found = await repo.findById(created.id);
    expect(found).not.toBeNull();
    expect(found!.address.value).toBe(created.address.value);
  });

  it('should return null for non-existent ID', async () => {
    const found = await repo.findById(createChildEmailId('00000000-0000-0000-0000-000000000000'));
    expect(found).toBeNull();
  });

  it('should find by email address', async () => {
    const address = EmailAddress.create('findme@example.com');
    await repo.create(buildCreateChildEmailInput(accountId, { address }));

    const found = await repo.findByAddress(address);
    expect(found).not.toBeNull();
    expect(found!.address.value).toBe('findme@example.com');
  });

  it('should return null for non-existent address', async () => {
    const found = await repo.findByAddress(EmailAddress.create('nope@example.com'));
    expect(found).toBeNull();
  });

  it('should find by IMAP account', async () => {
    await repo.create(buildCreateChildEmailInput(accountId));
    await repo.create(buildCreateChildEmailInput(accountId));

    const results = await repo.findByImapAccount(accountId);
    expect(results).toHaveLength(2);
  });

  it('should findOrCreate - create when new', async () => {
    const address = EmailAddress.create('newchild@example.com');
    const result = await repo.findOrCreateByAddress(address, accountId);

    expect(result.address.value).toBe('newchild@example.com');
    expect(result.imapAccountId).toBe(accountId);
  });

  it('should findOrCreate - return existing when address exists', async () => {
    const address = EmailAddress.create('existing@example.com');
    const first = await repo.findOrCreateByAddress(address, accountId);
    const second = await repo.findOrCreateByAddress(address, accountId);

    expect(first.id).toBe(second.id);
  });

  it('should update displayName and notes', async () => {
    const created = await repo.create(buildCreateChildEmailInput(accountId));
    const updated = await repo.update(created.id, {
      displayName: 'New Display Name',
      notes: 'Updated notes',
    });

    expect(updated.displayName).toBe('New Display Name');
    expect(updated.notes).toBe('Updated notes');
  });

  it('should update isActive', async () => {
    const created = await repo.create(buildCreateChildEmailInput(accountId));
    const updated = await repo.update(created.id, { isActive: false });

    expect(updated.isActive).toBe(false);
  });

  it('should delete a child email', async () => {
    const created = await repo.create(buildCreateChildEmailInput(accountId));
    await repo.delete(created.id);

    const found = await repo.findById(created.id);
    expect(found).toBeNull();
  });
});
