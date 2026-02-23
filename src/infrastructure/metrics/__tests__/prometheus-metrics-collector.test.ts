import { describe, it, expect, beforeEach } from 'vitest';
import { PrometheusMetricsCollector } from '../prometheus-metrics-collector.js';

describe('PrometheusMetricsCollector', () => {
  let collector: PrometheusMetricsCollector;

  beforeEach(() => {
    collector = new PrometheusMetricsCollector();
  });

  it('should return Prometheus content type', () => {
    const contentType = collector.getMetricsContentType();
    expect(contentType).toContain('text/plain');
  });

  it('should return metrics output', async () => {
    const metrics = await collector.getMetrics();
    expect(typeof metrics).toBe('string');
    expect(metrics.length).toBeGreaterThan(0);
  });

  it('should increment emails ingested counter', async () => {
    collector.incrementEmailsIngested('account-1');
    collector.incrementEmailsIngested('account-1');
    collector.incrementEmailsIngested('account-2');

    const metrics = await collector.getMetrics();
    expect(metrics).toContain('raven_emails_ingested_total');
    expect(metrics).toContain('imap_account_id="account-1"');
    expect(metrics).toContain('imap_account_id="account-2"');
  });

  it('should increment rule match counter', async () => {
    collector.incrementRuleMatch('rule-1');

    const metrics = await collector.getMetrics();
    expect(metrics).toContain('raven_rule_matches_total');
    expect(metrics).toContain('rule_id="rule-1"');
  });

  it('should increment dispatch counters', async () => {
    collector.incrementDispatchSuccess('rule-1');
    collector.incrementDispatchFailure('rule-2');
    collector.incrementDispatchDeadLettered('rule-3');

    const metrics = await collector.getMetrics();
    expect(metrics).toContain('raven_dispatch_success_total');
    expect(metrics).toContain('raven_dispatch_failure_total');
    expect(metrics).toContain('raven_dispatch_dead_lettered_total');
  });

  it('should observe IMAP poll duration', async () => {
    collector.observeImapPollDuration('account-1', 1500);

    const metrics = await collector.getMetrics();
    expect(metrics).toContain('raven_imap_poll_duration_ms');
  });

  it('should observe API request latency', async () => {
    collector.observeApiRequestLatency('/health', 'GET', 200, 15);

    const metrics = await collector.getMetrics();
    expect(metrics).toContain('raven_api_request_duration_ms');
  });

  it('should set active IMAP connections gauge', async () => {
    collector.setActiveImapConnections(5);

    const metrics = await collector.getMetrics();
    expect(metrics).toContain('raven_active_imap_connections');
    expect(metrics).toContain('5');
  });
});
