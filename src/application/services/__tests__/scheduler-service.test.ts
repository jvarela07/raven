import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SchedulerService } from '../scheduler-service.js';
import type { Logger } from '../../../shared/logger/index.js';

function createMockLogger(): Logger {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    child: vi.fn().mockReturnThis(),
  };
}

describe('SchedulerService', () => {
  let scheduler: SchedulerService;
  let logger: Logger;

  beforeEach(() => {
    vi.useFakeTimers();
    logger = createMockLogger();
    scheduler = new SchedulerService(logger);
  });

  afterEach(() => {
    scheduler.stopAll();
    vi.useRealTimers();
  });

  it('should register and execute a task at the specified interval', async () => {
    const handler = vi.fn().mockResolvedValue(undefined);

    scheduler.register({ name: 'test-task', intervalMs: 1000, handler });

    expect(handler).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1000);
    expect(handler).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1000);
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it('should log errors from failed task handlers without throwing', async () => {
    const handler = vi.fn().mockRejectedValue(new Error('task failed'));

    scheduler.register({ name: 'failing-task', intervalMs: 500, handler });

    await vi.advanceTimersByTimeAsync(500);

    expect(logger.error).toHaveBeenCalledWith('Scheduled task failed', {
      name: 'failing-task',
      error: 'task failed',
    });
  });

  it('should stop all registered tasks', async () => {
    const handler1 = vi.fn().mockResolvedValue(undefined);
    const handler2 = vi.fn().mockResolvedValue(undefined);

    scheduler.register({ name: 'task-1', intervalMs: 1000, handler: handler1 });
    scheduler.register({ name: 'task-2', intervalMs: 2000, handler: handler2 });

    scheduler.stopAll();

    await vi.advanceTimersByTimeAsync(5000);
    expect(handler1).not.toHaveBeenCalled();
    expect(handler2).not.toHaveBeenCalled();
  });

  it('should not register duplicate tasks', () => {
    const handler = vi.fn().mockResolvedValue(undefined);

    scheduler.register({ name: 'dup-task', intervalMs: 1000, handler });
    scheduler.register({ name: 'dup-task', intervalMs: 2000, handler });

    expect(logger.warn).toHaveBeenCalledWith('Task already registered, skipping', { name: 'dup-task' });
  });
});
