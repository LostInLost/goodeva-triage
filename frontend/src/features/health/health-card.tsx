'use client';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>API</span>
        <Badge variant={healthy ? 'secondary' : 'destructive'}>
          {healthy ? 'operational' : 'degraded'}
        </Badge>
        <span>database</span>
        <Badge variant={data.db === 'up' ? 'secondary' : 'destructive'}>{data.db}</Badge>
        <span className="font-mono text-xs text-muted-foreground">v{data.version}</span>
      </div>
      <p className="text-xs text-muted-foreground">Last check: {new Date(data.time).toLocaleString()}</p>
      <Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isFetching}>
        {isFetching ? 'Refreshing...' : 'Refresh'}
      </Button>
    </div>
  );
}
