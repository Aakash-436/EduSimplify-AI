import type { SavedNote } from '../types/app';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Exports a rendered Revision Note as a crisp, selectable vector PDF using an
 * isolated same-origin print iframe. This preserves Tamil Unicode (Noto Sans Tamil),
 * English, Tanglish, GFM tables, code blocks, and KaTeX formulas flawlessly.
 */
export function exportNoteToPdf(
  note: Pick<SavedNote, 'title' | 'topic' | 'format' | 'level' | 'language' | 'updatedAt'>,
  renderedHtml: string,
): boolean {
  if (typeof document === 'undefined') return false;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return false;
  }

  const formattedDate = new Date(note.updatedAt).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  // Pull existing stylesheets (including KaTeX & fonts) from current page so math & Tamil render crisply in PDF
  const styleNodes = Array.from(
    document.querySelectorAll('link[rel="stylesheet"], style'),
  )
    .map((el) => el.outerHTML)
    .join('\n');

  doc.open();
  doc.write(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(note.title)} — EduSimplify AI</title>
    ${styleNodes}
    <style>
      @page { margin: 18mm 16mm; size: A4; }
      body {
        font-family: "Inter", "Noto Sans Tamil", system-ui, sans-serif;
        color: #141824;
        background: #ffffff;
        line-height: 1.62;
        font-size: 11pt;
        margin: 0;
        padding: 0;
      }
      .pdf-header {
        border-bottom: 2px solid #0f62fe;
        padding-bottom: 10px;
        margin-bottom: 18px;
      }
      .brand {
        font-size: 9pt;
        font-weight: 700;
        color: #0f62fe;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }
      h1.doc-title {
        font-size: 18pt;
        margin: 4px 0 6px;
        line-height: 1.25;
      }
      .meta {
        font-size: 9pt;
        color: #4d5565;
      }
      .note-body h1, .note-body h2, .note-body h3, .note-body h4 {
        color: #0e1726;
        margin-top: 1.2em;
        margin-bottom: 0.45em;
        page-break-after: avoid;
      }
      .note-body h2 { font-size: 13.5pt; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
      .note-body h3 { font-size: 11.5pt; }
      .note-body p, .note-body ul, .note-body ol { margin: 0.55em 0; }
      .note-body ul, .note-body ol { padding-left: 1.4em; }
      .note-body table {
        width: 100%;
        border-collapse: collapse;
        margin: 12px 0;
        font-size: 9.5pt;
        page-break-inside: avoid;
      }
      .note-body th, .note-body td {
        border: 1px solid #cbd5e1;
        padding: 6px 8px;
        text-align: left;
      }
      .note-body th {
        background: #f1f5f9;
        font-weight: 600;
      }
      .note-body pre {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        padding: 10px 12px;
        font-family: "JetBrains Mono", ui-monospace, monospace;
        font-size: 9pt;
        white-space: pre-wrap;
        word-break: break-word;
        page-break-inside: avoid;
      }
      .note-body code {
        font-family: "JetBrains Mono", ui-monospace, monospace;
        font-size: 0.9em;
        background: #f1f5f9;
        padding: 1px 4px;
        border-radius: 3px;
      }
      .note-body pre code {
        background: transparent;
        padding: 0;
      }
      .note-body blockquote {
        border-left: 3px solid #0f62fe;
        margin: 10px 0;
        padding: 4px 12px;
        color: #334155;
        background: #f8fafc;
      }
      button { display: none !important; }
      .pdf-footer {
        margin-top: 24px;
        border-top: 1px solid #e2e8f0;
        padding-top: 8px;
        font-size: 8.5pt;
        color: #64748b;
      }
    </style>
  </head>
  <body>
    <div class="pdf-header">
      <div class="brand">EduSimplify AI · Learn Smarter. Understand Better.</div>
      <h1 class="doc-title">${escapeHtml(note.title)}</h1>
      <div class="meta">
        Topic: ${escapeHtml(note.topic)} &nbsp;|&nbsp;
        Format: ${escapeHtml(note.format)} &nbsp;|&nbsp;
        Level: ${escapeHtml(note.level)} &nbsp;|&nbsp;
        Language: ${escapeHtml(note.language)} &nbsp;|&nbsp;
        Saved: ${escapeHtml(formattedDate)}
      </div>
    </div>
    <div class="note-body">${renderedHtml}</div>
    <div class="pdf-footer">
      Generated via live IBM watsonx Orchestrate agent in EduSimplify AI.
    </div>
  </body>
</html>`);
  doc.close();

  window.setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => iframe.remove(), 1500);
    }
  }, 350);

  return true;
}

export function downloadNoteAsMarkdown(note: Pick<SavedNote, 'title' | 'topic' | 'format' | 'level' | 'language' | 'content'>): void {
  const safeName =
    note.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'revision-note';

  const header = [
    `# ${note.title}`,
    `> Topic: ${note.topic} | Format: ${note.format} | Level: ${note.level} | Language: ${note.language}`,
    '',
  ].join('\n');

  const blob = new Blob([header + note.content], {
    type: 'text/markdown;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safeName}.md`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
