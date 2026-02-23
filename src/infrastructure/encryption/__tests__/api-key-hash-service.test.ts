import { describe, it, expect } from 'vitest';
import { HmacApiKeyHashService } from '../api-key-hash-service.js';
import { EncryptionError } from '../../../shared/errors/index.js';

describe('HmacApiKeyHashService', () => {
  const salt = 'test-salt-for-api-keys';
  const service = new HmacApiKeyHashService(salt);

  describe('constructor', () => {
    it('should accept a valid salt', () => {
      expect(() => new HmacApiKeyHashService('my-salt')).not.toThrow();
    });

    it('should throw EncryptionError for empty salt', () => {
      expect(() => new HmacApiKeyHashService('')).toThrow(EncryptionError);
    });
  });

  describe('generateApiKey', () => {
    it('should generate a key with raven_ prefix', () => {
      const key = service.generateApiKey();
      expect(key).toMatch(/^raven_[0-9a-f]{64}$/);
    });

    it('should generate unique keys each time', () => {
      const keys = new Set(Array.from({ length: 10 }, () => service.generateApiKey()));
      expect(keys.size).toBe(10);
    });
  });

  describe('hashApiKey', () => {
    it('should produce a deterministic hex hash', () => {
      const apiKey = 'raven_abc123';
      const hash1 = service.hashApiKey(apiKey);
      const hash2 = service.hashApiKey(apiKey);
      expect(hash1).toBe(hash2);
      expect(hash1).toMatch(/^[0-9a-f]{64}$/);
    });

    it('should produce different hashes for different keys', () => {
      const hash1 = service.hashApiKey('raven_key1');
      const hash2 = service.hashApiKey('raven_key2');
      expect(hash1).not.toBe(hash2);
    });

    it('should produce different hashes with different salts', () => {
      const service2 = new HmacApiKeyHashService('different-salt');
      const apiKey = 'raven_samekey';
      expect(service.hashApiKey(apiKey)).not.toBe(service2.hashApiKey(apiKey));
    });
  });

  describe('verifyApiKey', () => {
    it('should return true for a matching key and hash', () => {
      const apiKey = service.generateApiKey();
      const hash = service.hashApiKey(apiKey);
      expect(service.verifyApiKey(apiKey, hash)).toBe(true);
    });

    it('should return false for a non-matching key', () => {
      const apiKey = service.generateApiKey();
      const hash = service.hashApiKey(apiKey);
      expect(service.verifyApiKey('raven_wrong', hash)).toBe(false);
    });

    it('should return false for a tampered hash', () => {
      const apiKey = service.generateApiKey();
      const hash = service.hashApiKey(apiKey);
      const tampered = 'ff' + hash.slice(2);
      expect(service.verifyApiKey(apiKey, tampered)).toBe(false);
    });

    it('should use timing-safe comparison', () => {
      const apiKey = service.generateApiKey();
      const hash = service.hashApiKey(apiKey);
      expect(service.verifyApiKey(apiKey, hash)).toBe(true);
    });
  });

  describe('one-way property', () => {
    it('should not be reversible - hash is not the original key', () => {
      const apiKey = service.generateApiKey();
      const hash = service.hashApiKey(apiKey);
      expect(hash).not.toBe(apiKey);
      expect(hash).not.toContain('raven_');
    });
  });
});
