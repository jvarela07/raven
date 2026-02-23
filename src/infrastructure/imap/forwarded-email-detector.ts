export interface ForwardedEmailInfo {
  readonly originalSender: string | null;
  readonly originalRecipients: ReadonlyArray<string>;
}

const EMAIL_EXTRACT_REGEX = /[\w.+-]+@[\w.-]+\.\w+/g;

const FORWARDED_BODY_PATTERNS = [
  /---------- Forwarded message ----------/i, // Gmail
  /-----Original Message-----/i, // Outlook
  /Begin forwarded message:/i, // Apple Mail
];

const FORWARDED_FROM_LINE_REGEX = /^From:\s*(.+)$/im;
const FORWARDED_TO_LINE_REGEX = /^To:\s*(.+)$/im;

function extractEmailAddress(raw: string): string | null {
  const match = raw.match(EMAIL_EXTRACT_REGEX);
  return match?.[0] ?? null;
}

function extractEmailAddresses(raw: string): ReadonlyArray<string> {
  return raw.match(EMAIL_EXTRACT_REGEX) ?? [];
}

function detectFromHeaders(headers: Readonly<Record<string, string>>): ForwardedEmailInfo {
  let originalSender: string | null = null;
  let originalRecipients: string[] = [];

  const resentFrom = headers['resent-from'];
  if (resentFrom) {
    originalSender = extractEmailAddress(resentFrom);
  }

  const xForwardedFor = headers['x-forwarded-for'];
  if (!originalSender && xForwardedFor) {
    originalSender = extractEmailAddress(xForwardedFor);
  }

  const xForwardedTo = headers['x-forwarded-to'];
  if (xForwardedTo) {
    originalRecipients = [...extractEmailAddresses(xForwardedTo)];
  }

  const xOriginalTo = headers['x-original-to'];
  if (originalRecipients.length === 0 && xOriginalTo) {
    originalRecipients = [...extractEmailAddresses(xOriginalTo)];
  }

  if (originalSender || originalRecipients.length > 0) {
    return { originalSender, originalRecipients };
  }

  return { originalSender: null, originalRecipients: [] };
}

function detectFromBody(bodyText: string): ForwardedEmailInfo {
  for (const pattern of FORWARDED_BODY_PATTERNS) {
    const patternMatch = pattern.exec(bodyText);
    if (!patternMatch) continue;

    const forwardedBlock = bodyText.slice(patternMatch.index);

    let originalSender: string | null = null;
    const fromMatch = FORWARDED_FROM_LINE_REGEX.exec(forwardedBlock);
    if (fromMatch?.[1]) {
      originalSender = extractEmailAddress(fromMatch[1]);
    }

    const originalRecipients: string[] = [];
    const toMatch = FORWARDED_TO_LINE_REGEX.exec(forwardedBlock);
    if (toMatch?.[1]) {
      originalRecipients.push(...extractEmailAddresses(toMatch[1]));
    }

    if (originalSender || originalRecipients.length > 0) {
      return { originalSender, originalRecipients };
    }
  }

  return { originalSender: null, originalRecipients: [] };
}

export function detectForwardedEmail(
  headers: Readonly<Record<string, string>>,
  bodyText: string | null,
): ForwardedEmailInfo {
  const headerResult = detectFromHeaders(headers);
  if (headerResult.originalSender || headerResult.originalRecipients.length > 0) {
    return headerResult;
  }

  if (bodyText) {
    return detectFromBody(bodyText);
  }

  return { originalSender: null, originalRecipients: [] };
}
