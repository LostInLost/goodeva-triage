import { Injectable } from '@nestjs/common';
import type { SyncAdapter, SyncPayload, SyncResult } from './sync-adapter';

@Injectable()
export class MockNotionAdapter implements SyncAdapter {
  readonly channel = 'notion';

  async send(payload: SyncPayload): Promise<SyncResult> {
    return { externalId: `notion-page-${payload.messageId}` };
  }
}

