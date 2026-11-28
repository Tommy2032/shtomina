/** Runtime status (hook backend, layout detector, diagnostics). */

import { useSyncExternalStore } from 'react';
import type { Diagnostics } from '@shared/ipc';
import type { AppStatus, LayoutInfo } from '@shared/types';
import { api } from '../bridge';

export interface RuntimeSnapshot {
  status: AppStatus | null;
  layout: LayoutInfo | null;
  diagnostics: Diagnostics | null;
}

let snapshot: RuntimeSnapshot = { status: null, layout: null, diagnostics: null };
const listeners = new Set<() => void>();

function commit(patch: Partial<RuntimeSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  for (const listener of listeners) listener();
}

export function getRuntime(): RuntimeSnapshot {
  return snapshot;
}

export function useRuntime(): RuntimeSnapshot {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getRuntime,
    getRuntime
  );
}

export function initRuntime(): void {
  void api.getStatus().then((status) => commit({ status }));
  api.onStatus((status) => commit({ status }));
  api.onLayout((layout) => commit({ layout }));
}

export async function refreshDiagnostics(): Promise<void> {
  const diagnostics = await api.getDiagnostics();
  commit({ diagnostics });
}
