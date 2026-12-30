/**
 * Recent runs, kept in this browser beside the workspace library. Entries hold
 * what is needed to run the code again, not the recorded trace.
 */
import type { Language } from '../engine/types';
import { openDatabase, transaction } from './workspaceStore';

export type RunHistoryItem = {
  id: string;
  title: string;
  code: string;
  language: Language;
  exampleId: string | null;
  functionName: string | null;
  inputs: string[];
  seed: number | null;
  lastRunAt: number;
};
export type NewRun = Omit<RunHistoryItem, 'id' | 'lastRunAt'>;

export const MAX_HISTORY_RUNS = 50;

const newestFirst = (a: RunHistoryItem, b: RunHistoryItem) => b.lastRunAt - a.lastRunAt;

export async function listRuns(): Promise<RunHistoryItem[]> {
  const db = await openDatabase();
  return transaction(db, ['runs'], 'readonly', (tx, finish) => {
    const request = tx.objectStore('runs').getAll();
    request.onsuccess = () => finish((request.result as RunHistoryItem[]).sort(newestFirst));
  });
}

/**
 * Saves a run, dropping the oldest ones past the limit. Running the same code
 * again updates its entry, so reruns with other inputs do not push out older work.
 */
export async function saveRun(run: NewRun, now = Date.now()): Promise<void> {
  const db = await openDatabase();
  return transaction(db, ['runs'], 'readwrite', (tx, finish) => {
    const store = tx.objectStore('runs');
    const request = store.getAll();
    request.onsuccess = () => {
      const isSameCode = (item: RunHistoryItem) =>
        item.language === run.language && item.code === run.code;
      const items = request.result as RunHistoryItem[];
      store.put({
        ...run,
        id: items.find(isSameCode)?.id ?? crypto.randomUUID(),
        lastRunAt: now,
      } satisfies RunHistoryItem);
      items
        .filter((item) => !isSameCode(item))
        .sort(newestFirst)
        .slice(MAX_HISTORY_RUNS - 1)
        .forEach((item) => store.delete(item.id));
      finish(undefined);
    };
  });
}

export async function deleteRun(id: string): Promise<void> {
  const db = await openDatabase();
  return transaction(db, ['runs'], 'readwrite', (tx, finish) => {
    tx.objectStore('runs').delete(id);
    finish(undefined);
  });
}

export async function clearRuns(): Promise<void> {
  const db = await openDatabase();
  return transaction(db, ['runs'], 'readwrite', (tx, finish) => {
    tx.objectStore('runs').clear();
    finish(undefined);
  });
}
