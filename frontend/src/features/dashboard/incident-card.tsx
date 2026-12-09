'use client';

import { useState } from 'react';
import {
  Database,
  Frown,
  Meh,
  MessageCircle,
  RotateCcw,
  Smile,
  Sparkles,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  CATEGORY_LABEL,
  labelForFilterKind,
  SENTIMENT_LABEL,
  SOURCE_LABEL,
  STATUS_LABEL,
  SYNC_CHANNEL_LABEL,
  SYNC_STATUS_LABEL,
  URGENCY_LABEL,
} from '@/lib/labels';
import type {
  Incident,
  MessageStatus,
  SyncChannel,
  SyncStatus,
  TriageCategory,
  TriageSentiment,
  TriageUrgency,
} from '@/lib/api/types';
import { describeSyncDelivery, describeSyncTiming } from '@/lib/sync-delivery';
import { Chip } from './chip';
import { SyncDetailDialog } from './sync-detail-dialog';

const CATEGORIES: TriageCategory[] = ['bug', 'billing', 'feature_request', 'general_inquiry'];

const CATEGORY_STYLE: Record<TriageCategory, string> = {
  bug: 'bg-cat-bug-soft text-cat-bug-ink',
  billing: 'bg-cat-billing-soft text-cat-billing-ink',
  feature_request: 'bg-cat-feature-soft text-cat-feature-ink',
  general_inquiry: 'bg-cat-general-soft text-cat-general-ink',
};

const URGENCY_STYLE: Record<TriageUrgency, { chip: string; border: string }> = {
  low: { chip: 'bg-urg-low-soft text-urg-low-ink', border: 'border-urg-low/35' },
  medium: { chip: 'bg-urg-medium-soft text-urg-medium-ink', border: 'border-urg-medium/45' },
  high: { chip: 'bg-urg-high-soft text-urg-high-ink', border: 'border-urg-high/40' },
  critical: {
    chip: 'bg-urg-critical-soft text-urg-critical-ink',
    border: 'border-urg-critical/35',
  },
};

const SENTIMENT: Record<TriageSentiment, { icon: LucideIcon; style: string }> = {
  positive: { icon: Smile, style: 'bg-sent-positive-soft text-sent-positive-ink' },
  neutral: { icon: Meh, style: 'bg-sent-neutral-soft text-sent-neutral-ink' },
  negative: {
    icon: Frown,
    style: 'bg-sent-negative-soft text-sent-negative-ink',
  },
};

const STATUS_STYLE: Record<MessageStatus, string> = {
  received: 'bg-sync-sending-soft text-sync-sending-ink',
  processing: 'bg-sync-pending-soft text-sync-pending-ink',
  triaged: 'bg-muted text-muted-foreground',
  filtered: 'bg-cat-general-soft text-cat-general-ink',
  failed: 'bg-sync-failed-soft text-sync-failed-ink',
};

const SYNC_STYLE: Record<SyncStatus, string> = {
  pending: 'bg-sync-pending-soft text-sync-pending-ink',
  sending: 'bg-sync-sending-soft text-sync-sending-ink',
  sent: 'bg-sync-sent-soft text-sync-sent-ink',
  failed: 'bg-sync-failed-soft text-sync-failed-ink',
  dead: 'bg-sync-dead-soft text-sync-dead-ink',
};

const CHANNEL_ICON: Record<SyncChannel, LucideIcon> = {
  notion: Database,
  whatsapp: MessageCircle,
};

const DATE_FORMAT = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

interface IncidentCardProps {
  incident: Incident;
  index: number;
  overriding: boolean;
  retrying: boolean;
  requeuing: boolean;
  onOverride: (id: string, category: TriageCategory) => void;
  onRetry: (id: string, channel: SyncChannel) => void;
  onRequeue: (id: string) => void;
}

export function IncidentCard({
  incident,
  index,
  overriding,
  retrying,
  requeuing,
  onOverride,
  onRetry,
  onRequeue,
}: IncidentCardProps) {
  const triage = incident.triage;
  const filter = incident.filter;
  // The server category only exists after triage finishes, and the card can mount while
  // the message is still `received`. Keep a local draft for the operator's edit instead of
  // copying the first (empty) server value into state, so the select follows triage.
  const [draftCategory, setDraftCategory] = useState<TriageCategory | null>(null);
  const [detailChannel, setDetailChannel] = useState<SyncChannel | null>(null);
  const category: TriageCategory = draftCategory ?? triage?.category ?? 'general_inquiry';
  const detailSync =
    incident.syncs.find((sync) => sync.channel === detailChannel) ?? null;

  const sentiment = triage ? SENTIMENT[triage.sentiment] : null;
  const categoryChanged = Boolean(triage) && category !== triage?.category;
  const showSummary = Boolean(triage && triage.summary !== incident.message_text);
  const cardBorder = triage
    ? URGENCY_STYLE[triage.urgency].border
    : incident.status === 'filtered'
      ? 'border-border'
      : URGENCY_STYLE.medium.border;

  return (
    <article
      className={cn(
        'feed-item rounded-xl border bg-card shadow-[0_1px_2px_rgba(16,24,40,0.05)]',
        cardBorder,
      )}
      style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
    >
      <div className="flex flex-col gap-5 p-4 sm:flex-row sm:items-start sm:p-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold">{incident.customer_name}</h3>
            {triage && (
              <Chip className={URGENCY_STYLE[triage.urgency].chip} dot>
                {URGENCY_LABEL[triage.urgency]}
              </Chip>
            )}
            {!triage && filter?.decision === 'skip' && (
              <Chip className="bg-cat-general-soft text-cat-general-ink">
                difilter: {labelForFilterKind(filter.kind)}
              </Chip>
            )}
            {incident.status !== 'triaged' && (
              <Chip className={STATUS_STYLE[incident.status]}>
                {STATUS_LABEL[incident.status]}
              </Chip>
            )}
          </div>

          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
            <span className="font-mono">{incident.message_id}</span>
            <span aria-hidden>·</span>
            <time dateTime={incident.received_at}>
              {DATE_FORMAT.format(new Date(incident.received_at))}
            </time>
            {filter && !triage && filter.confidence !== null && (
              <>
                <span aria-hidden>·</span>
                <span>
                  peluang perlu triase {Math.round(filter.confidence * 100)}%
                  {filter.model ? ` (${filter.model})` : ''}
                </span>
              </>
            )}
          </p>

          <p className="mt-3 max-w-[70ch] text-sm leading-relaxed">{incident.message_text}</p>

          {triage && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <Chip className={CATEGORY_STYLE[triage.category]}>
                {CATEGORY_LABEL[triage.category]}
              </Chip>
              {sentiment && (
                <Chip className={sentiment.style}>
                  <sentiment.icon className="size-3" aria-hidden />
                  {SENTIMENT_LABEL[triage.sentiment]}
                </Chip>
              )}
              <Chip className="bg-muted text-muted-foreground">
                sumber: {SOURCE_LABEL[triage.source] ?? triage.source}
              </Chip>
            </div>
          )}

          {showSummary && triage && (
            <div className="mt-3 flex max-w-[70ch] gap-2 rounded-lg bg-primary/5 px-3 py-2">
              <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
              <p className="text-xs leading-relaxed text-secondary-foreground">
                <span className="font-medium text-primary">Ringkasan AI</span>
                {' · '}
                {triage.summary}
              </p>
            </div>
          )}
        </div>

        <aside className="space-y-4 border-t pt-4 sm:w-64 sm:shrink-0 sm:border-t-0 sm:pt-0">
          {triage ? (
            <div className="space-y-1.5">
              <label
                className="block text-xs font-medium text-muted-foreground"
                htmlFor={`category-${incident.id}`}
              >
                Kategori
              </label>
              <select
                id={`category-${incident.id}`}
                className="h-8 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={category}
                onChange={(event) => setDraftCategory(event.target.value as TriageCategory)}
              >
                {CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {CATEGORY_LABEL[option]}
                  </option>
                ))}
              </select>
              {categoryChanged ? (
                <Button
                  size="sm"
                  className="w-full"
                  disabled={overriding}
                  onClick={() => onOverride(incident.id, category)}
                >
                  {overriding ? 'Menyimpan...' : 'Simpan kategori'}
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground">Kategori sesuai.</p>
              )}
            </div>
          ) : incident.status === 'filtered' ? (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                Pesan ini tidak dianalisis LLM karena difilter Jev
                {filter?.error ? ' (filter error)' : ''}.
              </p>
              <Button
                size="sm"
                variant="outline"
                className="w-full"
                disabled={requeuing}
                onClick={() => onRequeue(incident.id)}
              >
                {requeuing ? 'Memproses...' : 'Triase manual'}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Belum ada hasil triase.</p>
          )}

          {(triage || incident.syncs.length > 0) && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">Sinkronisasi</p>
              {incident.syncs.length > 0 ? (
                incident.syncs.map((sync) => {
                  const Icon = CHANNEL_ICON[sync.channel];
                  const canRetry = sync.status === 'failed' || sync.status === 'dead';
                  const delivery = describeSyncDelivery(sync);
                  const timing = describeSyncTiming(sync);
                  const channelLabel = SYNC_CHANNEL_LABEL[sync.channel];

                  return (
                    <div key={sync.channel} className="space-y-0.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-1.5">
                          <Icon className="size-3.5 text-muted-foreground" aria-hidden />
                          <span className="font-medium">
                            {SYNC_CHANNEL_LABEL[sync.channel]}
                          </span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Chip className={SYNC_STYLE[sync.status]} dot>
                            {SYNC_STATUS_LABEL[sync.status]}
                          </Chip>
                          {canRetry && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 border-urg-critical/30 px-2 text-urg-critical-ink hover:bg-urg-critical-soft"
                              disabled={retrying}
                              aria-label={`Retry sync ${SYNC_CHANNEL_LABEL[sync.channel]}`}
                              onClick={() => onRetry(incident.id, sync.channel)}
                            >
                              <RotateCcw className="size-3" aria-hidden />
                              Retry
                            </Button>
                          )}
                        </span>
                      </div>
                      <p className="pl-5 text-[11px] text-muted-foreground">
                        {timing}
                        {sync.attempts > 1 && <> · percobaan {sync.attempts}</>}
                        {sync.last_error && (
                          <>
                            {' · '}
                            <span className="text-urg-critical-ink">{sync.last_error}</span>
                          </>
                        )}
                        {' · '}
                        <button
                          type="button"
                          className="rounded font-medium text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                          aria-label={`Lihat detail ${channelLabel}`}
                          onClick={() => setDetailChannel(sync.channel)}
                        >
                          Detail
                        </button>
                      </p>
                      {delivery && (
                        <p className="pl-5 text-[11px] text-muted-foreground">
                          <span className="font-medium">{delivery.label}</span>
                          {' · '}
                          <span className="line-clamp-2">{delivery.detail}</span>
                        </p>
                      )}
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-muted-foreground">Belum ada baris sinkronisasi.</p>
              )}
            </div>
          )}
        </aside>
      </div>

      {detailSync && (
        <SyncDetailDialog
          sync={detailSync}
          open={detailChannel !== null}
          onOpenChange={(open) => {
            if (!open) {
              setDetailChannel(null);
            }
          }}
        />
      )}
    </article>
  );
}
