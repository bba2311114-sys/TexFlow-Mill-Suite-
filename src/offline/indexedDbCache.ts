import type { OfflineQueuedAction, TextileDatabaseSnapshot } from '../types/textile';

const DB_NAME = 'texflow_offline_db';
const DB_VERSION = 1;
const SNAPSHOT_STORE = 'snapshot_cache';
const QUEUE_STORE = 'sync_queue';
const FALLBACK_SNAP_KEY = 'texflow_snapshot_fallback';
const FALLBACK_QUEUE_KEY = 'texflow_queue_fallback';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
        db.createObjectStore(SNAPSHOT_STORE);
      }
      if (!db.objectStoreNames.contains(QUEUE_STORE)) {
        db.createObjectStore(QUEUE_STORE, { keyPath: 'clientTxId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveSnapshotCache(snapshot: TextileDatabaseSnapshot): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SNAPSHOT_STORE, 'readwrite');
      tx.objectStore(SNAPSHOT_STORE).put(snapshot, 'latest');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      localStorage.setItem(FALLBACK_SNAP_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore quota errors
    }
  }
}

export async function loadSnapshotCache(): Promise<TextileDatabaseSnapshot | null> {
  try {
    const db = await openDb();
    const res = await new Promise<TextileDatabaseSnapshot | null>((resolve, reject) => {
      const tx = db.transaction(SNAPSHOT_STORE, 'readonly');
      const req = tx.objectStore(SNAPSHOT_STORE).get('latest');
      req.onsuccess = () => resolve((req.result as TextileDatabaseSnapshot) || null);
      req.onerror = () => reject(req.error);
    });
    if (res) return res;
  } catch {
    // Fallback below
  }
  try {
    const raw = localStorage.getItem(FALLBACK_SNAP_KEY);
    return raw ? (JSON.parse(raw) as TextileDatabaseSnapshot) : null;
  } catch {
    return null;
  }
}

export async function enqueueOfflineAction(action: OfflineQueuedAction): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, 'readwrite');
      tx.objectStore(QUEUE_STORE).put(action);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const existing = await getOfflineQueue();
    existing.push(action);
    localStorage.setItem(FALLBACK_QUEUE_KEY, JSON.stringify(existing));
  }
}

export async function getOfflineQueue(): Promise<OfflineQueuedAction[]> {
  try {
    const db = await openDb();
    return await new Promise<OfflineQueuedAction[]>((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, 'readonly');
      const req = tx.objectStore(QUEUE_STORE).getAll();
      req.onsuccess = () => resolve((req.result as OfflineQueuedAction[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_QUEUE_KEY);
      return raw ? (JSON.parse(raw) as OfflineQueuedAction[]) : [];
    } catch {
      return [];
    }
  }
}

export async function clearSyncedActions(txIds: string[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, 'readwrite');
      const store = tx.objectStore(QUEUE_STORE);
      for (const id of txIds) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const remaining = (await getOfflineQueue()).filter((a) => !txIds.includes(a.clientTxId));
    localStorage.setItem(FALLBACK_QUEUE_KEY, JSON.stringify(remaining));
  }
}
