import { Injectable } from '@nestjs/common';
import type { ChannelContentWriter } from './channel-content.writer';
import type { SyncAdapter, SyncPayload, SyncResult } from './sync-adapter';

@Injectable()
export class MockNotionAdapter implements SyncAdapter {
  readonly channel = 'notion';

  constructor(private readonly content: ChannelContentWriter) {}

  async send(payload: SyncPayload): Promise<SyncResult> {
    const externalId = `notion-page-${payload.messageId}`;
    const body = await this.content.write({ channel: this.channel, payload });

    return {
      externalId,
      response: {
        title: `[${payload.urgency.toUpperCase()}] ${payload.category} — ${payload.customerName}`,
        body,
        // `.invalid` is reserved by RFC 2606, so this mock URL can never reach a real host.
        url: `https://notion.invalid/pages/${externalId}`,
      },
    };
  }
}
