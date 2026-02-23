/**
 * Result type for operations that may fail in expected ways.
 * Use this instead of try/catch for domain-level failures.
 */

export type Result<T, E extends Error = Error> = Success<T> | Failure<E>;

export interface Success<T> {
  readonly ok: true;
  readonly value: T;
}

export interface Failure<E extends Error = Error> {
  readonly ok: false;
  readonly error: E;
}

export function success<T>(value: T): Success<T> {
  return { ok: true, value };
}

export function failure<E extends Error>(error: E): Failure<E> {
  return { ok: false, error };
}

export function isSuccess<T, E extends Error>(result: Result<T, E>): result is Success<T> {
  return result.ok;
}

export function isFailure<T, E extends Error>(result: Result<T, E>): result is Failure<E> {
  return !result.ok;
}
