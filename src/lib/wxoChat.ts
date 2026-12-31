import {
  WXO_LOADER_SCRIPT_URL,
  WXO_LOADER_TIMEOUT_MS,
  WXO_PUBLIC_CONFIG,
  WXO_REPLY_TIMEOUT_MS,
  WXO_TOKEN_ENDPOINT,
  WXO_TOKEN_FETCH_TIMEOUT_MS,
  buildBaseWxOConfiguration,
} from '../config/wxo';
import { loadPreferences } from './storage';
import {
  PDF_INTENT_TTL_MS,
  createTurnTracker,
  extractReplyInfo,
  extractSentInfo,
  type ParsedReplyInfo,
} from './wxoEventParser';
import type { LearningLanguage, LearningLevel, PendingPromptMeta, ThemeMode } from '../types/app';
import type { WxOChatInstance } from '../types/wxo';

export type WxoStatus =
  | 'idle'
  | 'fetching-token'
  | 'loading-script'
  | 'initializing'
  | 'ready'
  | 'auth-required'
  | 'error';

export interface WxoEventEntry {
  timestamp: string;
  event: string;
  detail?: string;
}

export interface WxoCapabilities {
  hasSend: boolean;
  hasOn: boolean;
  hasOff: boolean;
  hasRestartConversation: boolean;
  hasUpdateAuthToken: boolean;
  hasOpenWindow: boolean;
  hasCloseWindow: boolean;
  hasDestroy: boolean;
  hasChangeView: boolean;
  keys: string[];
}

export interface WxoReplyPayload {
  messageId?: string;
  text: string;
  receivedAt: number;
  isUpdate: boolean;
  pendingMeta: PendingPromptMeta | null;
}

export interface WxoPdfIntentSnapshot {
  topic: string;
  expiresAt: number;
}

export interface WxoChatSnapshot {
  status: WxoStatus;
  initialWidgetTheme: ThemeMode;
  authTokenAttached: boolean;
  authTokenExpiresAt: number | null;
  pdfIntent: WxoPdfIntentSnapshot | null;
  scriptLoaded: boolean;
  initCalled: boolean;
  onLoadFired: boolean;
  authRequired: boolean;
  errorMessage: string | null;
  awaitingReply: boolean;
  awaitingSince: number | null;
  replyTimedOut: boolean;
  lastSentCount: number;
  lastReceivedCount: number;
  lastReceiveShape: string | null;
  capabilities: WxoCapabilities | null;
  events: WxoEventEntry[];
}

interface TokenResponse {
  token: string;
  expiresAt: number;
  expiresIn?: number;
}

type Listener = (snapshot: WxoChatSnapshot) => void;
type ReplyListener = (reply: WxoReplyPayload) => void;

const SCRIPT_DATA_ATTR = 'data-wxo-loader';
const MAX_EVENTS = 30;
const MAX_REFRESH_ATTEMPTS_PER_WINDOW = 2;
const REFRESH_WINDOW_MS = 15_000;
const PROACTIVE_REFRESH_BUFFER_SEC = 120;
// If IBM emits is_message_streaming_in_progress=true with real text and never follows up with false,
// commit that draft after 8s so the UI never hangs indefinitely on "Composing reply…".
const STREAM_SETTLE_MS = 8_000;

let snapshot: WxoChatSnapshot = {
  status: 'idle',
  initialWidgetTheme: 'light',
  authTokenAttached: false,
  authTokenExpiresAt: null,
  pdfIntent: null,
  scriptLoaded: false,
  initCalled: false,
  onLoadFired: false,
  authRequired: false,
  errorMessage: null,
  awaitingReply: false,
  awaitingSince: null,
  replyTimedOut: false,
  lastSentCount: 0,
  lastReceivedCount: 0,
  lastReceiveShape: null,
  capabilities: null,
  events: [],
};

let initAttemptStarted = false;
let loadTimeoutHandle: number | null = null;
let replyTimeoutHandle: number | null = null;
let streamSettleHandle: number | null = null;
let pdfIntentExpiryHandle: number | null = null;
let pendingStreamDraft: ParsedReplyInfo | null = null;
let proactiveRefreshHandle: number | null = null;
let inFlightTokenPromise: Promise<TokenResponse> | null = null;
let capturedInstance: WxOChatInstance | null = null;
let refreshTimestamps: number[] = [];

const tracker = createTurnTracker(2_500);
const listeners = new Set<Listener>();
const replyListeners = new Set<ReplyListener>();

function nowLabel(): string {
  return new Date().toLocaleTimeString('en-IN', { hour12: false });
}

function formatExpiry(expiresAtSec: number): string {
  return new Date(expiresAtSec * 1000).toLocaleTimeString('en-IN', {
    hour12: false,
  });
}

function recordEvent(event: string, detail?: string): void {
  const nextEvents = [
    ...snapshot.events.slice(-(MAX_EVENTS - 1)),
    { timestamp: nowLabel(), event, detail },
  ];
  snapshot = { ...snapshot, events: nextEvents };
}

function updateSnapshot(patch: Partial<WxoChatSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  for (const listener of listeners) {
    listener(snapshot);
  }
}

function clearLoadTimeout(): void {
  if (loadTimeoutHandle !== null) {
    window.clearTimeout(loadTimeoutHandle);
    loadTimeoutHandle = null;
  }
}

function clearReplyTimeout(): void {
  if (replyTimeoutHandle !== null) {
    window.clearTimeout(replyTimeoutHandle);
    replyTimeoutHandle = null;
  }
}

function clearStreamSettle(): void {
  if (streamSettleHandle !== null) {
    window.clearTimeout(streamSettleHandle);
    streamSettleHandle = null;
  }
  pendingStreamDraft = null;
}

function clearPdfIntentTimer(): void {
  if (pdfIntentExpiryHandle !== null) {
    window.clearTimeout(pdfIntentExpiryHandle);
    pdfIntentExpiryHandle = null;
  }
}

export function armWxoPdfIntent(
  topic: string,
  level: LearningLevel,
  language: LearningLanguage,
  ttlMs = PDF_INTENT_TTL_MS,
): void {
  clearPdfIntentTimer();
  const now = Date.now();
  const cleanTopic = topic.trim() || 'PDF Chat Request';
  const expiresAt = now + ttlMs;
  tracker.setPdfIntent({
    topic: cleanTopic,
    level,
    language,
    createdAt: now,
    expiresAt,
  });

  pdfIntentExpiryHandle = window.setTimeout(() => {
    const cleared = tracker.clearPdfIntent();
    pdfIntentExpiryHandle = null;
    if (cleared) {
      recordEvent('intent:expired', 'One-shot PDF intent expired before send');
      updateSnapshot({ pdfIntent: null });
    }
  }, ttlMs);

  recordEvent('intent:armed', `route=pdf-intent (${cleanTopic})`);
  updateSnapshot({
    pdfIntent: { topic: cleanTopic, expiresAt },
  });
}

export function cancelWxoPdfIntent(reason = 'cancelled'): void {
  clearPdfIntentTimer();
  const cleared = tracker.clearPdfIntent();
  if (cleared || snapshot.pdfIntent !== null) {
    recordEvent(`intent:${reason}`, 'Cleared one-shot PDF routing intent');
    updateSnapshot({ pdfIntent: null });
  }
}

function clearProactiveRefresh(): void {
  if (proactiveRefreshHandle !== null) {
    window.clearTimeout(proactiveRefreshHandle);
    proactiveRefreshHandle = null;
  }
}

function scheduleProactiveRefresh(expiresAtSec: number): void {
  clearProactiveRefresh();
  const nowSec = Math.floor(Date.now() / 1000);
  const refreshInSec = Math.max(30, expiresAtSec - nowSec - PROACTIVE_REFRESH_BUFFER_SEC);
  proactiveRefreshHandle = window.setTimeout(() => {
    void refreshAuthTokenProactively();
  }, refreshInSec * 1000);
}

async function fetchWxoAuthToken(): Promise<TokenResponse> {
  if (inFlightTokenPromise) {
    return inFlightTokenPromise;
  }

  inFlightTokenPromise = (async () => {
    const controller = new AbortController();
    const abortHandle = window.setTimeout(
      () => controller.abort(),
      WXO_TOKEN_FETCH_TIMEOUT_MS,
    );

    try {
      const response = await fetch(WXO_TOKEN_ENDPOINT, {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      if (!response.ok) {
        let serverDetail = '';
        try {
          const errBody = (await response.json()) as { error?: string };
          serverDetail = errBody.error ? ` (${errBody.error})` : '';
        } catch {
          // Ignore non-JSON error bodies
        }
        throw new Error(
          `Token endpoint ${WXO_TOKEN_ENDPOINT} returned HTTP ${response.status}${serverDetail}.`,
        );
      }

      const data = (await response.json()) as Partial<TokenResponse>;
      if (!data.token || typeof data.token !== 'string') {
        throw new Error(`Token endpoint ${WXO_TOKEN_ENDPOINT} returned no JWT token.`);
      }

      const expiresAt =
        typeof data.expiresAt === 'number'
          ? data.expiresAt
          : Math.floor(Date.now() / 1000) + 3600;

      return { token: data.token, expiresAt, expiresIn: data.expiresIn };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error(`Token request timed out after ${WXO_TOKEN_FETCH_TIMEOUT_MS / 1000}s.`);
      }
      throw err;
    } finally {
      window.clearTimeout(abortHandle);
      inFlightTokenPromise = null;
    }
  })();

  return inFlightTokenPromise;
}

async function refreshAuthTokenProactively(): Promise<void> {
  const instance = capturedInstance;
  if (!instance || typeof instance.updateAuthToken !== 'function') {
    return;
  }

  try {
    const { token, expiresAt } = await fetchWxoAuthToken();
    instance.updateAuthToken(token);
    scheduleProactiveRefresh(expiresAt);
    recordEvent('auth:proactive-refresh', `Updated JWT before expiry (new exp ${formatExpiry(expiresAt)})`);
    updateSnapshot({
      authTokenAttached: true,
      authTokenExpiresAt: expiresAt,
      authRequired: false,
      errorMessage: null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    recordEvent('auth:proactive-refresh-failed', message);
    updateSnapshot({});
  }
}

function inspectCapabilities(instance: WxOChatInstance): WxoCapabilities {
  const keys = Object.keys(instance).sort();
  return {
    hasSend: typeof instance.send === 'function',
    hasOn: typeof instance.on === 'function',
    hasOff: typeof instance.off === 'function',
    hasRestartConversation: typeof instance.restartConversation === 'function',
    hasUpdateAuthToken: typeof instance.updateAuthToken === 'function',
    hasOpenWindow: typeof instance.openWindow === 'function',
    hasCloseWindow: typeof instance.closeWindow === 'function',
    hasDestroy: typeof instance.destroy === 'function',
    hasChangeView: typeof instance.changeView === 'function',
    keys,
  };
}

function startReplyTimeout(): void {
  clearReplyTimeout();
  replyTimeoutHandle = window.setTimeout(() => {
    if (snapshot.awaitingReply) {
      recordEvent(
        'reply:timeout',
        `No final reply arrived within ${WXO_REPLY_TIMEOUT_MS / 1000}s`,
      );
      updateSnapshot({
        awaitingReply: false,
        replyTimedOut: true,
      });
    }
  }, WXO_REPLY_TIMEOUT_MS);
}

function emitReply(payload: WxoReplyPayload): void {
  for (const listener of replyListeners) {
    listener(payload);
  }
}

function commitReply(info: ParsedReplyInfo, reason = 'final'): void {
  const prefs = loadPreferences();
  const decision = tracker.evaluateReceive(info, prefs.level, prefs.language);
  if (decision.action === 'ignore') return;

  clearReplyTimeout();
  clearStreamSettle();

  const isUpdate = decision.action === 'commit-update';
  const routeTag =
    decision.correlatedMeta?.routingSource === 'intent' ? 'route=pdf-intent' : '';
  const tags = [
    info.messageId ? `id=${info.messageId.slice(0, 12)}` : '',
    info.isDocumentReply ? 'doc=true' : '',
    routeTag,
    `${info.text.length} chars`,
    reason !== 'final' ? reason : '',
  ]
    .filter(Boolean)
    .join(' ');

  recordEvent(isUpdate ? 'message:receive-updated' : 'message:receive', tags);
  updateSnapshot({
    lastReceivedCount: decision.incrementCount
      ? snapshot.lastReceivedCount + 1
      : snapshot.lastReceivedCount,
    awaitingReply: false,
    awaitingSince: null,
    replyTimedOut: false,
  });

  emitReply({
    messageId: info.messageId,
    text: info.text,
    receivedAt: Date.now(),
    isUpdate,
    pendingMeta: decision.correlatedMeta,
  });
}

function attachInstanceListeners(instance: WxOChatInstance): void {
  if (typeof instance.on !== 'function') {
    recordEvent('instance:no-on-method', 'Chat instance does not expose .on()');
    return;
  }

  try {
    instance.on('chat:ready', () => {
      recordEvent('chat:ready', 'IBM chat widget reported ready');
      updateSnapshot({ status: snapshot.authRequired ? 'auth-required' : 'ready' });
    });

    instance.on('authTokenNeeded', async (event) => {
      clearLoadTimeout();
      const now = Date.now();
      refreshTimestamps = refreshTimestamps.filter((ts) => now - ts < REFRESH_WINDOW_MS);

      if (refreshTimestamps.length >= MAX_REFRESH_ATTEMPTS_PER_WINDOW) {
        recordEvent(
          'auth:refresh-stopped',
          'IBM rejected the signed RS256 JWT repeatedly. Verify secrets/public.pem is uploaded in Embed Security.',
        );
        updateSnapshot({
          status: 'auth-required',
          authRequired: true,
          errorMessage:
            'IBM watsonx Orchestrate rejected the signed RS256 JWT (401). Confirm secrets/public.pem and IBM public key are saved under Administration → Settings → Embed Security, then reload.',
        });
        return;
      }

      refreshTimestamps.push(now);
      recordEvent('authTokenNeeded', `Fetching fresh RS256 JWT from ${WXO_TOKEN_ENDPOINT}`);

      try {
        const { token, expiresAt } = await fetchWxoAuthToken();
        event.authToken = token;
        scheduleProactiveRefresh(expiresAt);
        recordEvent(
          'auth:token-refreshed',
          `Supplied fresh JWT (expires ${formatExpiry(expiresAt)})`,
        );
        updateSnapshot({
          status: 'ready',
          authRequired: false,
          authTokenAttached: true,
          authTokenExpiresAt: expiresAt,
          errorMessage: null,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        recordEvent('auth:token-refresh-error', message);
        updateSnapshot({
          status: 'auth-required',
          authRequired: true,
          errorMessage: `Failed to refresh JWT: ${message}`,
        });
      }
    });

    instance.on('send', (event) => {
      const info = extractSentInfo(event);
      const prefs = loadPreferences();
      const fallbackTopic = info.attachmentNames[0]
        ? info.attachmentNames[0]
        : info.text
          ? info.text.length > 52
            ? `${info.text.slice(0, 52)}…`
            : info.text
          : info.hasDocumentHint
            ? 'Uploaded PDF Document'
            : 'IBM Chat Session';

      const result = tracker.recordSend(info, {
        kind: info.hasDocumentHint ? 'pdf' : 'general',
        topic: fallbackTopic,
        prompt:
          info.text ||
          (info.hasDocumentHint
            ? '(Uploaded document in IBM chat)'
            : '(Sent directly in IBM chat widget)'),
        level: prefs.level,
        language: prefs.language,
      });

      if (!result.accepted) return;

      if (result.consumedPdfIntent) {
        clearPdfIntentTimer();
        recordEvent('intent:consumed', `route=pdf-intent (${result.meta?.topic || 'PDF'})`);
      } else if (result.expiredPdfIntent) {
        clearPdfIntentTimer();
        recordEvent('intent:expired', 'One-shot PDF intent expired before send');
      }

      const details = [
        info.messageId ? `id=${info.messageId.slice(0, 12)}` : 'native',
        info.attachmentCount > 0 ? `files=${info.attachmentCount}` : '',
        result.consumedPdfIntent ? 'route=pdf-intent' : '',
        `len=${info.text.length}`,
      ]
        .filter(Boolean)
        .join(' ');

      recordEvent('message:send', details);
      updateSnapshot({
        lastSentCount: snapshot.lastSentCount + 1,
        awaitingReply: true,
        awaitingSince: Date.now(),
        replyTimedOut: false,
        pdfIntent:
          result.consumedPdfIntent || result.expiredPdfIntent
            ? null
            : snapshot.pdfIntent,
      });
      startReplyTimeout();
    });

    instance.on('receive', (event) => {
      const info = extractReplyInfo(event);
      if (!snapshot.lastReceiveShape) {
        snapshot = { ...snapshot, lastReceiveShape: info.shape };
      }

      if (info.isFlowNotice) {
        recordEvent(
          'flow:status',
          info.messageId
            ? `Skipped flow notice (id=${info.messageId.slice(0, 12)})`
            : 'Skipped flow notice',
        );
        updateSnapshot({});
        return;
      }

      if (!info.text) {
        return;
      }

      if (info.isPartial) {
        // Keep the latest streaming text as a safety draft; if IBM never emits a final
        // non-streaming frame within STREAM_SETTLE_MS, commit it once cleanly.
        pendingStreamDraft = info;
        if (streamSettleHandle !== null) {
          window.clearTimeout(streamSettleHandle);
        }
        streamSettleHandle = window.setTimeout(() => {
          const draft = pendingStreamDraft;
          if (draft) {
            commitReply({ ...draft, isPartial: false }, 'settled-from-stream');
          }
        }, STREAM_SETTLE_MS);
        recordEvent(
          'receive:streaming',
          `len=${info.text.length} types=${info.contentTypes.join(',') || 'none'}`,
        );
        updateSnapshot({});
        return;
      }

      commitReply(info, 'final');
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    recordEvent('instance:listener-error', message);
  }
}

function handleChatOnLoad(instance: WxOChatInstance): void {
  clearLoadTimeout();
  capturedInstance = instance;

  if (window.__wxoEduSimplifyState) {
    window.__wxoEduSimplifyState.instance = instance;
  }

  const capabilities = inspectCapabilities(instance);
  recordEvent('chatOptions:onLoad', `Instance keys: ${capabilities.keys.join(', ') || 'none'}`);
  updateSnapshot({
    status: 'ready',
    onLoadFired: true,
    errorMessage: null,
    capabilities,
  });

  attachInstanceListeners(instance);
}

function startTimeoutGuard(): void {
  clearLoadTimeout();
  loadTimeoutHandle = window.setTimeout(() => {
    if (!snapshot.onLoadFired && snapshot.status !== 'error' && snapshot.status !== 'auth-required') {
      recordEvent(
        'loader:timeout',
        `chatOptions.onLoad did not fire within ${WXO_LOADER_TIMEOUT_MS / 1000}s`,
      );
      updateSnapshot({
        status: 'error',
        errorMessage:
          `IBM wxoLoader.init() ran, but chatOptions.onLoad did not fire within ${WXO_LOADER_TIMEOUT_MS / 1000} seconds. Check browser console/network logs for CORS, CSP, or authentication errors.`,
      });
    }
  }, WXO_LOADER_TIMEOUT_MS);
}

function runLoaderInitOnce(): void {
  if (window.__wxoEduSimplifyState?.initCalled) {
    recordEvent('loader:init-skipped', 'Guard prevented duplicate wxoLoader.init() call');
    updateSnapshot({});
    return;
  }

  if (!window.wxoLoader || typeof window.wxoLoader.init !== 'function') {
    clearLoadTimeout();
    recordEvent('loader:missing', 'window.wxoLoader.init is unavailable after script load');
    updateSnapshot({
      status: 'error',
      errorMessage:
        'IBM wxoLoader.js loaded, but window.wxoLoader.init() was not defined.',
    });
    return;
  }

  window.__wxoEduSimplifyState = { initCalled: true, instance: null };
  recordEvent('loader:init-called', `Mounting into #${WXO_PUBLIC_CONFIG.rootElementID}`);
  updateSnapshot({
    status: 'initializing',
    initCalled: true,
  });

  startTimeoutGuard();

  try {
    const result = window.wxoLoader.init();
    if (result && typeof (result as Promise<unknown>).catch === 'function') {
      (result as Promise<unknown>).catch((err: unknown) => {
        clearLoadTimeout();
        const message = err instanceof Error ? err.message : String(err);
        recordEvent('loader:init-rejected', message);
        updateSnapshot({
          status: 'error',
          errorMessage: `wxoLoader.init() rejected: ${message}`,
        });
      });
    }
  } catch (err) {
    clearLoadTimeout();
    const message = err instanceof Error ? err.message : String(err);
    recordEvent('loader:init-threw', message);
    updateSnapshot({
      status: 'error',
      errorMessage: `wxoLoader.init() threw an error: ${message}`,
    });
  }
}

function injectLoaderScript(): void {
  const existingScript = document.querySelector<HTMLScriptElement>(
    `script[${SCRIPT_DATA_ATTR}="true"]`,
  );

  if (existingScript) {
    if (window.wxoLoader && typeof window.wxoLoader.init === 'function') {
      recordEvent('script:already-present', WXO_LOADER_SCRIPT_URL);
      updateSnapshot({ scriptLoaded: true });
      runLoaderInitOnce();
      return;
    }

    existingScript.addEventListener(
      'load',
      () => {
        recordEvent('script:loaded', WXO_LOADER_SCRIPT_URL);
        updateSnapshot({ scriptLoaded: true });
        runLoaderInitOnce();
      },
      { once: true },
    );
    existingScript.addEventListener(
      'error',
      () => {
        clearLoadTimeout();
        recordEvent('script:error', WXO_LOADER_SCRIPT_URL);
        updateSnapshot({
          status: 'error',
          errorMessage: `Failed to load IBM chat loader script from ${WXO_LOADER_SCRIPT_URL}.`,
        });
      },
      { once: true },
    );
    return;
  }

  recordEvent('script:requested', WXO_LOADER_SCRIPT_URL);
  updateSnapshot({
    status: 'loading-script',
    errorMessage: null,
  });

  const script = document.createElement('script');
  script.src = WXO_LOADER_SCRIPT_URL;
  script.async = true;
  script.setAttribute(SCRIPT_DATA_ATTR, 'true');

  script.addEventListener(
    'load',
    () => {
      recordEvent('script:loaded', WXO_LOADER_SCRIPT_URL);
      updateSnapshot({ scriptLoaded: true });
      runLoaderInitOnce();
    },
    { once: true },
  );

  script.addEventListener(
    'error',
    () => {
      clearLoadTimeout();
      recordEvent('script:error', `Network or CORS failure loading ${WXO_LOADER_SCRIPT_URL}`);
      updateSnapshot({
        status: 'error',
        errorMessage: `Failed to load ${WXO_LOADER_SCRIPT_URL}. Check internet access, firewall/ad-blocker rules, or IBM service availability.`,
      });
    },
    { once: true },
  );

  document.head.appendChild(script);
}

export function getWxoSnapshot(): WxoChatSnapshot {
  return snapshot;
}

export function getWxoInstance(): WxOChatInstance | null {
  return capturedInstance;
}

export function subscribeWxoSnapshot(listener: Listener): () => void {
  listeners.add(listener);
  listener(snapshot);
  return () => {
    listeners.delete(listener);
  };
}

export function subscribeWxoReplies(listener: ReplyListener): () => void {
  replyListeners.add(listener);
  return () => {
    replyListeners.delete(listener);
  };
}

export function ensureWxoChatInitialized(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  if (initAttemptStarted || window.__wxoEduSimplifyState?.initCalled) {
    return;
  }

  const mountNode = document.getElementById(WXO_PUBLIC_CONFIG.rootElementID);
  if (!mountNode) {
    recordEvent(
      'mount:missing',
      `Element #${WXO_PUBLIC_CONFIG.rootElementID} was not found in index.html`,
    );
    updateSnapshot({
      status: 'error',
      errorMessage: `Required mount element #${WXO_PUBLIC_CONFIG.rootElementID} is missing from the document.`,
    });
    return;
  }

  if (!mountNode.getAttribute('data-panel-mode')) {
    mountNode.setAttribute('data-panel-mode', 'closed');
  }

  const initialTheme = loadPreferences().theme;
  initAttemptStarted = true;
  refreshTimestamps = [];
  recordEvent('auth:token-requested', WXO_TOKEN_ENDPOINT);
  updateSnapshot({
    status: 'fetching-token',
    initialWidgetTheme: initialTheme,
    errorMessage: null,
  });

  void fetchWxoAuthToken()
    .then(({ token, expiresAt }) => {
      window.wxOConfiguration = buildBaseWxOConfiguration(handleChatOnLoad, {
        token,
        mountElement: mountNode,
        theme: initialTheme,
      });
      scheduleProactiveRefresh(expiresAt);
      recordEvent(
        'auth:token-received',
        `RS256 JWT attached to wxOConfiguration.token (expires ${formatExpiry(expiresAt)})`,
      );
      updateSnapshot({
        authTokenAttached: true,
        authTokenExpiresAt: expiresAt,
      });
      injectLoaderScript();
    })
    .catch((err: unknown) => {
      const message = err instanceof Error ? err.message : String(err);
      recordEvent('auth:token-error', message);
      updateSnapshot({
        status: 'error',
        authTokenAttached: false,
        authTokenExpiresAt: null,
        errorMessage: `Could not fetch signed JWT from local backend. Start it with "npm run token-server" and ensure secrets/private.pem exists. Details: ${message}`,
      });
    });
}

export function retryWxoScriptLoad(): void {
  if (window.__wxoEduSimplifyState?.initCalled) {
    window.location.reload();
    return;
  }

  const failedScript = document.querySelector<HTMLScriptElement>(
    `script[${SCRIPT_DATA_ATTR}="true"]`,
  );
  failedScript?.remove();
  clearLoadTimeout();
  clearProactiveRefresh();
  clearStreamSettle();
  initAttemptStarted = false;
  refreshTimestamps = [];
  recordEvent('loader:retry', 'Retrying token fetch and IBM loader injection');
  ensureWxoChatInitialized();
}

export interface WxoActionResult {
  ok: boolean;
  error?: string;
}

export function tryOpenWxoChat(): boolean {
  const instance = capturedInstance;
  if (!instance) return false;

  try {
    if (typeof instance.changeView === 'function') {
      instance.changeView({ launcher: false, mainWindow: true });
      return true;
    }
    if (typeof instance.openWindow === 'function') {
      instance.openWindow();
      return true;
    }
  } catch {
    try {
      instance.changeView?.('mainWindow');
      return true;
    } catch {
      // Non-fatal
    }
  }
  return false;
}

export function clearWxoReplyTimeoutFlag(): void {
  clearReplyTimeout();
  clearStreamSettle();
  if (snapshot.replyTimedOut || snapshot.awaitingReply) {
    updateSnapshot({ replyTimedOut: false, awaitingReply: false, awaitingSince: null });
  }
}

export async function sendWxoPrompt(
  prompt: string,
  meta?: Omit<PendingPromptMeta, 'prompt' | 'sentAt'>,
  options?: { autoOpenNative?: boolean },
): Promise<WxoActionResult> {
  const cleanPrompt = prompt.trim();
  if (!cleanPrompt) {
    return { ok: false, error: 'Prompt is empty.' };
  }

  const instance = capturedInstance;
  if (!instance || typeof instance.send !== 'function') {
    return {
      ok: false,
      error:
        'Live IBM chat instance is not ready yet. Wait for the connection badge to show "IBM Live" or use Copy Prompt.',
    };
  }

  if (meta) {
    if (meta.kind !== 'pdf' && snapshot.pdfIntent !== null) {
      clearPdfIntentTimer();
      recordEvent('intent:cleared-app-send', 'Cleared PDF intent due to unrelated app send');
    }
    tracker.queueAppMeta({
      ...meta,
      prompt: cleanPrompt,
      sentAt: Date.now(),
    });
  }

  if (options?.autoOpenNative !== false) {
    tryOpenWxoChat();
  }

  try {
    await Promise.resolve(instance.send(cleanPrompt));
    recordEvent('prompt:dispatched', `Dispatched ${cleanPrompt.length} chars via instance.send()`);
    updateSnapshot({
      awaitingReply: true,
      awaitingSince: Date.now(),
      replyTimedOut: false,
      pdfIntent: tracker.getActivePdfIntent()
        ? {
            topic: tracker.getActivePdfIntent()!.topic,
            expiresAt: tracker.getActivePdfIntent()!.expiresAt,
          }
        : null,
    });
    startReplyTimeout();
    return { ok: true };
  } catch (err) {
    clearReplyTimeout();
    const message = err instanceof Error ? err.message : String(err);
    recordEvent('prompt:send-error', message);
    updateSnapshot({
      awaitingReply: false,
      awaitingSince: null,
    });
    return { ok: false, error: message };
  }
}

export async function restartWxoConversation(): Promise<WxoActionResult> {
  const instance = capturedInstance;
  if (!instance || typeof instance.restartConversation !== 'function') {
    return {
      ok: false,
      error: 'Live IBM chat instance is not ready to restart yet.',
    };
  }

  try {
    clearReplyTimeout();
    clearStreamSettle();
    clearPdfIntentTimer();
    tracker.resetPending();
    await Promise.resolve(instance.restartConversation());
    recordEvent('conversation:restarted', 'Called instance.restartConversation()');
    updateSnapshot({
      awaitingReply: false,
      awaitingSince: null,
      replyTimedOut: false,
      pdfIntent: null,
    });
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    recordEvent('conversation:restart-error', message);
    updateSnapshot({});
    return { ok: false, error: message };
  }
}

export function findAccessibleWxoFileInput(): HTMLInputElement | null {
  const mountNode = document.getElementById(WXO_PUBLIC_CONFIG.rootElementID);
  if (!mountNode) return null;

  const search = (root: ParentNode): HTMLInputElement | null => {
    const direct = root.querySelector<HTMLInputElement>('input[type="file"]');
    if (direct && !direct.disabled) return direct;

    const elements = root.querySelectorAll('*');
    for (const el of elements) {
      if (el.shadowRoot) {
        const nested = search(el.shadowRoot);
        if (nested) return nested;
      }
    }
    return null;
  };

  return search(mountNode);
}
