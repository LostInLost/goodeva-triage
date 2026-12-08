import { Body, Controller, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { IngestionService } from './ingestion.service';

@Controller('webhooks')
export class IngestionController {
  constructor(private readonly ingestion: IngestionService) {}

  @Post('incoming-message')
  async receive(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Record<string, unknown>> {
    const { message, duplicate } = await this.ingestion.ingest(body);

    response.status(duplicate ? 200 : 202);

    return {
      duplicate,
      data: {
        id: message.id,
        message_id: message.messageId,
        sender_phone: message.senderPhone,
        customer_name: message.customerName,
        status: message.status,
        received_at: message.receivedAt.toISOString(),
      },
    };
  }
}

