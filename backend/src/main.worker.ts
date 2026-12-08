import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import type { DbHandle } from './database/client';
import { DB } from './database/database.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule);
  const logger = new Logger('Worker');

  const database = app.get<DbHandle>(DB);
  await database.pool.query('select 1');
  logger.log('worker ready; no jobs registered in this phase');

  // Placeholder heartbeat: the worker must stay alive until the job loop exists.
  const heartbeat = setInterval(() => undefined, 60_000);

  const shutdown = async (signal: string): Promise<void> => {
    logger.log(`${signal} received, shutting down`);
    clearInterval(heartbeat);
    await app.close();
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

void bootstrap();
