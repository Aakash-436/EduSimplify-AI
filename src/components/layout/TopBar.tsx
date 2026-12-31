import {
  CheckCircle2,
  Loader2,
  Menu,
  MessageSquare,
  Moon,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import { usePreferences } from '../../context/PreferencesContext';
import { useWxo } from '../../context/WxoContext';
import type { SectionId } from '../../types/app';
import { NAV_ITEMS } from './Sidebar';

interface TopBarProps {
  activeSection: SectionId;
  onOpenMobileMenu: () => void;
  onGoToSettings: () => void;
}

export function TopBar({
  activeSection,
  onOpenMobileMenu,
  onGoToSettings,
}: TopBarProps) {
  const { theme, toggleTheme, level, language } = usePreferences();
  const { snapshot, panelMode, openChat, closeChat } = useWxo();

  const currentNav = NAV_ITEMS.find((item) => item.id === activeSection);
  const isBusy =
    snapshot.status === 'fetching-token' ||
    snapshot.status === 'loading-script' ||
    snapshot.status === 'initializing';

  let badgeLabel = 'Connecting';
  let badgeClass = 'bg-panel-muted text-ink-muted';
  if (snapshot.status === 'ready') {
    badgeLabel = 'IBM Live';
    badgeClass = 'bg-ok-bg text-ok';
  } else if (snapshot.status === 'auth-required') {
    badgeLabel = 'Auth needed';
    badgeClass = 'bg-warn-bg text-warn';
  } else if (snapshot.status === 'error') {
    badgeLabel = 'Offline';
    badgeClass = 'bg-danger-bg text-danger';
  }

  return (
    <div className="sticky top-0 z-30 px-3 pt-3 lg:px-5">
      <header className="glass-float flex h-[56px] items-center justify-between gap-3 rounded-[20px] px-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="focus-ring liquid-btn cursor-pointer rounded-full p-2 text-ink-muted hover:text-ink lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="size-4" />
          </button>

          <h1 className="truncate text-[15px] font-semibold tracking-[-0.02em] text-ink">
            {currentNav?.label || 'EduSimplify AI'}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onGoToSettings}
            className={`focus-ring liquid-btn hidden cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium text-ink-muted hover:text-ink ${
              panelMode === 'docked' ? '2xl:inline-flex' : 'md:inline-flex'
            }`}
            title="Change level or language"
          >
            <span>{level}</span>
            <span aria-hidden="true" className="opacity-45">·</span>
            <span>{language}</span>
          </button>

          <button
            type="button"
            onClick={openChat}
            className={`focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-medium transition-opacity hover:opacity-85 ${badgeClass}`}
            style={{ boxShadow: 'var(--glass-rim)' }}
            title="Live IBM watsonx Orchestrate connection status"
          >
            {isBusy && <Loader2 className="size-3 animate-spin" />}
            {snapshot.status === 'ready' && <CheckCircle2 className="size-3" />}
            {(snapshot.status === 'auth-required' || snapshot.status === 'error') && (
              <ShieldAlert className="size-3" />
            )}
            <span>{badgeLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => (panelMode === 'closed' ? openChat() : closeChat())}
            className={`focus-ring hidden cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:inline-flex ${
              panelMode !== 'closed'
                ? 'liquid-btn text-ink'
                : 'bg-ibm text-white hover:bg-ibm-hover'
            }`}
            style={
              panelMode === 'closed'
                ? { boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.34), 0 4px 12px rgba(15,98,254,0.24)' }
                : undefined
            }
          >
            <MessageSquare className="size-3.5" />
            <span className={panelMode === 'docked' ? 'hidden 2xl:inline' : ''}>
              {panelMode !== 'closed' ? 'Hide Chat' : 'AI Chat'}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="focus-ring liquid-btn cursor-pointer rounded-full p-2 text-ink-muted hover:text-ink"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? (
              <Sun className="size-4" />
            ) : (
              <Moon className="size-4" />
            )}
          </button>
        </div>
      </header>
    </div>
  );
}
