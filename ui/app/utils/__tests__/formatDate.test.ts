import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { formatTimeAgo, formatUptime } from '../formatDate';

describe('formatTimeAgo', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-24T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns "Never" for null input', () => {
    expect(formatTimeAgo(null)).toBe('Never');
  });

  it('returns "Never" for undefined input', () => {
    expect(formatTimeAgo(undefined)).toBe('Never');
  });

  it('formats seconds ago', () => {
    const thirtySecondsAgo = new Date(Date.now() - 30_000).toISOString();
    expect(formatTimeAgo(thirtySecondsAgo)).toContain('30 seconds ago');
  });

  it('formats minutes ago', () => {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60_000).toISOString();
    expect(formatTimeAgo(fiveMinutesAgo)).toContain('5 minutes ago');
  });

  it('formats hours ago', () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 3600_000).toISOString();
    expect(formatTimeAgo(twoHoursAgo)).toContain('2 hours ago');
  });

  it('formats days ago', () => {
    const threeDaysAgo = new Date(Date.now() - 3 * 86400_000).toISOString();
    expect(formatTimeAgo(threeDaysAgo)).toContain('3 days ago');
  });

  it('returns "Just now" for future dates', () => {
    const future = new Date(Date.now() + 60_000).toISOString();
    expect(formatTimeAgo(future)).toBe('Just now');
  });
});

describe('formatUptime', () => {
  it('formats zero seconds', () => {
    expect(formatUptime(0)).toBe('0d 0h 0m');
  });

  it('formats seconds into days, hours, minutes', () => {
    // 1 day, 10 hours, 17 minutes = 86400 + 36000 + 1020 = 123420
    expect(formatUptime(123420)).toBe('1d 10h 17m');
  });

  it('formats large uptime', () => {
    // 14 days, 7 hours, 23 minutes
    const seconds = 14 * 86400 + 7 * 3600 + 23 * 60;
    expect(formatUptime(seconds)).toBe('14d 7h 23m');
  });
});
