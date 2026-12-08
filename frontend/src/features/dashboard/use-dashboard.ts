'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchIncidents,
  fetchMetrics,
  overrideTriage,
  requeueTriage,
  retrySync,
  type IncidentFilters,
} from '@/lib/api/dashboard';
import type { SyncChannel, TriageCategory } from '@/lib/api/types';

export function useDashboardMetrics() {
  return useQuery({
    queryKey: ['dashboard', 'metrics'],
    queryFn: fetchMetrics,
    refetchInterval: 15_000,
  });
}

export function useIncidents(filters: IncidentFilters) {
  return useQuery({
    queryKey: ['dashboard', 'incidents', filters],
    queryFn: () => fetchIncidents(filters),
    refetchInterval: 10_000,
  });
}

export function useOverrideCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { id: string; category: TriageCategory }) =>
      overrideTriage(input.id, input.category),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useRetrySync() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { id: string; channel: SyncChannel }) =>
      retrySync(input.id, input.channel),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useRequeueTriage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { id: string }) => requeueTriage(input.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
