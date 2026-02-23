import { randomBytes } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { AesEncryptionService } from '../aes-encryption-service.js';
import { EncryptionError } from '../../../shared/errors/index.js';

function validHexKey(): string {
  return randomBytes(32).toString('hex');
}

describe('AesEncryptionService', () => {
  describe('constructor', () => {
    it('should accept a valid 64 hex character key', () => {
      expect(() => new AesEncryptionService(validHexKey())).not.toThrow();
    });

    it('should throw EncryptionError for key shorter than 32 bytes', () => {
      const shortKey = randomBytes(16).toString('hex');
      expect(() => new AesEncryptionService(shortKey)).toThrow(EncryptionError);
    });

    it('should throw EncryptionError for key longer than 32 bytes', () => {
      const longKey = randomBytes(48).toString('hex');
      expect(() => new AesEncryptionService(longKey)).toThrow(EncryptionError);
    });

    it('should throw EncryptionError for non-hex key', () => {
      const invalidKey = 'zz'.repeat(32);
      expect(() => new AesEncryptionService(invalidKey)).toThrow(EncryptionError);
    });
  });

  describe('encrypt/decrypt round-trip', () => {
    const service = new AesEncryptionService(validHexKey());

    it('should round-trip a simple string', () => {
      const plaintext = 'my-secret-password';
      const ciphertext = service.encrypt(plaintext);
      expect(service.decrypt(ciphertext)).toBe(plaintext);
    });

    it('should round-trip an empty string', () => {
      const plaintext = '';
      const ciphertext = service.encrypt(plaintext);
      expect(service.decrypt(ciphertext)).toBe(plaintext);
    });

    it('should round-trip unicode characters', () => {
      const plaintext = 'p@$$w0rd!🔐 über-secret';
      const ciphertext = service.encrypt(plaintext);
      expect(service.decrypt(ciphertext)).toBe(plaintext);
    });

    it('should round-trip a long string', () => {
      const plaintext = 'a'.repeat(10000);
      const ciphertext = service.encrypt(plaintext);
      expect(service.decrypt(ciphertext)).toBe(plaintext);
    });

    it('should produce different ciphertexts for the same plaintext (random IV)', () => {
      const plaintext = 'same-plaintext';
      const c1 = service.encrypt(plaintext);
      const c2 = service.encrypt(plaintext);
      expect(c1).not.toBe(c2);
    });

    it('should produce ciphertext in iv:authTag:encrypted format', () => {
      const ciphertext = service.encrypt('test');
      const parts = ciphertext.split(':');
      expect(parts).toHaveLength(3);
    });
  });

  describe('decrypt error handling', () => {
    const key = validHexKey();
    const service = new AesEncryptionService(key);

    it('should throw EncryptionError for malformed ciphertext (missing parts)', () => {
      expect(() => service.decrypt('invalid')).toThrow(EncryptionError);
      expect(() => service.decrypt('a:b')).toThrow(EncryptionError);
      expect(() => service.decrypt('a:b:c:d')).toThrow(EncryptionError);
    });

    it('should throw EncryptionError for invalid IV length', () => {
      const shortIv = Buffer.from('short').toString('base64');
      const fakeTag = randomBytes(16).toString('base64');
      const fakeData = randomBytes(10).toString('base64');
      expect(() => service.decrypt(`${shortIv}:${fakeTag}:${fakeData}`)).toThrow(EncryptionError);
    });

    it('should throw EncryptionError for invalid auth tag length', () => {
      const iv = randomBytes(12).toString('base64');
      const shortTag = Buffer.from('short').toString('base64');
      const fakeData = randomBytes(10).toString('base64');
      expect(() => service.decrypt(`${iv}:${shortTag}:${fakeData}`)).toThrow(EncryptionError);
    });

    it('should throw EncryptionError when ciphertext is tampered with', () => {
      const ciphertext = service.encrypt('secret');
      const parts = ciphertext.split(':');
      const tampered = Buffer.from(parts[2]!, 'base64');
      tampered[0] = (tampered[0]! ^ 0xff) as number;
      const tamperedCiphertext = `${parts[0]}:${parts[1]}:${tampered.toString('base64')}`;
      expect(() => service.decrypt(tamperedCiphertext)).toThrow(EncryptionError);
    });

    it('should throw EncryptionError when auth tag is tampered with', () => {
      const ciphertext = service.encrypt('secret');
      const parts = ciphertext.split(':');
      const tampered = Buffer.from(parts[1]!, 'base64');
      tampered[0] = (tampered[0]! ^ 0xff) as number;
      const tamperedCiphertext = `${parts[0]}:${tampered.toString('base64')}:${parts[2]}`;
      expect(() => service.decrypt(tamperedCiphertext)).toThrow(EncryptionError);
    });

    it('should throw EncryptionError when decrypting with a different key', () => {
      const otherService = new AesEncryptionService(validHexKey());
      const ciphertext = service.encrypt('secret');
      expect(() => otherService.decrypt(ciphertext)).toThrow(EncryptionError);
    });
  });
});
