import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { FetchHttpDispatcher } from '../fetch-http-dispatcher.js';
import { DispatchError } from '../../../shared/errors/index.js';
import type { TargetEndpoint } from '../../../domain/entities/index.js';
import type { Logger } from '../../../shared/logger/index.js';

function createMockLogger(): Logger {
  const logger: Logger = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    child: vi.fn().mockReturnThis(),
  };
  return logger;
}

function createEndpoint(overrides?: Partial<TargetEndpoint>): TargetEndpoint {
  return {
    url: 'https://api.example.com/webhook',
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer test-token' },
    timeoutMs: 5000,
    maxRetries: 3,
    ...overrides,
  };
}

describe('FetchHttpDispatcher', () => {
  let dispatcher: FetchHttpDispatcher;
  let logger: Logger;
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    logger = createMockLogger();
    dispatcher = new FetchHttpDispatcher(logger);
    originalFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('should dispatch a successful POST request', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('{"ok":true}', { status: 200 }),
    );

    const endpoint = createEndpoint();
    const result = await dispatcher.dispatch(endpoint, '{"subject":"test"}');

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.statusCode).toBe(200);
    expect(result.value.body).toBe('{"ok":true}');
    expect(result.value.latencyMs).toBeGreaterThanOrEqual(0);

    expect(globalThis.fetch).toHaveBeenCalledWith(
      'https://api.example.com/webhook',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer test-token' },
        body: '{"subject":"test"}',
      }),
    );
  });

  it('should return success result for 4xx/5xx responses', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('Not Found', { status: 404 }),
    );

    const result = await dispatcher.dispatch(createEndpoint(), '{}');

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.statusCode).toBe(404);
    expect(result.value.body).toBe('Not Found');
  });

  it('should return failure on network error', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('fetch failed'));

    const result = await dispatcher.dispatch(createEndpoint(), '{}');

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBeInstanceOf(DispatchError);
    expect(result.error.targetUrl).toBe('https://api.example.com/webhook');
    expect(result.error.statusCode).toBeUndefined();
  });

  it('should return failure on timeout', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new DOMException('The operation was aborted', 'AbortError'));

    const result = await dispatcher.dispatch(createEndpoint({ timeoutMs: 100 }), '{}');

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBeInstanceOf(DispatchError);
  });

  it('should populate latency on successful responses', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('ok', { status: 200 }),
    );

    const result = await dispatcher.dispatch(createEndpoint(), '{}');

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(typeof result.value.latencyMs).toBe('number');
    expect(result.value.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('should truncate large response bodies to 2048 chars', async () => {
    const largeBody = 'x'.repeat(5000);
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(largeBody, { status: 200 }),
    );

    const result = await dispatcher.dispatch(createEndpoint(), '{}');

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.body.length).toBe(2048);
  });

  it('should use the correct HTTP method from endpoint', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('ok', { status: 200 }),
    );

    await dispatcher.dispatch(createEndpoint({ method: 'PUT' }), '{}');

    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ method: 'PUT' }),
    );
  });
});
