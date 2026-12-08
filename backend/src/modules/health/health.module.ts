import { Module } from '@nestjs/common';
import { Clock } from '../../common/clock';
import { HealthRepository } from '../../database/repositories/health.repository';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

@Module({
  controllers: [HealthController],
  providers: [HealthService, HealthRepository, Clock],
})
export class HealthModule {}

