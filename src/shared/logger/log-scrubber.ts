const SENSITIVE_KEYS = new Set([
  'password',
  'encryptedPassword',
  'encrypted_password',
  'apiKey',
  'api_key',
  'apiKeyHash',
  'api_key_hash',
  'secret',
  'token',
  'authorization',
  'credential',
  'credentials',
]);

export function scrubSensitiveData(context: Record<string, unknown>): Record<string, unknown> {
  return scrubObject(context) as Record<string, unknown>;
}

function scrubObject(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== 'object') return obj;

  if (Array.isArray(obj)) {
    return obj.map((item) => scrubObject(item));
  }

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(key)) {
      result[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      result[key] = scrubObject(value);
    } else {
      result[key] = value;
    }
  }
  return result;
}
