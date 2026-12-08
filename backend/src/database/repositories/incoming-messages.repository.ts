import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { DbHandle } from '../client';
import { DB } from '../database.module';
import { incomingMessages } from '../schema';

export type IncomingMessageRow = typeof incomingMessages.$inferSelect;
export type NewIncomingMessage = typeof incomingMessages.$inferInsert;

@Injectable()
export class IncomingMessagesRepository {
  constructor(@Inject(DB) private readonly handle: DbHandle) {}

  async findByMessageId(messageId: string): Promise<IncomingMessageRow | undefined> {
    return this.handle.db.query.incomingMessages.findFirst({
      where: eq(incomingMessages.messageId, messageId),
    });
  }

  async insert(values: NewIncomingMessage): Promise<IncomingMessageRow> {
    const [row] = await this.handle.db.insert(incomingMessages).values(values).returning();
    return row;
  }
}

