import { describe, it, expect } from 'vitest';
import { scrubSensitiveData } from '../log-scrubber.js';

describe('scrubSensitiveData', () => {
  it('should redact password fields', () => {
    const result = scrubSensitiveData({ password: 'my-secret', username: 'user1' });
    expect(result).toEqual({ password: '[REDACTED]', username: 'user1' });
  });

  it('should redact encryptedPassword fields', () => {
    const result = scrubSensitiveData({ encryptedPassword: 'iv:tag:cipher', host: 'imap.test.com' });
    expect(result).toEqual({ encryptedPassword: '[REDACTED]', host: 'imap.test.com' });
  });

  it('should redact apiKey fields', () => {
    const result = scrubSensitiveData({ apiKey: 'raven_abc123' });
    expect(result).toEqual({ apiKey: '[REDACTED]' });
  });

  it('should redact apiKeyHash fields', () => {
    const result = scrubSensitiveData({ apiKeyHash: 'deadbeef', name: 'entity' });
    expect(result).toEqual({ apiKeyHash: '[REDACTED]', name: 'entity' });
  });

  it('should redact token fields', () => {
    const result = scrubSensitiveData({ token: 'bearer-xyz' });
    expect(result).toEqual({ token: '[REDACTED]' });
  });

  it('should redact authorization fields', () => {
    const result = scrubSensitiveData({ authorization: 'Bearer xyz' });
    expect(result).toEqual({ authorization: '[REDACTED]' });
  });

  it('should redact secret fields', () => {
    const result = scrubSensitiveData({ secret: 'shhh' });
    expect(result).toEqual({ secret: '[REDACTED]' });
  });

  it('should redact credential and credentials fields', () => {
    const result = scrubSensitiveData({ credential: 'abc', credentials: { user: 'x' } });
    expect(result).toEqual({ credential: '[REDACTED]', credentials: '[REDACTED]' });
  });

  it('should recursively scrub nested objects', () => {
    const result = scrubSensitiveData({
      account: {
        host: 'imap.test.com',
        password: 'secret123',
        config: {
          token: 'abc',
          port: 993,
        },
      },
    });
    expect(result).toEqual({
      account: {
        host: 'imap.test.com',
        password: '[REDACTED]',
        config: {
          token: '[REDACTED]',
          port: 993,
        },
      },
    });
  });

  it('should handle arrays with objects containing sensitive data', () => {
    const result = scrubSensitiveData({
      accounts: [
        { name: 'Account 1', password: 'pass1' },
        { name: 'Account 2', password: 'pass2' },
      ],
    });
    expect(result).toEqual({
      accounts: [
        { name: 'Account 1', password: '[REDACTED]' },
        { name: 'Account 2', password: '[REDACTED]' },
      ],
    });
  });

  it('should pass through non-sensitive fields unchanged', () => {
    const result = scrubSensitiveData({
      id: '123',
      name: 'Test',
      host: 'imap.example.com',
      port: 993,
      isActive: true,
    });
    expect(result).toEqual({
      id: '123',
      name: 'Test',
      host: 'imap.example.com',
      port: 993,
      isActive: true,
    });
  });

  it('should handle null and undefined values', () => {
    const result = scrubSensitiveData({ name: 'test', value: null, other: undefined });
    expect(result).toEqual({ name: 'test', value: null, other: undefined });
  });

  it('should handle empty objects', () => {
    const result = scrubSensitiveData({});
    expect(result).toEqual({});
  });
});
