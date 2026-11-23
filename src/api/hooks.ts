import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { usePrefs } from "../lib/prefs";
import { api } from "./client";

export const keys = {
  status: (p: string | null) => ["status", p] as const,
  approvals: (s: string) => ["approvals", s] as const,
};

export function useStatus() {
  const { provider } = usePrefs();
  return useQuery({
    queryKey: keys.status(provider),
    queryFn: () => api.status(provider ?? undefined),
    refetchInterval: 30_000,
    placeholderData: keepPreviousData,
  });
}

export function useTestMessages() {
  return useQuery({ queryKey: ["test-messages"], queryFn: api.testMessages, staleTime: Infinity });
}

export function usePendingApprovals(pollMs = 10_000) {
  return useQuery({ queryKey: keys.approvals("pending"), queryFn: () => api.approvals("pending"), refetchInterval: pollMs });
}
