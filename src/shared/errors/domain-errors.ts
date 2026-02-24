import { RavenError } from './raven-error.js';

export class ImapConnectionError extends RavenError {
  public readonly code = 'IMAP_CONNECTION_ERROR';

  constructor(
    public readonly accountHost: string,
    message: string,
    cause?: Error,
  ) {
    super(`IMAP connection error for ${accountHost}: ${message}`, cause);
  }
}

export class EmailParseError extends RavenError {
  public readonly code = 'EMAIL_PARSE_ERROR';

  constructor(message: string, cause?: Error) {
    super(`Failed to parse email: ${message}`, cause);
  }
}

export class DuplicateEmailError extends RavenError {
  public readonly code = 'DUPLICATE_EMAIL';

  constructor(public readonly messageId: string) {
    super(`Email with Message-ID "${messageId}" already exists`);
  }
}

export class ChildEmailNotFoundError extends RavenError {
  public readonly code = 'CHILD_EMAIL_NOT_FOUND';

  constructor(public readonly identifier: string) {
    super(`Child email not found: ${identifier}`);
  }
}

export class CategoryNotFoundError extends RavenError {
  public readonly code = 'CATEGORY_NOT_FOUND';

  constructor(public readonly identifier: string) {
    super(`Category not found: ${identifier}`);
  }
}

export class ExternalEntityNotFoundError extends RavenError {
  public readonly code = 'EXTERNAL_ENTITY_NOT_FOUND';

  constructor(public readonly identifier: string) {
    super(`External entity not found: ${identifier}`);
  }
}

export class RoutingRuleError extends RavenError {
  public readonly code = 'ROUTING_RULE_ERROR';

  constructor(
    public readonly ruleId: string,
    message: string,
    cause?: Error,
  ) {
    super(`Routing rule "${ruleId}" error: ${message}`, cause);
  }
}

export class DispatchError extends RavenError {
  public readonly code = 'DISPATCH_ERROR';

  constructor(
    public readonly targetUrl: string,
    public readonly statusCode: number | undefined,
    message: string,
    cause?: Error,
  ) {
    super(`Dispatch to ${targetUrl} failed (status: ${statusCode}): ${message}`, cause);
  }
}

export class EncryptionError extends RavenError {
  public readonly code = 'ENCRYPTION_ERROR';

  constructor(message: string, cause?: Error) {
    super(`Encryption error: ${message}`, cause);
  }
}

export class ConfigurationError extends RavenError {
  public readonly code = 'CONFIGURATION_ERROR';

  constructor(message: string) {
    super(`Configuration error: ${message}`);
  }
}

export class AccessDeniedError extends RavenError {
  public readonly code = 'ACCESS_DENIED';

  constructor(message: string) {
    super(`Access denied: ${message}`);
  }
}

export class ValidationError extends RavenError {
  public readonly code = 'VALIDATION_ERROR';

  constructor(
    message: string,
    public readonly details: ReadonlyArray<{ field: string; message: string }> = [],
  ) {
    super(`Validation error: ${message}`);
  }
}

export class ImapAccountNotFoundError extends RavenError {
  public readonly code = 'IMAP_ACCOUNT_NOT_FOUND';

  constructor(public readonly identifier: string) {
    super(`IMAP account not found: ${identifier}`);
  }
}

export class RoutingRuleNotFoundError extends RavenError {
  public readonly code = 'ROUTING_RULE_NOT_FOUND';

  constructor(public readonly identifier: string) {
    super(`Routing rule not found: ${identifier}`);
  }
}

export class IngestedEmailNotFoundError extends RavenError {
  public readonly code = 'INGESTED_EMAIL_NOT_FOUND';

  constructor(public readonly identifier: string) {
    super(`Ingested email not found: ${identifier}`);
  }
}

export class CircuitBreakerOpenError extends RavenError {
  public readonly code = 'CIRCUIT_BREAKER_OPEN';

  constructor(public readonly hostname: string) {
    super(`Circuit breaker open for host: ${hostname}`);
  }
}

export class AdminUserNotFoundError extends RavenError {
  public readonly code = 'ADMIN_USER_NOT_FOUND';

  constructor(public readonly identifier: string) {
    super(`Admin user not found: ${identifier}`);
  }
}

export class InvalidCredentialsError extends RavenError {
  public readonly code = 'INVALID_CREDENTIALS';

  constructor() {
    super('Invalid username or password');
  }
}

export class InsufficientPermissionsError extends RavenError {
  public readonly code = 'INSUFFICIENT_PERMISSIONS';

  constructor(message = 'You do not have permission to perform this action') {
    super(message);
  }
}

export class SessionExpiredError extends RavenError {
  public readonly code = 'SESSION_EXPIRED';

  constructor() {
    super('Session has expired');
  }
}
