'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type {
  Incident,
  SyncChannel,
  TriageCategory,
  TriageUrgency,
} from '@/lib/api/types';

const CATEGORIES: TriageCategory[] = ['bug', 'billing', 'feature_request', 'general_inquiry'];

const URGENCY_VARIANT: Record<TriageUrgency, 'destructive' | 'secondary' | 'outline'> = {
  critical: 'destructive',
  high: 'destructive',
  medium: 'secondary',
  low: 'outline',
};

interface IncidentCardProps {
  incident: Incident;
  overriding: boolean;
  retrying: boolean;
  onOverride: (id: string, category: TriageCategory) => void;
  onRetry: (id: string, channel: SyncChannel) => void;
}

export function IncidentCard({
  incident,
  overriding,
  retrying,
  onOverride,
  onRetry,
}: IncidentCardProps) {
  const triage = incident.triage;
  const [category, setCategory] = useState<TriageCategory>(
    triage?.category ?? 'general_inquiry',
  );

  const canOverride = Boolean(triage) && category !== triage?.category && !overriding;

  return (
    <Card className="gap-3 py-4">
      <CardHeader className="px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">{incident.customer_name}</CardTitle>
          <time className="text-xs text-muted-foreground" dateTime={incident.received_at}>
            {new Date(incident.received_at).toLocaleString('id-ID')}
          </time>
        </div>
        <p className="font-mono text-xs text-muted-foreground">{incident.message_id}</p>
      </CardHeader>

      <CardContent className="space-y-3 px-4">
        <p className="text-sm">{incident.message_text}</p>

        {triage ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{triage.category}</Badge>
              <Badge variant={URGENCY_VARIANT[triage.urgency]}>{triage.urgency}</Badge>
              <Badge variant="outline">{triage.sentiment}</Badge>
              <Badge variant="outline">{triage.source}</Badge>
              <Badge variant="outline">{incident.status}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{triage.summary}</p>

            <div className="flex flex-wrap items-end gap-2">
              <label
                className="text-xs font-medium text-muted-foreground"
                htmlFor={`category-${incident.id}`}
              >
                Ubah kategori
              </label>
              <select
                id={`category-${incident.id}`}
                className="h-8 rounded-md border bg-background px-2 text-sm"
                value={category}
                onChange={(event) => setCategory(event.target.value as TriageCategory)}
              >
                {CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                variant="secondary"
                disabled={!canOverride}
                onClick={() => onOverride(incident.id, category)}
              >
                {overriding ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Belum ada hasil triase.</p>
        )}

        {incident.syncs.length > 0 && (
          <div className="space-y-2 border-t pt-3">
            {incident.syncs.map((sync) => (
              <div
                key={sync.channel}
                className="flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium">{sync.channel}</span>
                  <Badge
                    variant={
                      sync.status === 'sent'
                        ? 'secondary'
                        : sync.status === 'failed' || sync.status === 'dead'
                          ? 'destructive'
                          : 'outline'
                    }
                  >
                    {sync.status}
                  </Badge>
                  <span className="text-muted-foreground">attempts: {sync.attempts}</span>
                  {sync.last_error && (
                    <span className="text-destructive">{sync.last_error}</span>
                  )}
                </div>
                {(sync.status === 'failed' || sync.status === 'dead') && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={retrying}
                    onClick={() => onRetry(incident.id, sync.channel)}
                  >
                    Retry
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

