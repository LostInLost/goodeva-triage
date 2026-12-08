import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema>;

export interface DbHandle {
  db: Database;
  pool: Pool;
}

export function createDatabase(connectionString: string): DbHandle {
  const pool = new Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
  });

  // An idle client dropped by Postgres (restart, failover) must not take the process
  // down; the next query fails and the health check reports degraded.
  pool.on('error', (error: Error) => {
    console.error(`database pool error: ${error.message}`);
  });

  return { db: drizzle(pool, { schema }), pool };
}
