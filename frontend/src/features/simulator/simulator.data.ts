import type { SimulatedMessagePayload } from '@/lib/api/ingestion';

export interface MessagePreset {
  label: string;
  text: string;
}

export const MESSAGE_PRESETS: MessagePreset[] = [
  {
    label: 'Bug kritis',
    text: 'Aplikasi force close saat klik bayar, tolong segera diperbaiki.',
  },
  {
    label: 'Tagihan',
    text: 'Tagihan saya salah, saya diminta bayar dua kali bulan ini.',
  },
  {
    label: 'Fitur',
    text: 'Tolong tambahkan fitur export laporan ke Excel ya.',
  },
  {
    label: 'Spam',
    text: 'Promo diskon 90% hari ini, klik link sekarang juga!',
  },
  {
    label: 'Sapaan',
    text: 'Selamat pagi, jam operasional layanan pelanggan jam berapa?',
  },
];

const FIRST_NAMES = [
  'Budi',
  'Siti',
  'Andi',
  'Rina',
  'Dewi',
  'Agus',
  'Maya',
  'Fajar',
  'Intan',
  'Reza',
];

const LAST_NAMES = [
  'Santoso',
  'Aminah',
  'Wijaya',
  'Kartika',
  'Lestari',
  'Pratama',
  'Saputra',
  'Nugroho',
  'Maulida',
  'Hakim',
];

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

export function randomName(): string {
  return `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
}

export function randomPhone(): string {
  const digits = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10)).join('');
  return `+628${digits}`;
}

export function isValidPhone(phone: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(phone.trim());
}

export function buildSimulatedMessage(input: {
  customerName: string;
  senderPhone: string;
  messageText: string;
  now?: Date;
}): SimulatedMessagePayload {
  return {
    message_id: crypto.randomUUID(),
    sender_phone: input.senderPhone.trim(),
    customer_name: input.customerName.trim(),
    message_text: input.messageText.trim(),
    timestamp: (input.now ?? new Date()).toISOString(),
  };
}

