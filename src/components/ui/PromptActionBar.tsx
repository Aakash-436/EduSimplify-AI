import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Loader2,
  RotateCw,
  Send,
} from 'lucide-react';
import { useWxo } from '../../context/WxoContext';
import type { PendingPromptMeta } from '../../types/app';
import { StreamingIndicator } from './GlassPrimitives';

interface PromptActionBarProps {
  prompt: string;
  label?: string;
  sendText?: string;
  meta?: Omit<PendingPromptMeta, 'prompt' | 'sentAt'>;
  disabled?: boolean;
  disabledReason?: string;
  defaultShowPreview?: boolean;
  autoOpenPanel?: boolean;
  onSendStart?: () => void;
  onSent?: () => void;
  onSendError?: () => void;
}

export function PromptActionBar({
  prompt,
  label = 'Prompt',
  sendText = 'Send to Live AI',
  meta,
  disabled = false,
  disabledReason,
  defaultShowPreview = false,
  autoOpenPanel = true,
  onSendStart,
  onSent,
  onSendError,
}: PromptActionBarProps) {
  const { isReady, snapshot, sendPrompt, copyPrompt, clearReplyTimeout } = useWxo();
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(defaultShowPreview);

  const canSend =
    Boolean(prompt.trim()) &&
    !disabled &&
    isReady &&
    Boolean(snapshot.capabilities?.hasSend);

  const handleSend = async () => {
    if (!canSend || sending) return;
    setSending(true);
    onSendStart?.();
    try {
      const ok = await sendPrompt(prompt, label, meta, autoOpenPanel);
      if (ok) {
        onSent?.();
      } else {
        onSendError?.();
      }
    } finally {
      setSending(false);
    }
  };

  const handleCopy = async () => {
    if (!prompt.trim() || disabled) return;
    const ok = await copyPrompt(prompt, label);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <motion.button
          type="button"
          whileHover={canSend ? { y: -1 } : undefined}
          whileTap={canSend ? { scale: 0.985 } : undefined}
          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
          onClick={() => void handleSend()}
          disabled={!canSend || sending}
          className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-full bg-ibm px-5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-ibm-hover disabled:cursor-not-allowed disabled:opacity-45"
          style={{
            boxShadow:
              'inset 0 1px 0 rgba(255,255,255,0.34), 0 4px 14px rgba(15, 98, 254, 0.26)',
          }}
        >
          {sending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Send className="size-3.5" />
          )}
          {sending ? 'Sending…' : sendText}
        </motion.button>

        <button
          type="button"
          onClick={() => void handleCopy()}
          disabled={!prompt.trim() || disabled}
          className="focus-ring liquid-btn inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2.5 text-[13px] font-medium text-ink disabled:cursor-not-allowed disabled:opacity-45"
        >
          {copied ? (
            <Check className="size-3.5 text-ok" />
          ) : (
            <Copy className="size-3.5 text-ink-muted" />
          )}
          {copied ? 'Copied' : 'Copy'}
        </button>

        <button
          type="button"
          onClick={() => setShowPreview((prev) => !prev)}
          disabled={!prompt.trim()}
          className="focus-ring inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-2 text-xs font-medium text-ink-muted transition-colors hover:bg-panel-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          aria-expanded={showPreview}
        >
          {showPreview ? 'Hide prompt' : 'Prompt'}
          {showPreview ? (
            <ChevronUp className="size-3.5" />
          ) : (
            <ChevronDown className="size-3.5" />
          )}
        </button>
      </div>

      {snapshot.awaitingReply && (
        <StreamingIndicator label="Waiting for live IBM watsonx Orchestrate response…" />
      )}

      {snapshot.replyTimedOut && (
        <div
          role="alert"
          className="glass-subtle flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-warn-bg px-3.5 py-2.5 text-xs text-ink"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="size-3.5 shrink-0 text-warn" />
            Response is taking longer than expected. Check the docked chat or retry.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                clearReplyTimeout();
                void handleSend();
              }}
              disabled={!canSend}
              className="focus-ring liquid-btn inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 font-medium text-ink"
            >
              <RotateCw className="size-3" />
              Retry
            </button>
            <button
              type="button"
              onClick={clearReplyTimeout}
              className="focus-ring cursor-pointer rounded-full px-2 py-1 text-ink-muted hover:text-ink"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {!isReady && (
        <p className="text-xs text-ink-muted">
          IBM status: <strong className="text-ink">{snapshot.status}</strong>. Copy the prompt now or send once connected.
        </p>
      )}
      {disabled && disabledReason && (
        <p className="text-xs text-ink-muted">{disabledReason}</p>
      )}

      {showPreview && prompt.trim() && (
        <pre className="liquid-input max-h-52 overflow-auto whitespace-pre-wrap rounded-2xl p-3.5 font-mono text-[11.5px] leading-relaxed text-ink">
          {prompt}
        </pre>
      )}
    </div>
  );
}
