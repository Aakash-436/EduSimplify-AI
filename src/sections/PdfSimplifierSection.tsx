import { useMemo, useRef, useState, type DragEvent } from 'react';
import {
  AlertCircle,
  ArrowUpToLine,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileCheck2,
  MessageSquare,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { PromptActionBar } from '../components/ui/PromptActionBar';
import { RichContent } from '../components/ui/RichContentLazy';
import { usePreferences } from '../context/PreferencesContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useWxo } from '../context/WxoContext';
import { buildPdfPrompt, type PdfPromptMode } from '../lib/prompts';

const PDF_MODES: Array<{ id: PdfPromptMode; title: string; description: string }> = [
  { id: 'simple-summary', title: 'Summary', description: 'Headings & page refs where visible.' },
  { id: 'key-takeaways', title: 'Takeaways', description: 'Key points, tables & formulas.' },
  { id: 'glossary', title: 'Glossary', description: 'Terms, definitions & examples.' },
  { id: 'exam-qa', title: 'Exam Q&A', description: '2 / 5 / 13-mark questions.' },
  { id: 'eli5', title: 'Walkthrough', description: 'Analogies for beginners.' },
];

const ACCEPTED_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md'];
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function PdfSimplifierSection() {
  const { level, language } = usePreferences();
  const { conversations, latestPdfReply, promoteConversationToPdf, saveNote } = useWorkspace();
  const { snapshot, openPdfChat, cancelPdfIntent, copyPrompt, pushToast } = useWxo();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<PdfPromptMode>('simple-summary');
  const [focusArea, setFocusArea] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [copiedQuick, setCopiedQuick] = useState(false);
  const [showPromotePicker, setShowPromotePicker] = useState(false);
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    size: number;
  } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const generalReplies = useMemo(
    () => conversations.filter((c) => c.kind === 'general').slice(0, 5),
    [conversations],
  );

  const prompt = useMemo(
    () => buildPdfPrompt(mode, level, language, focusArea, selectedFile?.name),
    [mode, level, language, focusArea, selectedFile?.name],
  );

  const processFile = (file: File | undefined) => {
    setFileError(null);
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    if (!ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
      setFileError(
        `Unsupported file "${file.name}". Choose a PDF, DOCX, TXT, or MD document.`,
      );
      return;
    }

    if (file.size === 0) {
      setFileError(`"${file.name}" is empty (0 bytes).`);
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError(
        `"${file.name}" is ${formatBytes(file.size)} (exceeds 20 MB limit).`,
      );
      return;
    }

    setSelectedFile({ name: file.name, size: file.size });
    const opened = openPdfChat(file.name, level, language);
    if (opened) {
      pushToast(
        'info',
        'PDF chat armed — attach in IBM chat',
        `Click ↑̄ in the docked panel to attach "${file.name}" and send. Your next native send routes here.`,
      );
    }
  };

  const handleOpenPdfChat = () => {
    const topic = selectedFile?.name || 'PDF Simplifier Upload';
    openPdfChat(topic, level, language);
  };

  const handleRemoveSelectedFile = () => {
    if (selectedFile && snapshot.pdfIntent?.topic === selectedFile.name) {
      cancelPdfIntent('cancelled');
    }
    setSelectedFile(null);
  };

  const handlePromoteReply = (id: string) => {
    if (promoteConversationToPdf(id)) {
      setShowPromotePicker(false);
      pushToast(
        'success',
        'Marked IBM reply as PDF result',
        'Saved with manual routing label (no SDK document evidence asserted).',
      );
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    processFile(event.dataTransfer.files?.[0]);
  };

  const handleCopyForChat = async () => {
    const ok = await copyPrompt(prompt, 'PDF prompt');
    if (ok) {
      setCopiedQuick(true);
      handleOpenPdfChat();
      window.setTimeout(() => setCopiedQuick(false), 1800);
    }
  };

  const handleSavePdfNote = () => {
    if (!latestPdfReply) return;
    saveNote({
      title: selectedFile?.name || latestPdfReply.topic || 'PDF Summary',
      topic: selectedFile?.name || latestPdfReply.topic,
      format: 'PDF Summary',
      content: latestPdfReply.reply,
      level: latestPdfReply.level,
      language: latestPdfReply.language,
    });
    pushToast('success', 'Saved PDF output to Revision Notes');
  };

  return (
    <div className="space-y-6">
      <section className="glass-panel rounded-[26px] p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-[-0.025em] text-ink">
              PDF Simplifier
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Validate your document, attach it natively inside the IBM chat bar so it binds to your message, and extract source-grounded summaries with page citations where visible.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenPdfChat}
            className="focus-ring liquid-btn inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-ink"
          >
            <MessageSquare className="size-3.5 text-ibm" />
            Open PDF Chat
          </button>
        </div>

        {snapshot.pdfIntent && (
          <div
            role="status"
            className="glass-subtle mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-ibm/30 bg-ibm-soft/45 px-4 py-2.5 text-xs"
          >
            <div className="flex min-w-0 items-center gap-2">
              <FileCheck2 className="size-4 shrink-0 text-ibm" aria-hidden="true" />
              <p className="min-w-0 text-ink">
                <span className="font-semibold">Next chat send routes to PDF Simplifier</span>
                <span className="text-ink-muted">
                  {' '}
                  · one-shot intent ({snapshot.pdfIntent.topic}) until{' '}
                  {new Date(snapshot.pdfIntent.expiresAt).toLocaleTimeString('en-IN', {
                    hour12: false,
                  })}
                  ; not proof of document grounding.
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => cancelPdfIntent('cancelled')}
              className="focus-ring inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-ink-muted transition-colors hover:bg-panel-muted hover:text-ink"
            >
              <X className="size-3" />
              Cancel
            </button>
          </div>
        )}

        {/* Clean validation dropzone (no fragile shadow-DOM file injection) */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`mt-5 rounded-[22px] border border-dashed p-6 text-center transition-all ${
            isDragging
              ? 'border-ibm bg-ibm-soft/60 scale-[1.005]'
              : 'border-line-strong bg-panel-muted/30 hover:border-ibm/50'
          }`}
          style={{ boxShadow: 'var(--glass-recess)' }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md,application/pdf"
            className="hidden"
            onChange={(e) => {
              processFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <div
            className="mx-auto flex size-11 items-center justify-center rounded-2xl bg-ibm-soft text-ibm"
            style={{ boxShadow: 'var(--glass-rim)' }}
          >
            <Upload className="size-5" aria-hidden="true" />
          </div>

          <p className="mt-3 text-sm font-semibold text-ink">
            Pre-check PDF, DOCX, TXT, or MD
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-ink-muted">
            Validates type &amp; size (max 20 MB). To ensure IBM binds the file to your turn, click{' '}
            <span className="inline-flex items-center rounded-md border bg-panel-solid px-1 py-0.5 text-ibm">
              <ArrowUpToLine className="size-3" aria-hidden="true" />
            </span>{' '}
            directly inside the docked IBM chat bar and send from there.
          </p>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="focus-ring liquid-btn mt-4 inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2 text-xs font-medium text-ink"
          >
            Check File
          </button>
        </div>

        {fileError && (
          <div
            role="alert"
            className="glass-subtle mt-3 flex items-center gap-2 rounded-2xl bg-danger-bg px-4 py-2.5 text-xs text-ink"
          >
            <AlertCircle className="size-4 shrink-0 text-danger" />
            <span>{fileError}</span>
          </div>
        )}

        {selectedFile && (
          <div className="glass-subtle mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs">
            <div className="flex min-w-0 items-center gap-2.5">
              <CheckCircle2 className="size-4 shrink-0 text-ok" />
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{selectedFile.name}</p>
                <p className="text-[11px] text-ink-muted">
                  {formatBytes(selectedFile.size)} · Validated — attach via ↑̄ inside IBM chat and paste the prompt below before clicking Send.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleCopyForChat()}
                className="focus-ring inline-flex cursor-pointer items-center gap-1 rounded-full bg-ibm px-3 py-1 text-[11px] font-semibold text-white hover:bg-ibm-hover"
              >
                {copiedQuick ? <Check className="size-3" /> : <Copy className="size-3" />}
                {copiedQuick ? 'Copied' : 'Copy Prompt'}
              </button>
              <button
                type="button"
                onClick={handleRemoveSelectedFile}
                className="focus-ring inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-ink-muted transition-colors hover:bg-danger-bg hover:text-danger"
                aria-label="Remove selected file"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          {PDF_MODES.map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMode(item.id)}
                aria-pressed={active}
                className="focus-ring liquid-sheen cursor-pointer rounded-[18px] p-3.5 text-left transition-all"
                style={{
                  backgroundColor: active ? 'var(--glass-selected)' : 'var(--glass-film)',
                  boxShadow: active ? 'var(--glass-shadow)' : 'var(--glass-rim)',
                  border: active
                    ? '1px solid color-mix(in srgb, var(--color-ibm) 45%, var(--glass-border))'
                    : '1px solid var(--glass-border-subtle)',
                }}
              >
                <p className={`text-xs font-semibold ${active ? 'text-ibm' : 'text-ink'}`}>
                  {item.title}
                </p>
                <p className="mt-1 text-[11px] leading-snug text-ink-muted">
                  {item.description}
                </p>
              </button>
            );
          })}
        </div>

        <div className="mt-5 space-y-1.5">
          <label htmlFor="pdf-focus" className="block text-xs font-semibold text-ink">
            Chapter or Page Focus <span className="font-normal text-ink-muted">(optional)</span>
          </label>
          <input
            id="pdf-focus"
            type="text"
            value={focusArea}
            onChange={(e) => setFocusArea(e.target.value)}
            placeholder="e.g., Pages 4–8, Unit 3 Formulas"
            className="liquid-input w-full rounded-2xl px-4 py-3 text-sm text-ink placeholder:text-ink-muted/70"
          />
        </div>

        <div className="mt-6 border-t pt-5">
          <PromptActionBar
            prompt={prompt}
            label="PDF simplification prompt"
            sendText="Send Follow-up (PDF already sent)"
            meta={{
              kind: 'pdf',
              topic: selectedFile?.name || `PDF · ${PDF_MODES.find((m) => m.id === mode)?.title}`,
              level,
              language,
            }}
          />
        </div>
      </section>

      {latestPdfReply && (
        <section className="glass-panel rounded-[26px] p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3.5">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-sm font-semibold text-ink">
                  {latestPdfReply.topic}
                </h3>
                {latestPdfReply.sdkDocEvidence ? (
                  <span
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ok-bg px-2.5 py-0.5 text-[10px] font-semibold text-ok"
                    title="IBM SDK receive payload reported document or chat_with_docs tool evidence"
                  >
                    SDK doc evidence
                  </span>
                ) : latestPdfReply.routingSource === 'manual' ? (
                  <span
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-panel-muted px-2.5 py-0.5 text-[10px] font-semibold text-ink-muted"
                    title="Manually selected by you from recent IBM chat replies; no SDK doc evidence observed"
                  >
                    User-confirmed PDF result
                  </span>
                ) : latestPdfReply.routingSource === 'intent' ? (
                  <span
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ibm-soft px-2.5 py-0.5 text-[10px] font-semibold text-ibm"
                    title="Captured via explicit one-shot PDF intent; SDK omitted document/tool metadata"
                  >
                    Routed by PDF intent (not SDK-verified)
                  </span>
                ) : null}
              </div>
              <p className="text-[11px] text-ink-muted">
                {latestPdfReply.level} · {latestPdfReply.language}
                {latestPdfReply.sdkDocEvidence && latestPdfReply.routingSource === 'intent'
                  ? ' · Opened via PDF intent, SDK confirmed doc evidence'
                  : latestPdfReply.routingSource === 'intent'
                    ? ' · SDK omitted doc metadata; groundedness not SDK-verified'
                    : latestPdfReply.routingSource === 'manual'
                      ? ' · Manually promoted from IBM chat'
                      : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSavePdfNote}
              className="focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-ibm-soft px-3.5 py-1.5 text-xs font-medium text-ibm hover:opacity-85"
            >
              <BookmarkPlus className="size-3.5" />
              Save Note
            </button>
          </div>
          <div className="mt-4">
            <RichContent content={latestPdfReply.reply} />
          </div>
        </section>
      )}

      {generalReplies.length > 0 && (
        <section className="glass-subtle rounded-[22px] p-4 sm:p-5">
          <button
            type="button"
            onClick={() => setShowPromotePicker((prev) => !prev)}
            className="focus-ring flex w-full cursor-pointer items-center justify-between gap-2 text-left"
            aria-expanded={showPromotePicker}
          >
            <span className="text-xs font-semibold text-ink">
              Use a recent IBM reply as PDF result
              <span className="ml-1.5 font-normal text-ink-muted">
                ({generalReplies.length} unrouted)
              </span>
            </span>
            {showPromotePicker ? (
              <ChevronUp className="size-4 text-ink-muted" aria-hidden="true" />
            ) : (
              <ChevronDown className="size-4 text-ink-muted" aria-hidden="true" />
            )}
          </button>

          {showPromotePicker && (
            <div className="mt-3 space-y-2 border-t pt-3">
              <p className="text-[11px] text-ink-muted">
                For ambiguous turns sent without PDF intent, confirm which real IBM reply belongs here. This does not mark SDK document evidence.
              </p>
              {generalReplies.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-panel-solid/60 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{entry.topic}</p>
                    <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                      {new Date(entry.updatedAt).toLocaleTimeString('en-IN', { hour12: false })} ·{' '}
                      {entry.reply.length} chars · {entry.reply.slice(0, 88)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePromoteReply(entry.id)}
                    className="focus-ring liquid-btn shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-semibold text-ibm"
                  >
                    Use this IBM reply as PDF result
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
