/** The little of IndexedDB that `shelf` uses, in memory. `full` makes every write fail. */
export function pretendStorage() {
  const databases = new Map<string, Map<string, Map<string, unknown>>>();
  const state = { full: false };

  const open = (name: string) => {
    const request: Record<string, unknown> = {};
    setTimeout(() => {
      const isNew = !databases.has(name);
      const stores = databases.get(name) ?? new Map<string, Map<string, unknown>>();
      databases.set(name, stores);
      request.result = {
        createObjectStore: (store: string) => stores.set(store, new Map()),
        close: () => undefined,
        transaction: (store: string, mode: string) => transaction(stores.get(store)!, mode),
      };
      if (isNew) (request.onupgradeneeded as (() => void) | undefined)?.();
      (request.onsuccess as () => void)();
    });
    return request;
  };

  /** One at a time, as in a browser: nothing else runs between the steps of a transaction. */
  function transaction(kept: Map<string, unknown>, mode: string) {
    const steps: (() => void)[] = [];
    const self: { oncomplete?: () => void; onabort?: () => void; error?: Error; objectStore: () => object } = { objectStore: () => store };
    const later = (work: () => unknown) => {
      const request: { result?: unknown; onsuccess?: () => void } = {};
      steps.push(() => {
        request.result = work();
        request.onsuccess?.();
      });
      return request;
    };
    const write = (work: () => unknown) =>
      later(() => {
        if (mode !== "readwrite") throw new Error("read only");
        if (state.full) throw new Error("full");
        return work();
      });
    const store = {
      get: (id: string) => later(() => kept.get(id)),
      getAll: () => later(() => [...kept.values()]),
      put: (item: { id: string }) => write(() => kept.set(item.id, item)),
      delete: (id: string) => later(() => kept.delete(id)),
    };
    setTimeout(() => {
      try {
        for (let step = steps.shift(); step; step = steps.shift()) step();
        self.oncomplete?.();
      } catch (error) {
        self.error = error as Error;
        self.onabort?.();
      }
    });
    return self;
  }

  return { indexedDB: { open }, state };
}
