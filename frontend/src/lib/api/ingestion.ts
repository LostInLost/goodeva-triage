import { sendJson } from './client';

export interface SimulatedMessagePayload {
  message_id: string;
  sender_phone: string;
  customer_name: string;
  message_text: string;
  timestamp: string;
}

export interface IncomingMessageResponse {
  duplicate: boolean;
  data: {
    id: string;
    message_id: string;
    sender_phone: string;
    customer_name: string;
    status: string;
    received_at: string;
  };
}

export function sendIncomingMessage(
  payload: SimulatedMessagePayload,
): Promise<IncomingMessageResponse> {
  return sendJson<IncomingMessageResponse>(
    '/api/webhooks/incoming-message',
    'POST',
    payload,
  );
}

