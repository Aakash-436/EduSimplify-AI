import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  loadActivityLog,
  loadConversations,
  loadQuizAttempts,
  loadSavedNotes,
  saveActivityLog,
  saveConversations,
  saveQuizAttempts,
  saveSavedNotes,
} from '../lib/workspaceStore';
import { subscribeWxoReplies, type WxoReplyPayload } from '../lib/wxoChat';
import type {
  ActivityKind,
  ActivityRecord,
  ConversationEntry,
  NoteStyle,
  QuizAttempt,
  SavedNote,
} from '../types/app';

interface WorkspaceContextValue {
  conversations: ConversationEntry[];
  savedNotes: SavedNote[];
  quizAttempts: QuizAttempt[];
  activityLog: ActivityRecord[];
  latestQuizReply: ConversationEntry | null;
  latestNotesReply: ConversationEntry | null;
  latestPdfReply: ConversationEntry | null;
  selectedNoteId: string | null;
  setSelectedNoteId: (id: string | null) => void;
  recordActivity: (kind: ActivityKind, title: string, detail: string) => void;
  deleteConversation: (id: string) => void;
  promoteConversationToPdf: (id: string) => boolean;
  clearConversations: () => void;
  saveNote: (note: Omit<SavedNote, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => SavedNote;
  deleteNote: (id: string) => void;
  recordQuizAttempt: (attempt: Omit<QuizAttempt, 'id' | 'completedAt'>) => QuizAttempt;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [conversations, setConversations] = useState<ConversationEntry[]>(() =>
    loadConversations(),
  );
  const [savedNotes, setSavedNotes] = useState<SavedNote[]>(() => loadSavedNotes());
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>(() =>
    loadQuizAttempts(),
  );
  const [activityLog, setActivityLog] = useState<ActivityRecord[]>(() =>
    loadActivityLog(),
  );
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  useEffect(() => saveConversations(conversations), [conversations]);
  useEffect(() => saveSavedNotes(savedNotes), [savedNotes]);
  useEffect(() => saveQuizAttempts(quizAttempts), [quizAttempts]);
  useEffect(() => saveActivityLog(activityLog), [activityLog]);

  const recordActivity = useCallback(
    (kind: ActivityKind, title: string, detail: string) => {
      const entry: ActivityRecord = {
        id: makeId('act'),
        kind,
        title,
        detail,
        timestamp: Date.now(),
      };
      setActivityLog((prev) => [entry, ...prev.slice(0, 39)]);
    },
    [],
  );

  // Capture every REAL completed IBM agent reply into persistent history
  useEffect(() => {
    const handleReply = (payload: WxoReplyPayload) => {
      const meta = payload.pendingMeta;
      const now = payload.receivedAt;

      setConversations((prev) => {
        if (payload.isUpdate && payload.messageId) {
          const existingIdx = prev.findIndex((c) => c.messageId === payload.messageId);
          if (existingIdx !== -1) {
            const existing = prev[existingIdx];
            const copy = [...prev];
            copy[existingIdx] = {
              ...existing,
              kind: existing.kind === 'pdf' ? 'pdf' : (meta?.kind ?? existing.kind),
              routingSource:
                existing.routingSource === 'manual'
                  ? 'manual'
                  : (existing.routingSource ?? meta?.routingSource ?? 'native'),
              sdkDocEvidence: Boolean(existing.sdkDocEvidence || meta?.sdkDocEvidence),
              reply: payload.text,
              updatedAt: now,
            };
            return copy;
          }
        }

        const entry: ConversationEntry = {
          id: makeId('conv'),
          messageId: payload.messageId,
          kind: meta?.kind ?? 'general',
          routingSource: meta?.routingSource ?? 'native',
          sdkDocEvidence: Boolean(meta?.sdkDocEvidence),
          topic: meta?.topic || 'IBM Chat Session',
          prompt: meta?.prompt || '(Sent directly in IBM chat widget)',
          reply: payload.text,
          level: meta?.level ?? 'Beginner',
          language: meta?.language ?? 'English',
          noteStyle: meta?.noteStyle,
          mcqCount: meta?.mcqCount,
          createdAt: now,
          updatedAt: now,
        };

        return [entry, ...prev.slice(0, 39)];
      });

      if (!payload.isUpdate) {
        const labelMap: Record<ActivityKind, string> = {
          tutor: 'AI Tutor reply received',
          pdf: 'PDF simplification reply received',
          quiz: 'Practice quiz generated',
          notes: 'Revision notes generated',
          general: 'IBM chat reply received',
        };
        const kind = meta?.kind ?? 'general';
        recordActivity(kind, labelMap[kind], meta?.topic || 'Live IBM conversation');
      }
    };

    return subscribeWxoReplies(handleReply);
  }, [recordActivity]);

  const deleteConversation = useCallback((id: string) => {
    setConversations((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const promoteConversationToPdf = useCallback(
    (id: string): boolean => {
      const target = conversations.find((item) => item.id === id);
      if (!target) return false;
      const now = Date.now();
      setConversations((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                kind: 'pdf',
                routingSource: 'manual',
                sdkDocEvidence: Boolean(item.sdkDocEvidence),
                updatedAt: now,
              }
            : item,
        ),
      );
      recordActivity('pdf', 'Marked IBM reply as PDF result', target.topic);
      return true;
    },
    [conversations, recordActivity],
  );

  const clearConversations = useCallback(() => {
    setConversations([]);
  }, []);

  const saveNote = useCallback(
    (
      input: Omit<SavedNote, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
    ): SavedNote => {
      const now = Date.now();
      let saved!: SavedNote;

      setSavedNotes((prev) => {
        if (input.id) {
          const idx = prev.findIndex((n) => n.id === input.id);
          if (idx !== -1) {
            saved = {
              ...prev[idx],
              title: input.title,
              topic: input.topic,
              format: input.format,
              content: input.content,
              level: input.level,
              language: input.language,
              updatedAt: now,
            };
            const copy = [...prev];
            copy[idx] = saved;
            return copy;
          }
        }
        saved = {
          id: makeId('note'),
          title: input.title,
          topic: input.topic,
          format: input.format,
          content: input.content,
          level: input.level,
          language: input.language,
          createdAt: now,
          updatedAt: now,
        };
        return [saved, ...prev.slice(0, 99)];
      });

      recordActivity('notes', 'Saved revision note', input.title);
      return saved;
    },
    [recordActivity],
  );

  const deleteNote = useCallback((id: string) => {
    setSavedNotes((prev) => prev.filter((item) => item.id !== id));
    setSelectedNoteId((prev) => (prev === id ? null : prev));
  }, []);

  const recordQuizAttempt = useCallback(
    (attempt: Omit<QuizAttempt, 'id' | 'completedAt'>): QuizAttempt => {
      const full: QuizAttempt = {
        ...attempt,
        id: makeId('quiz'),
        completedAt: Date.now(),
      };
      setQuizAttempts((prev) => [full, ...prev.slice(0, 49)]);
      recordActivity(
        'quiz',
        `Completed quiz: ${attempt.score}/${attempt.total} (${attempt.accuracy}%)`,
        attempt.topic,
      );
      return full;
    },
    [recordActivity],
  );

  const latestQuizReply = useMemo(
    () => conversations.find((c) => c.kind === 'quiz') ?? null,
    [conversations],
  );
  const latestNotesReply = useMemo(
    () => conversations.find((c) => c.kind === 'notes') ?? null,
    [conversations],
  );
  const latestPdfReply = useMemo(
    () => conversations.find((c) => c.kind === 'pdf') ?? null,
    [conversations],
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      conversations,
      savedNotes,
      quizAttempts,
      activityLog,
      latestQuizReply,
      latestNotesReply,
      latestPdfReply,
      selectedNoteId,
      setSelectedNoteId,
      recordActivity,
      deleteConversation,
      promoteConversationToPdf,
      clearConversations,
      saveNote,
      deleteNote,
      recordQuizAttempt,
    }),
    [
      conversations,
      savedNotes,
      quizAttempts,
      activityLog,
      latestQuizReply,
      latestNotesReply,
      latestPdfReply,
      selectedNoteId,
      recordActivity,
      deleteConversation,
      promoteConversationToPdf,
      clearConversations,
      saveNote,
      deleteNote,
      recordQuizAttempt,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within WorkspaceProvider');
  }
  return ctx;
}

export type { NoteStyle };
