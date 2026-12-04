import { ValidationError } from '../../shared/errors/index.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class EmailAddress {
  private constructor(public readonly value: string) {}

  static create(raw: string): EmailAddress {
    const normalized = raw.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalized)) {
      throw new ValidationError(`Invalid email address: "${raw}"`);
    }
    return new EmailAddress(normalized);
  }

  get domain(): string {
    return this.value.slice(this.value.indexOf('@') + 1);
  }

  get localPart(): string {
    return this.value.slice(0, this.value.indexOf('@'));
  }

  equals(other: EmailAddress): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
