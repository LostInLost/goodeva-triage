import { sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

export function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error('TEST_DATABASE_URL is required to run integration tests');
  }
  return url;
}

async function withDatabase<T>(run: (db: NodePgDatabase) => Promise<T>): Promise<T> {
  const pool = new Pool({ connectionString: testDatabaseUrl(), max: 1 });
  try {
    return await run(drizzle(pool));
  } finally {
    await pool.end();
  }
}

export async function migrateTestDatabase(): Promise<void> {
  await withDatabase(async (db) => {
    await migrate(db, { migrationsFolder: 'drizzle' });
  });
}

export async function truncateAll(): Promise<void> {
  await withDatabase(async (db) => {
    await db.execute(
      sql`truncate table incoming_messages, triage_results, sync_attempts, incident_events, audit_log restart identity cascade`,
    );
  });
}

export async function countIncomingMessages(): Promise<number> {
  return withDatabase(async (db) => {
    const result = await db.execute(sql`select count(*)::int as count from incoming_messages`);
    const rows = result.rows as Array<{ count: number }>;
    return rows[0]?.count ?? 0;
  });
}

