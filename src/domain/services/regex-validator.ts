import { success, failure } from '../../shared/result/index.js';
import type { Result } from '../../shared/result/index.js';
import { ValidationError } from '../../shared/errors/index.js';

const MAX_PATTERN_LENGTH = 1000;

// Detects nested quantifiers that can cause catastrophic backtracking (ReDoS)
// Examples: (a+)+, (a*)+, (a{2,})+, (a+)*
const NESTED_QUANTIFIER_PATTERN = /([+*?}]\s*\)[\s)]*[+*?{])/;

export function validateRegexSafety(pattern: string): Result<RegExp, ValidationError> {
  if (pattern.length > MAX_PATTERN_LENGTH) {
    return failure(
      new ValidationError(`Regex pattern exceeds maximum length of ${MAX_PATTERN_LENGTH} characters`),
    );
  }

  if (NESTED_QUANTIFIER_PATTERN.test(pattern)) {
    return failure(
      new ValidationError('Regex pattern contains nested quantifiers which may cause catastrophic backtracking'),
    );
  }

  try {
    const regex = new RegExp(pattern, 'i');
    return success(regex);
  } catch {
    return failure(new ValidationError(`Invalid regex pattern: ${pattern}`));
  }
}
