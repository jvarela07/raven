import type { FastifyInstance, FastifyPluginOptions } from 'fastify';
import type { ServerDependencies } from '../server.js';
import { validate } from '../middleware/validate.js';
import { uuidParamSchema } from '../schemas/common.js';
import { createImapAccountSchema, updateImapAccountSchema } from '../schemas/imap-accounts.js';
import { toJsonSchema } from '../schemas/openapi-helpers.js';
import { toImapAccountDto } from '../dtos/transforms.js';
import { createImapAccountId, createCorrelationId } from '../../shared/types/index.js';
import { ImapAccountNotFoundError, ValidationError } from '../../shared/errors/index.js';
import type { ImapConnectionConfig } from '../../domain/value-objects/index.js';

function enforceTlsCheck(
  config: { security: { enforceTls: boolean } },
  tls: boolean | undefined,
): void {
  if (config.security.enforceTls && tls === false) {
    throw new ValidationError('TLS is required for IMAP connections', [
      { field: 'connectionConfig.tls', message: 'TLS must be enabled' },
    ]);
  }
}

export function imapAccountRoutes(
  app: FastifyInstance,
  opts: FastifyPluginOptions & { deps: ServerDependencies },
): void {
  const { deps } = opts;

  // POST /api/imap-accounts
  app.post('/', {
    schema: { tags: ['IMAP Accounts'], description: 'Create IMAP account', body: toJsonSchema(createImapAccountSchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [validate({ body: createImapAccountSchema })],
  }, async (request, reply) => {
    const body = request.body as { name: string; connectionConfig: { password: string; host: string; port: number; tls: boolean; username: string; pollingStrategy: 'INTERVAL' | 'IDLE'; pollingIntervalMs: number; fetchStrategy: 'UNSEEN' | 'ALL' } };

    enforceTlsCheck(deps.config, body.connectionConfig.tls);

    const encryptedPassword = deps.encryptionService.encrypt(body.connectionConfig.password);

    const connectionConfig: ImapConnectionConfig = {
      host: body.connectionConfig.host,
      port: body.connectionConfig.port,
      tls: body.connectionConfig.tls,
      username: body.connectionConfig.username,
      encryptedPassword,
      pollingStrategy: body.connectionConfig.pollingStrategy,
      pollingIntervalMs: body.connectionConfig.pollingIntervalMs,
      fetchStrategy: body.connectionConfig.fetchStrategy,
    };

    const account = await deps.imapAccountRepository.create({
      name: body.name,
      connectionConfig,
    });

    return reply.status(201).send({ data: toImapAccountDto(account) });
  });

  // GET /api/imap-accounts
  app.get('/', {
    schema: { tags: ['IMAP Accounts'], description: 'List IMAP accounts' },
  }, async (_request, reply) => {
    const accounts = await deps.imapAccountRepository.findAll();
    return reply.send({ data: accounts.map(toImapAccountDto) });
  });

  // GET /api/imap-accounts/:id
  app.get('/:id', {
    schema: { tags: ['IMAP Accounts'], description: 'Get IMAP account by ID', params: toJsonSchema(uuidParamSchema) },
    preHandler: [validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const account = await deps.imapAccountRepository.findById(createImapAccountId(id));

    if (!account) {
      throw new ImapAccountNotFoundError(id);
    }

    return reply.send({ data: toImapAccountDto(account) });
  });

  // PUT /api/imap-accounts/:id
  app.put('/:id', {
    schema: { tags: ['IMAP Accounts'], description: 'Update IMAP account', params: toJsonSchema(uuidParamSchema), body: toJsonSchema(updateImapAccountSchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [validate({ params: uuidParamSchema, body: updateImapAccountSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as { name?: string; connectionConfig?: Record<string, unknown>; isActive?: boolean };

    if (body.connectionConfig && 'tls' in body.connectionConfig) {
      enforceTlsCheck(deps.config, body.connectionConfig['tls'] as boolean | undefined);
    }

    const updateInput: Record<string, unknown> = {};
    if (body.name !== undefined) updateInput['name'] = body.name;
    if (body.isActive !== undefined) updateInput['isActive'] = body.isActive;

    if (body.connectionConfig) {
      const configUpdate: Record<string, unknown> = { ...body.connectionConfig };
      if (typeof configUpdate['password'] === 'string') {
        configUpdate['encryptedPassword'] = deps.encryptionService.encrypt(configUpdate['password']);
        delete configUpdate['password'];
      }
      updateInput['connectionConfig'] = configUpdate;
    }

    const account = await deps.imapAccountRepository.update(
      createImapAccountId(id),
      updateInput as Parameters<typeof deps.imapAccountRepository.update>[1],
    );

    return reply.send({ data: toImapAccountDto(account) });
  });

  // DELETE /api/imap-accounts/:id
  app.delete('/:id', {
    schema: { tags: ['IMAP Accounts'], description: 'Delete IMAP account', params: toJsonSchema(uuidParamSchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const accountId = createImapAccountId(id);

    if (deps.connectionManager.isPolling(accountId)) {
      deps.connectionManager.stopPolling(accountId);
    }

    await deps.imapAccountRepository.delete(accountId);
    return reply.status(204).send();
  });

  // POST /api/imap-accounts/:id/test
  app.post('/:id/test', {
    schema: { tags: ['IMAP Accounts'], description: 'Test IMAP connection', params: toJsonSchema(uuidParamSchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const account = await deps.imapAccountRepository.findById(createImapAccountId(id));

    if (!account) {
      throw new ImapAccountNotFoundError(id);
    }

    const decryptedPassword = deps.encryptionService.decrypt(account.connectionConfig.encryptedPassword);
    const client = deps.imapClientFactory.create();
    const result = await client.testConnection(account.connectionConfig, decryptedPassword);

    if (result.ok) {
      return reply.send({ data: { success: true } });
    }

    return reply.send({ data: { success: false, error: result.error.message } });
  });

  // POST /api/imap-accounts/:id/poll
  app.post('/:id/poll', {
    schema: { tags: ['IMAP Accounts'], description: 'Trigger manual poll', params: toJsonSchema(uuidParamSchema) },
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    preHandler: [validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const accountId = createImapAccountId(id);

    const account = await deps.imapAccountRepository.findById(accountId);
    if (!account) {
      throw new ImapAccountNotFoundError(id);
    }

    const correlationId = createCorrelationId(request.correlationId);
    const result = await deps.emailIngestionService.ingestFromAccount(accountId, correlationId);

    if (result.ok) {
      return reply.send({ data: result.value });
    }

    return reply.status(502).send({
      error: {
        code: result.error.code,
        message: result.error.message,
      },
    });
  });
}
