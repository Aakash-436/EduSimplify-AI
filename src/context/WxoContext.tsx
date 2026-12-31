import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { WXO_PUBLIC_CONFIG } from '../config/wxo';
import {
  armWxoPdfIntent,
  cancelWxoPdfIntent,
  clearWxoReplyTimeoutFlag,
  ensureWxoChatInitialized,
  getWxoSnapshot,
  restartWxoConversation,
  retryWxoScriptLoad,
  sendWxoPrompt,
  subscribeWxoSnapshot,
  tryOpenWxoChat,
  type WxoChatSnapshot,
} from '../lib/wxoChat';
import type {
  ChatPanelMode,
  LearningLanguage,
  LearningLevel,
  PendingPromptMeta,
} from '../types/app';

export type ToastTone = 'success' | 'info' | 'warning' | 'error';
export type QuizShieldReason = 'generating' | 'active' | null;

export interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
}

interface WxoContextValue {
  snapshot: WxoChatSnapshot;
  isReady: boolean;
  panelMode: ChatPanelMode;
  setPanelMode: (mode: ChatPanelMode) => void;
  quizShieldActive: boolean;
  quizShieldReason: QuizShieldReason;
  quizShieldNoticeOpen: boolean;
  setQuizShield: (active: boolean, reason?: QuizShieldReason) => void;
  dismissQuizShieldNotice: () => void;
  registerQuizAbandonHandler: (handler: (() => void) | null) => void;
  abandonQuizAndOpenChat: () => void;
  toasts: ToastItem[];
  dismissToast: (id: number) => void;
  pushToast: (tone: ToastTone, title: string, description?: string) => void;
  sendPrompt: (
    prompt: string,
    label?: string,
    meta?: Omit<PendingPromptMeta, 'prompt' | 'sentAt'>,
    autoOpenPanel?: boolean,
  ) => Promise<boolean>;
  copyPrompt: (prompt: string, label?: string) => Promise<boolean>;
  restartChat: () => Promise<boolean>;
  openChat: () => void;
  openPdfChat: (topic: string, level: LearningLevel, language: LearningLanguage) => boolean;
  armPdfIntent: (topic: string, level: LearningLevel, language: LearningLanguage) => boolean;
  cancelPdfIntent: (reason?: string) => void;
  expandChat: () => void;
  closeChat: () => void;
  retryLoader: () => void;
  clearReplyTimeout: () => void;
}

const WxoContext = createContext<WxoContextValue | null>(null);

export function WxoProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<WxoChatSnapshot>(() => getWxoSnapshot());
  const [panelMode, setPanelModeRaw] = useState<ChatPanelMode>('closed');
  const [quizShieldActive, setQuizShieldActive] = useState(false);
  const [quizShieldReason, setQuizShieldReason] = useState<QuizShieldReason>(null);
  const [quizShieldNoticeOpen, setQuizShieldNoticeOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const nextToastId = useRef(1);
  const shieldActiveRef = useRef(false);
  const abandonHandlerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    shieldActiveRef.current = quizShieldActive;
  }, [quizShieldActive]);

  useEffect(() => {
    const unsubscribe = subscribeWxoSnapshot(setSnapshot);
    ensureWxoChatInitialized();
    return unsubscribe;
  }, []);

  // Sync persistent #wxo-root dock geometry outside React #root
  useEffect(() => {
    const mountNode = document.getElementById(WXO_PUBLIC_CONFIG.rootElementID);
    if (mountNode) {
      mountNode.setAttribute('data-panel-mode', panelMode);
    }
    if (panelMode !== 'closed') {
      tryOpenWxoChat();
    }
  }, [panelMode]);

  useEffect(() => {
    if (panelMode === 'closed' && !quizShieldNoticeOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (quizShieldNoticeOpen) {
          setQuizShieldNoticeOpen(false);
          return;
        }
        setPanelModeRaw((prev) => (prev === 'expanded' ? 'docked' : 'closed'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [panelMode, quizShieldNoticeOpen]);

  const setQuizShield = useCallback((active: boolean, reason: QuizShieldReason = null) => {
    shieldActiveRef.current = active;
    setQuizShieldActive(active);
    setQuizShieldReason(active ? reason : null);
    if (active) {
      setPanelModeRaw('closed');
    } else {
      setQuizShieldNoticeOpen(false);
    }
  }, []);

  const dismissQuizShieldNotice = useCallback(() => {
    setQuizShieldNoticeOpen(false);
  }, []);

  const registerQuizAbandonHandler = useCallback((handler: (() => void) | null) => {
    abandonHandlerRef.current = handler;
  }, []);

  const abandonQuizAndOpenChat = useCallback(() => {
    const handler = abandonHandlerRef.current;
    shieldActiveRef.current = false;
    setQuizShieldActive(false);
    setQuizShieldReason(null);
    setQuizShieldNoticeOpen(false);
    handler?.();
    setPanelModeRaw('docked');
    tryOpenWxoChat();
  }, []);

  const setPanelMode = useCallback((mode: ChatPanelMode) => {
    if (mode !== 'closed' && shieldActiveRef.current) {
      setQuizShieldNoticeOpen(true);
      return;
    }
    setPanelModeRaw(mode);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (tone: ToastTone, title: string, description?: string) => {
      const id = nextToastId.current++;
      setToasts((prev) => [...prev.slice(-3), { id, tone, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
    },
    [],
  );

  const openChat = useCallback(() => {
    if (shieldActiveRef.current) {
      setQuizShieldNoticeOpen(true);
      return;
    }
    setPanelModeRaw((prev) => (prev === 'expanded' ? 'expanded' : 'docked'));
    tryOpenWxoChat();
  }, []);

  const armPdfIntent = useCallback(
    (topic: string, level: LearningLevel, language: LearningLanguage) => {
      if (shieldActiveRef.current) {
        setQuizShieldNoticeOpen(true);
        return false;
      }
      armWxoPdfIntent(topic, level, language);
      return true;
    },
    [],
  );

  const cancelPdfIntent = useCallback((reason?: string) => {
    cancelWxoPdfIntent(reason);
  }, []);

  const openPdfChat = useCallback(
    (topic: string, level: LearningLevel, language: LearningLanguage) => {
      if (shieldActiveRef.current) {
        setQuizShieldNoticeOpen(true);
        return false;
      }
      armWxoPdfIntent(topic, level, language);
      setPanelModeRaw((prev) => (prev === 'expanded' ? 'expanded' : 'docked'));
      tryOpenWxoChat();
      return true;
    },
    [],
  );

  const expandChat = useCallback(() => {
    if (shieldActiveRef.current) {
      setQuizShieldNoticeOpen(true);
      return;
    }
    setPanelModeRaw('expanded');
    tryOpenWxoChat();
  }, []);

  const closeChat = useCallback(() => {
    setPanelModeRaw('closed');
  }, []);

  const sendPrompt = useCallback(
    async (
      prompt: string,
      label = 'Prompt',
      meta?: Omit<PendingPromptMeta, 'prompt' | 'sentAt'>,
      autoOpenPanel = true,
    ) => {
      if (autoOpenPanel && !shieldActiveRef.current) {
        setPanelModeRaw((prev) => (prev === 'expanded' ? 'expanded' : 'docked'));
      }
      const result = await sendWxoPrompt(prompt, meta, {
        autoOpenNative: autoOpenPanel && !shieldActiveRef.current,
      });
      if (result.ok) {
        pushToast(
          'success',
          `${label} sent to live IBM agent`,
          autoOpenPanel
            ? 'Waiting for the real IBM watsonx Orchestrate response.'
            : 'Chat minimized so quiz answers remain hidden until submission.',
        );
        return true;
      }
      pushToast(
        'error',
        'Could not send to IBM chat',
        result.error || 'Use Copy Prompt to paste it manually into the chat window.',
      );
      return false;
    },
    [pushToast],
  );

  const copyPrompt = useCallback(
    async (prompt: string, label = 'Prompt') => {
      const clean = prompt.trim();
      if (!clean) return false;
      try {
        await navigator.clipboard.writeText(clean);
        pushToast(
          'info',
          `${label} copied`,
          'Paste it directly into the live IBM chat input anytime.',
        );
        return true;
      } catch {
        pushToast(
          'warning',
          'Clipboard unavailable',
          'Expand the prompt preview below and copy the text manually.',
        );
        return false;
      }
    },
    [pushToast],
  );

  const restartChat = useCallback(async () => {
    const result = await restartWxoConversation();
    if (result.ok) {
      pushToast(
        'success',
        'Conversation restarted',
        'Your live IBM watsonx Orchestrate thread has been reset.',
      );
      return true;
    }
    pushToast('error', 'Could not restart chat', result.error);
    return false;
  }, [pushToast]);

  const retryLoader = useCallback(() => {
    retryWxoScriptLoad();
  }, []);

  const clearReplyTimeout = useCallback(() => {
    clearWxoReplyTimeoutFlag();
  }, []);

  const isReady = snapshot.status === 'ready' && snapshot.onLoadFired;

  const value = useMemo<WxoContextValue>(
    () => ({
      snapshot,
      isReady,
      panelMode,
      setPanelMode,
      quizShieldActive,
      quizShieldReason,
      quizShieldNoticeOpen,
      setQuizShield,
      dismissQuizShieldNotice,
      registerQuizAbandonHandler,
      abandonQuizAndOpenChat,
      toasts,
      dismissToast,
      pushToast,
      sendPrompt,
      copyPrompt,
      restartChat,
      openChat,
      openPdfChat,
      armPdfIntent,
      cancelPdfIntent,
      expandChat,
      closeChat,
      retryLoader,
      clearReplyTimeout,
    }),
    [
      snapshot,
      isReady,
      panelMode,
      setPanelMode,
      quizShieldActive,
      quizShieldReason,
      quizShieldNoticeOpen,
      setQuizShield,
      dismissQuizShieldNotice,
      registerQuizAbandonHandler,
      abandonQuizAndOpenChat,
      toasts,
      dismissToast,
      pushToast,
      sendPrompt,
      copyPrompt,
      restartChat,
      openChat,
      openPdfChat,
      armPdfIntent,
      cancelPdfIntent,
      expandChat,
      closeChat,
      retryLoader,
      clearReplyTimeout,
    ],
  );

  return <WxoContext.Provider value={value}>{children}</WxoContext.Provider>;
}

export function useWxo(): WxoContextValue {
  const ctx = useContext(WxoContext);
  if (!ctx) {
    throw new Error('useWxo must be used within WxoProvider');
  }
  return ctx;
}
