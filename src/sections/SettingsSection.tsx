import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  KeyRound,
  MessageSquare,
  RotateCcw,
  Terminal,
  Trash2,
} from 'lucide-react';
import { SegmentedGlassControl } from '../components/ui/GlassPrimitives';
import { WXO_PUBLIC_CONFIG, WXO_TOKEN_ENDPOINT } from '../config/wxo';
import { usePreferences } from '../context/PreferencesContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useWxo } from '../context/WxoContext';
import type { LearningLanguage, LearningLevel, ThemeMode } from '../types/app';

const LEVELS: readonly LearningLevel[] = ['Beginner', 'Intermediate', 'Advanced'];
const LANGUAGES: readonly LearningLanguage[] = ['English', 'Tamil', 'Tanglish'];
const THEMES: readonly ('Light' | 'Dark')[] = ['Light', 'Dark'];

export function SettingsSection() {
  const {
    level,
    language,
    mcqCount,
    theme,
    setLevel,
    setLanguage,
    setMcqCount,
    setTheme,
  } = usePreferences();
  const { snapshot, isReady, restartChat, openChat, pushToast } = useWxo();
  const { conversations, clearConversations } = useWorkspace();
  const [restarting, setRestarting] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(true);

  const canRestart = isReady && Boolean(snapshot.capabilities?.hasRestartConversation);
  const themeMismatch = snapshot.initialWidgetTheme !== theme;

  const expiryText = snapshot.authTokenExpiresAt
    ? new Date(snapshot.authTokenExpiresAt * 1000).toLocaleTimeString('en-IN', {
        hour12: false,
      })
    : 'Not issued yet';

  const handleRestart = async () => {
    if (!canRestart || restarting) return;
    setRestarting(true);
    try {
      await restartChat();
    } finally {
      setRestarting(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="glass-panel rounded-[26px] p-6 sm:p-7">
        <h2 className="text-xl font-semibold tracking-[-0.025em] text-ink">
          Settings
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Persisted locally and applied to every prompt, quiz, and note.
        </p>

        <div className="mt-6 space-y-5">
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-ink">Learning Level</span>
            <SegmentedGlassControl
              options={LEVELS}
              value={level}
              onChange={setLevel}
              layoutGroupId="settings-level-pill"
              ariaLabel="Learning level"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-ink">Response Language</span>
            <SegmentedGlassControl
              options={LANGUAGES}
              value={language}
              onChange={setLanguage}
              layoutGroupId="settings-lang-pill"
              ariaLabel="Response language"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="settings-mcq" className="text-xs font-semibold text-ink">
                Default MCQ Count
              </label>
              <span className="rounded-full bg-ibm-soft px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-ibm">
                {mcqCount}
              </span>
            </div>
            <input
              id="settings-mcq"
              type="range"
              min={1}
              max={10}
              step={1}
              value={mcqCount}
              onChange={(e) => setMcqCount(Number(e.target.value))}
              className="w-full accent-ibm"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-ink">Appearance</span>
            <SegmentedGlassControl
              options={THEMES}
              value={theme === 'dark' ? 'Dark' : 'Light'}
              onChange={(v) => setTheme(v.toLowerCase() as ThemeMode)}
              layoutGroupId="settings-theme-pill"
              ariaLabel="Appearance theme"
              className="max-w-xs"
            />
            {themeMismatch && (
              <p className="text-[11px] text-ink-muted">
                App theme updated immediately. Reload to sync IBM&apos;s embedded chat frame ({snapshot.initialWidgetTheme} → {theme}).
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="glass-panel rounded-[26px] p-6 sm:p-7">
        <h3 className="text-sm font-semibold text-ink">Chat &amp; Local Data</h3>
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openChat}
            className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-full bg-ibm px-4 py-2 text-xs font-semibold text-white hover:bg-ibm-hover"
          >
            <MessageSquare className="size-3.5" />
            Open Chat
          </button>

          <button
            type="button"
            onClick={() => void handleRestart()}
            disabled={!canRestart || restarting}
            className="focus-ring liquid-btn inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-ink disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className={`size-3.5 ${restarting ? 'animate-spin' : ''}`} />
            {restarting ? 'Restarting…' : 'Restart IBM Thread'}
          </button>

          {conversations.length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearConversations();
                pushToast('info', 'Local conversation history cleared');
              }}
              className="focus-ring liquid-btn inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-danger"
            >
              <Trash2 className="size-3.5" />
              Clear History ({conversations.length})
            </button>
          )}

          <a
            href={WXO_PUBLIC_CONFIG.hostURL}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring liquid-btn inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-ink"
          >
            IBM Console
            <ExternalLink className="size-3.5" />
          </a>
        </div>
      </section>

      <section className="glass-panel overflow-hidden rounded-[22px]">
        <button
          type="button"
          onClick={() => setShowDiagnostics((prev) => !prev)}
          className="focus-ring flex w-full cursor-pointer items-center justify-between px-6 py-4 text-left text-xs font-semibold text-ink-muted transition-colors hover:text-ink"
          aria-expanded={showDiagnostics}
        >
          <span className="inline-flex items-center gap-2">
            <Terminal className="size-4" />
            IBM Authentication &amp; Diagnostics
          </span>
          {showDiagnostics ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </button>

        {showDiagnostics && (
          <div className="space-y-4 border-t px-6 py-5 text-xs">
            <div className="glass-subtle flex items-center gap-2.5 rounded-2xl px-4 py-3">
              <KeyRound className="size-4 shrink-0 text-ibm" />
              <span className="text-ink-muted">
                RS256 JWT:{' '}
                <strong className="font-mono text-ink">
                  {snapshot.authTokenAttached ? `attached (expires ${expiryText})` : 'pending'}
                </strong>{' '}
                · Auto-refreshes 2 min before expiry
              </span>
            </div>

            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
              <div>
                <dt className="text-ink-muted">Host URL</dt>
                <dd className="break-words font-mono text-[11px] text-ink">
                  {WXO_PUBLIC_CONFIG.hostURL}
                </dd>
              </div>
              <div>
                <dt className="text-ink-muted">Token Endpoint</dt>
                <dd className="font-mono text-[11px] text-ink">{WXO_TOKEN_ENDPOINT}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Mount ID / StrictMode</dt>
                <dd className="font-mono text-[11px] text-ink">
                  #{WXO_PUBLIC_CONFIG.rootElementID} · initCalled={String(snapshot.initCalled)} · onLoadFired={String(snapshot.onLoadFired)}
                </dd>
              </div>
              <div>
                <dt className="text-ink-muted">Deduplicated Counts</dt>
                <dd className="font-mono text-[11px] text-ink">
                  sent={snapshot.lastSentCount} · uniqueReplies={snapshot.lastReceivedCount}
                </dd>
              </div>
              <div>
                <dt className="text-ink-muted">Agent ID</dt>
                <dd className="break-words font-mono text-[11px] text-ink">
                  {WXO_PUBLIC_CONFIG.agentId}
                </dd>
              </div>
              <div>
                <dt className="text-ink-muted">Model Configuration</dt>
                <dd className="text-[11px] text-ink">
                  Managed server-side in IBM watsonx Orchestrate Agent Builder
                </dd>
              </div>
            </dl>

            <div className="border-t pt-3">
              <p className="mb-1 text-ink-muted">Observed Receive Shape</p>
              <p className="break-words font-mono text-[10.5px] text-ink">
                {snapshot.lastReceiveShape || 'Send a message to inspect payload keys'}
              </p>
            </div>

            {snapshot.capabilities && (
              <div className="border-t pt-3">
                <p className="mb-1 text-ink-muted">Verified Instance Methods</p>
                <p className="font-mono text-[11px] text-ink">
                  send={String(snapshot.capabilities.hasSend)} · restart={String(snapshot.capabilities.hasRestartConversation)} · changeView={String(snapshot.capabilities.hasChangeView)} · updateAuthToken={String(snapshot.capabilities.hasUpdateAuthToken)} · destroy={String(snapshot.capabilities.hasDestroy)}
                </p>
              </div>
            )}

            <div className="border-t pt-3">
              <p className="mb-1.5 text-ink-muted">Observed Lifecycle Events</p>
              <ul className="liquid-input max-h-48 space-y-1 overflow-y-auto rounded-2xl p-3 font-mono text-[11px] leading-relaxed text-ink">
                {snapshot.events.map((entry, idx) => (
                  <li key={`${entry.timestamp}-${entry.event}-${idx}`}>
                    <span className="text-ink-muted">[{entry.timestamp}]</span>{' '}
                    <span className="font-semibold">{entry.event}</span>
                    {entry.detail ? (
                      <span className="text-ink-muted"> — {entry.detail}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
