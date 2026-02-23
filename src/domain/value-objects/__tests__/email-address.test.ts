import { describe, it, expect } from 'vitest';
import { EmailAddress } from '../email-address.js';
import { ValidationError } from '../../../shared/errors/index.js';

describe('EmailAddress', () => {
  it('should create a valid email address', () => {
    const email = EmailAddress.create('User@Example.COM');
    expect(email.value).toBe('user@example.com');
  });

  it('should trim whitespace', () => {
    const email = EmailAddress.create('  user@example.com  ');
    expect(email.value).toBe('user@example.com');
  });

  it('should extract domain', () => {
    const email = EmailAddress.create('user@example.com');
    expect(email.domain).toBe('example.com');
  });

  it('should extract local part', () => {
    const email = EmailAddress.create('user@example.com');
    expect(email.localPart).toBe('user');
  });

  it('should throw ValidationError for invalid email', () => {
    expect(() => EmailAddress.create('not-an-email')).toThrow(ValidationError);
  });

  it('should throw ValidationError for empty string', () => {
    expect(() => EmailAddress.create('')).toThrow(ValidationError);
  });

  it('should compare equality correctly', () => {
    const a = EmailAddress.create('user@example.com');
    const b = EmailAddress.create('USER@EXAMPLE.COM');
    expect(a.equals(b)).toBe(true);
  });

  it('should detect inequality', () => {
    const a = EmailAddress.create('user@example.com');
    const b = EmailAddress.create('other@example.com');
    expect(a.equals(b)).toBe(false);
  });
});
