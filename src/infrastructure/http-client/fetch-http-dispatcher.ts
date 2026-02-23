import type { HttpDispatcher, DispatchResponse } from '../../application/ports/index.js';
import type { TargetEndpoint } from '../../domain/entities/index.js';
import type { Result } from '../../shared/result/index.js';
import { success, failure } from '../../shared/result/index.js';
import { DispatchError } from '../../shared/errors/index.js';
import type { Logger } from '../../shared/logger/index.js';

const MAX_RESPONSE_BODY_LENGTH = 2048;

export class FetchHttpDispatcher implements HttpDispatcher {
  private readonly logger: Logger;

  constructor(logger: Logger) {
    this.logger = logger.child({ service: 'FetchHttpDispatcher' });
  }

  async dispatch(
    endpoint: TargetEndpoint,
    payload: string,
  ): Promise<Result<DispatchResponse, DispatchError>> {
    const startTime = performance.now();

    try {
      const response = await fetch(endpoint.url, {
        method: endpoint.method,
        headers: endpoint.headers,
        body: payload,
        signal: AbortSignal.timeout(endpoint.timeoutMs),
      });

      const latencyMs = Math.round(performance.now() - startTime);
      const rawBody = await response.text();
      const body = rawBody.length > MAX_RESPONSE_BODY_LENGTH
        ? rawBody.slice(0, MAX_RESPONSE_BODY_LENGTH)
        : rawBody;

      this.logger.debug('HTTP dispatch completed', {
        url: endpoint.url,
        method: endpoint.method,
        statusCode: response.status,
        latencyMs,
      });

      return success({ statusCode: response.status, body, latencyMs });
    } catch (error) {
      const latencyMs = Math.round(performance.now() - startTime);
      const message = error instanceof Error ? error.message : String(error);

      this.logger.warn('HTTP dispatch failed', {
        url: endpoint.url,
        method: endpoint.method,
        latencyMs,
        error: message,
      });

      return failure(
        new DispatchError(
          endpoint.url,
          undefined,
          message,
          error instanceof Error ? error : undefined,
        ),
      );
    }
  }
}
