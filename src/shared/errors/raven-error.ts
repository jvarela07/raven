/**
 * Base error class for all Raven domain errors.
 * Every custom error must extend this class.
 */
export abstract class RavenError extends Error {
  public abstract readonly code: string;

  constructor(
    message: string,
    public readonly cause?: Error,
  ) {
    super(message);
    this.name = this.constructor.name;

    if (cause) {
      this.stack = `${this.stack}\nCaused by: ${cause.stack}`;
    }
  }
}
