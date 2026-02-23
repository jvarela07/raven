import type { TargetEndpoint } from '../../domain/entities/index.js';
import type { Result } from '../../shared/result/index.js';
import type { DispatchError } from '../../shared/errors/index.js';

export interface DispatchResponse {
  readonly statusCode: number;
  readonly body: string;
  readonly latencyMs: number;
}

export interface HttpDispatcher {
  dispatch(endpoint: TargetEndpoint, payload: string): Promise<Result<DispatchResponse, DispatchError>>;
}
