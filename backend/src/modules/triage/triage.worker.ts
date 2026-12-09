import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TriageService } from './triage.service';

@Injectable()
export class TriageWorker {
  private readonly logger = new Logger(TriageWorker.name);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running = false;
  private lastReclaimAt = 0;

  constructor(
    private readonly triage: TriageService,
    private readonly config: ConfigService,
  ) {}

  start(): void {
    if (this.running) {
      return;
    }

    this.running = true;
    this.logger.log('triage worker started');
    void this.reclaimStale();
    this.schedule(0);
  }

  stop(): void {
    this.running = false;

    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    this.logger.log('triage worker stopped');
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
      const processed = await this.triage.processNext();
      this.schedule(processed ? 0 : this.pollInterval());
    } catch (error) {
      this.logger.error(`triage cycle failed: ${(error as Error).message}`);
      this.schedule(this.pollInterval());
    }
  }

  private async reclaimIfDue(): Promise<void> {
    if (Date.now() - this.lastReclaimAt < this.leaseMs() / 2) {
      return;
    }

    await this.reclaimStale();
  }

  private async reclaimStale(): Promise<void> {
    const reclaimed = await this.triage.reclaimStale(this.leaseMs());
    this.lastReclaimAt = Date.now();

    if (reclaimed > 0) {
      this.logger.warn(`reclaimed ${reclaimed} stale triage row(s)`);
    }
  }

  private leaseMs(): number {
    return this.config.get<number>('TRIAGE_LEASE_MS') ?? 60_000;
  }

  private pollInterval(): number {
    return this.config.get<number>('TRIAGE_POLL_MS') ?? 1000;
  }
}
