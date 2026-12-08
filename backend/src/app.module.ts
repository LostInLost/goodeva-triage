import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { envSchema } from './common/config/config.schema';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './modules/health/health.module';
import { IngestionModule } from './modules/ingestion/ingestion.module';
import { TriageModule } from './modules/triage/triage.module';
import { SyncModule } from './modules/sync/sync.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (raw: Record<string, unknown>) => {
        const result = envSchema.safeParse(raw);
        if (!result.success) {
          const details = result.error.issues
            .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
            .join('; ');
          throw new Error(`Invalid environment: ${details}`);
        }
        return result.data;
      },
    }),
    DatabaseModule,
    HealthModule,
    IngestionModule,
    TriageModule,
    SyncModule,
    DashboardModule,
  ],
})
export class AppModule {}
