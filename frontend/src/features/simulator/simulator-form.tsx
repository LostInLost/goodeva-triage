'use client';

import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, MessageCircle, Send, Shuffle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import {
  buildSimulatedMessage,
  isValidPhone,
  MESSAGE_PRESETS,
  randomName,
  randomPhone,
} from './simulator.data';
import { useSendSimulatedMessage } from './use-simulator';

type Tone = 'ok' | 'error';

interface Feedback {
  tone: Tone;
  text: string;
}

const FIELD_CLASS =
  'h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function SimulatorForm() {
  const [customerName, setCustomerName] = useState('Budi Santoso');
  const [phone, setPhone] = useState('+6281234567890');
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const mutation = useSendSimulatedMessage();

  const nameValid = customerName.trim().length >= 2;
  const phoneValid = isValidPhone(phone);
  const messageValid = message.trim().length >= 3;
  const canSend = nameValid && phoneValid && messageValid && !mutation.isPending;

  const randomizeSender = (): void => {
    setCustomerName(randomName());
    setPhone(randomPhone());
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();

    if (!canSend) {
      return;
    }

    mutation.mutate(
      buildSimulatedMessage({
        customerName,
        senderPhone: phone,
        messageText: message,
      }),
      {
        onSuccess: (result) => {
          setFeedback({
            tone: 'ok',
            text: result.duplicate
              ? 'Pesan duplikat (200) — tidak ada baris baru.'
              : 'Diterima (202) — pesan masuk antrean triase.',
          });
          setMessage('');
          randomizeSender();
        },
        onError: (error) => {
          if (error instanceof ApiError) {
            setFeedback({
              tone: 'error',
              text:
                error.status === 422
                  ? 'Ditolak (422) — periksa nama, nomor, dan isi pesan.'
                  : `Gagal mengirim (${error.status}).`,
            });
            return;
          }

          setFeedback({ tone: 'error', text: 'Tidak dapat menghubungi webhook.' });
        },
      },
    );
  };

  return (
    <section className="rounded-xl border bg-card shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <MessageCircle className="size-4" aria-hidden />
          </span>
          <div>
            <h2 className="text-sm font-semibold">Simulasi pesan WhatsApp</h2>
            <p className="text-xs text-muted-foreground">
              Masuk ke webhook yang sama, lewat filter dan triase yang sama.
            </p>
          </div>
        </div>
        <span className="rounded-md bg-muted px-2 py-1 font-mono text-[10px] text-muted-foreground">
          POST /api/webhooks/incoming-message
        </span>
      </div>

      <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <form className="min-w-0 space-y-3" onSubmit={handleSubmit} noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="sim-name" className="text-xs font-medium text-muted-foreground">
                  Nama pengirim
                </label>
                <button
                  type="button"
                  onClick={() => setCustomerName(randomName())}
                  aria-label="Acak nama pengirim"
                  className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Shuffle className="size-3.5" aria-hidden />
                </button>
              </div>
              <input
                id="sim-name"
                className={cn(FIELD_CLASS, 'mt-1')}
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                aria-invalid={!nameValid}
                autoComplete="off"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="sim-phone" className="text-xs font-medium text-muted-foreground">
                  Nomor WhatsApp (E.164)
                </label>
                <button
                  type="button"
                  onClick={() => setPhone(randomPhone())}
                  aria-label="Acak nomor WhatsApp"
                  className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Shuffle className="size-3.5" aria-hidden />
                </button>
              </div>
              <input
                id="sim-phone"
                className={cn(FIELD_CLASS, 'mt-1 font-mono')}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                aria-invalid={!phoneValid}
                inputMode="tel"
                autoComplete="off"
              />
            </div>
          </div>

          <div>
            <label htmlFor="sim-message" className="text-xs font-medium text-muted-foreground">
              Pesan pelanggan
            </label>
            <textarea
              id="sim-message"
              className="mt-1 min-h-[72px] w-full resize-y rounded-md border border-input bg-background px-2.5 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Tulis keluhan pelanggan, atau pilih contoh di bawah."
              aria-invalid={!messageValid}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-muted-foreground">Contoh:</span>
            {MESSAGE_PRESETS.map((preset) => (
              <Button
                key={preset.label}
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-[11px]"
                onClick={() => setMessage(preset.text)}
              >
                {preset.label}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button type="submit" size="sm" disabled={!canSend}>
              <Send className="size-3.5" aria-hidden />
              {mutation.isPending ? 'Mengirim...' : 'Kirim pesan'}
            </Button>
            <p
              aria-live="polite"
              className={cn(
                'flex items-center gap-1.5 text-xs',
                feedback?.tone === 'ok' && 'text-urg-low-ink',
                feedback?.tone === 'error' && 'text-urg-critical-ink',
                !feedback && 'text-muted-foreground',
              )}
            >
              {feedback?.tone === 'ok' && <CheckCircle2 className="size-3.5" aria-hidden />}
              {feedback?.tone === 'error' && <AlertCircle className="size-3.5" aria-hidden />}
              {feedback
                ? feedback.text
                : !canSend && !mutation.isPending
                  ? 'Lengkapi nama, nomor E.164, dan pesan untuk mengirim.'
                  : 'Nama dan nomor bisa diacak untuk simulasi pengirim baru.'}
            </p>
          </div>
        </form>

        <aside className="rounded-lg bg-muted/40 p-3" aria-label="Pratinjau pesan">
          <p className="text-[11px] font-medium text-muted-foreground">Pratinjau</p>
          <div className="mt-2 rounded-xl rounded-tl-sm border bg-card p-3 shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
            <p className="text-xs font-semibold">{customerName.trim() || 'Nama pengirim'}</p>
            <p className="font-mono text-[10px] text-muted-foreground">{phone.trim() || '+62...'}</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">
              {message.trim() || 'Isi pesan akan tampil di sini.'}
            </p>
            <p className="mt-2 text-right text-[10px] text-muted-foreground">sekarang</p>
          </div>
        </aside>
      </div>
    </section>
  );
}
