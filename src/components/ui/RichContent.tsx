import { useState, type ComponentPropsWithoutRef } from 'react';
import 'katex/dist/katex.min.css';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Check, Copy } from 'lucide-react';

function CodeBlock({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<'code'>) {
  const [copied, setCopied] = useState(false);
  const raw = String(children ?? '').replace(/\n$/, '');
  const langMatch = /language-(\w+)/.exec(className || '');
  const isBlock = Boolean(langMatch) || raw.includes('\n');

  if (!isBlock) {
    return (
      <code
        className="rounded-md bg-panel-muted px-1.5 py-0.5 font-mono text-[0.86em] text-ink"
        {...props}
      >
        {children}
      </code>
    );
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(raw);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border bg-panel-muted/75">
      <div className="flex items-center justify-between border-b bg-panel-muted px-3 py-1.5 text-[11px] font-medium text-ink-muted">
        <span className="font-mono uppercase">{langMatch?.[1] || 'code'}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="focus-ring inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] transition-colors hover:bg-panel-solid hover:text-ink"
        >
          {copied ? (
            <>
              <Check className="size-3 text-ok" />
              Copied
            </>
          ) : (
            <>
              <Copy className="size-3" />
              Copy
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[12px] leading-relaxed text-ink">
        <code className={className} {...props}>
          {raw}
        </code>
      </pre>
    </div>
  );
}

interface RichContentProps {
  content: string;
  className?: string;
}

function normalizeSafeMarkdown(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<summary[^>]*>([\s\S]*?)<\/summary>/gi, '\n\n**$1**\n\n')
    .replace(/<\/?details[^>]*>/gi, '\n');
}

export function RichContent({ content, className = '' }: RichContentProps) {
  const normalized = normalizeSafeMarkdown(content);
  return (
    <div className={`space-y-2.5 text-sm leading-relaxed text-ink ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          h1: ({ children }) => (
            <h3 className="mt-4 border-b pb-1.5 text-base font-bold tracking-tight text-ink">
              {children}
            </h3>
          ),
          h2: ({ children }) => (
            <h4 className="mt-4 text-[15px] font-semibold tracking-tight text-ink">
              {children}
            </h4>
          ),
          h3: ({ children }) => (
            <h5 className="mt-3 text-sm font-semibold text-ink">{children}</h5>
          ),
          p: ({ children }) => (
            <p className="text-[13.5px] leading-relaxed text-ink/95">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc space-y-1 pl-5 text-[13.5px] leading-relaxed text-ink/95">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1 pl-5 text-[13.5px] leading-relaxed text-ink/95">
              {children}
            </ol>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-ink">{children}</strong>
          ),
          blockquote: ({ children }) => (
            <blockquote className="rounded-r-lg border-l-3 border-ibm bg-ibm-soft/45 px-3.5 py-2 text-[13px] text-ink/90">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto rounded-xl border">
              <table className="w-full border-collapse text-left text-xs">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-panel-muted/85 text-ink">{children}</thead>
          ),
          th: ({ children }) => (
            <th className="border-b px-3 py-2 font-semibold">{children}</th>
          ),
          td: ({ children }) => (
            <td className="border-b px-3 py-2 align-top text-ink/90 last:border-b-0">
              {children}
            </td>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-ibm underline underline-offset-2 hover:text-ibm-hover"
            >
              {children}
            </a>
          ),
          hr: () => <hr className="my-4 border-line" />,
          code: CodeBlock,
        }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
}
