/**
 * Masks the middle digits of a phone number so logs and integration payloads never
 * carry a full number. The full value stays in `incoming_messages.sender_phone`.
 */
export function maskPhone(phone: string): string {
  const trimmed = phone.trim();

  if (trimmed.length < 8) {
    return '***';
  }

  const prefix = trimmed.slice(0, 5);
  const suffix = trimmed.slice(-3);
  const masked = '*'.repeat(Math.max(trimmed.length - 8, 3));

  return `${prefix}${masked}${suffix}`;
}
