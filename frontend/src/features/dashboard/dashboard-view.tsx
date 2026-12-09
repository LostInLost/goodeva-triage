'use client';

import { useState } from 'react';
import { Inbox, RefreshCw, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CATEGORY_LABEL, STATUS_LABEL, URGENCY_LABEL } from '@/lib/labels';
import type {
  MessageStatus,
  SyncChannel,
  TriageCategory,
  TriageUrgency,
} from '@/lib/api/types';
import { Chip } from './chip';
import { IncidentCard } from './incident-card';
import { MetricsStrip } from './metrics-strip';
import {
  useDashboardMetrics,
  useIncidents,
  useOverrideCategory,
  useRequeueTriage,
  useRetrySync,
} from './use-dashboard';

const CATEGORIES: TriageCategory[] = ['bug', 'billing', 'feature_request', 'general_inquiry'];
const URGENCIES: TriageUrgency[] = ['low', 'medium', 'high', 'critical'];
const STATUSES: MessageStatus[] = ['received', 'processing', 'triaged', 'filtered', 'failed'];

interface FilterState {
  category: TriageCategory | '';
  urgency: TriageUrgency | '';
  status: MessageStatus | '';
}

const SELECT_CLASS =
  'mt-1 block h-8 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto';

export function DashboardView() {
  const [filters, setFilters] = useState<FilterState>({
    category: '',
    urgency: '',
    status: '',
  });

  const metrics = useDashboardMetrics();
  const incidents = useIncidents(filters);
  const override = useOverrideCategory();
  const requeue = useRequeueTriage();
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

  const handleRequeue = (id: string): void => {
    requeue.mutate({ id });
  };

  return (
    <div className="space-y-6">
      <MetricsStrip
        metrics={metrics.data}
        isLoading={metrics.isLoading}
        isError={metrics.isError}
      />

      <section aria-labelledby="feed-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 id="feed-heading" className="text-lg font-semibold">
              Incident feed
            </h2>
            {incidents.data && (
              <Chip className="bg-primary/10 text-primary">{incidents.data.total} pesan</Chip>
            )}
          </div>

          <div className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
            <label
              className="min-w-[6.5rem] flex-1 text-xs font-medium text-muted-foreground sm:flex-none"
              htmlFor="filter-category"
            >
              Kategori
              <select
                id="filter-category"
                className={SELECT_CLASS}
                value={filters.category}
                onChange={(event) =>
                  updateFilter('category', event.target.value as FilterState['category'])
                }
              >
                <option value="">Semua</option>
                {CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {CATEGORY_LABEL[value]}
                  </option>
                ))}
              </select>
            </label>

            <label
              className="min-w-[6.5rem] flex-1 text-xs font-medium text-muted-foreground sm:flex-none"
              htmlFor="filter-urgency"
            >
              Urgensi
              <select
                id="filter-urgency"
                className={SELECT_CLASS}
                value={filters.urgency}
                onChange={(event) =>
                  updateFilter('urgency', event.target.value as FilterState['urgency'])
                }
              >
                <option value="">Semua</option>
                {URGENCIES.map((value) => (
                  <option key={value} value={value}>
                    {URGENCY_LABEL[value]}
                  </option>
                ))}
              </select>
            </label>

            <label
              className="min-w-[6.5rem] flex-1 text-xs font-medium text-muted-foreground sm:flex-none"
              htmlFor="filter-status"
            >
              Status
              <select
                id="filter-status"
                className={SELECT_CLASS}
                value={filters.status}
                onChange={(event) =>
                  updateFilter('status', event.target.value as FilterState['status'])
                }
              >
                <option value="">Semua</option>
                {STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {STATUS_LABEL[value]}
                  </option>
                ))}
              </select>
            </label>

            <Button
              variant="outline"
              size="sm"
              className="flex-1 sm:flex-none"
              onClick={() => {
                void incidents.refetch();
                void metrics.refetch();
              }}
            >
              <RefreshCw className="size-3.5" aria-hidden />
              Refresh
            </Button>
          </div>
        </div>

        {incidents.isLoading && (
          <div className="space-y-3" aria-hidden>
            {[0, 1, 2].map((index) => (
              <div key={index} className="h-32 animate-pulse rounded-xl border bg-muted/50" />
            ))}
          </div>
        )}

        {incidents.isError && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-urg-critical/30 bg-urg-critical-soft p-4 text-sm text-urg-critical-ink">
            <span className="flex items-center gap-2">
              <TriangleAlert className="size-4" aria-hidden />
              Gagal memuat incident feed.
            </span>
            <Button variant="outline" size="sm" onClick={() => void incidents.refetch()}>
              Coba lagi
            </Button>
          </div>
        )}

        {incidents.isSuccess && incidents.data.items.length === 0 && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-6 py-12 text-center">
            <span className="rounded-full bg-primary/10 p-3 text-primary">
              <Inbox className="size-5" aria-hidden />
            </span>
            <p className="text-sm font-medium">Tidak ada insiden yang cocok</p>
            <p className="max-w-sm text-xs text-muted-foreground">
              Ubah filter kategori, urgensi, atau status untuk melihat pesan lain.
            </p>
          </div>
        )}

        <div className="space-y-3">
          {incidents.data?.items.map((incident, index) => (
            <IncidentCard
              key={incident.id}
              incident={incident}
              index={index}
              overriding={override.isPending}
              retrying={retry.isPending}
              requeuing={requeue.isPending}
              onOverride={handleOverride}
              onRetry={handleRetry}
              onRequeue={handleRequeue}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
