/**
 * Top bar: branding, example picker, theme toggle, share link, presentation
 * toggle, trace export/import, layout controls, shortcuts, and runtime status.
 */
import {
  ArrowLeft,
  CheckCircle2,
  Code2,
  Columns3,
  Download,
  FileCode,
  FileImage,
  Link2,
  LoaderCircle,
  Moon,
  Presentation,
  Sun,
  TriangleAlert,
  Upload,
} from 'lucide-react';
import { useRef, type ReactNode, type Ref } from 'react';
import { AccountMenu } from './AccountMenu';
import { HistoryMenu } from './HistoryMenu';
import { LogoMark } from './LogoMark';
import { useMenuDismiss } from './useMenuDismiss';
import type { CodeHistoryItem } from '../app/historyClient';
import { CUSTOM_CODE_ID, examples } from '../examples/examples';
import type { Language, RuntimeStatus } from '../engine/types';

type PanelControl = {
  id: string;
  label: string;
  visible: boolean;
};

type TopBarProps = {
  /** Hide actions the host cannot serve (static deployments have no API). */
  showHistory?: boolean;
  showAccount?: boolean;
  workspaceLibrary?: ReactNode;
  storageControls?: ReactNode;
  persistenceStatus?: ReactNode;
  persistenceLabel?: string;
  persistenceAlert?: boolean;
  persistencePending?: boolean;
  mobile?: boolean;
  exampleId: string | null;
  hasDraft: boolean;
  onExampleChange: (id: string) => void;
  language: Language;
  onLanguageChange: (language: Language) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onShare: () => void;
  shareLabel: string;
  onEmbed: () => void;
  embedLabel: string;
  importLabel: string;
  importTitle: string;
  canExport: boolean;
  onExport: () => void;
  onExportSvg: () => void;
  /** Standalone HTML replay; hidden when the host does not offer it. */
  onExportReplay?: () => void;
  /** Presentation mode toggle; hidden when absent. */
  onPresent?: () => void;
  canPresent?: boolean;
  presentButtonRef?: Ref<HTMLButtonElement>;
  onOpenHistoryItem: (item: CodeHistoryItem) => void;
  onImport: (file: File) => void;
  onResetLayout: () => void;
  onShowAllPanels: () => void;
  onUseLearnLayout: () => void;
  onTogglePanel: (id: string, visible: boolean) => void;
  panelControls: readonly PanelControl[];
  historyRefreshToken: number;
  status: RuntimeStatus;
  onOpenLanding: () => void;
};

const SHORTCUTS = [
  { keys: ['Cmd/Ctrl', 'Enter'], label: 'Run code' },
  { keys: ['←'], label: 'Step back' },
  { keys: ['→'], label: 'Step forward' },
  { keys: ['Space'], label: 'Play or pause' },
  { keys: ['Home'], label: 'Jump to start' },
  { keys: ['End'], label: 'Jump to end' },
  { keys: ['B'], label: 'Bookmark this step' },
  { keys: ['/'], label: 'Search the trace' },
  { keys: ['P'], label: 'Present (Esc exits)' },
  { keys: ['[', ']'], label: 'Previous or next checkpoint' },
  { keys: ['Click gutter'], label: 'Toggle breakpoint' },
  { keys: ['Right click line'], label: 'Run to line' },
];

export function TopBar({
  showHistory = true,
  showAccount = true,
  workspaceLibrary,
  storageControls,
  persistenceStatus,
  persistenceLabel,
  persistenceAlert = false,
  persistencePending = false,
  mobile = false,
  exampleId,
  hasDraft,
  onExampleChange,
  language,
  onLanguageChange,
  theme,
  onToggleTheme,
  onShare,
  shareLabel,
  onEmbed,
  embedLabel,
  importLabel,
  importTitle,
  canExport,
  onExport,
  onExportSvg,
  onExportReplay,
  onPresent,
  canPresent = false,
  presentButtonRef,
  onOpenHistoryItem,
  onOpenLanding,
  onImport,
  onResetLayout,
  onShowAllPanels,
  onUseLearnLayout,
  onTogglePanel,
  panelControls,
  historyRefreshToken,
  status,
}: TopBarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const categories = [...new Set(examples.map((example) => example.category))];
  useMenuDismiss();

  return (
    <header className="top-bar">
      <div className="brand">
        <LogoMark />
        <h1>Code Visualizer</h1>
        <span
          aria-atomic="true"
          aria-live="polite"
          className={`status-pill status-${status.phase}`}
          role="status"
        >
          {status.message}
        </span>
      </div>

      <div className="top-actions">
        <div className="top-action-row top-action-row-primary">
          <div className="top-action-group top-action-context" aria-label="Workspace context">
            <button
              aria-label="Back to landing page"
              onClick={onOpenLanding}
              title="Back to the landing page"
              type="button"
            >
              <ArrowLeft size={14} />
              <span className="top-action-label">Landing</span>
            </button>

            <select
              aria-label="Load example"
              className="example-select"
              onChange={(event) => onExampleChange(event.target.value)}
              value={exampleId ?? CUSTOM_CODE_ID}
            >
              <option disabled={!hasDraft} value={CUSTOM_CODE_ID}>
                {hasDraft ? 'Your code (draft)' : 'Custom code'}
              </option>
              {categories.map((category) => (
                <optgroup key={category} label={category}>
                  {examples
                    .filter((example) => example.category === category)
                    .map((example) => (
                      <option key={example.id} value={example.id}>
                        {example.title}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>

            {persistenceStatus && (
              <details
                className={`panel-menu save-menu${persistenceAlert ? ' save-menu-alert' : persistencePending ? ' save-menu-pending' : ''}`}
                open={persistenceAlert || undefined}
              >
                <summary aria-label={`Save status: ${persistenceLabel}`} title={persistenceLabel}>
                  {persistenceAlert ? (
                    <TriangleAlert size={14} />
                  ) : persistencePending ? (
                    <LoaderCircle size={14} />
                  ) : (
                    <CheckCircle2 size={14} />
                  )}
                </summary>
                <div className="panel-menu-popover save-status-popover">
                  <strong className="workspace-menu-heading">Save status</strong>
                  {persistenceStatus}
                </div>
              </details>
            )}

            <select
              aria-label="Language"
              className="language-select"
              onChange={(event) => onLanguageChange(event.target.value as Language)}
              value={language}
            >
              <option value="python">Python</option>
              <option value="javascript">JavaScript</option>
              <option value="typescript">TypeScript</option>
            </select>
          </div>
        </div>

        <div className="top-action-row top-action-row-secondary">
          <div className="top-action-group" aria-label="Workspace tools">
            <button
              aria-label="Copy runnable link"
              className="top-share-button"
              onClick={onShare}
              title="Copy a runnable link to this code"
              type="button"
            >
              <Link2 size={14} />
              <span className="top-action-label">{shareLabel}</span>
            </button>
            {onPresent ? (
              <button
                aria-keyshortcuts="P"
                aria-label="Present"
                className="top-present-button"
                disabled={!canPresent}
                onClick={onPresent}
                ref={presentButtonRef}
                title={
                  canPresent
                    ? 'Present: larger type, focused panels and checkpoint captions (P)'
                    : 'Run code first to present its trace'
                }
                type="button"
              >
                <Presentation size={14} />
                <span className="top-action-label">Present</span>
              </button>
            ) : null}
            {showHistory ? (
              <HistoryMenu onOpen={onOpenHistoryItem} refreshToken={historyRefreshToken} />
            ) : null}
            {workspaceLibrary}
            <details className="panel-menu workspace-menu">
              <summary aria-label="Open workspace menu" title="Layout, trace files, and shortcuts">
                <Columns3 size={14} />
                <span className="top-action-label">Workspace</span>
              </summary>
              <div className="panel-menu-popover workspace-popover">
                {storageControls && <div className="workspace-menu-section">{storageControls}</div>}
                <div className="workspace-menu-section">
                  <strong className="workspace-menu-heading">
                    {mobile ? 'Desktop layout' : 'Layout'}
                  </strong>
                  <div className="panel-menu-presets" aria-label="Panel layout presets">
                    <button className="panel-menu-action" onClick={onUseLearnLayout} type="button">
                      Learn
                    </button>
                    <button
                      className="panel-menu-action"
                      onClick={onResetLayout}
                      title="Restore the default panels and sizes"
                      type="button"
                    >
                      Default
                    </button>
                    <button className="panel-menu-action" onClick={onShowAllPanels} type="button">
                      Advanced
                    </button>
                  </div>
                  <div className="workspace-panel-grid" aria-label="Visible panels">
                    {panelControls.map((panel) => (
                      <label className="panel-menu-item" key={panel.id}>
                        <input
                          checked={panel.visible}
                          onChange={(event) => onTogglePanel(panel.id, event.target.checked)}
                          type="checkbox"
                        />
                        <span>{panel.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="workspace-menu-section">
                  <strong className="workspace-menu-heading">Trace tools</strong>
                  <div className="workspace-action-grid">
                    <button className="panel-menu-action" onClick={onEmbed} type="button">
                      <Code2 size={14} />
                      <span>{embedLabel}</span>
                    </button>
                    <button
                      className="panel-menu-action"
                      disabled={!canExport}
                      onClick={onExport}
                      type="button"
                    >
                      <Download size={14} />
                      <span>Export JSON</span>
                    </button>
                    <button
                      className="panel-menu-action"
                      disabled={!canExport}
                      onClick={onExportSvg}
                      type="button"
                    >
                      <FileImage size={14} />
                      <span>Export SVG</span>
                    </button>
                    {onExportReplay ? (
                      <button
                        className="panel-menu-action"
                        disabled={!canExport}
                        onClick={onExportReplay}
                        title="Download one HTML file that replays this run offline, with checkpoint captions"
                        type="button"
                      >
                        <FileCode size={14} />
                        <span>Export replay</span>
                      </button>
                    ) : null}
                    <button
                      className="panel-menu-action"
                      onClick={() => fileInputRef.current?.click()}
                      title={importTitle}
                      type="button"
                    >
                      <Upload size={14} />
                      <span>{importLabel}</span>
                    </button>
                  </div>
                </div>

                <div className="workspace-menu-section">
                  <strong className="workspace-menu-heading">Shortcuts</strong>
                  {SHORTCUTS.map((shortcut) => (
                    <div className="shortcut-row" key={shortcut.label}>
                      <span className="shortcut-keys">
                        {shortcut.keys.map((key) => (
                          <kbd key={key}>{key}</kbd>
                        ))}
                      </span>
                      <span>{shortcut.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </details>
          </div>

          <div
            className="top-action-group top-action-appearance"
            aria-label="Appearance and account"
          >
            <button
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              type="button"
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              <span className="top-action-label">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            {showAccount ? <AccountMenu compact /> : null}
          </div>
        </div>

        <input
          accept="application/json"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              onImport(file);
            }
            event.target.value = '';
          }}
          ref={fileInputRef}
          type="file"
        />
      </div>
    </header>
  );
}
