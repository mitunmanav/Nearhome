/**
 * Keeps a recording on the phone until the server has it. A grandparent will
 * not tell the same story twice because a tab closed or the signal dropped.
 */

export type Recording = {
  id: string;
  familyId: string;
  tellerId: string;
  language: string;
  sound: Blob;
  type: string;
  seconds: number;
};

const shelf = "recordings";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("nearhome", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(shelf, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(shelf, mode);
      const request = work(transaction.objectStore(shelf));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export const keep = (recording: Recording) => run("readwrite", (store) => store.put(recording));
export const forget = (id: string) => run("readwrite", (store) => store.delete(id));

/** The last unsent recording for this person, if there is one. */
export async function findKept(tellerId: string): Promise<Recording | null> {
  const all: Recording[] = await run("readonly", (store) => store.getAll());
  return all.filter((r) => r.tellerId === tellerId).pop() ?? null;
}
