// Minimal IndexedDB wrapper — local-first persistence for every store.
const DB_NAME = "folio";
const DB_VERSION = 1;
export const STORES = ["notes", "folders", "tags", "templates", "versions", "meta"] as const;
export type StoreName = (typeof STORES)[number];

let dbp: Promise<IDBDatabase> | null = null;
const KEYS: Record<StoreName, string> = { notes: "id", folders: "id", tags: "id", templates: "id", versions: "noteId", meta: "key" };

function open(): Promise<IDBDatabase> {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: KEYS[s] });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

const wrap = <T,>(req: IDBRequest<T>) =>
  new Promise<T>((res, rej) => {
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await open();
  return wrap<T[]>(db.transaction(store).objectStore(store).getAll());
}
export async function getOne<T>(store: StoreName, key: string): Promise<T | undefined> {
  const db = await open();
  return wrap<T | undefined>(db.transaction(store).objectStore(store).get(key));
}
export async function putMany(store: StoreName, items: unknown[]) {
  if (!items.length) return;
  const db = await open();
  await new Promise<void>((res, rej) => {
    const tx = db.transaction(store, "readwrite");
    const os = tx.objectStore(store);
    for (const i of items) os.put(i);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
export async function removeMany(store: StoreName, keys: string[]) {
  if (!keys.length) return;
  const db = await open();
  await new Promise<void>((res, rej) => {
    const tx = db.transaction(store, "readwrite");
    const os = tx.objectStore(store);
    for (const k of keys) os.delete(k);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
export async function clearStore(store: StoreName) {
  const db = await open();
  await wrap(db.transaction(store, "readwrite").objectStore(store).clear());
}
export async function estimateStorage() {
  try {
    const e = await navigator.storage?.estimate?.();
    return { usage: e?.usage ?? 0, quota: e?.quota ?? 0 };
  } catch {
    return { usage: 0, quota: 0 };
  }
}
