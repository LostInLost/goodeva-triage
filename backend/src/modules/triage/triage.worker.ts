import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TriageService } from './triage.service';

@Injectable()
export class TriageWorker {
  private readonly logger = new Logger(TriageWorker.name);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running = false;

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
      const processed = await this.triage.processNext();
      this.schedule(processed ? 0 : this.pollInterval());
    } catch (error) {
      this.logger.error(`triage cycle failed: ${(error as Error).message}`);
      this.schedule(this.pollInterval());
    }
  }

  private pollInterval(): number {
    return this.config.get<number>('TRIAGE_POLL_MS') ?? 1000;
  }
}

