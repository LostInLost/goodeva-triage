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
import type {
  Incident,
  MessageStatus,
  SyncChannel,
  SyncStatus,
  TriageCategory,
  TriageSentiment,
  TriageUrgency,
} from '@/lib/api/types';
import { Chip } from './chip';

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

const SENTIMENT: Record<
  TriageSentiment,
  { label: string; icon: LucideIcon; style: string }
> = {
  positive: { label: 'positif', icon: Smile, style: 'bg-sent-positive-soft text-sent-positive-ink' },
  neutral: { label: 'netral', icon: Meh, style: 'bg-sent-neutral-soft text-sent-neutral-ink' },
  negative: {
    label: 'negatif',
    icon: Frown,
    style: 'bg-sent-negative-soft text-sent-negative-ink',
  },
};

const SOURCE_LABEL: Record<string, string> = {
  llm: 'AI',
  fallback: 'fallback',
  manual: 'manual',
};

const STATUS_STYLE: Record<MessageStatus, string> = {
  received: 'bg-sync-pending-soft text-sync-pending-ink',
  processing: 'bg-sync-sending-soft text-sync-sending-ink',
  triaged: 'bg-sync-sent-soft text-sync-sent-ink',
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
  onOverride: (id: string, category: TriageCategory) => void;
  onRetry: (id: string, channel: SyncChannel) => void;
}

export function IncidentCard({
  incident,
  index,
  overriding,
  retrying,
  onOverride,
  onRetry,
}: IncidentCardProps) {
  const triage = incident.triage;
  const [category, setCategory] = useState<TriageCategory>(
    triage?.category ?? 'general_inquiry',
  );

  const urgency = triage?.urgency ?? 'medium';
  const sentiment = triage ? SENTIMENT[triage.sentiment] : null;
  const categoryChanged = Boolean(triage) && category !== triage?.category;
  const showSummary = Boolean(triage && triage.summary !== incident.message_text);

  return (
    <article
      className={cn(
        'feed-item rounded-xl border bg-card p-4 shadow-[0_1px_2px_rgba(16,24,40,0.05)] sm:p-5',
        URGENCY_STYLE[urgency].border,
      )}
      style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{incident.customer_name}</h3>
          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
            {incident.message_id}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Chip className={STATUS_STYLE[incident.status]}>{incident.status}</Chip>
          <time className="text-xs text-muted-foreground" dateTime={incident.received_at}>
            {DATE_FORMAT.format(new Date(incident.received_at))}
          </time>
        </div>
      </div>

      <p className="mt-3 max-w-[70ch] text-sm leading-relaxed">{incident.message_text}</p>

      {triage ? (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Chip className={CATEGORY_STYLE[triage.category]}>{triage.category}</Chip>
            <Chip className={URGENCY_STYLE[triage.urgency].chip} dot>
              {triage.urgency}
            </Chip>
            {sentiment && (
              <Chip className={sentiment.style}>
                <sentiment.icon className="size-3" aria-hidden />
                {sentiment.label}
              </Chip>
            )}
            <Chip className="bg-muted text-muted-foreground">
              sumber: {SOURCE_LABEL[triage.source] ?? triage.source}
            </Chip>
          </div>

          {showSummary && (
            <div className="mt-3 flex gap-2 rounded-lg bg-primary/5 px-3 py-2">
              <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
              <p className="text-xs leading-relaxed text-secondary-foreground">
                <span className="font-medium text-primary">Ringkasan AI</span>
                {' · '}
                {triage.summary}
              </p>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="text-xs font-medium text-muted-foreground" htmlFor={`category-${incident.id}`}>
              Ubah kategori
            </label>
            <select
              id={`category-${incident.id}`}
              className="h-8 rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={category}
              onChange={(event) => setCategory(event.target.value as TriageCategory)}
            >
              {CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            {categoryChanged ? (
              <Button
                size="sm"
                disabled={overriding}
                onClick={() => onOverride(incident.id, category)}
              >
                {overriding ? 'Menyimpan...' : 'Simpan'}
              </Button>
            ) : (
              <span className="pb-1.5 text-xs text-muted-foreground">Kategori sesuai</span>
            )}
          </div>
        </>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">Belum ada hasil triase.</p>
      )}

      {incident.syncs.length > 0 && (
        <div className="mt-3 space-y-2 border-t border-dashed pt-3">
          {incident.syncs.map((sync) => {
            const Icon = CHANNEL_ICON[sync.channel];
            const canRetry = sync.status === 'failed' || sync.status === 'dead';

            return (
              <div
                key={sync.channel}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
                  <Icon className="size-3.5 text-muted-foreground" aria-hidden />
                  <span className="font-medium">{sync.channel}</span>
                  <Chip className={SYNC_STYLE[sync.status]} dot>
                    {sync.status}
                  </Chip>
                  <span className="text-muted-foreground">
                    percobaan {sync.attempts}
                  </span>
                  {sync.last_error && (
                    <span
                      className="max-w-[38ch] truncate text-urg-critical-ink"
                      title={sync.last_error}
                    >
                      {sync.last_error}
                    </span>
                  )}
                </div>
                {canRetry && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-urg-critical/30 text-urg-critical-ink hover:bg-urg-critical-soft"
                    disabled={retrying}
                    onClick={() => onRetry(incident.id, sync.channel)}
                  >
                    <RotateCcw className="size-3.5" aria-hidden />
                    Retry
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
