import { describe, it, expect, vi } from 'vitest';
import { ImapflowClient } from '../imapflow-client.js';
import { ImapflowClientFactory } from '../imapflow-client-factory.js';
import { ImapConnectionError } from '../../../shared/errors/index.js';
import type { Logger } from '../../../shared/logger/index.js';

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

describe('ImapflowClient', () => {
  const logger = createMockLogger();

  describe('when not connected', () => {
    it('should throw ImapConnectionError when fetchUnseenMessages is called', async () => {
      const client = new ImapflowClient(logger);
      await expect(client.fetchUnseenMessages()).rejects.toThrow(ImapConnectionError);
    });

    it('should throw ImapConnectionError when fetchAllMessages is called', async () => {
      const client = new ImapflowClient(logger);
      await expect(client.fetchAllMessages()).rejects.toThrow(ImapConnectionError);
    });

    it('should throw ImapConnectionError when deleteMessage is called', async () => {
      const client = new ImapflowClient(logger);
      await expect(client.deleteMessage(1)).rejects.toThrow(ImapConnectionError);
    });

    it('should not throw when disconnect is called while not connected', async () => {
      const client = new ImapflowClient(logger);
      await expect(client.disconnect()).resolves.toBeUndefined();
    });
  });

  describe('constructor', () => {
    it('should create a child logger', () => {
      new ImapflowClient(logger);
      expect(logger.child).toHaveBeenCalledWith({ service: 'ImapflowClient' });
    });
  });
});

describe('ImapflowClientFactory', () => {
  it('should create a new ImapflowClient instance', () => {
    const logger = createMockLogger();
    const factory = new ImapflowClientFactory(logger);
    const client = factory.create();
    expect(client).toBeInstanceOf(ImapflowClient);
  });

  it('should create distinct instances on each call', () => {
    const logger = createMockLogger();
    const factory = new ImapflowClientFactory(logger);
    const client1 = factory.create();
    const client2 = factory.create();
    expect(client1).not.toBe(client2);
  });
});
