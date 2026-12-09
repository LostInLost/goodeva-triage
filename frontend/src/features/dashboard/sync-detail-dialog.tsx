'use client';

import type { IncidentSync } from '@/lib/api/types';
import { SYNC_CHANNEL_LABEL, SYNC_STATUS_LABEL } from '@/lib/labels';
import { describeSyncTiming } from '@/lib/sync-delivery';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';

const TIMESTAMP = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  dateStyle: 'medium',
  timeStyle: 'medium',
});

function formatTimestamp(value: string): string {
  return `${TIMESTAMP.format(new Date(value))} WIB`;
}

function readText(record: Record<string, unknown> | null, key: string): string | null {
  const value = record?.[key];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

interface SyncDetailDialogProps {
  sync: IncidentSync;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SyncDetailDialog({ sync, open, onOpenChange }: SyncDetailDialogProps) {
  const title = readText(sync.response, 'title');
  const body = readText(sync.response, 'body');
  const url = readText(sync.response, 'url');
  const to = readText(sync.response, 'to');
  const text = readText(sync.response, 'text');
  const channel = SYNC_CHANNEL_LABEL[sync.channel];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Detail sinkronisasi {channel}</DialogTitle>
        <DialogDescription>
          {SYNC_STATUS_LABEL[sync.status]} · {describeSyncTiming(sync)} ·{' '}
          {sync.attempts} percobaan
        </DialogDescription>

        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          <dt className="text-muted-foreground">Antre</dt>
          <dd>{formatTimestamp(sync.enqueued_at)}</dd>
          {sync.sent_at && (
            <>
              <dt className="text-muted-foreground">Terkirim</dt>
              <dd>{formatTimestamp(sync.sent_at)}</dd>
            </>
          )}
          <dt className="text-muted-foreground">ID eksternal</dt>
          <dd className="font-mono break-all">{sync.external_id ?? '—'}</dd>
          {sync.last_error && (
            <>
              <dt className="text-urg-critical-ink">Error</dt>
              <dd className="break-words text-urg-critical-ink">{sync.last_error}</dd>
            </>
          )}
        </dl>

        <section className="mt-4 space-y-2" aria-label={`Data yang dikirim ke ${channel}`}>
          {sync.response ? (
            sync.channel === 'notion' ? (
              <>
                <p className="text-xs font-medium text-muted-foreground">Tiket Notion</p>
                <p className="text-sm font-semibold">{title ?? '—'}</p>
                {url && (
                  <p className="font-mono text-[11px] break-all text-muted-foreground">{url}</p>
                )}
                {body && (
                  <pre className="max-h-56 overflow-auto rounded-md bg-muted/60 p-3 text-xs leading-relaxed whitespace-pre-wrap">
                    {body}
                  </pre>
                )}
              </>
            ) : (
              <>
                <p className="text-xs font-medium text-muted-foreground">Balasan WhatsApp</p>
                <p className="text-xs">
                  Ke: <span className="font-mono">{to ?? '—'}</span>
                </p>
                {text && (
                  <pre className="max-h-56 overflow-auto rounded-md bg-muted/60 p-3 text-xs leading-relaxed whitespace-pre-wrap">
                    {text}
                  </pre>
                )}
              </>
            )
          ) : (
            <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
              Belum ada data yang dikirim untuk kanal ini.
            </p>
          )}
        </section>

        <details className="mt-4">
          <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
            Payload mentah (JSON)
          </summary>
          <pre className="mt-2 max-h-56 overflow-auto rounded-md bg-muted/60 p-3 text-[11px] whitespace-pre-wrap">
            {sync.response ? JSON.stringify(sync.response, null, 2) : 'null'}
          </pre>
        </details>
      </DialogContent>
    </Dialog>
  );
}
