import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Home,
  Info,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  X,
} from 'lucide-react';
import type { SectionId } from '../../types/app';

export interface NavItem {
  id: SectionId;
  label: string;
  group: 'Workspace' | 'Library' | 'System';
  icon: typeof Home;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Dashboard', group: 'Workspace', icon: Home },
  { id: 'tutor', label: 'AI Tutor', group: 'Workspace', icon: MessageSquareText },
  { id: 'pdf', label: 'PDF Simplifier', group: 'Workspace', icon: FileText },
  { id: 'quiz', label: 'Practice Quiz', group: 'Workspace', icon: ClipboardCheck },
  { id: 'notes', label: 'Revision Notes', group: 'Library', icon: BookOpen },
  { id: 'about', label: 'About Project', group: 'System', icon: Info },
  { id: 'settings', label: 'Settings', group: 'System', icon: Settings },
];

interface SidebarProps {
  activeSection: SectionId;
  onSelect: (id: SectionId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const GROUPS: Array<NavItem['group']> = ['Workspace', 'Library', 'System'];

function SidebarContent({
  activeSection,
  onSelect,
  collapsed,
  onToggleCollapse,
  isMobile,
  onCloseMobile,
}: {
  activeSection: SectionId;
  onSelect: (id: SectionId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  isMobile: boolean;
  onCloseMobile: () => void;
}) {
  const showLabels = isMobile || !collapsed;

  return (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div
        className={`flex h-16 shrink-0 items-center px-4 ${
          showLabels ? 'justify-between' : 'justify-center'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onSelect('home');
            if (isMobile) onCloseMobile();
          }}
          className="focus-ring flex cursor-pointer items-center gap-2.5 rounded-xl text-left"
          aria-label="Go to Dashboard"
        >
          <div
            className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-ibm text-white"
            style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4), 0 4px 14px rgba(15,98,254,0.28)' }}
          >
            <GraduationCap className="size-[18px]" aria-hidden="true" />
          </div>
          {showLabels && (
            <div className="min-w-0">
              <p className="truncate text-[14.5px] font-semibold tracking-[-0.02em] text-ink">
                EduSimplify AI
              </p>
              <p className="truncate text-[10.5px] text-ink-muted">
                watsonx Orchestrate
              </p>
            </div>
          )}
        </button>

        {isMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="focus-ring liquid-btn cursor-pointer rounded-full p-1.5 text-ink-muted hover:text-ink"
            aria-label="Close navigation menu"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Grouped nav links */}
      <nav
        className="flex-1 space-y-5 overflow-y-auto px-3 py-3"
        aria-label="Main navigation"
      >
        {GROUPS.map((group) => {
          const items = NAV_ITEMS.filter((i) => i.group === group);
          return (
            <div key={group} className="space-y-1">
              {showLabels && (
                <p className="px-3 pb-1 text-[10.5px] font-medium tracking-wider text-ink-muted/80 uppercase">
                  {group}
                </p>
              )}
              {items.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect(item.id);
                      if (isMobile) onCloseMobile();
                    }}
                    title={!showLabels ? item.label : undefined}
                    aria-current={active ? 'page' : undefined}
                    className={`focus-ring relative flex w-full cursor-pointer items-center rounded-xl py-2.5 text-[13.5px] transition-colors ${
                      showLabels ? 'gap-2.5 px-3' : 'justify-center px-0'
                    } ${
                      active
                        ? 'font-semibold text-ink'
                        : 'font-medium text-ink-muted hover:text-ink'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={isMobile ? 'nav-pill-mobile' : 'nav-pill-desktop'}
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 -z-10 rounded-xl"
                        style={{
                          backgroundColor: 'var(--glass-selected)',
                          boxShadow: 'var(--glass-shadow)',
                        }}
                      />
                    )}
                    <Icon
                      className={`size-[17px] shrink-0 transition-colors ${
                        active ? 'text-ibm' : 'text-ink-muted'
                      }`}
                      aria-hidden="true"
                    />
                    {showLabels && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <div className="border-t p-3">
        {!isMobile ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            className={`focus-ring liquid-btn flex w-full cursor-pointer items-center rounded-full py-2 text-xs font-medium text-ink-muted hover:text-ink ${
              showLabels ? 'gap-2 px-3' : 'justify-center px-0'
            }`}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="size-4 shrink-0" />
                <span className="truncate">Collapse</span>
              </>
            )}
          </button>
        ) : (
          <p className="px-2 text-[11px] text-ink-muted">
            Learn Smarter. Understand Better.
          </p>
        )}
      </div>
    </div>
  );
}

export function Sidebar({
  activeSection,
  onSelect,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      {/* Floating desktop liquid-glass sidebar */}
      <div className="hidden shrink-0 p-3 pr-0 lg:block">
        <motion.aside
          initial={false}
          animate={{ width: collapsed ? 72 : 236 }}
          transition={{ type: 'spring', stiffness: 360, damping: 36 }}
          className="glass-panel sticky top-3 h-[calc(100dvh-24px)] overflow-hidden rounded-[24px]"
        >
          <SidebarContent
            activeSection={activeSection}
            onSelect={onSelect}
            collapsed={collapsed}
            onToggleCollapse={onToggleCollapse}
            isMobile={false}
            onCloseMobile={onCloseMobile}
          />
        </motion.aside>
      </div>

      {/* Mobile slide-over liquid-glass drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
          >
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onCloseMobile}
              className="absolute inset-0 bg-black/35 backdrop-blur-xs"
              aria-label="Close navigation backdrop"
            />
            <motion.aside
              initial={{ x: -290 }}
              animate={{ x: 0 }}
              exit={{ x: -290 }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              className="glass-float relative m-2.5 h-[calc(100dvh-20px)] w-72 max-w-[84vw] rounded-[24px]"
            >
              <SidebarContent
                activeSection={activeSection}
                onSelect={onSelect}
                collapsed={false}
                onToggleCollapse={onToggleCollapse}
                isMobile={true}
                onCloseMobile={onCloseMobile}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
