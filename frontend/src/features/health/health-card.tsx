'use client';

import { Button } from '@/components/ui/button';
import { useHealth } from './use-health';

export function HealthCard() {
  const { data, error, isError, isFetching, isPending, refetch } = useHealth();

  if (isPending) {
    return <p className="text-sm text-muted-foreground">Checking API status...</p>;
  }

  if (isError) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-destructive">
          Cannot reach the API: {error instanceof Error ? error.message : 'unknown error'}
        </p>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const healthy = data.status === 'ok';

  return (
    <div className="space-y-3">
      <p className="text-sm">
        API: <span className="font-semibold">{healthy ? 'operational' : 'degraded'}</span>
        {' · '}
        database: <span className="font-semibold">{data.db}</span>
        {' · '}
        version: <span className="font-mono">{data.version}</span>
      </p>
      <p className="text-xs text-muted-foreground">Last check: {new Date(data.time).toLocaleString()}</p>
      <Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isFetching}>
        {isFetching ? 'Refreshing...' : 'Refresh'}
      </Button>
    </div>
  );
}

