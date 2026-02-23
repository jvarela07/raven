import { describe, it, expect } from 'vitest';
import { validateRegexSafety } from '../regex-validator.js';

describe('validateRegexSafety', () => {
  it('should accept a valid simple regex', () => {
    const result = validateRegexSafety('^hello.*world$');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toBeInstanceOf(RegExp);
      expect(result.value.test('hello beautiful world')).toBe(true);
    }
  });

  it('should accept a valid character class regex', () => {
    const result = validateRegexSafety('[a-z0-9]+@[a-z]+\\.[a-z]{2,}');
    expect(result.ok).toBe(true);
  });

  it('should reject patterns exceeding max length', () => {
    const longPattern = 'a'.repeat(1001);
    const result = validateRegexSafety(longPattern);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toContain('maximum length');
    }
  });

  it('should reject nested quantifiers (a+)+', () => {
    const result = validateRegexSafety('(a+)+');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toContain('nested quantifiers');
    }
  });

  it('should reject nested quantifiers (a*)*', () => {
    const result = validateRegexSafety('(a*)*');
    expect(result.ok).toBe(false);
  });

  it('should reject nested quantifiers (a{2,})+', () => {
    const result = validateRegexSafety('(a{2,})+');
    expect(result.ok).toBe(false);
  });

  it('should reject invalid regex syntax', () => {
    const result = validateRegexSafety('[invalid');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toContain('Invalid regex');
    }
  });

  it('should accept a pattern at exactly max length', () => {
    const pattern = 'a'.repeat(1000);
    const result = validateRegexSafety(pattern);
    expect(result.ok).toBe(true);
  });

  it('should accept alternation patterns', () => {
    const result = validateRegexSafety('(foo|bar|baz)+');
    expect(result.ok).toBe(true);
  });
});
