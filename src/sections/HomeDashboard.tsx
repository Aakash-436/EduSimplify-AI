import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Lightbulb,
  Loader2,
  MessageSquare,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import { usePreferences } from '../context/PreferencesContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useWxo } from '../context/WxoContext';
import { buildQuickActionPrompt } from '../lib/prompts';
import type { SectionId } from '../types/app';

interface HomeDashboardProps {
  onNavigate: (section: SectionId) => void;
}

export function HomeDashboard({ onNavigate }: HomeDashboardProps) {
  const { level, language, mcqCount } = usePreferences();
  const { snapshot, isReady, sendPrompt, openChat } = useWxo();
  const {
    conversations,
    savedNotes,
    quizAttempts,
    activityLog,
    setSelectedNoteId,
  } = useWorkspace();

  const realStats = useMemo(() => {
    const avgAccuracy =
      quizAttempts.length > 0
        ? Math.round(
            quizAttempts.reduce((acc, item) => acc + item.accuracy, 0) /
              quizAttempts.length,
          )
        : null;
    return {
      sessions: conversations.length,
      quizzes: quizAttempts.length,
      avgAccuracy,
      notes: savedNotes.length,
    };
  }, [conversations.length, quizAttempts, savedNotes.length]);

  const quickActions = [
    {
      id: 'explain' as const,
      title: 'Explain a Concept',
      description: 'Step-by-step teaching with analogies and formulas.',
      icon: Lightbulb,
      tint: 'bg-ibm-soft text-ibm',
    },
    {
      id: 'summarize' as const,
      title: 'Simplify a PDF',
      description: 'Summaries, takeaways, glossary, and exam Q&A.',
      icon: FileText,
      tint: 'bg-accent-soft text-accent',
    },
    {
      id: 'quiz' as const,
      title: `Practice Quiz · ${mcqCount} MCQs`,
      description: 'Interactive A–D questions with instant scoring.',
      icon: ClipboardCheck,
      tint: 'bg-ok-bg text-ok',
    },
    {
      id: 'study-plan' as const,
      title: '7-Day Study Plan',
      description: 'Structured revision timetable tailored to exams.',
      icon: CalendarDays,
      tint: 'bg-warn-bg text-warn',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Editorial Liquid-Glass Hero */}
      <section className="glass-panel rounded-[26px] p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl space-y-3.5">
            <h2 className="text-[28px] leading-[1.12] font-semibold tracking-[-0.03em] text-ink sm:text-[36px]">
              Learn Smarter.
              <br />
              Understand Better.
            </h2>
            <p className="text-[14.5px] leading-relaxed text-ink-muted">
              Your focused study studio powered live by IBM watsonx Orchestrate — simplify PDFs, practice MCQs, and export exam-ready notes in English, Tamil, or Tanglish.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.985 }}
                onClick={() => onNavigate('tutor')}
                className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-full bg-ibm px-5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-ibm-hover"
                style={{
                  boxShadow:
                    'inset 0 1px 0 rgba(255,255,255,0.36), 0 6px 18px rgba(15,98,254,0.28)',
                }}
              >
                Open AI Tutor
                <ArrowRight className="size-4" />
              </motion.button>
              <button
                type="button"
                onClick={openChat}
                className="focus-ring liquid-btn inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-[13px] font-medium text-ink"
              >
                <MessageSquare className="size-4 text-ibm" />
                Live Chat
              </button>
            </div>
          </div>

          <div className="glass-subtle w-full rounded-[22px] p-5 lg:w-[272px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-ink-muted">
                IBM watsonx Agent
              </span>
              <span className="text-[11px] font-medium text-ink-muted">
                {level} · {language}
              </span>
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              {isReady ? (
                <CheckCircle2 className="size-4 text-ok" />
              ) : snapshot.status === 'error' || snapshot.status === 'auth-required' ? (
                <ShieldAlert className="size-4 text-warn" />
              ) : (
                <Loader2 className="size-4 animate-spin text-ibm" />
              )}
              <span className="text-[15px] font-semibold tracking-[-0.015em] text-ink">
                {isReady
                  ? 'Connected & Ready'
                  : snapshot.status === 'auth-required'
                    ? 'Auth Required'
                    : snapshot.status === 'error'
                      ? 'Disconnected'
                      : 'Connecting…'}
              </span>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 border-t pt-3.5">
              <div>
                <dt className="text-[11px] text-ink-muted">Sent</dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums tracking-[-0.03em] text-ink">
                  {snapshot.lastSentCount}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-ink-muted">Replies</dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums tracking-[-0.03em] text-ink">
                  {snapshot.lastReceivedCount}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Real Learning Metrics */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {[
          { label: 'Sessions', value: String(realStats.sessions), note: 'Live exchanges' },
          { label: 'Quizzes', value: String(realStats.quizzes), note: 'Attempts scored' },
          {
            label: 'Accuracy',
            value: realStats.avgAccuracy !== null ? `${realStats.avgAccuracy}%` : '—',
            note: realStats.avgAccuracy !== null ? 'Real average' : 'No quiz yet',
          },
          { label: 'Saved Notes', value: String(realStats.notes), note: 'PDF ready' },
        ].map((metric) => (
          <motion.div
            key={metric.label}
            whileHover={{ y: -2 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="glass-panel liquid-sheen rounded-[22px] p-5"
          >
            <p className="text-xs font-medium text-ink-muted">{metric.label}</p>
            <p className="mt-2 font-mono text-[30px] leading-none font-semibold tabular-nums tracking-[-0.045em] text-ink">
              {metric.value}
            </p>
            <p className="mt-2 text-[11px] text-ink-muted">{metric.note}</p>
          </motion.div>
        ))}
      </section>

      {/* Quick Actions */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-ink">
            Quick Start
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="focus-ring inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-panel-muted hover:text-ink"
          >
            <SlidersHorizontal className="size-3.5" />
            Preferences
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <motion.button
                key={action.id}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                onClick={() => {
                  const prompt = buildQuickActionPrompt(
                    action.id,
                    level,
                    language,
                    mcqCount,
                  );
                  if (isReady && action.id !== 'summarize' && action.id !== 'quiz') {
                    void sendPrompt(prompt, action.title, {
                      kind: 'tutor',
                      topic: action.title,
                      level,
                      language,
                    });
                  } else if (action.id === 'summarize') {
                    onNavigate('pdf');
                  } else if (action.id === 'quiz') {
                    onNavigate('quiz');
                  } else {
                    onNavigate('tutor');
                  }
                }}
                className="focus-ring glass-panel liquid-sheen group flex cursor-pointer items-start gap-4 rounded-[22px] p-5 text-left"
              >
                <div className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${action.tint}`} style={{ boxShadow: 'var(--glass-rim)' }}>
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-ink">{action.title}</h4>
                    <ArrowRight className="size-3.5 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ibm" />
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    {action.description}
                  </p>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Activity + Saved Notes + Latest Quiz */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="glass-panel rounded-[22px] p-5 lg:col-span-2">
          <div className="flex items-center gap-2">
            <Activity className="size-4 text-ibm" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-ink">Recent Activity</h3>
          </div>

          {activityLog.length === 0 ? (
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
              Ask the AI Tutor, simplify a PDF, or complete a quiz to see your real timeline here.
            </p>
          ) : (
            <ul className="mt-3.5 space-y-2">
              {activityLog.slice(0, 5).map((entry) => (
                <li
                  key={entry.id}
                  className="glass-subtle flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{entry.title}</p>
                    <p className="truncate text-[11px] text-ink-muted">{entry.detail}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-ink-muted">
                    {new Date(entry.timestamp).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-4">
          <section className="glass-panel rounded-[22px] p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="size-4 text-warn" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-ink">Saved Notes</h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('notes')}
                className="focus-ring cursor-pointer text-xs font-medium text-ibm hover:underline"
              >
                All
              </button>
            </div>

            {savedNotes.length === 0 ? (
              <p className="mt-3 text-xs text-ink-muted">
                No notes saved yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {savedNotes.slice(0, 3).map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => {
                      setSelectedNoteId(note.id);
                      onNavigate('notes');
                    }}
                    className="focus-ring liquid-btn flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{note.title}</p>
                      <p className="truncate text-[10.5px] text-ink-muted">{note.format}</p>
                    </div>
                    <ArrowRight className="size-3 shrink-0 text-ink-muted" />
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="glass-panel rounded-[22px] p-5">
            <div className="flex items-center gap-2">
              <Award className="size-4 text-ok" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-ink">Latest Quiz</h3>
            </div>
            {quizAttempts.length > 0 ? (
              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                <p className="truncate text-xs text-ink-muted">{quizAttempts[0].topic}</p>
                <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-ok">
                  {quizAttempts[0].score}/{quizAttempts[0].total} · {quizAttempts[0].accuracy}%
                </span>
              </div>
            ) : (
              <p className="mt-2.5 text-xs text-ink-muted">
                No completed quiz yet.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
