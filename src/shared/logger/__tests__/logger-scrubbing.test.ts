import { describe, it, expect } from 'vitest';
import { Writable } from 'node:stream';
import pino from 'pino';
import { scrubSensitiveData } from '../log-scrubber.js';

function createCapturingLogger(): { logger: pino.Logger; getOutput: () => string[] } {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding: BufferEncoding, callback: () => void): void {
      lines.push(chunk.toString());
      callback();
    },
  });

  const logger = pino({ level: 'debug' }, stream);
  return { logger, getOutput: () => lines };
}

describe('Logger credential scrubbing integration', () => {
  it('should never output IMAP password in log lines', () => {
    const { logger, getOutput } = createCapturingLogger();
    const sensitivePassword = 'SuperSecret123!';

    const context = scrubSensitiveData({
      accountId: 'acc-123',
      host: 'imap.example.com',
      password: sensitivePassword,
      encryptedPassword: 'iv:tag:cipher-data',
    });

    logger.info(context, 'Connecting to IMAP server');

    const output = getOutput().join('');
    expect(output).not.toContain(sensitivePassword);
    expect(output).not.toContain('iv:tag:cipher-data');
    expect(output).toContain('[REDACTED]');
    expect(output).toContain('imap.example.com');
  });

  it('should never output API key in log lines', () => {
    const { logger, getOutput } = createCapturingLogger();
    const apiKey = 'raven_abc123deadbeef';

    const context = scrubSensitiveData({
      entityId: 'ent-456',
      apiKey,
      apiKeyHash: 'hashed-value-here',
    });

    logger.info(context, 'External entity authenticated');

    const output = getOutput().join('');
    expect(output).not.toContain(apiKey);
    expect(output).not.toContain('hashed-value-here');
    expect(output).toContain('[REDACTED]');
    expect(output).toContain('ent-456');
  });

  it('should never output tokens or authorization headers in log lines', () => {
    const { logger, getOutput } = createCapturingLogger();

    const context = scrubSensitiveData({
      url: 'https://api.example.com/webhook',
      authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.secret',
      token: 'refresh-token-value',
    });

    logger.info(context, 'Dispatching webhook');

    const output = getOutput().join('');
    expect(output).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(output).not.toContain('refresh-token-value');
    expect(output).toContain('[REDACTED]');
    expect(output).toContain('https://api.example.com/webhook');
  });

  it('should scrub nested connection config credentials', () => {
    const { logger, getOutput } = createCapturingLogger();

    const context = scrubSensitiveData({
      account: {
        id: 'acc-789',
        connectionConfig: {
          host: 'imap.test.com',
          port: 993,
          password: 'nested-secret',
          encryptedPassword: 'encrypted-nested-secret',
        },
      },
    });

    logger.info(context, 'Account loaded');

    const output = getOutput().join('');
    expect(output).not.toContain('nested-secret');
    expect(output).not.toContain('encrypted-nested-secret');
    expect(output).toContain('imap.test.com');
  });
});
