import { describe, it, expect } from 'vitest';
import { success, failure, isSuccess, isFailure } from '../result.js';

describe('Result', () => {
  it('should create a success result', () => {
    const result = success(42);
    expect(result.ok).toBe(true);
    expect(isSuccess(result)).toBe(true);
    if (isSuccess(result)) {
      expect(result.value).toBe(42);
    }
  });

  it('should create a failure result', () => {
    const error = new Error('something broke');
    const result = failure(error);
    expect(result.ok).toBe(false);
    expect(isFailure(result)).toBe(true);
    if (isFailure(result)) {
      expect(result.error.message).toBe('something broke');
    }
  });

  it('should narrow types with isSuccess', () => {
    const result = success('hello');
    if (isSuccess(result)) {
      const value: string = result.value;
      expect(value).toBe('hello');
    }
  });

  it('should narrow types with isFailure', () => {
    const error = new Error('test');
    const result = failure(error);
    if (isFailure(result)) {
      const err: Error = result.error;
      expect(err.message).toBe('test');
    }
  });
});
