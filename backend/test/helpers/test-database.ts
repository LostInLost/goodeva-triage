import { eq, sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import {
  auditLog,
  filterResults,
  incomingMessages,
  syncAttempts,
  triageResults,
  type MessageStatus,
} from '../../src/database/schema';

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
      sql`truncate table incoming_messages, triage_results, sync_attempts, filter_results, incident_events, audit_log restart identity cascade`,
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

export async function insertIncomingMessage(values: {
  messageId?: string;
  messageText?: string;
  status?: MessageStatus;
  updatedAt?: Date;
}): Promise<{ id: string }> {
  return withDatabase(async (db) => {
    const [row] = await db
      .insert(incomingMessages)
      .values({
        messageId: values.messageId ?? crypto.randomUUID(),
        senderPhone: '+6281234567890',
        customerName: 'Test Customer',
        messageText: values.messageText ?? 'Aplikasi force close saat klik bayar',
        receivedAt: new Date('2026-11-30T10:00:00Z'),
        rawPayload: {},
        ...(values.status ? { status: values.status } : {}),
        ...(values.updatedAt ? { updatedAt: values.updatedAt } : {}),
      })
      .returning({ id: incomingMessages.id });

    return row;
  });
}

export async function getMessage(id: string) {
  return withDatabase(async (db) => {
    const [row] = await db
      .select()
      .from(incomingMessages)
      .where(eq(incomingMessages.id, id))
      .limit(1);
    return row;
  });
}

export async function getTriageResult(messageRowId: string) {
  return withDatabase(async (db) => {
    const [row] = await db
      .select()
      .from(triageResults)
      .where(eq(triageResults.messageId, messageRowId))
      .limit(1);
    return row;
  });
}

export async function insertTriagedMessage(values: {
  urgency?: 'low' | 'medium' | 'high' | 'critical';
  messageText?: string;
}): Promise<{ id: string }> {
  return withDatabase(async (db) => {
    const [message] = await db
      .insert(incomingMessages)
      .values({
        messageId: crypto.randomUUID(),
        senderPhone: '+6281234567890',
        customerName: 'Test Customer',
        messageText: values.messageText ?? 'Aplikasi force close saat klik bayar',
        receivedAt: new Date('2026-11-30T10:00:00Z'),
        rawPayload: {},
        status: 'triaged',
      })
      .returning({ id: incomingMessages.id });

    await db.insert(triageResults).values({
      messageId: message.id,
      category: 'bug',
      sentiment: 'negative',
      urgency: values.urgency ?? 'high',
      summary: 'Test summary',
      source: 'llm',
    });

    return message;
  });
}

export async function insertSyncAttempt(
  messageRowId: string,
  channel: 'notion' | 'whatsapp',
  status: 'pending' | 'failed' | 'dead' | 'sent' = 'pending',
  response?: Record<string, unknown>,
): Promise<{ id: string }> {
  return withDatabase(async (db) => {
    const [row] = await db
      .insert(syncAttempts)
      .values({
        messageId: messageRowId,
        channel,
        status,
        ...(response ? { response } : {}),
      })
      .returning({ id: syncAttempts.id });
    return row;
  });
}

export async function listSyncAttempts(messageRowId: string) {
  return withDatabase(async (db) =>
    db.select().from(syncAttempts).where(eq(syncAttempts.messageId, messageRowId)),
  );
}

export async function listAuditEntries(entityId: string) {
  return withDatabase(async (db) =>
    db.select().from(auditLog).where(eq(auditLog.entityId, entityId)),
  );
}

export async function getFilterResult(messageRowId: string) {
  return withDatabase(async (db) => {
    const [row] = await db
      .select()
      .from(filterResults)
      .where(eq(filterResults.messageId, messageRowId))
      .limit(1);
    return row;
  });
}

export async function insertFilteredMessage(values: {
  kind?: 'complaint' | 'question' | 'praise' | 'spam' | 'internal' | 'other';
  confidence?: number;
  messageText?: string;
}): Promise<{ id: string }> {
  return withDatabase(async (db) => {
    const [message] = await db
      .insert(incomingMessages)
      .values({
        messageId: crypto.randomUUID(),
        senderPhone: '+6281234567890',
        customerName: 'Filtered Customer',
        messageText: values.messageText ?? 'Promo menarik, klik link ini sekarang',
        receivedAt: new Date('2026-11-30T10:00:00Z'),
        rawPayload: {},
        status: 'filtered',
      })
      .returning({ id: incomingMessages.id });

    await db.insert(filterResults).values({
      messageId: message.id,
      decision: 'skip',
      kind: values.kind ?? 'spam',
      confidence: values.confidence ?? 0.95,
      model: 'jev-1.14',
      latencyMs: 120,
    });

    return message;
  });
}
