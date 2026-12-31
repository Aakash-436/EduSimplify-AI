import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  EyeOff,
  FileInput,
  MessageSquare,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { SegmentedGlassControl, StreamingIndicator } from '../components/ui/GlassPrimitives';
import { PromptActionBar } from '../components/ui/PromptActionBar';
import { RichContent } from '../components/ui/RichContentLazy';
import { usePreferences } from '../context/PreferencesContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useWxo } from '../context/WxoContext';
import { buildQuizPrompt } from '../lib/prompts';
import { parseAndValidateQuiz } from '../lib/quizParser';
import type {
  LearningLanguage,
  LearningLevel,
  QuizData,
  QuizQuestion,
} from '../types/app';

const QUIZ_SUGGESTIONS = [
  'Database Normalization (1NF–3NF)',
  'JavaScript Promises',
  'Binary Search Trees',
  'OSI Model',
  'Thermodynamics Laws',
];

const LEVELS: readonly LearningLevel[] = ['Beginner', 'Intermediate', 'Advanced'];
const LANGUAGES: readonly LearningLanguage[] = ['English', 'Tamil', 'Tanglish'];
const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const;
type OptionKey = (typeof OPTION_KEYS)[number];

export function PracticeQuizSection() {
  const { level, language, mcqCount, setLevel, setLanguage, setMcqCount } =
    usePreferences();
  const { latestQuizReply, quizAttempts, recordQuizAttempt } = useWorkspace();
  const {
    snapshot,
    pushToast,
    closeChat,
    openChat,
    setQuizShield,
    registerQuizAbandonHandler,
    abandonQuizAndOpenChat,
  } = useWxo();

  const [topic, setTopic] = useState('');
  const [extraFocus, setExtraFocus] = useState('');
  const [activeQuiz, setActiveQuiz] = useState<QuizData | null>(null);
  const [activeQuestions, setActiveQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, OptionKey>>({});
  const [submitted, setSubmitted] = useState(false);
  const [quizGenerating, setQuizGenerating] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [showImportBox, setShowImportBox] = useState(false);
  const [importText, setImportText] = useState('');
  const [showRawFallback, setShowRawFallback] = useState(false);
  const [isRetryRound, setIsRetryRound] = useState(false);
  const lastConsumedReplyId = useRef<string | null>(latestQuizReply?.id ?? null);

  const prompt = useMemo(() => {
    if (!topic.trim()) return '';
    return buildQuizPrompt(topic, mcqCount, level, language, extraFocus);
  }, [topic, mcqCount, level, language, extraFocus]);

  // Clear local quiz state when the user explicitly chooses "Abandon Quiz & Open Chat"
  const handleAbandonLocalState = useCallback(() => {
    setActiveQuiz(null);
    setActiveQuestions([]);
    setAnswers({});
    setSubmitted(false);
    setQuizGenerating(false);
    setIsRetryRound(false);
  }, []);

  useEffect(() => {
    registerQuizAbandonHandler(handleAbandonLocalState);
    return () => {
      registerQuizAbandonHandler(null);
      setQuizShield(false, null);
    };
  }, [registerQuizAbandonHandler, setQuizShield, handleAbandonLocalState]);

  // Release 'generating' shield cleanly if IBM times out
  useEffect(() => {
    if (quizGenerating && snapshot.replyTimedOut) {
      setQuizGenerating(false);
      setQuizShield(false, null);
    }
  }, [quizGenerating, snapshot.replyTimedOut, setQuizShield]);

  const loadQuizFromText = (rawText: string, fallbackTitle: string, notify = false) => {
    const result = parseAndValidateQuiz(rawText, fallbackTitle);
    setQuizGenerating(false);
    if (result.quiz) {
      setActiveQuiz(result.quiz);
      setActiveQuestions(result.quiz.questions);
      setAnswers({});
      setSubmitted(false);
      setIsRetryRound(false);
      setParseError(null);
      // Immediately minimize native IBM chat and block accidental spoiler reveal until submit/abandon
      closeChat();
      setQuizShield(true, 'active');
      if (notify) {
        pushToast(
          'success',
          `Quiz ready · ${result.quiz.questions.length} questions`,
          'IBM chat was minimized so answers stay hidden until you submit.',
        );
      }
      return true;
    }
    setQuizShield(false, null);
    setParseError(result.error);
    return false;
  };

  useEffect(() => {
    if (!latestQuizReply) return;
    if (lastConsumedReplyId.current === latestQuizReply.id) return;
    lastConsumedReplyId.current = latestQuizReply.id;
    loadQuizFromText(
      latestQuizReply.reply,
      latestQuizReply.topic || topic || 'Practice Quiz',
      true,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestQuizReply?.id, latestQuizReply?.reply]);

  const answeredCount = activeQuestions.filter((q) => Boolean(answers[q.id])).length;
  const totalQuestions = activeQuestions.length;

  const scoreSummary = useMemo(() => {
    if (!submitted || totalQuestions === 0) return null;
    let correct = 0;
    const wrong: QuizQuestion[] = [];
    for (const q of activeQuestions) {
      if (answers[q.id] === q.correctAnswer) {
        correct += 1;
      } else {
        wrong.push(q);
      }
    }
    const accuracy = Math.round((correct / totalQuestions) * 100);
    return { correct, total: totalQuestions, accuracy, wrong };
  }, [submitted, activeQuestions, answers, totalQuestions]);

  const handleSelectOption = (questionId: number, option: OptionKey) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [questionId]: option }));
  };

  const handleSubmitQuiz = () => {
    if (submitted || totalQuestions === 0) return;
    setSubmitted(true);
    // Release spoiler shield so the student can reopen IBM chat freely after submitting
    setQuizShield(false, null);
    let correct = 0;
    for (const q of activeQuestions) {
      if (answers[q.id] === q.correctAnswer) correct += 1;
    }
    const accuracy = Math.round((correct / totalQuestions) * 100);
    recordQuizAttempt({
      topic: activeQuiz?.title || topic || 'Practice Quiz',
      score: correct,
      total: totalQuestions,
      accuracy,
      level,
      language,
    });
    pushToast(
      accuracy >= 70 ? 'success' : 'info',
      `Score: ${correct}/${totalQuestions} (${accuracy}%)`,
      'IBM chat is now unlocked for follow-up explanations.',
    );
  };

  const handleRetryIncorrect = () => {
    if (!scoreSummary || scoreSummary.wrong.length === 0) return;
    setActiveQuestions(scoreSummary.wrong);
    setAnswers({});
    setSubmitted(false);
    setIsRetryRound(true);
    closeChat();
    setQuizShield(true, 'active');
  };

  const handleRetakeFull = () => {
    if (!activeQuiz) return;
    setActiveQuestions(activeQuiz.questions);
    setAnswers({});
    setSubmitted(false);
    setIsRetryRound(false);
    closeChat();
    setQuizShield(true, 'active');
  };

  const handleImportSubmit = () => {
    if (!importText.trim()) return;
    const ok = loadQuizFromText(importText, topic.trim() || 'Imported Quiz', true);
    if (ok) {
      setShowImportBox(false);
      setImportText('');
    }
  };

  return (
    <div className="space-y-6">
      <section className="glass-panel rounded-[26px] p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-[-0.025em] text-ink">
              Practice Quiz
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Generate validated MCQs from IBM. The native chat hides automatically before and during the quiz so answers are never spoiled.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowImportBox((prev) => !prev)}
            className="focus-ring liquid-btn inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-ink"
          >
            <FileInput className="size-3.5 text-ink-muted" />
            Paste from Chat
          </button>
        </div>

        {showImportBox && (
          <div className="glass-subtle mt-4 space-y-2.5 rounded-[20px] p-4">
            <label htmlFor="quiz-import" className="block text-xs font-semibold text-ink">
              Paste quiz output from IBM chat
            </label>
            <textarea
              id="quiz-import"
              rows={5}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='Paste JSON (```json { "questions": [...] } ```) or numbered A–D MCQs with Answer Key.'
              className="liquid-input w-full rounded-2xl px-3.5 py-2.5 font-mono text-xs text-ink"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImportBox(false)}
                className="focus-ring cursor-pointer rounded-full px-3 py-1.5 text-xs text-ink-muted hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImportSubmit}
                disabled={!importText.trim()}
                className="focus-ring cursor-pointer rounded-full bg-ibm px-4 py-1.5 text-xs font-semibold text-white hover:bg-ibm-hover disabled:opacity-50"
              >
                Validate &amp; Launch
              </button>
            </div>
          </div>
        )}

        <div className="mt-5 space-y-5">
          <div className="space-y-1.5">
            <label htmlFor="quiz-topic" className="block text-xs font-semibold text-ink">
              Topic
            </label>
            <input
              id="quiz-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Python Lists & Dictionaries, Electrostatics, SQL"
              className="liquid-input w-full rounded-2xl px-4 py-3 text-sm text-ink placeholder:text-ink-muted/70"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUIZ_SUGGESTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTopic(item)}
                  className={`focus-ring cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                    topic === item
                      ? 'bg-ibm-soft text-ibm'
                      : 'liquid-btn text-ink-muted hover:text-ink'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="glass-subtle rounded-[20px] p-4">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="quiz-mcq-range" className="text-xs font-semibold text-ink">
                MCQ Count
              </label>
              <span className="rounded-full bg-ibm-soft px-3 py-0.5 font-mono text-xs font-semibold tabular-nums text-ibm">
                {mcqCount}
              </span>
            </div>

            <input
              id="quiz-mcq-range"
              type="range"
              min={1}
              max={10}
              step={1}
              value={mcqCount}
              onChange={(e) => setMcqCount(Number(e.target.value))}
              className="mt-3 w-full accent-ibm"
            />

            <div className="mt-3 grid grid-cols-5 gap-1.5 sm:grid-cols-10">
              {Array.from({ length: 10 }, (_, idx) => idx + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setMcqCount(n)}
                  aria-pressed={mcqCount === n}
                  className={`focus-ring cursor-pointer rounded-full py-1.5 font-mono text-xs font-medium tabular-nums transition-all ${
                    mcqCount === n
                      ? 'bg-ibm text-white'
                      : 'liquid-btn text-ink-muted hover:text-ink'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SegmentedGlassControl
              options={LEVELS}
              value={level}
              onChange={setLevel}
              layoutGroupId="quiz-level-pill"
              ariaLabel="Quiz difficulty"
            />
            <SegmentedGlassControl
              options={LANGUAGES}
              value={language}
              onChange={setLanguage}
              layoutGroupId="quiz-lang-pill"
              ariaLabel="Quiz language"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="quiz-focus" className="block text-xs font-semibold text-ink">
              Scope / Focus <span className="font-normal text-ink-muted">(optional)</span>
            </label>
            <input
              id="quiz-focus"
              type="text"
              value={extraFocus}
              onChange={(e) => setExtraFocus(e.target.value)}
              placeholder="e.g., Output prediction or numerical MCQs"
              className="liquid-input w-full rounded-2xl px-4 py-3 text-sm text-ink placeholder:text-ink-muted/70"
            />
          </div>

          <div className="border-t pt-5">
            <PromptActionBar
              prompt={prompt}
              label="Practice quiz prompt"
              sendText={`Generate ${mcqCount} MCQ${mcqCount === 1 ? '' : 's'}`}
              autoOpenPanel={false}
              onSendStart={() => {
                setParseError(null);
                setQuizGenerating(true);
                closeChat();
                setQuizShield(true, 'generating');
              }}
              onSendError={() => {
                setQuizGenerating(false);
                setQuizShield(false, null);
              }}
              meta={{
                kind: 'quiz',
                topic: topic.trim(),
                level,
                language,
                mcqCount,
              }}
              disabled={!topic.trim()}
              disabledReason="Enter a quiz topic above to enable sending."
            />
          </div>
        </div>
      </section>

      {quizGenerating && snapshot.awaitingReply && (
        <section className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-[22px] p-5">
          <div className="min-w-0 flex-1">
            <StreamingIndicator label="Generating quiz privately — IBM chat is minimized to hide answers…" />
          </div>
          <button
            type="button"
            onClick={abandonQuizAndOpenChat}
            className="focus-ring liquid-btn cursor-pointer rounded-full px-3.5 py-2 text-xs font-medium text-ink"
          >
            Show Chat Anyway
          </button>
        </section>
      )}

      {parseError && (
        <section
          role="alert"
          className="glass-panel rounded-[22px] bg-warn-bg p-5 text-xs"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" />
            <div className="min-w-0 flex-1 space-y-2.5">
              <p className="font-semibold text-ink">Quiz Validation Notice</p>
              <p className="leading-relaxed text-ink-muted">{parseError}</p>
              {latestQuizReply && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowRawFallback((prev) => !prev)}
                    className="focus-ring liquid-btn cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium text-ink"
                  >
                    {showRawFallback
                      ? 'Hide raw IBM reply'
                      : 'Show raw IBM reply (may contain answers)'}
                  </button>
                  {showRawFallback && (
                    <div className="glass-subtle mt-3 rounded-2xl p-4">
                      <RichContent content={latestQuizReply.reply} />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {activeQuiz && totalQuestions > 0 && (
        <section className="glass-panel rounded-[26px] p-6 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-ibm-soft px-3 py-0.5 text-[10.5px] font-semibold text-ibm">
                  {isRetryRound ? 'Retry Round' : `${activeQuiz.source.toUpperCase()} Validated`}
                </span>
                {!submitted && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-panel-muted px-2.5 py-0.5 text-[10.5px] font-medium text-ink-muted">
                    <EyeOff className="size-3 text-ibm" aria-hidden="true" />
                    Chat hidden (no spoilers)
                  </span>
                )}
              </div>
              <h3 className="mt-2 text-base font-semibold tracking-[-0.02em] text-ink">
                {activeQuiz.title}
              </h3>
              <p className="text-xs text-ink-muted">
                Answered <strong className="tabular-nums text-ink">{answeredCount}</strong> of{' '}
                <strong className="tabular-nums text-ink">{totalQuestions}</strong>
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {!submitted && (
                <button
                  type="button"
                  onClick={abandonQuizAndOpenChat}
                  className="focus-ring liquid-btn inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-ink-muted hover:text-ink"
                >
                  <MessageSquare className="size-3.5" />
                  Abandon &amp; Show Chat
                </button>
              )}
              {submitted && scoreSummary && scoreSummary.wrong.length > 0 && (
                <button
                  type="button"
                  onClick={handleRetryIncorrect}
                  className="focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-warn px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                >
                  <RotateCcw className="size-3.5" />
                  Retry {scoreSummary.wrong.length} Missed
                </button>
              )}
              {submitted && (
                <button
                  type="button"
                  onClick={openChat}
                  className="focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-ibm px-4 py-2 text-xs font-semibold text-white hover:bg-ibm-hover"
                >
                  <MessageSquare className="size-3.5" />
                  Open Chat
                </button>
              )}
              <button
                type="button"
                onClick={handleRetakeFull}
                className="focus-ring liquid-btn inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-ink"
              >
                <RotateCcw className="size-3.5" />
                Retake All
              </button>
            </div>
          </div>

          {activeQuiz.warnings.length > 0 && (
            <ul className="glass-subtle mt-4 space-y-1 rounded-2xl bg-warn-bg p-3 text-[11px] text-ink">
              {activeQuiz.warnings.map((w, idx) => (
                <li key={idx}>• {w}</li>
              ))}
            </ul>
          )}

          <div
            className="mt-4 h-2 overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--glass-film)', boxShadow: 'var(--glass-recess)' }}
          >
            <motion.div
              className="h-full origin-left rounded-full bg-ibm"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: totalQuestions ? answeredCount / totalQuestions : 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 30 }}
            />
          </div>

          {scoreSummary && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="glass-subtle mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[22px] p-4"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-ok-bg text-ok">
                  <Award className="size-6" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono text-lg font-semibold tabular-nums text-ink">
                    {scoreSummary.correct} / {scoreSummary.total}{' '}
                    <span className="text-ok">({scoreSummary.accuracy}%)</span>
                  </p>
                  <p className="text-xs text-ink-muted">
                    {scoreSummary.wrong.length === 0
                      ? 'Perfect score. Chat is unlocked below.'
                      : `${scoreSummary.wrong.length} question${scoreSummary.wrong.length === 1 ? '' : 's'} to review. Chat is unlocked.`}
                  </p>
                </div>
              </div>
              <div className="h-2.5 w-36 overflow-hidden rounded-full bg-panel-muted">
                <motion.div
                  className="h-full origin-left rounded-full bg-ok"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: scoreSummary.accuracy / 100 }}
                  transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </motion.div>
          )}

          <div className="mt-6 space-y-4">
            {activeQuestions.map((q, index) => {
              const selected = answers[q.id];
              const isCorrect = submitted && selected === q.correctAnswer;
              const isWrong = submitted && selected !== q.correctAnswer;

              return (
                <article
                  key={`${q.id}-${index}`}
                  className="glass-subtle rounded-[22px] p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm leading-snug font-semibold text-ink">
                      <span className="mr-1.5 font-mono text-ibm">Q{index + 1}.</span>
                      {q.question}
                    </p>
                    {isCorrect && <CheckCircle2 className="size-5 shrink-0 text-ok" />}
                    {isWrong && <XCircle className="size-5 shrink-0 text-danger" />}
                  </div>

                  <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {OPTION_KEYS.map((key) => {
                      const isSelected = selected === key;
                      const isRightOpt = submitted && q.correctAnswer === key;
                      const isWrongSelected = submitted && isSelected && !isRightOpt;

                      let bg = 'var(--glass-film)';
                      let borderColor = 'var(--glass-border-subtle)';
                      let textClass = 'text-ink';
                      if (isRightOpt) {
                        bg = 'var(--color-ok-bg)';
                        borderColor = 'color-mix(in srgb, var(--color-ok) 55%, transparent)';
                      } else if (isWrongSelected) {
                        bg = 'var(--color-danger-bg)';
                        borderColor = 'color-mix(in srgb, var(--color-danger) 55%, transparent)';
                      } else if (isSelected) {
                        bg = 'var(--glass-selected)';
                        borderColor = 'color-mix(in srgb, var(--color-ibm) 58%, transparent)';
                        textClass = 'text-ibm';
                      }

                      return (
                        <motion.button
                          key={key}
                          type="button"
                          whileTap={!submitted ? { scale: 0.99 } : undefined}
                          onClick={() => handleSelectOption(q.id, key)}
                          disabled={submitted}
                          aria-pressed={isSelected}
                          style={{ backgroundColor: bg, borderColor, boxShadow: 'var(--glass-rim)' }}
                          className={`focus-ring flex cursor-pointer items-start gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left text-xs transition-colors disabled:cursor-default ${textClass}`}
                        >
                          <span className="font-mono font-bold">{key}.</span>
                          <span className="leading-relaxed">{q.options[key]}</span>
                        </motion.button>
                      );
                    })}
                  </div>

                  {submitted && (
                    <div className="glass-subtle mt-3.5 rounded-2xl p-3.5 text-xs">
                      <p className="font-semibold text-ink">
                        Correct:{' '}
                        <span className="font-mono text-ok">{q.correctAnswer}</span>
                      </p>
                      <p className="mt-1 leading-relaxed text-ink-muted">
                        {q.explanation}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {!submitted && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
              <p className="text-xs text-ink-muted">
                Solutions and native IBM chat stay hidden until you submit or abandon this quiz.
              </p>
              <button
                type="button"
                onClick={handleSubmitQuiz}
                disabled={answeredCount === 0}
                className="focus-ring cursor-pointer rounded-full bg-ibm px-6 py-2.5 text-sm font-semibold text-white hover:bg-ibm-hover disabled:cursor-not-allowed disabled:opacity-45"
                style={{
                  boxShadow:
                    'inset 0 1px 0 rgba(255,255,255,0.34), 0 4px 14px rgba(15,98,254,0.28)',
                }}
              >
                Submit Quiz ({answeredCount}/{totalQuestions})
              </button>
            </div>
          )}
        </section>
      )}

      {quizAttempts.length > 0 && (
        <section className="glass-panel rounded-[22px] p-5">
          <h3 className="text-sm font-semibold text-ink">Recent Attempts</h3>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {quizAttempts.slice(0, 6).map((attempt) => (
              <div
                key={attempt.id}
                className="glass-subtle rounded-2xl p-3.5 text-xs"
              >
                <p className="truncate font-semibold text-ink">{attempt.topic}</p>
                <p className="mt-1 font-mono text-[11px] tabular-nums text-ink-muted">
                  {attempt.score}/{attempt.total} ·{' '}
                  <span className="font-semibold text-ok">{attempt.accuracy}%</span>
                </p>
                <p className="mt-0.5 text-[10.5px] text-ink-muted">
                  {attempt.level} · {attempt.language}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
