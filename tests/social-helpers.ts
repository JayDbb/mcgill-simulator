/** In-memory browser storage for the account panel tests. */
export function memoryStorage(): Pick<Storage, "getItem" | "setItem" | "removeItem"> & { dump(): string } {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
    dump: () => JSON.stringify([...items]),
  };
}

export function installStorage(): { local: ReturnType<typeof memoryStorage>; session: ReturnType<typeof memoryStorage> } {
  const local = memoryStorage();
  const session = memoryStorage();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: local });
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: session });
  return { local, session };
}
