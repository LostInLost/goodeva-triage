import { z } from 'zod';

export const E164_PHONE = /^\+[1-9]\d{7,14}$/;

export const incomingMessageSchema = z.object({
  message_id: z.string().min(1).max(128),
  sender_phone: z.string().regex(E164_PHONE, 'sender_phone must be in E.164 format'),
  customer_name: z.string().min(1).max(200),
  message_text: z.string().min(1).max(4000),
  timestamp: z.iso.datetime({ offset: false }),
});

export type IncomingMessagePayload = z.infer<typeof incomingMessageSchema>;

