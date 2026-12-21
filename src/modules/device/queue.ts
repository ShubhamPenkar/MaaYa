import { record, type Entry } from "../baby/actions";
export type Pending = { owner: string; entry: Entry; number?: number };
export const changed = "maaya-queue";
function store<T>(fn: (s: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const db = indexedDB.open("maaya-offline", 1);
    db.onupgradeneeded = () =>
      db.result
        .createObjectStore("entries", {
          keyPath: "number",
          autoIncrement: true,
        })
        .createIndex("owner", "owner");
    db.onerror = () => reject();
    db.onsuccess = () => {
      const tx = db.result.transaction("entries", "readwrite");
      const request = fn(tx.objectStore("entries"));
      tx.oncomplete = () => {
        db.result.close();
        resolve(request.result);
      };
      tx.onabort = () => {
        db.result.close();
        reject();
      };
    };
  });
}
export async function pending(owner: string) {
  if (
    typeof indexedDB.databases === "function" &&
    !(await indexedDB.databases()).some((db) => db.name === "maaya-offline")
  )
    return [];
  return store<Pending[]>((s) => s.index("owner").getAll(owner));
}
export async function enqueue(owner: string, entry: Entry) {
  await store((s) => s.add({ owner, entry }));
  window.dispatchEvent(new Event(changed));
}
export async function remove(n: number) {
  await store((s) => s.delete(n));
}
export async function sync(owner: string) {
  for (const item of await pending(owner)) {
    if (!navigator.onLine) return;
    const status = await record(owner, item.entry);
    if (status !== "ok") return status;
    await remove(item.number!);
  }
  return "ok";
}
