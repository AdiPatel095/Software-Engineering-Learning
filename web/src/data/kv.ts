// Where the app keeps its event log on the device: IndexedDB, which the app asks the browser to keep for good
// (offline.ts, `navigator.storage.persist`); in a dry run nothing is kept.

import { DRY } from './api.ts';

const memory = new Map<string, string>();

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('sel', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('kv');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export const kv = {
  async get(key: string): Promise<string | null> {
    if (DRY) return memory.get(key) ?? null;
    try {
      const d = await db();
      return (await request<string | undefined>(d.transaction('kv').objectStore('kv').get(key))) ?? null;
    } catch {
      return memory.get(key) ?? null;
    }
  },
  async set(key: string, value: string): Promise<void> {
    memory.set(key, value);
    if (DRY) return;
    try {
      const d = await db();
      await request(d.transaction('kv', 'readwrite').objectStore('kv').put(value, key));
    } catch {
      // Kept in memory for this visit; the server still has everything that synced.
    }
  },
};
