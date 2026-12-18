import {
  clearSyncedActions,
  enqueueOfflineAction,
  getOfflineQueue,
  loadSnapshotCache,
  saveSnapshotCache,
} from '../offline/indexedDbCache';
import type {
  OfflineQueuedAction,
  TextileDatabaseSnapshot,
  UserAccount,
} from '../types/textile';

export interface MutationResult {
  snapshot?: TextileDatabaseSnapshot;
  queuedOffline?: boolean;
  message?: string;
}

export async function fetchBootstrap(
  simulateOffline: boolean
): Promise<{ snapshot: TextileDatabaseSnapshot; fromCache: boolean }> {
  if (!simulateOffline && navigator.onLine) {
    try {
      const res = await fetch('/api/bootstrap');
      if (res.ok) {
        const snapshot = (await res.json()) as TextileDatabaseSnapshot;
        await saveSnapshotCache(snapshot);
        return { snapshot, fromCache: false };
      }
    } catch {
      // Fallback to IndexedDB cache
    }
  }
  const cached = await loadSnapshotCache();
  if (cached) {
    return { snapshot: cached, fromCache: true };
  }
  throw new Error('Unable to reach server and no offline cache is available yet.');
}

export async function mutateApi(
  endpoint: string,
  method: 'POST' | 'PATCH',
  payload: Record<string, unknown>,
  actor: UserAccount,
  simulateOffline: boolean,
  offlineLabel?: string,
  allowOfflineQueue = false
): Promise<MutationResult> {
  if ((simulateOffline || !navigator.onLine) && allowOfflineQueue) {
    const action: OfflineQueuedAction = {
      clientTxId: `tx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      endpoint,
      method,
      payload,
      label: offlineLabel || endpoint,
      createdAt: new Date().toISOString(),
      role: actor.role,
    };
    await enqueueOfflineAction(action);
    return {
      queuedOffline: true,
      message: `Queued offline: ${action.label}`,
    };
  }

  const res = await fetch(endpoint, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-user-role': actor.role,
      'x-user-id': actor.id,
      'x-user-name': actor.name,
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }

  if (data.snapshot) {
    await saveSnapshotCache(data.snapshot as TextileDatabaseSnapshot);
  }
  return { snapshot: data.snapshot as TextileDatabaseSnapshot };
}

export async function syncOfflineQueue(
  actor: UserAccount
): Promise<{
  syncedCount: number;
  conflicts: Array<{ label: string; message: string }>;
  snapshot?: TextileDatabaseSnapshot;
}> {
  const queue = await getOfflineQueue();
  if (queue.length === 0) {
    return { syncedCount: 0, conflicts: [] };
  }

  const res = await fetch('/api/sync-batch', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-user-role': actor.role,
      'x-user-id': actor.id,
      'x-user-name': actor.name,
    },
    body: JSON.stringify({ actions: queue }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Offline sync failed.');
  }

  const syncedIds: string[] = [];
  const conflicts: Array<{ label: string; message: string }> = [];

  for (const r of data.results || []) {
    if (r.status === 'synced' || r.status === 'skipped') {
      syncedIds.push(r.clientTxId);
    } else if (r.status === 'conflict') {
      syncedIds.push(r.clientTxId); // clear conflicting item from loop after reporting
      const matched = queue.find((q) => q.clientTxId === r.clientTxId);
      conflicts.push({
        label: matched?.label || r.clientTxId,
        message: r.message || 'Sync conflict',
      });
    }
  }

  if (syncedIds.length > 0) {
    await clearSyncedActions(syncedIds);
  }

  if (data.snapshot) {
    await saveSnapshotCache(data.snapshot as TextileDatabaseSnapshot);
  }

  return {
    syncedCount: syncedIds.length - conflicts.length,
    conflicts,
    snapshot: data.snapshot,
  };
}
