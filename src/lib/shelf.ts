/** One shelf in the phone's own storage, for things that must survive a closed tab until they are sent. */
export function shelf<Item extends { id: string }>(database: string, name: string) {
  function open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(database, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(name, { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await open();
    try {
      return await new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(name, mode);
        const request = work(transaction.objectStore(name));
        transaction.oncomplete = () => resolve(request.result);
        transaction.onabort = () => reject(transaction.error);
      });
    } finally {
      db.close();
    }
  }

  return {
    /** Changes an item in one step, so nothing can take it away in between. An item that is gone stays gone. */
    change: (id: string, to: (item: Item) => Item) =>
      run("readwrite", (store) => {
        const found: IDBRequest<Item | undefined> = store.get(id);
        found.onsuccess = () => found.result && store.put(to(found.result));
        return found;
      }),
    put: (item: Item) => run("readwrite", (store) => store.put(item)),
    remove: (id: string) => run("readwrite", (store) => store.delete(id)),
    get: (id: string): Promise<Item | undefined> => run("readonly", (store) => store.get(id)),
    all: (): Promise<Item[]> => run("readonly", (store) => store.getAll()),
  };
}
