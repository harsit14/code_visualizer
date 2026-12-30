import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearRuns,
  deleteRun,
  listRuns,
  MAX_HISTORY_RUNS,
  saveRun,
  type NewRun,
} from './runHistory';
import { listWorkspaces, saveWorkspace } from './workspaceStore';
import { workspaceContent } from './workspaceTestFixtures';

const run = (code: string, patch: Partial<NewRun> = {}): NewRun => ({
  title: 'solve',
  code,
  language: 'python',
  exampleId: null,
  functionName: 'solve',
  inputs: ['[1, 2]'],
  seed: 7,
  ...patch,
});

beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()));
afterEach(() => vi.unstubAllGlobals());

describe('run history', () => {
  it('lists saved runs newest first with everything needed to run them again', async () => {
    await saveRun(run('a'), 1);
    await saveRun(run('b', { language: 'typescript', inputs: [], seed: null }), 2);
    const items = await listRuns();
    expect(items.map((item) => item.code)).toEqual(['b', 'a']);
    expect(items[1]).toEqual({ ...run('a'), id: expect.any(String), lastRunAt: 1 });
  });

  it('updates the entry when the same code runs again, and only then', async () => {
    await saveRun(run('a'), 1);
    await saveRun(run('b'), 2);
    const [, first] = await listRuns();
    await saveRun(run('a', { inputs: ['[3]'], seed: 8 }), 3);
    const items = await listRuns();
    expect(items.map((item) => item.code)).toEqual(['a', 'b']);
    expect(items[0]).toMatchObject({ id: first.id, inputs: ['[3]'], seed: 8, lastRunAt: 3 });
    // The same text in another language is different code.
    await saveRun(run('a', { language: 'javascript' }), 4);
    expect(await listRuns()).toHaveLength(3);
  });

  it('drops the least recently run code past the limit', async () => {
    for (let index = 0; index < MAX_HISTORY_RUNS; index++) await saveRun(run(`${index}`), index);
    await saveRun(run('0'), 100);
    await saveRun(run('new'), 101);
    const codes = (await listRuns()).map((item) => item.code);
    expect(codes).toHaveLength(MAX_HISTORY_RUNS);
    expect(codes.slice(0, 2)).toEqual(['new', '0']);
    expect(codes).not.toContain('1');
    expect(codes).toContain('2');
  });

  it('deletes one run or all of them, leaving workspaces alone', async () => {
    await saveWorkspace('Kept', workspaceContent());
    await saveRun(run('a'), 1);
    await saveRun(run('b'), 2);
    await deleteRun((await listRuns())[0].id);
    expect((await listRuns()).map((item) => item.code)).toEqual(['a']);
    await clearRuns();
    expect(await listRuns()).toEqual([]);
    expect(await listWorkspaces()).toHaveLength(1);
  });
});
