import type { Beat } from "./beat.ts";
import type { Sound } from "./sounds.ts";

/** A sound someone brought along, as the file it came in. */
export type StoredSound = Sound & { file: Blob; addedAt: number };
export type StoredBeat = {
  id: string;
  beat: Beat;
  savedAt: number;
  /** False for a starting point nobody has changed yet. */
  isEdited: boolean;
};

type Stores = { beats: StoredBeat; sounds: StoredSound };

let opening: Promise<IDBDatabase> | undefined;

function toPromise<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function openDatabase() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("beat-maker", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("beats", { keyPath: "id" });
      request.result.createObjectStore("sounds", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opening;
}

async function openStore(name: keyof Stores, mode: IDBTransactionMode) {
  const database = await openDatabase();
  return database.transaction(name, mode).objectStore(name);
}

export async function loadAll<Name extends keyof Stores>(name: Name) {
  const store = await openStore(name, "readonly");
  return toPromise<Stores[Name][]>(store.getAll());
}

/** Resolves once the browser has really written it down. */
export async function save<Name extends keyof Stores>(
  name: Name,
  item: Stores[Name],
) {
  const store = await openStore(name, "readwrite");
  const { transaction } = store;
  store.put(item);
  // Without this, closing the page right now would still cancel it.
  transaction.commit();
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}

export async function remove(name: keyof Stores, id: string) {
  const store = await openStore(name, "readwrite");
  await toPromise(store.delete(id));
}
