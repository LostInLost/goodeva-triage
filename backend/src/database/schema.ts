import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const triageCategoryEnum = pgEnum('triage_category', [
  'bug',
  'billing',
  'feature_request',
  'general_inquiry',
]);

export const triageSentimentEnum = pgEnum('triage_sentiment', [
  'positive',
  'neutral',
  'negative',
]);

export const triageUrgencyEnum = pgEnum('triage_urgency', [
  'low',
  'medium',
  'high',
  'critical',
]);

export const messageStatusEnum = pgEnum('message_status', [
  'received',
  'processing',
  'triaged',
  'filtered',
  'failed',
]);

export const filterDecisionEnum = pgEnum('filter_decision', ['triage', 'skip']);

export const filterKindEnum = pgEnum('filter_kind', [
  'complaint',
  'question',
  'praise',
  'spam',
  'internal',
  'other',
]);

export const triageSourceEnum = pgEnum('triage_source', ['llm', 'fallback', 'manual']);

export const syncChannelEnum = pgEnum('sync_channel', ['notion', 'whatsapp']);

export const syncStatusEnum = pgEnum('sync_status', [
  'pending',
  'sending',
  'sent',
  'failed',
  'dead',
]);

export const incomingMessages = pgTable(
  'incoming_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    messageId: text('message_id').notNull(),
    senderPhone: text('sender_phone').notNull(),
    customerName: text('customer_name').notNull(),
    messageText: text('message_text').notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull(),
    rawPayload: jsonb('raw_payload').$type<Record<string, unknown>>().notNull(),
    status: messageStatusEnum('status').default('received').notNull(),
    // Set by a manual requeue so the worker triages instead of applying the filter again.
    filterBypass: boolean('filter_bypass').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('incoming_messages_message_id_uq').on(table.messageId),
    index('incoming_messages_received_at_idx').on(table.receivedAt),
  ],
);

export const triageResults = pgTable(
  'triage_results',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    messageId: uuid('message_id')
      .notNull()
      .references(() => incomingMessages.id, { onDelete: 'cascade' }),
    category: triageCategoryEnum('category').notNull(),
    sentiment: triageSentimentEnum('sentiment').notNull(),
    urgency: triageUrgencyEnum('urgency').notNull(),
    summary: text('summary').notNull(),
    source: triageSourceEnum('source').default('llm').notNull(),
    rawResponse: text('raw_response'),
    model: text('model'),
    latencyMs: integer('latency_ms'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('triage_results_message_id_uq').on(table.messageId)],
);

export const filterResults = pgTable(
  'filter_results',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    messageId: uuid('message_id')
      .notNull()
      .references(() => incomingMessages.id, { onDelete: 'cascade' }),
    decision: filterDecisionEnum('decision').notNull(),
    kind: filterKindEnum('kind').notNull(),
    confidence: real('confidence'),
    model: text('model'),
    rawResponse: text('raw_response'),
    latencyMs: integer('latency_ms'),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('filter_results_message_id_uq').on(table.messageId)],
);

export const syncAttempts = pgTable(
  'sync_attempts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    messageId: uuid('message_id')
      .notNull()
      .references(() => incomingMessages.id, { onDelete: 'cascade' }),
    channel: syncChannelEnum('channel').notNull(),
    status: syncStatusEnum('status').default('pending').notNull(),
    attempts: integer('attempts').default(0).notNull(),
    lastError: text('last_error'),
    nextRetryAt: timestamp('next_retry_at', { withTimezone: true }).defaultNow().notNull(),
    leasedAt: timestamp('leased_at', { withTimezone: true }),
    externalId: text('external_id'),
    // Provider response captured by the mock adapter: the created ticket or the reply.
    response: jsonb('response').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('sync_attempts_message_channel_uq').on(table.messageId, table.channel),
    index('sync_attempts_claim_idx').on(table.status, table.nextRetryAt),
  ],
);

export const incidentEvents = pgTable(
  'incident_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    idempotencyKey: text('idempotency_key').notNull(),
    orderId: text('order_id').notNull(),
    customerPhone: text('customer_phone'),
    orderStatus: text('order_status').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    response: jsonb('response').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('incident_events_idempotency_key_uq').on(table.idempotencyKey)],
);

export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actor: text('actor').notNull(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    before: jsonb('before').$type<Record<string, unknown>>(),
    after: jsonb('after').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('audit_log_entity_idx').on(table.entityType, table.entityId)],
);

// Values a column can actually hold. Repositories use these unions instead of importing
// contract types from modules, so the dependency stays one-way: modules -> database.
export type MessageStatus = (typeof incomingMessages.$inferSelect)['status'];
export type TriageCategory = (typeof triageResults.$inferSelect)['category'];
export type TriageSentiment = (typeof triageResults.$inferSelect)['sentiment'];
export type TriageUrgency = (typeof triageResults.$inferSelect)['urgency'];
export type FilterKind = (typeof filterResults.$inferSelect)['kind'];
export type SyncChannel = (typeof syncAttempts.$inferSelect)['channel'];
export type SyncStatus = (typeof syncAttempts.$inferSelect)['status'];
