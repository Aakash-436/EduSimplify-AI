import type { PendingPromptMeta } from '../types/app';
import type { WxOMessageEvent } from '../types/wxo';

export interface ParsedSentInfo {
  messageId?: string;
  text: string;
  attachmentCount: number;
  attachmentNames: string[];
  hasDocumentHint: boolean;
  shape: string;
}

export interface ParsedReplyInfo {
  messageId?: string;
  parentMessageId?: string;
  text: string;
  isPartial: boolean;
  isFlowNotice: boolean;
  isDocumentReply: boolean;
  contentTypes: string[];
  shape: string;
  stepTools: string[];
}

export function isFlowStatusNotice(text: string): boolean {
  const normalized = text.replace(/\s+/g, ' ').trim();
  return (
    /^a new flow has started\b/i.test(normalized) ||
    /^this chat session is currently dedicated to the flow\b/i.test(normalized) ||
    /^(?:the|this) flow has (?:ended|completed|finished|been cancelled|resumed)\b/i.test(
      normalized,
    ) ||
    /^resuming (?:previous|normal) chat\b/i.test(normalized)
  );
}

const SKIPPED_RESPONSE_TYPES = new Set([
  'chain_of_thought',
  'step',
  'thinking',
  'status',
  'reasoning',
  'tool_call',
  'tool_result',
]);

export function extractTextFromItems(items: unknown): {
  text: string;
  contentTypes: string[];
  hasDocItem: boolean;
} {
  if (!Array.isArray(items)) {
    return { text: '', contentTypes: [], hasDocItem: false };
  }

  const chunks: string[] = [];
  const contentTypes: string[] = [];
  let hasDocItem = false;

  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const responseType =
      typeof item.response_type === 'string' ? item.response_type.toLowerCase() : '';
    if (responseType) {
      contentTypes.push(responseType);
    }

    if (
      responseType === 'conversational_search' ||
      responseType === 'document' ||
      responseType === 'attachment' ||
      responseType === 'file'
    ) {
      hasDocItem = true;
    }

    // Only skip pure reasoning/status frames — NEVER drop conversational_search answers containing real text!
    if (SKIPPED_RESPONSE_TYPES.has(responseType)) {
      continue;
    }

    if (typeof item.text === 'string' && item.text.trim()) {
      chunks.push(item.text.trim());
    } else if (typeof item.body === 'string' && item.body.trim()) {
      chunks.push(item.body.trim());
    } else if (typeof item.description === 'string' && item.description.trim()) {
      chunks.push(item.description.trim());
    } else if (typeof item.message === 'string' && item.message.trim()) {
      chunks.push(item.message.trim());
    } else if (Array.isArray(item.results)) {
      // Some conversational_search payloads hold snippets inside results[].body/text
      for (const r of item.results) {
        if (!r || typeof r !== 'object') continue;
        const rec = r as Record<string, unknown>;
        const body =
          (typeof rec.body === 'string' && rec.body.trim()) ||
          (typeof rec.text === 'string' && rec.text.trim()) ||
          '';
        if (body) chunks.push(body);
      }
    }
  }

  return {
    text: chunks.join('\n\n').trim(),
    contentTypes,
    hasDocItem,
  };
}

function collectAttachmentNames(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const names: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.trim()) {
      names.push(item.trim());
      continue;
    }
    if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const name =
        (typeof rec.name === 'string' && rec.name.trim()) ||
        (typeof rec.fileName === 'string' && rec.fileName.trim()) ||
        (typeof rec.filename === 'string' && rec.filename.trim()) ||
        (typeof rec.title === 'string' && rec.title.trim()) ||
        '';
      if (name) names.push(name);
    }
  }
  return names;
}

function extractStepToolNames(rawStepHistory: unknown): string[] {
  if (!Array.isArray(rawStepHistory)) return [];
  const tools: string[] = [];

  for (const step of rawStepHistory) {
    if (!step || typeof step !== 'object') continue;
    const rec = step as Record<string, unknown>;
    const candidate =
      (typeof rec.tool_name === 'string' && rec.tool_name) ||
      (typeof rec.name === 'string' && rec.name) ||
      (typeof rec.action === 'string' && rec.action) ||
      (typeof rec.type === 'string' && rec.type) ||
      '';
    if (candidate) tools.push(candidate);

    if (Array.isArray(rec.step_details)) {
      for (const detail of rec.step_details) {
        if (!detail || typeof detail !== 'object') continue;
        const dRec = detail as Record<string, unknown>;
        const dName =
          (typeof dRec.name === 'string' && dRec.name) ||
          (typeof dRec.tool_name === 'string' && dRec.tool_name) ||
          (typeof dRec.type === 'string' && dRec.type) ||
          '';
        if (dName) tools.push(dName);
      }
    }
  }

  return tools;
}

function isDocumentToolName(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.includes('chat_with_docs') ||
    lower.includes('document') ||
    lower.includes('file') ||
    lower.includes('pdf') ||
    lower.includes('content_simplification')
  );
}

export function extractSentInfo(event: WxOMessageEvent): ParsedSentInfo {
  const eventKeys = Object.keys(event || {});
  const msg = event?.message as Record<string, unknown> | undefined;
  const msgKeys = msg && typeof msg === 'object' ? Object.keys(msg) : [];
  const data = event?.data as Record<string, unknown> | undefined;
  const dataInput = data?.input as Record<string, unknown> | undefined;
  const msgInput = msg?.input as Record<string, unknown> | undefined;
  const addProps = msg?.additional_properties as Record<string, unknown> | undefined;

  const messageId =
    (typeof msg?.messageId === 'string' && msg.messageId) ||
    (typeof msg?.id === 'string' && msg.id) ||
    (typeof event?.messageId === 'string' && event.messageId) ||
    (typeof data?.id === 'string' && data.id) ||
    undefined;

  const extractedContent = extractTextFromItems(msg?.content);

  let text = '';
  if (typeof msgInput?.text === 'string' && msgInput.text.trim()) {
    text = msgInput.text.trim();
  } else if (typeof dataInput?.text === 'string' && dataInput.text.trim()) {
    text = dataInput.text.trim();
  } else if (typeof msg?.text === 'string' && msg.text.trim()) {
    text = msg.text.trim();
  } else if (extractedContent.text) {
    text = extractedContent.text;
  } else if (typeof data?.text === 'string' && data.text.trim()) {
    text = data.text.trim();
  }

  const attachmentNames = [
    ...collectAttachmentNames(msg?.attachments),
    ...collectAttachmentNames(msg?.files),
    ...collectAttachmentNames(msgInput?.attachments),
    ...collectAttachmentNames(dataInput?.attachments),
    ...collectAttachmentNames(data?.attachments),
    ...collectAttachmentNames(addProps?.attachments),
    ...collectAttachmentNames(addProps?.files),
  ];

  const docIdsCount = Array.isArray(msg?.documentIds) ? msg.documentIds.length : 0;
  const uniqueNames = Array.from(new Set(attachmentNames));
  const attachmentCount = Math.max(uniqueNames.length, docIdsCount);
  const hasDocumentHint =
    attachmentCount > 0 ||
    extractedContent.hasDocItem ||
    /\.(pdf|docx|txt|md)\b/i.test(text);

  return {
    messageId,
    text,
    attachmentCount,
    attachmentNames: uniqueNames,
    hasDocumentHint,
    shape: `event=[${eventKeys.join(',')}] msg=[${msgKeys.join(',')}]`,
  };
}

export function extractReplyInfo(event: WxOMessageEvent): ParsedReplyInfo {
  const eventKeys = Object.keys(event || {});
  const msg = event?.message as Record<string, unknown> | undefined;
  const msgKeys = msg && typeof msg === 'object' ? Object.keys(msg) : [];
  const shape = `event=[${eventKeys.join(',')}] msg=[${msgKeys.join(',')}]`;

  const messageId =
    (typeof msg?.messageId === 'string' && msg.messageId) ||
    (typeof msg?.id === 'string' && msg.id) ||
    (typeof event?.messageId === 'string' && event.messageId) ||
    (typeof event?.id === 'string' && event.id) ||
    undefined;

  const parentMessageId =
    (typeof msg?.parentMessageId === 'string' && msg.parentMessageId) ||
    undefined;

  const rawState = typeof msg?.message_state === 'string' ? msg.message_state.toLowerCase() : '';
  const isPartial =
    Boolean(event?.partial) ||
    Boolean(msg?.is_streaming) ||
    Boolean(msg?.is_message_streaming_in_progress) ||
    rawState === 'streaming' ||
    rawState === 'in_progress';

  let text = '';
  let contentTypes: string[] = [];
  let hasDocItem = false;

  if (msg?.content) {
    const res = extractTextFromItems(msg.content);
    text = res.text;
    contentTypes = res.contentTypes;
    hasDocItem = res.hasDocItem;
  }
  if (!text && msg?.output && typeof msg.output === 'object') {
    const out = msg.output as Record<string, unknown>;
    if (out.generic) {
      const res = extractTextFromItems(out.generic);
      text = res.text;
      contentTypes = res.contentTypes;
      hasDocItem = hasDocItem || res.hasDocItem;
    }
  }
  if (!text && typeof msg?.text === 'string' && msg.text.trim()) {
    text = msg.text.trim();
  }
  const eventData = event?.data as Record<string, unknown> | undefined;
  if (!text && typeof eventData?.text === 'string' && eventData.text.trim()) {
    text = eventData.text.trim();
  }

  const senderObj = msg?.sender;
  const senderRole =
    typeof senderObj === 'string'
      ? senderObj.toLowerCase()
      : senderObj && typeof senderObj === 'object' && typeof (senderObj as Record<string, unknown>).role === 'string'
        ? String((senderObj as Record<string, unknown>).role).toLowerCase()
        : '';

  // Skip user/system echoes emitted on receive
  if (
    msg?.role === 'user' ||
    msg?.role === 'system' ||
    senderRole === 'user' ||
    senderRole === 'system'
  ) {
    return {
      messageId,
      parentMessageId,
      text: '',
      isPartial: true,
      isFlowNotice: false,
      isDocumentReply: false,
      contentTypes,
      shape,
      stepTools: [],
    };
  }

  const stepTools = extractStepToolNames(msg?.step_history);
  const docIdsCount = Array.isArray(msg?.documentIds) ? msg.documentIds.length : 0;
  const addProps = msg?.additional_properties as Record<string, unknown> | undefined;
  const hasStepDoc =
    stepTools.some(isDocumentToolName) ||
    Boolean(addProps && typeof addProps === 'object' && JSON.stringify(addProps).toLowerCase().includes('chat_with_docs'));

  const isDocumentReply = docIdsCount > 0 || hasDocItem || hasStepDoc;

  return {
    messageId,
    parentMessageId,
    text,
    isPartial,
    isFlowNotice: Boolean(text) && isFlowStatusNotice(text),
    isDocumentReply,
    contentTypes,
    shape,
    stepTools,
  };
}

export interface TurnCommitDecision {
  action: 'ignore' | 'commit-new' | 'commit-update';
  incrementCount: boolean;
  correlatedMeta: PendingPromptMeta | null;
}

/**
 * Pure stateful deduplication + correlation tracker for IBM send/receive turns.
 * Shared by wxoChat.ts and unit regression tests.
 */
export function createTurnTracker(duplicateWindowMs = 2_500) {
  const seenSentIds = new Set<string>();
  const seenReplyIds = new Set<string>();
  const replyTextById = new Map<string, string>();
  const pendingMetaByParentId = new Map<string, PendingPromptMeta>();
  let pendingQueue: PendingPromptMeta[] = [];
  let lastSentSig = { text: '', at: 0 };
  let lastAnonReply = { text: '', at: 0 };

  return {
    queueAppMeta(meta: PendingPromptMeta): void {
      pendingQueue.push(meta);
      if (pendingQueue.length > 8) {
        pendingQueue = pendingQueue.slice(-8);
      }
    },

    recordSend(
      info: ParsedSentInfo,
      fallbackMeta: Omit<PendingPromptMeta, 'sentAt'>,
      now = Date.now(),
    ): { accepted: boolean; meta: PendingPromptMeta | null } {
      if (info.messageId) {
        if (seenSentIds.has(info.messageId)) {
          return { accepted: false, meta: null };
        }
        seenSentIds.add(info.messageId);
      } else if (
        info.text &&
        info.text === lastSentSig.text &&
        now - lastSentSig.at < 1500
      ) {
        return { accepted: false, meta: null };
      }

      if (info.text) {
        lastSentSig = { text: info.text, at: now };
      }

      let correlated: PendingPromptMeta | null = null;
      if (pendingQueue.length > 0) {
        // Attach the messageId to the oldest queued app prompt so parentMessageId matches deterministically
        correlated = pendingQueue[0];
        if (info.messageId && !pendingMetaByParentId.has(info.messageId)) {
          pendingMetaByParentId.set(info.messageId, correlated);
        }
      } else {
        // ALWAYS enqueue a placeholder for native sends (even when native len=0!) so PDF replies correlate properly
        const nativeMeta: PendingPromptMeta = {
          ...fallbackMeta,
          kind: info.hasDocumentHint ? 'pdf' : fallbackMeta.kind,
          topic: info.attachmentNames[0] || fallbackMeta.topic,
          sentAt: now,
        };
        pendingQueue.push(nativeMeta);
        if (info.messageId) {
          pendingMetaByParentId.set(info.messageId, nativeMeta);
        }
        correlated = nativeMeta;
      }

      return { accepted: true, meta: correlated };
    },

    evaluateReceive(
      info: ParsedReplyInfo,
      fallbackLevel: PendingPromptMeta['level'],
      fallbackLanguage: PendingPromptMeta['language'],
      now = Date.now(),
    ): TurnCommitDecision {
      if (info.isFlowNotice || !info.text) {
        return { action: 'ignore', incrementCount: false, correlatedMeta: null };
      }

      let isUpdate = false;
      if (info.messageId) {
        const prev = replyTextById.get(info.messageId);
        if (seenReplyIds.has(info.messageId)) {
          if (prev === info.text) {
            return { action: 'ignore', incrementCount: false, correlatedMeta: null };
          }
          isUpdate = true;
        }
        seenReplyIds.add(info.messageId);
        replyTextById.set(info.messageId, info.text);
      } else {
        if (
          info.text === lastAnonReply.text &&
          now - lastAnonReply.at < duplicateWindowMs
        ) {
          return { action: 'ignore', incrementCount: false, correlatedMeta: null };
        }
        lastAnonReply = { text: info.text, at: now };
      }

      // Correlate by exact parentMessageId first, then FIFO queue
      let meta: PendingPromptMeta | null = null;
      if (info.parentMessageId && pendingMetaByParentId.has(info.parentMessageId)) {
        meta = pendingMetaByParentId.get(info.parentMessageId)!;
        if (!isUpdate) {
          pendingMetaByParentId.delete(info.parentMessageId);
          pendingQueue = pendingQueue.filter((item) => item !== meta);
        }
      } else if (pendingQueue.length > 0) {
        meta = pendingQueue[0];
        if (!isUpdate) {
          pendingQueue.shift();
        }
      }

      // If IBM's step_history/documentIds prove this was a PDF/chat_with_docs turn, upgrade kind='pdf' faithfully
      if (info.isDocumentReply) {
        if (meta && meta.kind === 'general') {
          meta = {
            ...meta,
            kind: 'pdf',
            topic:
              meta.topic === 'IBM Chat Session' || meta.topic === 'Uploaded PDF Document'
                ? 'Uploaded PDF Summary'
                : meta.topic,
          };
        } else if (!meta) {
          meta = {
            kind: 'pdf',
            topic: 'Uploaded PDF Summary',
            prompt: '(Uploaded PDF document in IBM chat)',
            level: fallbackLevel,
            language: fallbackLanguage,
            sentAt: now,
          };
        }
      }

      return {
        action: isUpdate ? 'commit-update' : 'commit-new',
        incrementCount: !isUpdate,
        correlatedMeta: meta,
      };
    },

    resetPending(): void {
      pendingQueue = [];
      pendingMetaByParentId.clear();
    },

    getPendingCount(): number {
      return pendingQueue.length;
    },
  };
}
