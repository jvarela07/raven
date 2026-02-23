import {
  CircuitState,
  type CircuitBreaker,
  type CircuitBreakerOptions,
  type CircuitBreakerRegistry,
} from '../../application/ports/circuit-breaker.js';

const DEFAULT_OPTIONS: CircuitBreakerOptions = {
  failureThreshold: 5,
  resetTimeoutMs: 30_000,
};

export class InMemoryCircuitBreaker implements CircuitBreaker {
  private _state: CircuitState = CircuitState.CLOSED;
  private failureCount = 0;
  private lastFailureTime = 0;
  private readonly options: CircuitBreakerOptions;

  constructor(options: CircuitBreakerOptions = DEFAULT_OPTIONS) {
    this.options = options;
  }

  get state(): CircuitState {
    if (this._state === CircuitState.OPEN && this.isResetTimeoutElapsed()) {
      this._state = CircuitState.HALF_OPEN;
    }
    return this._state;
  }

  isAvailable(): boolean {
    const current = this.state; // triggers OPEN→HALF_OPEN transition
    return current !== CircuitState.OPEN;
  }

  recordSuccess(): void {
    this.failureCount = 0;
    this._state = CircuitState.CLOSED;
  }

  recordFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.failureCount >= this.options.failureThreshold) {
      this._state = CircuitState.OPEN;
    }
  }

  private isResetTimeoutElapsed(): boolean {
    return Date.now() - this.lastFailureTime >= this.options.resetTimeoutMs;
  }
}

export class InMemoryCircuitBreakerRegistry implements CircuitBreakerRegistry {
  private readonly breakers = new Map<string, InMemoryCircuitBreaker>();
  private readonly defaultOptions: CircuitBreakerOptions;

  constructor(defaultOptions: CircuitBreakerOptions = DEFAULT_OPTIONS) {
    this.defaultOptions = defaultOptions;
  }

  getBreaker(key: string, options?: CircuitBreakerOptions): CircuitBreaker {
    let breaker = this.breakers.get(key);
    if (!breaker) {
      breaker = new InMemoryCircuitBreaker(options ?? this.defaultOptions);
      this.breakers.set(key, breaker);
    }
    return breaker;
  }
}
