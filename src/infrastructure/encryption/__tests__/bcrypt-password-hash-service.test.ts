import { describe, it, expect } from 'vitest';
import { BcryptPasswordHashService } from '../../encryption/bcrypt-password-hash-service.js';

describe('BcryptPasswordHashService', () => {
  const service = new BcryptPasswordHashService();

  it('should produce a valid bcrypt hash string', async () => {
    const hash = await service.hash('my-secret-password');
    // bcrypt hashes start with $2a$ or $2b$ and include the cost factor
    expect(hash).toMatch(/^\$2[ab]\$12\$.{53}$/);
  });

  it('should return true when verifying the correct password', async () => {
    const password = 'correct-password';
    const hash = await service.hash(password);
    const result = await service.verify(password, hash);
    expect(result).toBe(true);
  });

  it('should return false when verifying an incorrect password', async () => {
    const hash = await service.hash('original-password');
    const result = await service.verify('wrong-password', hash);
    expect(result).toBe(false);
  });

  it('should produce different hashes for the same password due to random salt', async () => {
    const password = 'same-password';
    const hash1 = await service.hash(password);
    const hash2 = await service.hash(password);
    expect(hash1).not.toBe(hash2);
  });
});
