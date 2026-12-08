import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { isUniqueViolation } from '../../common/database-errors';
import {
  IncomingMessagesRepository,
  type IncomingMessageRow,
} from '../../database/repositories/incoming-messages.repository';
import { incomingMessageSchema } from './ingestion.schema';

export interface IngestResult {
  message: IncomingMessageRow;
  duplicate: boolean;
}

@Injectable()
export class IngestionService {
  constructor(private readonly messages: IncomingMessagesRepository) {}

  async ingest(body: unknown): Promise<IngestResult> {
    const parsed = incomingMessageSchema.safeParse(body);

    if (!parsed.success) {
      throw new UnprocessableEntityException({
        statusCode: 422,
        message: 'Validation failed',
        errors: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    const payload = parsed.data;
    const rawPayload = (typeof body === 'object' && body !== null ? body : {}) as Record<
      string,
      unknown
    >;

    try {
      const message = await this.messages.insert({
        messageId: payload.message_id,
        senderPhone: payload.sender_phone,
        customerName: payload.customer_name,
        messageText: payload.message_text,
        receivedAt: new Date(payload.timestamp),
        rawPayload,
      });

      return { message, duplicate: false };
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }

      const existing = await this.messages.findByMessageId(payload.message_id);
      if (!existing) {
        throw error;
      }

      return { message: existing, duplicate: true };
    }
  }
}

