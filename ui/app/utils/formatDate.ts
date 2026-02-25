/**
 * Formats an ISO date string as a relative time string (e.g., "3 minutes ago").
 * Uses Intl.RelativeTimeFormat — no Vue reactivity involved.
 * Safe to call from composables, helpers, and templates.
 */
export function formatTimeAgo(isoString: string | null | undefined): string {
  if (!isoString) return 'Never';

  const date = new Date(isoString);
  const diffMs = Date.now() - date.getTime();

  if (diffMs < 0 || Number.isNaN(diffMs)) return 'Just now';

  const seconds = Math.floor(diffMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

  if (seconds < 60) return rtf.format(-seconds, 'second');
  if (minutes < 60) return rtf.format(-minutes, 'minute');
  if (hours < 24) return rtf.format(-hours, 'hour');
  return rtf.format(-days, 'day');
}

/**
 * Formats seconds into a human-readable uptime string: "2d 5h 17m".
 */
export function formatUptime(totalSeconds: number): string {
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return `${days}d ${hours}h ${minutes}m`;
}
