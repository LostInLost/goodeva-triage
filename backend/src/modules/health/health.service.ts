import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock';
import { HealthRepository } from '../../database/repositories/health.repository';

export interface HealthStatus {
  status: 'ok' | 'degraded';
  db: 'up' | 'down';
  version: string;
  time: string;
}

const VERSION = '0.1.0';

@Injectable()
export class HealthService {
  constructor(
    private readonly repository: HealthRepository,
    private readonly clock: Clock,
  ) {}

  async check(): Promise<HealthStatus> {
    const time = this.clock.now().toISOString();

    try {
      await this.repository.ping();
      return { status: 'ok', db: 'up', version: VERSION, time };
    } catch {
      return { status: 'degraded', db: 'down', version: VERSION, time };
    }
  }
}

