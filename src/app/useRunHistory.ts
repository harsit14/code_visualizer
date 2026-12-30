import { useCallback, useState } from 'react';
import type { Language, SessionResult } from '../engine/types';
import { getExample } from '../examples/examples';
import { saveRun } from './runHistory';

const SETTING_KEY = 'cv-run-history';

export type CompletedRun = { code: string; language: Language; result: SessionResult };

function readEnabled() {
  try {
    return localStorage.getItem(SETTING_KEY) !== 'off';
  } catch {
    return true;
  }
}

function runTitle(exampleId: string | null, functionName: string | null, code: string): string {
  const firstLine = code
    .split('\n')
    .map((line) => line.trim())
    .find(Boolean);
  return (
    (exampleId && getExample(exampleId)?.title) ||
    functionName ||
    firstLine?.slice(0, 80) ||
    'Untitled code'
  );
}

/** Keeps successful runs in this browser's history until the learner turns it off. */
export function useRunHistory({ embedMode }: { embedMode: boolean }) {
  const [historyEnabled, setEnabled] = useState(readEnabled);
  const [historySaveFailed, setSaveFailed] = useState(false);
  /** Changes after every save, so an open History menu lists the new run. */
  const [historyRefreshToken, setRefreshToken] = useState(0);

  const setHistoryEnabled = useCallback((enabled: boolean) => {
    setEnabled(enabled);
    setSaveFailed(false);
    try {
      localStorage.setItem(SETTING_KEY, enabled ? 'on' : 'off');
    } catch {
      /* the choice lasts for this visit */
    }
  }, []);

  const recordRun = useCallback(
    ({ code, language, result }: CompletedRun, exampleId: string | null) => {
      const { run } = result;
      if (!historyEnabled || embedMode || result.status !== 'ok' || !run) return;
      const functionName = run.functionName ?? null;
      saveRun({
        title: runTitle(exampleId, functionName, code),
        code,
        language,
        exampleId,
        functionName,
        inputs: run.inputs.map((input) => input.literal),
        seed: run.seed ?? null,
      }).then(
        () => {
          setSaveFailed(false);
          setRefreshToken((token) => token + 1);
        },
        () => setSaveFailed(true),
      );
    },
    [embedMode, historyEnabled],
  );

  return {
    historyEnabled,
    setHistoryEnabled,
    historySaveFailed,
    historyRefreshToken,
    recordRun,
  };
}
