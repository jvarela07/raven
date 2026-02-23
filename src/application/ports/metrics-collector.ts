export interface MetricsCollector {
  // Counters
  incrementEmailsIngested(imapAccountId: string): void;
  incrementRuleMatch(ruleId: string): void;
  incrementDispatchSuccess(ruleId: string): void;
  incrementDispatchFailure(ruleId: string): void;
  incrementDispatchDeadLettered(ruleId: string): void;

  // Histograms
  observeImapPollDuration(imapAccountId: string, durationMs: number): void;
  observeApiRequestLatency(route: string, method: string, statusCode: number, durationMs: number): void;

  // Gauges
  setActiveImapConnections(count: number): void;

  // Circuit breaker
  incrementCircuitBreakerTrip(hostname: string): void;

  // Serialization for /metrics endpoint
  getMetricsContentType(): string;
  getMetrics(): Promise<string>;
}
