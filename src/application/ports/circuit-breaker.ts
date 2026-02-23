export const CircuitState = {
  CLOSED: 'CLOSED',
  OPEN: 'OPEN',
  HALF_OPEN: 'HALF_OPEN',
} as const;

export type CircuitState = (typeof CircuitState)[keyof typeof CircuitState];

export interface CircuitBreakerOptions {
  readonly failureThreshold: number;
  readonly resetTimeoutMs: number;
}

export interface CircuitBreaker {
  readonly state: CircuitState;
  isAvailable(): boolean;
  recordSuccess(): void;
  recordFailure(): void;
}

export interface CircuitBreakerRegistry {
  getBreaker(key: string, options?: CircuitBreakerOptions): CircuitBreaker;
}
