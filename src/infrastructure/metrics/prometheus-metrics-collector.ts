import {
  Registry,
  Counter,
  Histogram,
  Gauge,
  collectDefaultMetrics,
} from 'prom-client';
import type { MetricsCollector } from '../../application/ports/metrics-collector.js';

export class PrometheusMetricsCollector implements MetricsCollector {
  private readonly registry: Registry;

  private readonly emailsIngested: Counter;
  private readonly ruleMatches: Counter;
  private readonly dispatchSuccess: Counter;
  private readonly dispatchFailure: Counter;
  private readonly dispatchDeadLettered: Counter;
  private readonly imapPollDuration: Histogram;
  private readonly apiRequestDuration: Histogram;
  private readonly activeImapConnections: Gauge;
  private readonly circuitBreakerTrips: Counter;

  constructor() {
    this.registry = new Registry();

    collectDefaultMetrics({ register: this.registry });

    this.emailsIngested = new Counter({
      name: 'raven_emails_ingested_total',
      help: 'Total number of emails ingested',
      labelNames: ['imap_account_id'] as const,
      registers: [this.registry],
    });

    this.ruleMatches = new Counter({
      name: 'raven_rule_matches_total',
      help: 'Total number of routing rule matches',
      labelNames: ['rule_id'] as const,
      registers: [this.registry],
    });

    this.dispatchSuccess = new Counter({
      name: 'raven_dispatch_success_total',
      help: 'Total number of successful dispatches',
      labelNames: ['rule_id'] as const,
      registers: [this.registry],
    });

    this.dispatchFailure = new Counter({
      name: 'raven_dispatch_failure_total',
      help: 'Total number of failed dispatches',
      labelNames: ['rule_id'] as const,
      registers: [this.registry],
    });

    this.dispatchDeadLettered = new Counter({
      name: 'raven_dispatch_dead_lettered_total',
      help: 'Total number of dead-lettered dispatches',
      labelNames: ['rule_id'] as const,
      registers: [this.registry],
    });

    this.imapPollDuration = new Histogram({
      name: 'raven_imap_poll_duration_ms',
      help: 'Duration of IMAP poll cycles in milliseconds',
      labelNames: ['imap_account_id'] as const,
      buckets: [100, 500, 1000, 2500, 5000, 10_000, 30_000],
      registers: [this.registry],
    });

    this.apiRequestDuration = new Histogram({
      name: 'raven_api_request_duration_ms',
      help: 'Duration of API requests in milliseconds',
      labelNames: ['route', 'method', 'status_code'] as const,
      buckets: [5, 10, 25, 50, 100, 250, 500, 1000, 2500],
      registers: [this.registry],
    });

    this.activeImapConnections = new Gauge({
      name: 'raven_active_imap_connections',
      help: 'Number of active IMAP connections',
      registers: [this.registry],
    });

    this.circuitBreakerTrips = new Counter({
      name: 'raven_circuit_breaker_trips_total',
      help: 'Total number of circuit breaker trips',
      labelNames: ['hostname'] as const,
      registers: [this.registry],
    });
  }

  incrementEmailsIngested(imapAccountId: string): void {
    this.emailsIngested.inc({ imap_account_id: imapAccountId });
  }

  incrementRuleMatch(ruleId: string): void {
    this.ruleMatches.inc({ rule_id: ruleId });
  }

  incrementDispatchSuccess(ruleId: string): void {
    this.dispatchSuccess.inc({ rule_id: ruleId });
  }

  incrementDispatchFailure(ruleId: string): void {
    this.dispatchFailure.inc({ rule_id: ruleId });
  }

  incrementDispatchDeadLettered(ruleId: string): void {
    this.dispatchDeadLettered.inc({ rule_id: ruleId });
  }

  incrementCircuitBreakerTrip(hostname: string): void {
    this.circuitBreakerTrips.inc({ hostname });
  }

  observeImapPollDuration(imapAccountId: string, durationMs: number): void {
    this.imapPollDuration.observe({ imap_account_id: imapAccountId }, durationMs);
  }

  observeApiRequestLatency(route: string, method: string, statusCode: number, durationMs: number): void {
    this.apiRequestDuration.observe(
      { route, method, status_code: String(statusCode) },
      durationMs,
    );
  }

  setActiveImapConnections(count: number): void {
    this.activeImapConnections.set(count);
  }

  getMetricsContentType(): string {
    return this.registry.contentType;
  }

  async getMetrics(): Promise<string> {
    return this.registry.metrics();
  }
}
