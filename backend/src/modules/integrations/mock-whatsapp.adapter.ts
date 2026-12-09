import { Injectable } from '@nestjs/common';
import { maskPhone } from '../../common/mask';
import type { ChannelContentWriter } from './channel-content.writer';
import type { SyncAdapter, SyncPayload, SyncResult } from './sync-adapter';

@Injectable()
export class MockWhatsappAdapter implements SyncAdapter {
  readonly channel = 'whatsapp';

  constructor(private readonly content: ChannelContentWriter) {}

  async send(payload: SyncPayload): Promise<SyncResult> {
    const text = await this.content.write({ channel: this.channel, payload });

    return {
      externalId: `wa-message-${payload.messageId}`,
      response: {
        to: maskPhone(payload.senderPhone),
        text,
      },
    };
  }
}
