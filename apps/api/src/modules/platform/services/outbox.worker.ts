import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { AppConfig } from '../../../core/config/app-config.js';
import { OutboxService } from './outbox.service.js';

export interface MaintenanceTask {
  name: string;
  everyMs: number;
  run(now: Date): Promise<void>;
}

export const POLL_INTERVAL_MS = 30_000;
const OUTBOX_PURGE_EVERY_MS = 3_600_000;

/**
 * The in-process poller (ADR-0023): every 30 s it runs a delivery pass, and it runs maintenance tasks on their own
 * schedules (the hourly 90-day outbox purge; other modules register theirs, e.g. Site's 12-month lead purge, so
 * Platform never imports them). Started on bootstrap, NOT in tests: they call `runOnce` themselves.
 * Render's free plan sleeps the process when idle and the poller sleeps with it; the next request wakes it.
 */
@Injectable()
export class OutboxWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(OutboxWorker.name);
  private readonly tasks: MaintenanceTask[] = [];
  private readonly lastRun = new Map<string, number>();
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(private readonly outbox: OutboxService, private readonly config: AppConfig) {
    this.tasks.push({ name: 'outbox_purge', everyMs: OUTBOX_PURGE_EVERY_MS, run: async (now) => void (await this.outbox.purgeOld(now)) });
  }

  registerTask(task: MaintenanceTask): void {
    this.tasks.push(task);
  }

  onApplicationBootstrap(): void {
    if (this.config.isTest) return;
    this.timer = setInterval(() => void this.runOnce(), POLL_INTERVAL_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /** One poll: deliver, then any maintenance task that is due. Overlapping calls are skipped. */
  async runOnce(now = new Date()): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.outbox.tick(now).catch((error) => this.logger.warn(`tick failed: ${error instanceof Error ? error.name : 'error'}`));
      for (const task of this.tasks) {
        if (now.getTime() - (this.lastRun.get(task.name) ?? 0) < task.everyMs) continue;
        this.lastRun.set(task.name, now.getTime());
        await task.run(now).catch((error) => this.logger.warn(`task ${task.name} failed: ${error instanceof Error ? error.name : 'error'}`));
      }
    } finally {
      this.running = false;
    }
  }
}
