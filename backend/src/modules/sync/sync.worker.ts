import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SyncService } from './sync.service';

@Injectable()
export class SyncWorker {
  private readonly logger = new Logger(SyncWorker.name);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running = false;
  private lastReclaimAt = 0;

  constructor(
    private readonly sync: SyncService,
    private readonly config: ConfigService,
  ) {}

  start(): void {
    if (this.running) {
      return;
    }

    this.running = true;
    this.logger.log('sync worker started');
    void this.reclaimStale();
    this.schedule(0);
  }

  stop(): void {
    this.running = false;

    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    this.logger.log('sync worker stopped');
  }

  private schedule(delayMs: number): void {
    if (!this.running) {
      return;
    }

    this.timer = setTimeout(() => {
      void this.tick();
    }, delayMs);
  }

  private async tick(): Promise<void> {
    if (!this.running) {
      return;
    }

    try {
      await this.reclaimIfDue();
      const processed = await this.sync.processNext();
      this.schedule(processed ? 0 : this.pollInterval());
    } catch (error) {
      this.logger.error(`sync cycle failed: ${(error as Error).message}`);
      this.schedule(this.pollInterval());
    }
  }

  private async reclaimIfDue(): Promise<void> {
    const leaseMs = this.config.get<number>('SYNC_LEASE_MS') ?? 60_000;

    if (Date.now() - this.lastReclaimAt < leaseMs / 2) {
      return;
    }

    await this.reclaimStale();
  }

  private async reclaimStale(): Promise<void> {
    const reclaimed = await this.sync.reclaimStale();
    this.lastReclaimAt = Date.now();

    if (reclaimed > 0) {
      this.logger.warn(`reclaimed ${reclaimed} stale sync row(s)`);
    }
  }

  private pollInterval(): number {
    return this.config.get<number>('SYNC_POLL_MS') ?? 1000;
  }
}

