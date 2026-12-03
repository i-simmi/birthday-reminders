/**
 * A small promise wrapper over IndexedDB, typed by a map of store name to value type. It covers what
 * this app needs (get, put, delete, clear, and several writes in one transaction) and nothing more.
 * I wrote it instead of adding the `idb` package to see how the request and transaction events fit
 * together: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
 */

type StoreName<S> = Extract<keyof S, string>;

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error("IndexedDB request failed"));
    };
  });
}

// A write is only safe once its transaction completes; the request's own success event comes earlier.
function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => {
      resolve();
    };
    transaction.onerror = () => {
      reject(transaction.error ?? new Error("IndexedDB transaction failed"));
    };
    transaction.onabort = () => {
      reject(transaction.error ?? new Error("IndexedDB transaction aborted"));
    };
  });
}

export interface WriteBatch<S> {
  put<N extends StoreName<S>>(store: N, value: S[N], key?: IDBValidKey): void;
  delete(store: StoreName<S>, key: IDBValidKey): void;
  clear(store: StoreName<S>): void;
}

export interface Database<S> {
  get<N extends StoreName<S>>(store: N, key: IDBValidKey): Promise<S[N] | undefined>;
  getAll<N extends StoreName<S>>(store: N): Promise<S[N][]>;
  put<N extends StoreName<S>>(store: N, value: S[N], key?: IDBValidKey): Promise<void>;
  delete(store: StoreName<S>, key: IDBValidKey): Promise<void>;
  /** Runs several writes in one transaction: either all of them are stored or none. */
  write(stores: StoreName<S>[], work: (batch: WriteBatch<S>) => void): Promise<void>;
  close(): void;
}

/** Opens (and, on a version change, upgrades) a database. `upgrade` creates the object stores. */
export async function openDatabase<S>(
  name: string,
  version: number,
  upgrade: (db: IDBDatabase, oldVersion: number) => void,
): Promise<Database<S>> {
  const request = indexedDB.open(name, version);
  request.onupgradeneeded = (event) => {
    upgrade(request.result, event.oldVersion);
  };
  const db = await requestResult(request);
  // Another tab asking for a newer version must not be blocked by this one.
  db.onversionchange = () => {
    db.close();
  };

  const write: Database<S>["write"] = async (stores, work) => {
    const transaction = db.transaction(stores, "readwrite");
    const done = transactionDone(transaction);
    try {
      work({
        put: (store, value, key) => transaction.objectStore(store).put(value, key),
        delete: (store, key) => transaction.objectStore(store).delete(key),
        clear: (store) => transaction.objectStore(store).clear(),
      });
    } catch (error) {
      // put() throws straight away for a value it cannot store. Without an explicit abort the
      // writes queued before it would still commit, and "all or none" would be a lie.
      done.catch(() => undefined);
      transaction.abort();
      throw error;
    }
    await done;
  };

  return {
    get: (store, key) =>
      requestResult(
        db.transaction(store).objectStore(store).get(key) as IDBRequest<S[typeof store] | undefined>,
      ),
    getAll: (store) =>
      requestResult(db.transaction(store).objectStore(store).getAll() as IDBRequest<S[typeof store][]>),
    put: (store, value, key) =>
      write([store], (batch) => {
        batch.put(store, value, key);
      }),
    delete: (store, key) =>
      write([store], (batch) => {
        batch.delete(store, key);
      }),
    write,
    close: () => {
      db.close();
    },
  };
}
