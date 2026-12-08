'use client';

import { RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useHealth } from './use-health';

export function HealthCard() {
  const { data, error, isError, isFetching, isPending, refetch } = useHealth();
  const healthy = Boolean(data && data.status === 'ok' && data.db === 'up');

  const dotClass = isPending
    ? 'bg-muted-foreground/40'
    : healthy
      ? 'bg-urg-low'
      : 'bg-urg-critical';

  const label = isPending
    ? 'Memeriksa status...'
    : isError
      ? 'API tidak terjangkau'
      : healthy
        ? 'API & database sehat'
        : 'API terdegradasi';

  return (
    <div className="flex items-center gap-2.5 rounded-full border bg-card px-3 py-1.5 text-xs shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
      <span className={cn('size-2 rounded-full', dotClass)} aria-hidden />
      <span className={cn('font-medium', !healthy && !isPending && 'text-urg-critical-ink')}>
        {label}
      </span>
      {data && (
        <span className="font-mono text-[11px] text-muted-foreground">v{data.version}</span>
      )}
      {isError && error instanceof Error && (
        <span className="sr-only">{error.message}</span>
      )}
      <button
        type="button"
        onClick={() => void refetch()}
        disabled={isFetching}
        aria-label="Periksa ulang status API"
        className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
      >
        <RefreshCw className={cn('size-3.5', isFetching && 'animate-spin')} aria-hidden />
      </button>
    </div>
  );
}
