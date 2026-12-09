import { Injectable } from '@nestjs/common';
import type { SyncAdapter, SyncPayload, SyncResult } from './sync-adapter';

@Injectable()
export class MockNotionAdapter implements SyncAdapter {
  readonly channel = 'notion';

  async send(payload: SyncPayload): Promise<SyncResult> {
    const externalId = `notion-page-${payload.messageId}`;

    return {
      externalId,
      response: {
        title: `[${payload.urgency.toUpperCase()}] ${payload.category} — ${payload.customerName}`,
        body: `${payload.messageText}\n\nRingkasan triase: ${payload.summary}`,
        // `.invalid` is reserved by RFC 2606, so this mock URL can never reach a real host.
        url: `https://notion.invalid/pages/${externalId}`,
      },
    };
  }
}
