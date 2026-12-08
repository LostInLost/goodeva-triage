import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import type { DbHandle } from './database/client';
import { DB } from './database/database.module';
import { TriageWorker } from './modules/triage/triage.worker';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule);
  const logger = new Logger('Worker');

  const database = app.get<DbHandle>(DB);
  await database.pool.query('select 1');
  const triage = app.get(TriageWorker);
  triage.start();
  logger.log('worker ready');

  const shutdown = async (signal: string): Promise<void> => {
    logger.log(`${signal} received, shutting down`);
    triage.stop();
    await app.close();
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

void bootstrap();
