// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listRuns, saveRun } from '../app/runHistory';
import { useRunHistory } from '../app/useRunHistory';
import type { SessionResult } from '../engine/types';
import { HistoryMenu } from './HistoryMenu';

const storage = new Map<string, string>();

beforeEach(() => {
  storage.clear();
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const savedRun = (code: string) => ({
  title: `Title of ${code}`,
  code,
  language: 'python' as const,
  exampleId: null,
  functionName: null,
  inputs: [],
  seed: null,
});

/** jsdom does not fire toggle when `open` changes. */
function openMenu() {
  const menu = document.querySelector('details')!;
  menu.open = true;
  fireEvent(menu, new Event('toggle'));
}

describe('HistoryMenu', () => {
  it('lists stored runs, opens one and closes', async () => {
    await saveRun(savedRun('print(1)'));
    const onOpen = vi.fn();
    render(<HistoryMenu onOpen={onOpen} refreshToken={0} />);
    openMenu();
    fireEvent.click(await screen.findByRole('button', { name: 'Open Title of print(1)' }));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ code: 'print(1)' }));
    expect(document.querySelector('details')!.open).toBe(false);
  });

  it('shows a new run while open, then deletes one and clears the rest after asking', async () => {
    await saveRun(savedRun('a'), 1);
    const { rerender } = render(<HistoryMenu onOpen={() => {}} refreshToken={0} />);
    openMenu();
    await screen.findByText('Title of a');
    await saveRun(savedRun('b'), 2);
    rerender(<HistoryMenu onOpen={() => {}} refreshToken={1} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Title of b' }));
    await vi.waitFor(() => expect(screen.queryByText('Title of b')).toBeNull());

    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Clear history' }));
    expect(await listRuns()).toHaveLength(1);
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Clear history' }));
    expect(await screen.findByText('Run some code and it will appear here.')).toBeTruthy();
    expect(await listRuns()).toEqual([]);
  });

  it('explains when history is off, unavailable or could not be saved', async () => {
    const { rerender } = render(<HistoryMenu enabled={false} onOpen={() => {}} refreshToken={0} />);
    expect(screen.getByText(/New runs are not being saved/)).toBeTruthy();
    rerender(<HistoryMenu onOpen={() => {}} refreshToken={0} saveFailed />);
    expect(screen.getByRole('alert').textContent).toContain('could not be saved');
    vi.stubGlobal('indexedDB', undefined);
    openMenu();
    expect(await screen.findByText(/history is unavailable/)).toBeTruthy();
  });
});

describe('useRunHistory', () => {
  const result = {
    status: 'ok',
    run: { functionName: 'solve', inputs: [{ name: 'n', literal: '3' }], seed: 5, steps: [] },
  } as unknown as SessionResult;
  const completed = { code: 'def solve(n): ...', language: 'python' as const, result };
  const renderHistory = (embedMode = false) =>
    renderHook(() => useRunHistory({ embedMode })).result;

  it('saves successful runs by default and names them after the example or function', async () => {
    const history = renderHistory();
    expect(history.current.historyEnabled).toBe(true);
    act(() => history.current.recordRun(completed, null));
    await vi.waitFor(() => expect(history.current.historyRefreshToken).toBe(1));
    expect(await listRuns()).toEqual([
      expect.objectContaining({ title: 'solve', functionName: 'solve', inputs: ['3'], seed: 5 }),
    ]);
    act(() => history.current.recordRun({ ...completed, code: 'two' }, 'two-sum'));
    await vi.waitFor(() => expect(history.current.historyRefreshToken).toBe(2));
    expect((await listRuns()).some((item) => item.title.startsWith('Two Sum'))).toBe(true);
  });

  it('saves nothing for failed runs, embeds, or once turned off', async () => {
    const history = renderHistory();
    const failed = { ...result, status: 'error', run: null } as SessionResult;
    act(() => history.current.recordRun({ ...completed, result: failed }, null));
    const embedded = renderHistory(true);
    act(() => embedded.current.recordRun(completed, null));
    act(() => history.current.setHistoryEnabled(false));
    act(() => history.current.recordRun(completed, null));
    expect(await listRuns()).toEqual([]);
    // The choice is remembered on this device.
    expect(renderHistory().current.historyEnabled).toBe(false);
  });

  it('reports a run that could not be stored', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const history = renderHistory();
    act(() => history.current.recordRun(completed, null));
    await vi.waitFor(() => expect(history.current.historySaveFailed).toBe(true));
  });
});
