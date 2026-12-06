const DB_NAME = "tutortwin-learning";
const DB_VERSION = 1;
const STORE_NAME = "records";
const FALLBACK_PREFIX = "tt_idb_fallback_v1:";

let databasePromise: Promise<IDBDatabase> | null = null;
const memoryFallback = new Map<string, unknown>();

function openDatabase(): Promise<IDBDatabase> {
  if (databasePromise) return databasePromise;
  databasePromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is unavailable."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) database.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open IndexedDB."));
    request.onblocked = () => reject(new Error("IndexedDB is blocked by another tab."));
  });
  return databasePromise;
}

function fallbackRead<T>(key: string): T | undefined {
  if (memoryFallback.has(key)) return memoryFallback.get(key) as T;
  try {
    const raw = localStorage.getItem(`${FALLBACK_PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

function fallbackWrite<T>(key: string, value: T): void {
  memoryFallback.set(key, value);
  try {
    localStorage.setItem(`${FALLBACK_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // The in-memory copy still keeps this session usable.
  }
}

export async function readRecord<T>(key: string): Promise<T | undefined> {
  try {
    const database = await openDatabase();
    return await new Promise<T | undefined>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(key);
      request.onsuccess = () => resolve(request.result as T | undefined);
      request.onerror = () => reject(request.error ?? new Error("Could not read local data."));
    });
  } catch {
    return fallbackRead<T>(key);
  }
}

export async function writeRecord<T>(key: string, value: T): Promise<void> {
  try {
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(value, key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not save local data."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Local save was aborted."));
    });
  } catch {
    fallbackWrite(key, value);
  }
}

export async function deleteRecord(key: string): Promise<void> {
  memoryFallback.delete(key);
  try {
    localStorage.removeItem(`${FALLBACK_PREFIX}${key}`);
  } catch {
    // Ignore unavailable storage.
  }
  try {
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not delete local data."));
    });
  } catch {
    // The fallback key has already been removed.
  }
}

export async function clearLearningDatabase(): Promise<void> {
  memoryFallback.clear();
  try {
    const keys = Object.keys(localStorage).filter((key) => key.startsWith(FALLBACK_PREFIX));
    keys.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Ignore unavailable storage.
  }
  try {
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).clear();
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not clear local data."));
    });
  } catch {
    // The fallback store has already been cleared.
  }
}
