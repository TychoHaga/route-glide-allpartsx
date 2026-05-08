import { useSyncExternalStore } from 'react';

/**
 * Lightweight global store for realtime channel health.
 * Updated by SupabaseDataContext, consumed by UI (SyncStatus).
 */

export type RealtimeStatus = 'connecting' | 'live' | 'reconnecting' | 'offline';

let currentStatus: RealtimeStatus = 'connecting';
const listeners = new Set<() => void>();

export function setRealtimeStatus(status: RealtimeStatus) {
  if (currentStatus === status) return;
  currentStatus = status;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): RealtimeStatus {
  return currentStatus;
}

export function useRealtimeStatus(): RealtimeStatus {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
