import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DB } from '../database.module';
import type { DbHandle } from '../client';

@Injectable()
export class HealthRepository {
  constructor(@Inject(DB) private readonly handle: DbHandle) {}

  async ping(): Promise<void> {
    await this.handle.db.execute(sql`select 1`);
  }
}

