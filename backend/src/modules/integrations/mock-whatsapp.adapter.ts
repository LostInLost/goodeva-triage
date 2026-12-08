import { Injectable } from '@nestjs/common';
import type { SyncAdapter, SyncPayload, SyncResult } from './sync-adapter';

@Injectable()
export class MockWhatsappAdapter implements SyncAdapter {
  readonly channel = 'whatsapp';

  async send(payload: SyncPayload): Promise<SyncResult> {
    return { externalId: `wa-message-${payload.messageId}` };
  }
}

