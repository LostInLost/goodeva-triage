import { Module } from '@nestjs/common';
import { Clock } from '../../common/clock';
import { DashboardController } from './dashboard.controller';
import { DashboardRepository } from '../../database/repositories/dashboard.repository';
import { DashboardService } from './dashboard.service';

@Module({
  controllers: [DashboardController],
  providers: [DashboardService, DashboardRepository, Clock],
})
export class DashboardModule {}
