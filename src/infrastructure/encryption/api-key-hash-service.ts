import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { EncryptionError } from '../../shared/errors/index.js';

const API_KEY_LENGTH = 32;
const HASH_ALGORITHM = 'sha256';

export interface ApiKeyHashService {
  generateApiKey(): string;
  hashApiKey(apiKey: string): string;
  verifyApiKey(apiKey: string, hash: string): boolean;
}

export class HmacApiKeyHashService implements ApiKeyHashService {
  private readonly salt: string;

  constructor(salt: string) {
    if (!salt || salt.length === 0) {
      throw new EncryptionError('API key salt must not be empty');
    }
    this.salt = salt;
  }

  generateApiKey(): string {
    return `raven_${randomBytes(API_KEY_LENGTH).toString('hex')}`;
  }

  hashApiKey(apiKey: string): string {
    return createHmac(HASH_ALGORITHM, this.salt).update(apiKey).digest('hex');
  }

  verifyApiKey(apiKey: string, hash: string): boolean {
    const computed = this.hashApiKey(apiKey);
    const computedBuffer = Buffer.from(computed, 'hex');
    const hashBuffer = Buffer.from(hash, 'hex');

    if (computedBuffer.length !== hashBuffer.length) {
      return false;
    }

    return timingSafeEqual(computedBuffer, hashBuffer);
  }
}
