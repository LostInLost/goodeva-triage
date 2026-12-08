'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { DashboardMetrics } from '@/lib/api/types';

interface MetricsCardsProps {
  metrics?: DashboardMetrics;
  isLoading: boolean;
  isError: boolean;
}

export function MetricsCards({ metrics, isLoading, isError }: MetricsCardsProps) {
  if (isError) {
    return (
      <p className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
        Metrik gagal dimuat.
      </p>
    );
  }

  const total = metrics
    ? Object.values(metrics.messages).reduce((sum, value) => sum + value, 0)
    : 0;
  const triaged = metrics?.messages.triaged ?? 0;
  const waiting = (metrics?.messages.received ?? 0) + (metrics?.messages.processing ?? 0);
  const syncProblems = (metrics?.sync.dead ?? 0) + (metrics?.sync.failed ?? 0);

  const cards = [
    { label: 'Total pesan', value: total },
    { label: 'Sudah triase', value: triaged },
    { label: 'Menunggu triase', value: waiting },
    { label: 'Sync bermasalah', value: syncProblems },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.label} className="gap-2 py-4">
          <CardHeader className="px-4">
            <CardTitle className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {card.label}
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4">
            <p className="text-3xl font-semibold tabular-nums">
              {isLoading ? '—' : card.value}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

