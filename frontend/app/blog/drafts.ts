/**
 * Unpublished work in the blog maker, kept in this browser (IndexedDB), including images
 * that haven't been uploaded yet. Each post you're working on is its own draft.
 */
import type { BlogPost } from "./types";

export type PendingFile = { blob: Blob; name: string; kind: "image" };
export type Draft = {
  id: string;
  post: BlogPost;
  /** pending:<id> → image chosen but not yet published */
  files: Record<string, PendingFile>;
  /** path of the published post file this draft edits, if any */
  editingPath?: string;
  slugTouched?: boolean;
  savedAt: number;
};

const DB = "blog-maker", STORE = "drafts";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error);
  });
}

/** All drafts, most recently saved first. */
export async function listDrafts(): Promise<Draft[]> {
  const all = await run<Draft[]>("readonly", (s) => s.getAll());
  return all.filter((d) => d && d.id && d.post).sort((a, b) => b.savedAt - a.savedAt);
}
export const saveDraft = (d: Draft) => run<void>("readwrite", (s) => s.put(d, d.id));
export const deleteDraft = (id: string) => run<void>("readwrite", (s) => s.delete(id));
