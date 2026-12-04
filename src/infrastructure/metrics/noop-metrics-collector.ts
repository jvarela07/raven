import type { MetricsCollector } from '../../application/ports/metrics-collector.js';

export class NoopMetricsCollector implements MetricsCollector {
  incrementEmailsIngested(): void {}
  incrementRuleMatch(): void {}
  incrementDispatchSuccess(): void {}
  incrementDispatchFailure(): void {}
  incrementDispatchDeadLettered(): void {}
  incrementCircuitBreakerTrip(): void {}
  observeImapPollDuration(): void {}
  observeApiRequestLatency(): void {}
  setActiveImapConnections(): void {}

  getMetricsContentType(): string {
    return 'text/plain';
  }

  getMetrics(): Promise<string> {
    return Promise.resolve('');
  }
}
