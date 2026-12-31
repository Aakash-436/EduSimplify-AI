import { Suspense, lazy, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { ChatPanelChrome } from './components/layout/ChatPanelChrome';
import { Sidebar } from './components/layout/Sidebar';
import { StatusBanner } from './components/layout/StatusBanner';
import { TopBar } from './components/layout/TopBar';
import { SectionSkeleton } from './components/ui/GlassPrimitives';
import { ToastContainer } from './components/ui/ToastContainer';
import { PreferencesProvider } from './context/PreferencesContext';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { WxoProvider, useWxo } from './context/WxoContext';
import { loadSidebarCollapsed, saveSidebarCollapsed } from './lib/storage';
import { HomeDashboard } from './sections/HomeDashboard';
import type { SectionId } from './types/app';

// Route-level code splitting keeps initial load slim & fast
const AiTutorSection = lazy(() =>
  import('./sections/AiTutorSection').then((m) => ({ default: m.AiTutorSection })),
);
const PdfSimplifierSection = lazy(() =>
  import('./sections/PdfSimplifierSection').then((m) => ({
    default: m.PdfSimplifierSection,
  })),
);
const PracticeQuizSection = lazy(() =>
  import('./sections/PracticeQuizSection').then((m) => ({
    default: m.PracticeQuizSection,
  })),
);
const RevisionNotesSection = lazy(() =>
  import('./sections/RevisionNotesSection').then((m) => ({
    default: m.RevisionNotesSection,
  })),
);
const AboutProjectSection = lazy(() =>
  import('./sections/AboutProjectSection').then((m) => ({
    default: m.AboutProjectSection,
  })),
);
const SettingsSection = lazy(() =>
  import('./sections/SettingsSection').then((m) => ({ default: m.SettingsSection })),
);

function EduSimplifyShell() {
  const [activeSection, setActiveSection] = useState<SectionId>('home');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() =>
    loadSidebarCollapsed(),
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { panelMode, cancelPdfIntent } = useWxo();

  const handleToggleCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      saveSidebarCollapsed(next);
      return next;
    });
  };

  const handleSelectSection = (id: SectionId) => {
    if (id !== 'pdf') {
      cancelPdfIntent('cleared-nav');
    }
    setActiveSection(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderSection = () => {
    switch (activeSection) {
      case 'home':
        return <HomeDashboard onNavigate={handleSelectSection} />;
      case 'tutor':
        return <AiTutorSection onNavigate={handleSelectSection} />;
      case 'pdf':
        return <PdfSimplifierSection />;
      case 'quiz':
        return <PracticeQuizSection />;
      case 'notes':
        return <RevisionNotesSection />;
      case 'about':
        return <AboutProjectSection />;
      case 'settings':
        return <SettingsSection />;
    }
  };

  return (
    <div className="app-backdrop relative flex min-h-screen w-full text-ink">
      {/* Subtle GPU-composited atmospheric depth orbs (never neon, disabled under reduced-motion) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div
          className="ambient-orb absolute -top-24 -left-24 size-[420px] rounded-full opacity-45 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--glass-accent-wash), transparent 70%)' }}
        />
        <div
          className="ambient-orb absolute right-[4%] bottom-[-10%] size-[460px] rounded-full opacity-40 blur-3xl"
          style={{
            background: 'radial-gradient(circle, var(--glass-teal-wash), transparent 70%)',
            animationDelay: '-9s',
          }}
        />
      </div>

      <Sidebar
        activeSection={activeSection}
        onSelect={handleSelectSection}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div
        className={`flex min-w-0 flex-1 flex-col transition-[padding] duration-250 ease-out ${
          panelMode === 'docked' ? 'xl:pr-[484px]' : ''
        }`}
      >
        <TopBar
          activeSection={activeSection}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onGoToSettings={() => handleSelectSection('settings')}
        />

        <main className="mx-auto w-full max-w-[1160px] flex-1 px-3 pt-5 pb-28 sm:px-5 sm:pt-6 lg:px-6">
          <StatusBanner />

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              <Suspense fallback={<SectionSkeleton />}>
                {renderSection()}
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <ChatPanelChrome />
      <ToastContainer />
    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <PreferencesProvider>
        <WorkspaceProvider>
          <WxoProvider>
            <EduSimplifyShell />
          </WxoProvider>
        </WorkspaceProvider>
      </PreferencesProvider>
    </MotionConfig>
  );
}

export default App;
