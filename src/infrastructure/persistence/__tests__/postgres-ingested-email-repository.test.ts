import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { setupTestDatabase, teardownTestDatabase, cleanDatabase } from './setup.js';
import { PostgresImapAccountRepository } from '../repositories/postgres-imap-account-repository.js';
import { PostgresChildEmailRepository } from '../repositories/postgres-child-email-repository.js';
import { PostgresIngestedEmailRepository } from '../repositories/postgres-ingested-email-repository.js';
import {
  buildCreateImapAccountInput,
  buildCreateChildEmailInput,
  buildCreateIngestedEmailInput,
} from './test-factories.js';
import { createLogger } from '../../../shared/logger/index.js';
import { createIngestedEmailId } from '../../../shared/types/index.js';
import { DuplicateEmailError } from '../../../shared/errors/index.js';
import type { ImapAccountId, ChildEmailId } from '../../../shared/types/index.js';

describe('PostgresIngestedEmailRepository', () => {
  let imapRepo: PostgresImapAccountRepository;
  let childRepo: PostgresChildEmailRepository;
  let repo: PostgresIngestedEmailRepository;
  let accountId: ImapAccountId;
  let childEmailId: ChildEmailId;

  beforeAll(async () => {
    const { db } = await setupTestDatabase();
    const logger = createLogger({ level: 'error', service: 'test' });
    imapRepo = new PostgresImapAccountRepository(db, logger);
    childRepo = new PostgresChildEmailRepository(db, logger);
    repo = new PostgresIngestedEmailRepository(db, logger);
  }, 60_000);

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await cleanDatabase();
    const account = await imapRepo.create(buildCreateImapAccountInput());
    accountId = account.id;
    const child = await childRepo.create(buildCreateChildEmailInput(accountId));
    childEmailId = child.id;
  });

  it('should create and retrieve an ingested email', async () => {
    const input = buildCreateIngestedEmailInput(accountId, childEmailId);
    const created = await repo.create(input);

    expect(created.id).toBeDefined();
    expect(created.messageId).toBe(input.messageId);
    expect(created.subject).toBe('Test Email Subject');
    expect(created.sender).toBe('sender@example.com');
    expect(created.recipients).toEqual(['recipient@example.com']);
    expect(created.headers).toEqual({ 'x-test': 'true' });
    expect(created.ingestedAt).toBeInstanceOf(Date);
    expect(created.deletedFromImapAt).toBeNull();

    const found = await repo.findById(created.id);
    expect(found).not.toBeNull();
    expect(found!.messageId).toBe(created.messageId);
  });

  it('should return null for non-existent ID', async () => {
    const found = await repo.findById(
      createIngestedEmailId('00000000-0000-0000-0000-000000000000'),
    );
    expect(found).toBeNull();
  });

  it('should find by messageId', async () => {
    const input = buildCreateIngestedEmailInput(accountId, childEmailId);
    await repo.create(input);

    const found = await repo.findByMessageId(input.messageId);
    expect(found).not.toBeNull();
    expect(found!.messageId).toBe(input.messageId);
  });

  it('should return null for non-existent messageId', async () => {
    const found = await repo.findByMessageId('<nonexistent@example.com>');
    expect(found).toBeNull();
  });

  it('should throw DuplicateEmailError on duplicate messageId', async () => {
    const input = buildCreateIngestedEmailInput(accountId, childEmailId);
    await repo.create(input);

    await expect(
      repo.create(buildCreateIngestedEmailInput(accountId, childEmailId, {
        messageId: input.messageId,
      })),
    ).rejects.toThrow(DuplicateEmailError);
  });

  it('should search by childEmailId', async () => {
    await repo.create(buildCreateIngestedEmailInput(accountId, childEmailId));
    await repo.create(buildCreateIngestedEmailInput(accountId, childEmailId));

    const results = await repo.search({ childEmailId });
    expect(results).toHaveLength(2);
  });

  it('should search by date range', async () => {
    const now = new Date();
    const past = new Date(now.getTime() - 86400000);
    const future = new Date(now.getTime() + 86400000);

    await repo.create(
      buildCreateIngestedEmailInput(accountId, childEmailId, { dateReceived: now }),
    );

    const results = await repo.search({ dateFrom: past, dateTo: future });
    expect(results).toHaveLength(1);

    const noResults = await repo.search({
      dateFrom: new Date(now.getTime() + 100000),
      dateTo: future,
    });
    expect(noResults).toHaveLength(0);
  });

  it('should search by keyword in subject', async () => {
    await repo.create(
      buildCreateIngestedEmailInput(accountId, childEmailId, {
        subject: 'Important Invoice Attached',
      }),
    );
    await repo.create(
      buildCreateIngestedEmailInput(accountId, childEmailId, {
        subject: 'Regular Update',
      }),
    );

    const results = await repo.search({ keyword: 'invoice' });
    expect(results).toHaveLength(1);
    expect(results[0]!.subject).toBe('Important Invoice Attached');
  });

  it('should search by keyword in body', async () => {
    await repo.create(
      buildCreateIngestedEmailInput(accountId, childEmailId, {
        bodyText: 'Please find the quarterly report attached',
      }),
    );

    const results = await repo.search({ keyword: 'quarterly' });
    expect(results).toHaveLength(1);
  });

  it('should search with limit and offset', async () => {
    for (let i = 0; i < 5; i++) {
      await repo.create(buildCreateIngestedEmailInput(accountId, childEmailId));
    }

    const page1 = await repo.search({ limit: 2 });
    expect(page1).toHaveLength(2);

    const page2 = await repo.search({ limit: 2, offset: 2 });
    expect(page2).toHaveLength(2);

    const page3 = await repo.search({ limit: 2, offset: 4 });
    expect(page3).toHaveLength(1);
  });

  it('should return all when no criteria specified', async () => {
    await repo.create(buildCreateIngestedEmailInput(accountId, childEmailId));
    await repo.create(buildCreateIngestedEmailInput(accountId, childEmailId));

    const results = await repo.search({});
    expect(results).toHaveLength(2);
  });

  it('should mark as deleted from IMAP', async () => {
    const created = await repo.create(buildCreateIngestedEmailInput(accountId, childEmailId));
    expect(created.deletedFromImapAt).toBeNull();

    await repo.markDeletedFromImap(created.id);

    const found = await repo.findById(created.id);
    expect(found!.deletedFromImapAt).toBeInstanceOf(Date);
  });

  it('should delete an ingested email', async () => {
    const created = await repo.create(buildCreateIngestedEmailInput(accountId, childEmailId));
    await repo.delete(created.id);

    const found = await repo.findById(created.id);
    expect(found).toBeNull();
  });

  it('should count emails by child email', async () => {
    await repo.create(buildCreateIngestedEmailInput(accountId, childEmailId));
    await repo.create(buildCreateIngestedEmailInput(accountId, childEmailId));

    const result = await repo.countByChildEmail(childEmailId);
    expect(result).toBe(2);
  });

  it('should return zero count for child email with no emails', async () => {
    const result = await repo.countByChildEmail(childEmailId);
    expect(result).toBe(0);
  });
});
