// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// A tiny key-value store for saves: IndexedDB where it works (large,
// asynchronous, kept longest by browsers), localStorage where it doesn't,
// and memory as a last resort (private modes that refuse both: the game
// still runs, it just doesn't remember). Values are strings.

export interface Storage {
  readonly kind: "indexeddb" | "localstorage" | "memory";
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

export class MemoryStorage implements Storage {
  readonly kind = "memory" as const;
  private readonly map = new Map<string, string>();
  async get(key: string): Promise<string | null> {
    return this.map.get(key) ?? null;
  }
  async set(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }
  async delete(key: string): Promise<void> {
    this.map.delete(key);
  }
  async keys(): Promise<string[]> {
    return [...this.map.keys()];
  }
}

class LocalStorage implements Storage {
  readonly kind = "localstorage" as const;
  private readonly prefix: string;
  private readonly ls: globalThis.Storage;
  constructor(prefix: string, ls: globalThis.Storage) {
    this.prefix = prefix;
    this.ls = ls;
  }
  async get(key: string): Promise<string | null> {
    return this.ls.getItem(this.prefix + key);
  }
  async set(key: string, value: string): Promise<void> {
    this.ls.setItem(this.prefix + key, value);
  }
  async delete(key: string): Promise<void> {
    this.ls.removeItem(this.prefix + key);
  }
  async keys(): Promise<string[]> {
    const out: string[] = [];
    for (let i = 0; i < this.ls.length; i++) {
      const k = this.ls.key(i);
      if (k?.startsWith(this.prefix)) out.push(k.slice(this.prefix.length));
    }
    return out;
  }
}

const STORE = "kv";

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed"));
  });
}

class IdbStorage implements Storage {
  readonly kind = "indexeddb" as const;
  private readonly db: IDBDatabase;
  constructor(db: IDBDatabase) {
    this.db = db;
  }
  private store(mode: IDBTransactionMode): IDBObjectStore {
    return this.db.transaction(STORE, mode).objectStore(STORE);
  }
  async get(key: string): Promise<string | null> {
    const v = await request(this.store("readonly").get(key));
    return typeof v === "string" ? v : null;
  }
  async set(key: string, value: string): Promise<void> {
    const tx = this.db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(value, key);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB write failed"));
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB write aborted"));
    });
  }
  async delete(key: string): Promise<void> {
    await request(this.store("readwrite").delete(key));
  }
  async keys(): Promise<string[]> {
    const ks = await request(this.store("readonly").getAllKeys());
    return ks.filter((k): k is string => typeof k === "string");
  }
}

function openIdb(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("cannot open IndexedDB"));
    req.onblocked = () => reject(new Error("IndexedDB blocked"));
  });
}

/** Opens the best storage available under `name`. Never throws. */
export async function openStorage(name: string): Promise<Storage> {
  try {
    if (typeof indexedDB !== "undefined") {
      const db = await openIdb(name);
      const s = new IdbStorage(db);
      // Some private modes open fine but fail on first write.
      await s.set("__probe", "1");
      await s.delete("__probe");
      return s;
    }
  } catch {
    // Fall through.
  }
  try {
    if (typeof localStorage !== "undefined") {
      const probe = `${name}.__probe`;
      localStorage.setItem(probe, "1");
      localStorage.removeItem(probe);
      return new LocalStorage(`${name}.`, localStorage);
    }
  } catch {
    // Fall through.
  }
  return new MemoryStorage();
}
