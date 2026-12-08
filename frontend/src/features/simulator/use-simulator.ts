'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { sendIncomingMessage } from '@/lib/api/ingestion';

export function useSendSimulatedMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: sendIncomingMessage,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

