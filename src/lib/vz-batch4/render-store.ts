/**
 * Rendered WebM files, kept in IndexedDB so a finished render survives a page
 * reload. The project only stores job metadata; the bytes live here.
 *
 * Every call is defensive: private modes and old browsers can refuse
 * IndexedDB, in which case renders stay session-only and the UI says so.
 */

const DB_NAME = "vz-batch4-renders";
const STORE = "blobs";
const VERSION = 1;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

export async function saveRenderBlob(jobId: string, blob: Blob): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(blob, jobId);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      resolve(false);
    }
  });
}

export async function loadRenderBlob(jobId: string): Promise<Blob | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).get(jobId);
      request.onsuccess = () => {
        const value = request.result;
        db.close();
        resolve(value instanceof Blob ? value : null);
      };
      request.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      resolve(null);
    }
  });
}

export async function deleteRenderBlob(jobId: string): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(jobId);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      resolve(false);
    }
  });
}

/** Stored render ids that are no longer in the project's queue. */
export async function pruneRenderBlobs(keep: string[]): Promise<number> {
  const db = await openDb();
  if (!db) return 0;
  const keepSet = new Set(keep);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      const keys = store.getAllKeys();
      let removed = 0;
      keys.onsuccess = () => {
        for (const key of keys.result) {
          if (typeof key === "string" && !keepSet.has(key)) {
            store.delete(key);
            removed += 1;
          }
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve(removed);
      };
      tx.onerror = () => {
        db.close();
        resolve(0);
      };
    } catch {
      resolve(0);
    }
  });
}
