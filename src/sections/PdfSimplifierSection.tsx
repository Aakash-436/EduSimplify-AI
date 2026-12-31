import { useMemo, useRef, useState, type DragEvent } from 'react';
import {
  AlertCircle,
  ArrowUpToLine,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  MessageSquare,
  Trash2,
  Upload,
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
  const { latestPdfReply, saveNote } = useWorkspace();
  const { openChat, copyPrompt, pushToast } = useWxo();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<PdfPromptMode>('simple-summary');
  const [focusArea, setFocusArea] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [copiedQuick, setCopiedQuick] = useState(false);
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    size: number;
  } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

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
    openChat();
    pushToast(
      'info',
      'File validated — attach in IBM chat',
      `Click ↑̄ in the docked panel to attach "${file.name}", then send your prompt from the chat bar so IBM binds the PDF.`,
    );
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
      openChat();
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
            onClick={openChat}
            className="focus-ring liquid-btn inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-ink"
          >
            <MessageSquare className="size-3.5 text-ibm" />
            Open Chat
          </button>
        </div>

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
                onClick={() => setSelectedFile(null)}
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
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-ink">
                {latestPdfReply.topic}
              </h3>
              <p className="text-[11px] text-ink-muted">
                {latestPdfReply.level} · {latestPdfReply.language}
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
    </div>
  );
}
