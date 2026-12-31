import { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  History,
  Maximize2,
  MessageSquare,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { SegmentedGlassControl, StreamingIndicator } from '../components/ui/GlassPrimitives';
import { PromptActionBar } from '../components/ui/PromptActionBar';
import { RichContent } from '../components/ui/RichContentLazy';
import { usePreferences } from '../context/PreferencesContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useWxo } from '../context/WxoContext';
import { buildTutorPrompt } from '../lib/prompts';
import type { ConversationEntry, LearningLanguage, LearningLevel, SectionId } from '../types/app';

const STARTER_TOPICS = [
  'Binary Search Trees',
  'Photosynthesis Light Reaction',
  'SQL Joins & Normalization',
  'Newton’s Laws of Motion',
  'OS Deadlocks',
  'Conditional Probability',
];

const QUICK_ANGLES = [
  'Real-life analogy',
  'Worked example',
  'Table + formulas',
  'Common exam traps',
];

const FOLLOW_UP_SUGGESTIONS = [
  'Simpler analogy',
  'Code or numerical example',
  '5-bullet recap',
  'Ask 2 check questions',
];

const LEVELS: readonly LearningLevel[] = ['Beginner', 'Intermediate', 'Advanced'];
const LANGUAGES: readonly LearningLanguage[] = ['English', 'Tamil', 'Tanglish'];

export function AiTutorSection({
  onNavigate,
}: {
  onNavigate: (section: SectionId) => void;
}) {
  const { level, language, setLevel, setLanguage } = usePreferences();
  const { conversations, deleteConversation, saveNote } = useWorkspace();
  const { snapshot, openChat, expandChat, sendPrompt, copyPrompt, pushToast, isReady } = useWxo();

  const [topic, setTopic] = useState('');
  const [question, setQuestion] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const tutorHistory = useMemo(
    () => conversations.filter((c) => c.kind === 'tutor' || c.kind === 'general'),
    [conversations],
  );

  const prompt = useMemo(() => {
    if (!topic.trim()) return '';
    return buildTutorPrompt(topic, level, language, question);
  }, [topic, question, level, language]);

  const handleCopyReply = async (entry: ConversationEntry) => {
    const ok = await copyPrompt(entry.reply, 'Reply');
    if (ok) {
      setCopiedId(entry.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    }
  };

  const handleSaveReply = (entry: ConversationEntry) => {
    saveNote({
      title: entry.topic,
      topic: entry.topic,
      format: 'Tutor Explanation',
      content: entry.reply,
      level: entry.level,
      language: entry.language,
    });
    pushToast('success', 'Saved to Revision Notes', entry.topic);
  };

  const handleRegenerate = async (entry: ConversationEntry) => {
    await sendPrompt(
      entry.prompt,
      'Regenerated prompt',
      {
        kind: entry.kind,
        topic: entry.topic,
        level,
        language,
      },
      true,
    );
  };

  return (
    <div className="space-y-6">
      <section className="glass-panel rounded-[26px] p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-[-0.025em] text-ink">
              AI Tutor
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Ask any concept in your level and language — responses stream inside the live IBM panel and render cleanly here.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openChat}
              className="focus-ring liquid-btn inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-ink"
            >
              <MessageSquare className="size-3.5 text-ibm" />
              Dock Chat
            </button>
            <button
              type="button"
              onClick={expandChat}
              className="focus-ring liquid-btn hidden cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-ink sm:inline-flex"
            >
              <Maximize2 className="size-3.5 text-ink-muted" />
              Expand
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SegmentedGlassControl
            options={LEVELS}
            value={level}
            onChange={setLevel}
            layoutGroupId="tutor-level-pill"
            ariaLabel="Learning level"
          />
          <SegmentedGlassControl
            options={LANGUAGES}
            value={language}
            onChange={setLanguage}
            layoutGroupId="tutor-lang-pill"
            ariaLabel="Response language"
          />
        </div>

        <div className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="tutor-topic" className="block text-xs font-semibold text-ink">
              Topic
            </label>
            <input
              id="tutor-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Dijkstra's Algorithm, DNA Replication, Fourier Transform"
              className="liquid-input w-full rounded-2xl px-4 py-3 text-sm text-ink placeholder:text-ink-muted/70"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {STARTER_TOPICS.map((item) => (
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

          <div className="space-y-1.5">
            <label htmlFor="tutor-question" className="block text-xs font-semibold text-ink">
              Specific Question <span className="font-normal text-ink-muted">(optional)</span>
            </label>
            <textarea
              id="tutor-question"
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g., Why can't Dijkstra handle negative edge weights?"
              className="liquid-input w-full resize-y rounded-2xl px-4 py-3 text-sm text-ink placeholder:text-ink-muted/70"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_ANGLES.map((angle) => (
                <button
                  key={angle}
                  type="button"
                  onClick={() => setQuestion(`Explain using: ${angle}`)}
                  className="focus-ring liquid-btn cursor-pointer rounded-full px-3 py-1 text-[11px] text-ink-muted hover:text-ink"
                >
                  {angle}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t pt-5">
            <PromptActionBar
              prompt={prompt}
              label="Tutor prompt"
              sendText="Send to AI Tutor"
              meta={{
                kind: 'tutor',
                topic: topic.trim(),
                level,
                language,
              }}
              disabled={!topic.trim()}
              disabledReason="Enter a topic above to enable sending."
            />
          </div>
        </div>
      </section>

      {/* Conversation History */}
      <section className="glass-panel rounded-[26px] p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="size-4 text-ibm" aria-hidden="true" />
            <h3 className="text-[15px] font-semibold text-ink">
              History <span className="font-mono text-xs font-normal text-ink-muted">({tutorHistory.length})</span>
            </h3>
          </div>
          {tutorHistory.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('notes')}
              className="focus-ring cursor-pointer text-xs font-medium text-ibm hover:underline"
            >
              Saved Notes →
            </button>
          )}
        </div>

        {snapshot.awaitingReply && (
          <div className="mt-4">
            <StreamingIndicator label="Generating live explanation from IBM watsonx Orchestrate…" />
          </div>
        )}

        {tutorHistory.length === 0 ? (
          <p className="mt-3 text-xs leading-relaxed text-ink-muted">
            Completed IBM EduSimplify AI replies appear here automatically with Markdown, tables, code blocks, KaTeX math, copy, regenerate, and save-to-notes actions.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {tutorHistory.map((entry) => (
              <article
                key={entry.id}
                className="glass-subtle rounded-[22px] p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3">
                  <div className="min-w-0">
                    <h4 className="truncate text-sm font-semibold text-ink">{entry.topic}</h4>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      {entry.level} · {entry.language} ·{' '}
                      {new Date(entry.createdAt).toLocaleString('en-IN', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyReply(entry)}
                      className="focus-ring liquid-btn inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium text-ink"
                    >
                      {copiedId === entry.id ? (
                        <Check className="size-3 text-ok" />
                      ) : (
                        <Copy className="size-3 text-ink-muted" />
                      )}
                      {copiedId === entry.id ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRegenerate(entry)}
                      disabled={!isReady}
                      className="focus-ring liquid-btn inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium text-ink disabled:opacity-45"
                    >
                      <RefreshCw className="size-3 text-ink-muted" />
                      Regenerate
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveReply(entry)}
                      className="focus-ring inline-flex cursor-pointer items-center gap-1 rounded-full bg-ibm-soft px-3 py-1 text-[11px] font-medium text-ibm transition-opacity hover:opacity-85"
                    >
                      <BookmarkPlus className="size-3" />
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteConversation(entry.id)}
                      className="focus-ring cursor-pointer rounded-full p-1.5 text-ink-muted transition-colors hover:bg-danger-bg hover:text-danger"
                      aria-label={`Remove conversation about ${entry.topic}`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-4">
                  <RichContent content={entry.reply} />
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5 border-t pt-3">
                  {FOLLOW_UP_SUGGESTIONS.map((followUp) => (
                    <button
                      key={followUp}
                      type="button"
                      disabled={!isReady}
                      onClick={() =>
                        void sendPrompt(
                          `${followUp}\n(Context topic: "${entry.topic}". Keep level=${level} and language=${language}.)`,
                          'Follow-up',
                          {
                            kind: 'tutor',
                            topic: `${entry.topic} · Follow-up`,
                            level,
                            language,
                          },
                          true,
                        )
                      }
                      className="focus-ring liquid-btn cursor-pointer rounded-full px-3 py-1 text-[11px] text-ink-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {followUp}
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
