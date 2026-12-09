'use client';

import { CheckCircle2, Clock3, Inbox, TriangleAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { DashboardMetrics, TriageUrgency } from '@/lib/api/types';
import { URGENCY_LABEL } from '@/lib/labels';

interface MetricsStripProps {
  metrics?: DashboardMetrics;
  isLoading: boolean;
  isError: boolean;
}

interface Metric {
  label: string;
  hint: string;
  value: number;
  icon: LucideIcon;
  iconClass: string;
}

const URGENCY_ROWS: Array<{ key: TriageUrgency; label: string; dot: string; bar: string }> = [
  { key: 'low', label: URGENCY_LABEL.low, dot: 'bg-urg-low', bar: 'bg-urg-low' },
  { key: 'medium', label: URGENCY_LABEL.medium, dot: 'bg-urg-medium', bar: 'bg-urg-medium' },
  { key: 'high', label: URGENCY_LABEL.high, dot: 'bg-urg-high', bar: 'bg-urg-high' },
  {
    key: 'critical',
    label: URGENCY_LABEL.critical,
    dot: 'bg-urg-critical',
    bar: 'bg-urg-critical',
  },
];

export function MetricsStrip({ metrics, isLoading, isError }: MetricsStripProps) {
  const total = metrics
    ? Object.values(metrics.messages).reduce((sum, value) => sum + value, 0)
    : 0;
  const triaged = metrics?.messages.triaged ?? 0;
  const waiting = (metrics?.messages.received ?? 0) + (metrics?.messages.processing ?? 0);
  const syncProblems = (metrics?.sync.dead ?? 0) + (metrics?.sync.failed ?? 0);
  const filtered = metrics?.messages.filtered ?? 0;
  const urgencyCounts = URGENCY_ROWS.map((row) => ({
    ...row,
    count: metrics?.triage.byUrgency[row.key] ?? 0,
  }));
  const urgencyTotal = urgencyCounts.reduce((sum, row) => sum + row.count, 0);

  const items: Metric[] = [
    {
      label: 'Total pesan',
      hint: 'total masuk',
      value: total,
      icon: Inbox,
      iconClass: 'bg-primary/10 text-primary',
    },
    {
      label: 'Sudah triase',
      hint: 'selesai dipilah',
      value: triaged,
      icon: CheckCircle2,
      iconClass: 'bg-urg-low-soft text-urg-low-ink',
    },
    {
      label: 'Menunggu triase',
      hint: 'dalam antrean',
      value: waiting,
      icon: Clock3,
      iconClass: 'bg-urg-medium-soft text-urg-medium-ink',
    },
    {
      label: 'Sync bermasalah',
      hint: syncProblems > 0 ? 'perlu tindakan' : 'aman',
      value: syncProblems,
      icon: TriangleAlert,
      iconClass:
        syncProblems > 0
          ? 'bg-urg-critical-soft text-urg-critical-ink'
          : 'bg-cat-general-soft text-cat-general-ink',
    },
  ];

  if (isError) {
    return (
      <p className="rounded-xl border border-urg-critical/30 bg-urg-critical-soft p-4 text-sm text-urg-critical-ink">
        Ringkasan gagal dimuat. Coba refresh halaman.
      </p>
    );
  }

  return (
    <section
      aria-label="Ringkasan operasional"
      className="overflow-hidden rounded-xl border bg-card"
    >
      <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
        {items.map((item) => (
          <div key={item.label} className="flex items-start justify-between gap-3 bg-card p-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums">
                {isLoading ? '—' : item.value}
              </p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.hint}</p>
            </div>
            <span className={`rounded-lg p-2 ${item.iconClass}`}>
              <item.icon className="size-4" aria-hidden />
            </span>
          </div>
        ))}
      </div>

      {!isLoading && urgencyTotal > 0 && (
        <div className="border-t px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            <span className="font-medium">Distribusi urgensi</span>
            {urgencyCounts.map((row) => (
              <span key={row.key} className="flex items-center gap-1.5 text-muted-foreground">
                <span className={`size-2 rounded-full ${row.dot}`} aria-hidden />
                {row.label}
                <span className="font-medium tabular-nums text-foreground">{row.count}</span>
              </span>
            ))}
            {filtered > 0 && (
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-full bg-cat-general-ink/60" aria-hidden />
                difilter
                <span className="font-medium tabular-nums text-foreground">{filtered}</span>
              </span>
            )}
          </div>
          <div
            className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-muted"
            role="img"
            aria-label={urgencyCounts.map((row) => `${row.label}: ${row.count}`).join(', ')}
          >
            {urgencyCounts.map((row) =>
              row.count > 0 ? (
                <span
                  key={row.key}
                  className={row.bar}
                  style={{ width: `${(row.count / urgencyTotal) * 100}%` }}
                />
              ) : null,
            )}
          </div>
        </div>
      )}
    </section>
  );
}
