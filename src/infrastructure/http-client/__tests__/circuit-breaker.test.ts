import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { InMemoryCircuitBreaker, InMemoryCircuitBreakerRegistry } from '../circuit-breaker.js';
import { CircuitState } from '../../../application/ports/circuit-breaker.js';

describe('InMemoryCircuitBreaker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts in CLOSED state', () => {
    const breaker = new InMemoryCircuitBreaker({ failureThreshold: 3, resetTimeoutMs: 1000 });
    expect(breaker.state).toBe(CircuitState.CLOSED);
    expect(breaker.isAvailable()).toBe(true);
  });

  it('stays CLOSED below failure threshold', () => {
    const breaker = new InMemoryCircuitBreaker({ failureThreshold: 3, resetTimeoutMs: 1000 });
    breaker.recordFailure();
    breaker.recordFailure();
    expect(breaker.state).toBe(CircuitState.CLOSED);
    expect(breaker.isAvailable()).toBe(true);
  });

  it('transitions to OPEN at failure threshold', () => {
    const breaker = new InMemoryCircuitBreaker({ failureThreshold: 3, resetTimeoutMs: 1000 });
    breaker.recordFailure();
    breaker.recordFailure();
    breaker.recordFailure();
    expect(breaker.state).toBe(CircuitState.OPEN);
    expect(breaker.isAvailable()).toBe(false);
  });

  it('transitions from OPEN to HALF_OPEN after reset timeout', () => {
    const breaker = new InMemoryCircuitBreaker({ failureThreshold: 2, resetTimeoutMs: 5000 });
    breaker.recordFailure();
    breaker.recordFailure();
    expect(breaker.state).toBe(CircuitState.OPEN);

    vi.advanceTimersByTime(5000);
    expect(breaker.state).toBe(CircuitState.HALF_OPEN);
    expect(breaker.isAvailable()).toBe(true);
  });

  it('transitions from HALF_OPEN to CLOSED on success', () => {
    const breaker = new InMemoryCircuitBreaker({ failureThreshold: 2, resetTimeoutMs: 1000 });
    breaker.recordFailure();
    breaker.recordFailure();
    vi.advanceTimersByTime(1000);
    expect(breaker.state).toBe(CircuitState.HALF_OPEN);

    breaker.recordSuccess();
    expect(breaker.state).toBe(CircuitState.CLOSED);
  });

  it('transitions from HALF_OPEN back to OPEN on failure', () => {
    const breaker = new InMemoryCircuitBreaker({ failureThreshold: 1, resetTimeoutMs: 1000 });
    breaker.recordFailure();
    expect(breaker.state).toBe(CircuitState.OPEN);

    vi.advanceTimersByTime(1000);
    expect(breaker.state).toBe(CircuitState.HALF_OPEN);

    breaker.recordFailure();
    expect(breaker.state).toBe(CircuitState.OPEN);
  });

  it('resets failure count on success', () => {
    const breaker = new InMemoryCircuitBreaker({ failureThreshold: 3, resetTimeoutMs: 1000 });
    breaker.recordFailure();
    breaker.recordFailure();
    breaker.recordSuccess();
    breaker.recordFailure();
    expect(breaker.state).toBe(CircuitState.CLOSED);
  });

  it('stays OPEN before reset timeout', () => {
    const breaker = new InMemoryCircuitBreaker({ failureThreshold: 2, resetTimeoutMs: 5000 });
    breaker.recordFailure();
    breaker.recordFailure();

    vi.advanceTimersByTime(4999);
    expect(breaker.state).toBe(CircuitState.OPEN);
    expect(breaker.isAvailable()).toBe(false);
  });
});

describe('InMemoryCircuitBreakerRegistry', () => {
  it('returns the same breaker for the same key', () => {
    const registry = new InMemoryCircuitBreakerRegistry();
    const a = registry.getBreaker('host-a');
    const b = registry.getBreaker('host-a');
    expect(a).toBe(b);
  });

  it('returns different breakers for different keys', () => {
    const registry = new InMemoryCircuitBreakerRegistry();
    const a = registry.getBreaker('host-a');
    const b = registry.getBreaker('host-b');
    expect(a).not.toBe(b);
  });
});
