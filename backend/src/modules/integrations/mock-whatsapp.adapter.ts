import { Injectable } from '@nestjs/common';
import { maskPhone } from '../../common/mask';
import type { SyncAdapter, SyncPayload, SyncResult } from './sync-adapter';

const URGENCY_COPY: Record<string, string> = {
  low: 'rendah',
  medium: 'sedang',
  high: 'tinggi',
  critical: 'kritis',
};

@Injectable()
export class MockWhatsappAdapter implements SyncAdapter {
  readonly channel = 'whatsapp';

  async send(payload: SyncPayload): Promise<SyncResult> {
    const urgency = URGENCY_COPY[payload.urgency] ?? payload.urgency;

    return {
      externalId: `wa-message-${payload.messageId}`,
      response: {
        to: maskPhone(payload.senderPhone),
        text: `Halo ${payload.customerName}, laporan Anda dengan prioritas ${urgency} sudah kami terima dan akan ditindaklanjuti tim support. Terima kasih.`,
      },
    };
  }
}
