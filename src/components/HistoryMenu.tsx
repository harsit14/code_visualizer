import { FolderOpen, History, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { clearRuns, deleteRun, listRuns, type RunHistoryItem } from '../app/runHistory';

type HistoryMenuProps = {
  onOpen: (item: RunHistoryItem) => void;
  refreshToken: number;
  /** False when the learner turned history off; saved runs stay listed. */
  enabled?: boolean;
  /** The latest run could not be stored on this device. */
  saveFailed?: boolean;
};

export function HistoryMenu({
  onOpen,
  refreshToken,
  enabled = true,
  saveFailed = false,
}: HistoryMenuProps) {
  const detailsRef = useRef<HTMLDetailsElement | null>(null);
  const [items, setItems] = useState<RunHistoryItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  /** Applies an optional change, then lists what is stored. */
  const load = useCallback(async (change?: () => Promise<void>) => {
    try {
      await change?.();
      setItems(await listRuns());
      setError(null);
    } catch {
      setError('This browser is not letting the app use its storage, so history is unavailable.');
    }
  }, []);

  const loadIfOpen = useCallback(() => {
    if (detailsRef.current?.open) void load();
  }, [load]);

  useEffect(loadIfOpen, [loadIfOpen, refreshToken]);

  const handleOpen = (item: RunHistoryItem) => {
    onOpen(item);
    detailsRef.current?.removeAttribute('open');
  };

  const handleClear = () => {
    if (window.confirm('Delete every run in this history? Saved workspaces are not affected.')) {
      void load(clearRuns);
    }
  };

  return (
    <details className="panel-menu history-menu" onToggle={loadIfOpen} ref={detailsRef}>
      <summary aria-label="Open run history" title="Recent runs saved in this browser">
        <History size={14} />
        <span className="top-action-label">History</span>
      </summary>
      <div className="panel-menu-popover history-popover">
        <header className="history-popover-header">
          <div>
            <strong>Run history</strong>
            <span>Saved in this browser only</span>
          </div>
          {items.length > 0 ? (
            <button className="history-clear-button" onClick={handleClear} type="button">
              Clear history
            </button>
          ) : null}
        </header>

        {error || saveFailed ? (
          <p className="history-note history-note-error" role="alert">
            {error ??
              'The last run could not be saved to history. This browser may be out of storage.'}
          </p>
        ) : null}

        {!enabled ? (
          <p className="history-note">
            New runs are not being saved. Turn history on under Workspace → Saving and privacy.
          </p>
        ) : !error && items.length === 0 ? (
          <p className="history-note">Run some code and it will appear here.</p>
        ) : null}

        {items.length > 0 ? (
          <div className="history-list">
            {items.map((item) => (
              <article className="history-item" key={item.id}>
                <button
                  className="history-item-main"
                  onClick={() => handleOpen(item)}
                  title="Open this code"
                  type="button"
                >
                  <span className="history-item-title">{item.title}</span>
                  <span className="history-item-preview">{codePreview(item.code)}</span>
                  <span className="history-item-meta">
                    <span>{LANGUAGE_LABELS[item.language]}</span>
                    <span>{formatDate(item.lastRunAt)}</span>
                  </span>
                </button>
                <div className="history-item-actions">
                  <button
                    aria-label={`Open ${item.title}`}
                    className="icon-button"
                    onClick={() => handleOpen(item)}
                    type="button"
                  >
                    <FolderOpen size={14} />
                  </button>
                  <button
                    aria-label={`Delete ${item.title}`}
                    className="icon-button"
                    onClick={() => void load(() => deleteRun(item.id))}
                    type="button"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </div>
    </details>
  );
}

const LANGUAGE_LABELS: Record<RunHistoryItem['language'], string> = {
  python: 'Python',
  javascript: 'JS',
  typescript: 'TS',
};

function codePreview(code: string): string {
  return (
    code
      .split('\n')
      .map((line) => line.trim())
      .find(Boolean)
      ?.slice(0, 96) ?? 'Untitled code'
  );
}

function formatDate(value: number): string {
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    month: 'short',
  }).format(value);
}
