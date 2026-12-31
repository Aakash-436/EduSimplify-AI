import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  EyeOff,
  Loader2,
  Lock,
  Maximize2,
  MessageSquare,
  Minimize2,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useWxo } from '../../context/WxoContext';

export function ChatPanelChrome() {
  const {
    snapshot,
    isReady,
    panelMode,
    quizShieldActive,
    quizShieldReason,
    quizShieldNoticeOpen,
    dismissQuizShieldNotice,
    abandonQuizAndOpenChat,
    openChat,
    expandChat,
    setPanelMode,
    closeChat,
    restartChat,
    cancelPdfIntent,
  } = useWxo();

  const isExpanded = panelMode === 'expanded';
  const isBusy =
    snapshot.status === 'fetching-token' ||
    snapshot.status === 'loading-script' ||
    snapshot.status === 'initializing';

  return (
    <>
      {/* Floating liquid-glass launcher pill when chat panel is closed */}
      <AnimatePresence>
        {panelMode === 'closed' && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={openChat}
            className={`focus-ring fixed right-4 bottom-4 z-40 inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-2.5 text-xs font-semibold transition-colors sm:right-5 sm:bottom-5 ${
              quizShieldActive
                ? 'glass-float text-ink'
                : 'bg-ibm text-white hover:bg-ibm-hover'
            }`}
            style={
              quizShieldActive
                ? undefined
                : {
                    boxShadow:
                      'inset 0 1px 0 rgba(255,255,255,0.4), 0 10px 28px rgba(15, 98, 254, 0.34)',
                  }
            }
            aria-label={
              quizShieldActive
                ? 'IBM chat hidden to protect active quiz answers'
                : 'Open live IBM EduSimplify AI chat panel'
            }
          >
            {quizShieldActive ? (
              <>
                <Lock className="size-3.5 text-ibm" aria-hidden="true" />
                <span>Chat hidden · Quiz active</span>
              </>
            ) : (
              <>
                <MessageSquare className="size-4" aria-hidden="true" />
                <span>Ask EduSimplify AI</span>
                <span
                  className={`size-2 rounded-full ${
                    isReady
                      ? 'bg-emerald-300'
                      : snapshot.status === 'error' || snapshot.status === 'auth-required'
                        ? 'bg-amber-300'
                        : 'animate-pulse bg-white/80'
                  }`}
                  aria-hidden="true"
                />
              </>
            )}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Spoiler-protection confirmation dialog when user clicks Chat during active unsubmitted quiz */}
      <AnimatePresence>
        {quizShieldNoticeOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="quiz-shield-title"
          >
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={dismissQuizShieldNotice}
              className="absolute inset-0 bg-black/32 backdrop-blur-[3px]"
              aria-label="Close dialog"
            />
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="glass-float relative w-full max-w-md rounded-[26px] p-6"
            >
              <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-ibm-soft text-ibm">
                  <EyeOff className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 id="quiz-shield-title" className="text-sm font-semibold text-ink">
                    IBM Chat Is Hidden to Prevent Spoilers
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                    {quizShieldReason === 'generating'
                      ? 'Your live IBM quiz JSON is currently streaming with answers inside. Wait for the interactive quiz to load, or reveal the chat now.'
                      : 'The raw IBM quiz response shows correct answers and explanations. Submit your quiz to unlock chat normally, or abandon this attempt to open chat right now.'}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={dismissQuizShieldNotice}
                  className="focus-ring liquid-btn cursor-pointer rounded-full px-4 py-2 text-xs font-medium text-ink"
                >
                  {quizShieldReason === 'generating' ? 'Keep Waiting' : 'Continue Quiz'}
                </button>
                <button
                  type="button"
                  onClick={abandonQuizAndOpenChat}
                  className="focus-ring cursor-pointer rounded-full bg-ibm px-4 py-2 text-xs font-semibold text-white hover:bg-ibm-hover"
                >
                  {quizShieldReason === 'generating'
                    ? 'Show Chat Anyway'
                    : 'Abandon Quiz & Open Chat'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Soft frosted backdrop when expanded */}
      <AnimatePresence>
        {isExpanded && (
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setPanelMode('docked')}
            aria-label="Shrink expanded chat panel"
            className="fixed inset-0 z-40 bg-black/28 backdrop-blur-[3px]"
          />
        )}
      </AnimatePresence>

      {/* Floating glass toolbar aligned seamlessly above #wxo-root */}
      <AnimatePresence>
        {panelMode !== 'closed' && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 400, damping: 34 }}
            style={{
              width: isExpanded
                ? 'min(880px, calc(100vw - 32px))'
                : 'min(468px, calc(100vw - 32px))',
            }}
            className="glass-float fixed top-[78px] right-[16px] z-43 flex h-[44px] items-center justify-between gap-2 rounded-full px-3.5 max-sm:top-[72px] max-sm:right-[10px] max-sm:left-[10px] max-sm:!w-auto"
          >
            <div className="flex min-w-0 items-center gap-2 pl-1">
              {isReady && !snapshot.awaitingReply && (
                <CheckCircle2 className="size-3.5 shrink-0 text-ok" aria-hidden="true" />
              )}
              {(isBusy || snapshot.awaitingReply) && (
                <Loader2 className="size-3.5 shrink-0 animate-spin text-ibm" aria-hidden="true" />
              )}
              {(snapshot.status === 'auth-required' || snapshot.status === 'error') && (
                <ShieldAlert className="size-3.5 shrink-0 text-warn" aria-hidden="true" />
              )}
              <span className="truncate text-xs font-semibold text-ink">
                {snapshot.awaitingReply
                  ? 'Composing reply…'
                  : snapshot.replyTimedOut
                    ? 'Reply taking longer than usual'
                    : isReady
                      ? 'Live IBM Agent'
                      : 'Connecting IBM Agent…'}
              </span>
              {snapshot.pdfIntent && (
                <span
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ibm-soft px-2 py-0.5 text-[10px] font-semibold text-ibm"
                  title={`Next native chat send routes to PDF Simplifier (${snapshot.pdfIntent.topic}) — intent only, not proof of grounding`}
                >
                  <span className="hidden sm:inline">PDF next</span>
                  <span className="sm:hidden">PDF</span>
                  <button
                    type="button"
                    onClick={() => cancelPdfIntent('cancelled')}
                    className="focus-ring cursor-pointer rounded-full p-0.5 text-ibm hover:bg-ibm/15"
                    aria-label="Cancel PDF routing intent"
                    title="Cancel PDF routing intent"
                  >
                    <X className="size-2.5" />
                  </button>
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => void restartChat()}
                disabled={!isReady}
                className="focus-ring cursor-pointer rounded-full p-1.5 text-ink-muted transition-colors hover:bg-panel-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                title="Restart IBM conversation"
                aria-label="Restart IBM conversation"
              >
                <RotateCcw className="size-3.5" />
              </button>

              <button
                type="button"
                onClick={() => (isExpanded ? setPanelMode('docked') : expandChat())}
                className="focus-ring hidden cursor-pointer rounded-full p-1.5 text-ink-muted transition-colors hover:bg-panel-muted hover:text-ink sm:inline-flex"
                title={isExpanded ? 'Dock chat panel' : 'Expand chat panel'}
                aria-label={isExpanded ? 'Dock chat panel' : 'Expand chat panel'}
              >
                {isExpanded ? (
                  <Minimize2 className="size-3.5" />
                ) : (
                  <Maximize2 className="size-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={closeChat}
                className="focus-ring cursor-pointer rounded-full p-1.5 text-ink-muted transition-colors hover:bg-panel-muted hover:text-ink"
                title="Minimize chat panel"
                aria-label="Minimize chat panel"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
