import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  Award,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  FileDown,
  KeyRound,
  ListChecks,
  Search,
  Trash2,
  Zap,
} from 'lucide-react';
import { PromptActionBar } from '../components/ui/PromptActionBar';
import { RichContent } from '../components/ui/RichContentLazy';
import { usePreferences } from '../context/PreferencesContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useWxo } from '../context/WxoContext';
import { downloadNoteAsMarkdown, exportNoteToPdf } from '../lib/pdfExport';
import { buildRevisionNotesPrompt } from '../lib/prompts';
import type { NoteStyle, SavedNote } from '../types/app';

const NOTE_STYLES: Array<{
  id: NoteStyle;
  description: string;
  badge?: string;
  icon: typeof AlignLeft;
}> = [
  { id: 'Summary', description: 'Headings, formulas & core ideas.', icon: AlignLeft },
  { id: 'Bullet Points', description: 'Scannable rapid-recall points.', icon: ListChecks },
  { id: 'Key Definitions', description: 'Term table with examples.', icon: KeyRound },
  { id: 'Exam Cheat Sheet', description: 'Formulas, comparisons & traps.', icon: Zap },
  { id: '2-Mark Answer', description: 'Crisp 3–5 line answer.', badge: 'Exam', icon: Award },
  { id: '5-Mark Answer', description: 'Structured concept + example.', badge: 'Exam', icon: Award },
  { id: '13-Mark Answer', description: 'Subheadings, table & steps.', badge: 'Exam', icon: Award },
  { id: '16-Mark Answer', description: 'Full derivation & comparison.', badge: 'Exam', icon: Award },
];

const NOTE_TOPICS = [
  'TCP vs UDP',
  'Thermodynamics Laws',
  'ACID Properties',
  'React Hooks',
  'Fourier Transform',
];

export function RevisionNotesSection() {
  const { level, language } = usePreferences();
  const {
    savedNotes,
    latestNotesReply,
    selectedNoteId,
    setSelectedNoteId,
    saveNote,
    deleteNote,
  } = useWorkspace();
  const { pushToast } = useWxo();

  const [topic, setTopic] = useState('');
  const [style, setStyle] = useState<NoteStyle>('Exam Cheat Sheet');
  const [extraContext, setExtraContext] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [noteTitleDraft, setNoteTitleDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const viewerRef = useRef<HTMLDivElement>(null);

  const selectedNote: SavedNote | null = useMemo(() => {
    if (selectedNoteId) {
      return savedNotes.find((n) => n.id === selectedNoteId) ?? null;
    }
    return savedNotes[0] ?? null;
  }, [savedNotes, selectedNoteId]);

  const latestNotesReplyId = latestNotesReply?.id;
  useEffect(() => {
    if (latestNotesReply) {
      setNoteTitleDraft(latestNotesReply.topic);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestNotesReplyId]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return savedNotes;
    return savedNotes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.topic.toLowerCase().includes(q) ||
        n.format.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q),
    );
  }, [savedNotes, searchQuery]);

  const prompt = useMemo(() => {
    if (!topic.trim()) return '';
    return buildRevisionNotesPrompt(topic, style, level, language, extraContext);
  }, [topic, style, level, language, extraContext]);

  const handleSaveLatestReply = () => {
    if (!latestNotesReply) return;
    const title =
      noteTitleDraft.trim() ||
      `${latestNotesReply.topic} (${latestNotesReply.noteStyle || style})`;
    const created = saveNote({
      title,
      topic: latestNotesReply.topic,
      format: latestNotesReply.noteStyle || style,
      content: latestNotesReply.reply,
      level: latestNotesReply.level,
      language: latestNotesReply.language,
    });
    setSelectedNoteId(created.id);
    setNoteTitleDraft('');
    pushToast('success', 'Note saved', created.title);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      pushToast('info', 'Copied to clipboard');
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      pushToast('warning', 'Clipboard unavailable');
    }
  };

  const handleExportPdf = (note: SavedNote) => {
    const html = viewerRef.current?.innerHTML || `<pre>${note.content}</pre>`;
    const ok = exportNoteToPdf(note, html);
    if (ok) {
      pushToast(
        'success',
        'Opening vector PDF view',
        'Select "Save as PDF" for crisp English, Tamil & KaTeX math.',
      );
    } else {
      pushToast('error', 'Could not open PDF export');
    }
  };

  return (
    <div className="space-y-6">
      <section className="glass-panel rounded-[26px] p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-[-0.025em] text-ink">
              Revision Notes
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Headings, formulas, tables, definitions, and 2 / 5 / 13 / 16-mark university answers — ready to save, search, and export as PDF.
            </p>
          </div>
          <span className="glass-subtle rounded-full px-3 py-1 text-[11px] font-medium text-ink-muted">
            {level} · {language}
          </span>
        </div>

        <div className="mt-5 space-y-5">
          <div className="space-y-1.5">
            <label htmlFor="notes-topic" className="block text-xs font-semibold text-ink">
              Topic
            </label>
            <input
              id="notes-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Sorting Algorithms, ACID Properties, Optics"
              className="liquid-input w-full rounded-2xl px-4 py-3 text-sm text-ink placeholder:text-ink-muted/70"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {NOTE_TOPICS.map((item) => (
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

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 2xl:grid-cols-4">
            {NOTE_STYLES.map((item) => {
              const Icon = item.icon;
              const active = style === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStyle(item.id)}
                  aria-pressed={active}
                  className="focus-ring liquid-sheen flex cursor-pointer flex-col items-start gap-2 rounded-[18px] p-3.5 text-left transition-all"
                  style={{
                    backgroundColor: active ? 'var(--glass-selected)' : 'var(--glass-film)',
                    boxShadow: active ? 'var(--glass-shadow)' : 'var(--glass-rim)',
                    border: active
                      ? '1px solid color-mix(in srgb, var(--color-ibm) 45%, var(--glass-border))'
                      : '1px solid var(--glass-border-subtle)',
                  }}
                >
                  <div className="flex w-full items-center justify-between">
                    <div
                      className={`flex size-7 items-center justify-center rounded-xl ${
                        active ? 'bg-ibm text-white' : 'bg-panel-solid/70 text-ink-muted'
                      }`}
                    >
                      <Icon className="size-3.5" aria-hidden="true" />
                    </div>
                    {item.badge && (
                      <span className="rounded-full bg-warn-bg px-2 py-0.5 text-[10px] font-semibold text-warn">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <div>
                    <p className={`text-xs font-semibold ${active ? 'text-ibm' : 'text-ink'}`}>
                      {item.id}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                      {item.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="notes-context" className="block text-xs font-semibold text-ink">
              Exam Context <span className="font-normal text-ink-muted">(optional)</span>
            </label>
            <input
              id="notes-context"
              type="text"
              value={extraContext}
              onChange={(e) => setExtraContext(e.target.value)}
              placeholder="e.g., Anna University syllabus, emphasize derivation steps"
              className="liquid-input w-full rounded-2xl px-4 py-3 text-sm text-ink placeholder:text-ink-muted/70"
            />
          </div>

          <div className="border-t pt-5">
            <PromptActionBar
              prompt={prompt}
              label={`${style} notes prompt`}
              sendText={`Generate ${style}`}
              meta={{
                kind: 'notes',
                topic: topic.trim(),
                level,
                language,
                noteStyle: style,
              }}
              disabled={!topic.trim()}
              disabledReason="Enter a topic above to enable sending."
            />
          </div>
        </div>
      </section>

      {latestNotesReply && (
        <section className="glass-panel rounded-[26px] p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
            <div className="min-w-0">
              <span className="rounded-full bg-ok-bg px-2.5 py-0.5 text-[10.5px] font-semibold text-ok">
                Latest Live Notes
              </span>
              <h3 className="mt-1.5 truncate text-sm font-semibold text-ink">
                {latestNotesReply.topic}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={noteTitleDraft}
                onChange={(e) => setNoteTitleDraft(e.target.value)}
                placeholder="Note title…"
                aria-label="Title for saving note"
                className="liquid-input rounded-full px-3.5 py-1.5 text-xs text-ink"
              />
              <button
                type="button"
                onClick={handleSaveLatestReply}
                className="focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-ibm px-4 py-1.5 text-xs font-semibold text-white hover:bg-ibm-hover"
              >
                <BookmarkPlus className="size-3.5" />
                Save Note
              </button>
            </div>
          </div>

          <div className="mt-4">
            <RichContent content={latestNotesReply.reply} />
          </div>
        </section>
      )}

      {/* Saved Notes Library */}
      <section className="glass-panel rounded-[26px] p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[15px] font-semibold text-ink">
            Saved Notes <span className="font-mono text-xs font-normal text-ink-muted">({savedNotes.length})</span>
          </h3>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-3.5 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes…"
              aria-label="Search saved revision notes"
              className="liquid-input w-full rounded-full py-2 pr-3.5 pl-9 text-xs text-ink"
            />
          </div>
        </div>

        {savedNotes.length === 0 ? (
          <p className="mt-4 text-xs leading-relaxed text-ink-muted">
            Generate notes above or save any AI Tutor / PDF reply to build your searchable PDF-exportable library.
          </p>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="space-y-2 lg:col-span-1">
              {filteredNotes.length === 0 ? (
                <p className="text-xs text-ink-muted">No match for &ldquo;{searchQuery}&rdquo;.</p>
              ) : (
                filteredNotes.map((note) => {
                  const active = selectedNote?.id === note.id;
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => setSelectedNoteId(note.id)}
                      className="focus-ring w-full cursor-pointer rounded-2xl p-3.5 text-left transition-all"
                      style={{
                        backgroundColor: active ? 'var(--glass-selected)' : 'var(--glass-film)',
                        boxShadow: active ? 'var(--glass-shadow)' : 'var(--glass-rim)',
                        border: active
                          ? '1px solid color-mix(in srgb, var(--color-ibm) 45%, var(--glass-border))'
                          : '1px solid var(--glass-border-subtle)',
                      }}
                    >
                      <p className={`truncate text-xs font-semibold ${active ? 'text-ibm' : 'text-ink'}`}>
                        {note.title}
                      </p>
                      <p className="mt-1 text-[10.5px] text-ink-muted">
                        {note.format} · {note.language}
                      </p>
                    </button>
                  );
                })
              )}
            </div>

            {selectedNote && (
              <div className="glass-subtle rounded-[22px] p-5 lg:col-span-2">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3">
                  <div className="min-w-0">
                    <h4 className="truncate text-sm font-semibold text-ink">{selectedNote.title}</h4>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      {selectedNote.format} · {selectedNote.level} · {selectedNote.language}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopy(selectedNote.id, selectedNote.content)}
                      className="focus-ring liquid-btn inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium text-ink"
                    >
                      {copiedId === selectedNote.id ? (
                        <Check className="size-3 text-ok" />
                      ) : (
                        <Copy className="size-3 text-ink-muted" />
                      )}
                      Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadNoteAsMarkdown(selectedNote)}
                      className="focus-ring liquid-btn inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium text-ink"
                    >
                      <Download className="size-3 text-ink-muted" />
                      .md
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportPdf(selectedNote)}
                      className="focus-ring inline-flex cursor-pointer items-center gap-1 rounded-full bg-ibm px-3.5 py-1 text-[11px] font-semibold text-white hover:bg-ibm-hover"
                    >
                      <FileDown className="size-3" />
                      Export PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteNote(selectedNote.id)}
                      className="focus-ring cursor-pointer rounded-full p-1.5 text-ink-muted transition-colors hover:bg-danger-bg hover:text-danger"
                      aria-label={`Delete note ${selectedNote.title}`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>

                <div ref={viewerRef} className="mt-4">
                  <RichContent content={selectedNote.content} />
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
