import type { Logger } from '../../shared/logger/index.js';

interface ScheduledTask {
  readonly name: string;
  readonly intervalMs: number;
  readonly handler: () => Promise<void>;
}

export class SchedulerService {
  private readonly timers = new Map<string, ReturnType<typeof setInterval>>();
  private readonly logger: Logger;

  constructor(logger: Logger) {
    this.logger = logger.child({ service: 'SchedulerService' });
  }

  register(task: ScheduledTask): void {
    if (this.timers.has(task.name)) {
      this.logger.warn('Task already registered, skipping', { name: task.name });
      return;
    }

    const runTask = async (): Promise<void> => {
      try {
        await task.handler();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error('Scheduled task failed', { name: task.name, error: message });
      }
    };
    const timer = setInterval(() => {
      void runTask();
    }, task.intervalMs);

    timer.unref();
    this.timers.set(task.name, timer);
    this.logger.info('Registered scheduled task', { name: task.name, intervalMs: task.intervalMs });
  }

  stopAll(): void {
    for (const [name, timer] of this.timers) {
      clearInterval(timer);
      this.logger.info('Stopped scheduled task', { name });
    }
    this.timers.clear();
  }
}
