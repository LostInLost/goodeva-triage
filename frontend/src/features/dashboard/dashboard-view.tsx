'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type {
  MessageStatus,
  SyncChannel,
  TriageCategory,
  TriageUrgency,
} from '@/lib/api/types';
import { IncidentCard } from './incident-card';
import { MetricsCards } from './metrics-cards';
import {
  useDashboardMetrics,
  useIncidents,
  useOverrideCategory,
  useRetrySync,
} from './use-dashboard';

const CATEGORIES: TriageCategory[] = ['bug', 'billing', 'feature_request', 'general_inquiry'];
const URGENCIES: TriageUrgency[] = ['low', 'medium', 'high', 'critical'];
const STATUSES: MessageStatus[] = ['received', 'processing', 'triaged', 'failed'];

interface FilterState {
  category: TriageCategory | '';
  urgency: TriageUrgency | '';
  status: MessageStatus | '';
}

export function DashboardView() {
  const [filters, setFilters] = useState<FilterState>({
    category: '',
    urgency: '',
    status: '',
  });

  const metrics = useDashboardMetrics();
  const incidents = useIncidents(filters);
  const override = useOverrideCategory();
  const retry = useRetrySync();

  const updateFilter = <K extends keyof FilterState>(key: K, value: FilterState[K]): void => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const handleOverride = (id: string, category: TriageCategory): void => {
    override.mutate({ id, category });
  };

  const handleRetry = (id: string, channel: SyncChannel): void => {
    retry.mutate({ id, channel });
  };

  return (
    <div className="space-y-6">
      <MetricsCards
        metrics={metrics.data}
        isLoading={metrics.isLoading}
        isError={metrics.isError}
      />

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Incident feed</h2>
            <p className="text-xs text-muted-foreground">
              {incidents.data ? `${incidents.data.total} pesan` : 'Memuat...'}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="filter-category">
              Kategori
              <select
                id="filter-category"
                className="mt-1 block h-8 rounded-md border bg-background px-2 text-sm"
                value={filters.category}
                onChange={(event) =>
                  updateFilter('category', event.target.value as FilterState['category'])
                }
              >
                <option value="">Semua</option>
                {CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-medium text-muted-foreground" htmlFor="filter-urgency">
              Urgensi
              <select
                id="filter-urgency"
                className="mt-1 block h-8 rounded-md border bg-background px-2 text-sm"
                value={filters.urgency}
                onChange={(event) =>
                  updateFilter('urgency', event.target.value as FilterState['urgency'])
                }
              >
                <option value="">Semua</option>
                {URGENCIES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-medium text-muted-foreground" htmlFor="filter-status">
              Status
              <select
                id="filter-status"
                className="mt-1 block h-8 rounded-md border bg-background px-2 text-sm"
                value={filters.status}
                onChange={(event) =>
                  updateFilter('status', event.target.value as FilterState['status'])
                }
              >
                <option value="">Semua</option>
                {STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void incidents.refetch();
                void metrics.refetch();
              }}
            >
              Refresh
            </Button>
          </div>
        </div>

        {incidents.isLoading && (
          <div className="space-y-3" aria-hidden>
            {[0, 1, 2].map((index) => (
              <div key={index} className="h-32 animate-pulse rounded-xl border bg-muted/40" />
            ))}
          </div>
        )}

        {incidents.isError && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
            <span>Gagal memuat incident feed.</span>
            <Button variant="outline" size="sm" onClick={() => void incidents.refetch()}>
              Coba lagi
            </Button>
          </div>
        )}

        {incidents.isSuccess && incidents.data.items.length === 0 && (
          <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            Tidak ada insiden yang cocok dengan filter ini.
          </p>
        )}

        <div className="space-y-3">
          {incidents.data?.items.map((incident) => (
            <IncidentCard
              key={incident.id}
              incident={incident}
              overriding={override.isPending}
              retrying={retry.isPending}
              onOverride={handleOverride}
              onRetry={handleRetry}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

