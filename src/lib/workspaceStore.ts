import type {
  ActivityRecord,
  ConversationEntry,
  QuizAttempt,
  SavedNote,
} from '../types/app';

const CONVERSATIONS_KEY = 'edusimplify_conversations_v1';
const NOTES_KEY = 'edusimplify_saved_notes_v1';
const QUIZZES_KEY = 'edusimplify_quiz_attempts_v1';
const ACTIVITY_KEY = 'edusimplify_activity_v1';

const MAX_CONVERSATIONS = 40;
const MAX_NOTES = 100;
const MAX_QUIZ_ATTEMPTS = 50;
const MAX_ACTIVITY = 40;

function readArray<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeArray<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota restrictions
  }
}

export function loadConversations(): ConversationEntry[] {
  return readArray<ConversationEntry>(CONVERSATIONS_KEY);
}

export function saveConversations(items: ConversationEntry[]): void {
  writeArray(CONVERSATIONS_KEY, items.slice(0, MAX_CONVERSATIONS));
}

export function loadSavedNotes(): SavedNote[] {
  return readArray<SavedNote>(NOTES_KEY);
}

export function saveSavedNotes(items: SavedNote[]): void {
  writeArray(NOTES_KEY, items.slice(0, MAX_NOTES));
}

export function loadQuizAttempts(): QuizAttempt[] {
  return readArray<QuizAttempt>(QUIZZES_KEY);
}

export function saveQuizAttempts(items: QuizAttempt[]): void {
  writeArray(QUIZZES_KEY, items.slice(0, MAX_QUIZ_ATTEMPTS));
}

export function loadActivityLog(): ActivityRecord[] {
  return readArray<ActivityRecord>(ACTIVITY_KEY);
}

export function saveActivityLog(items: ActivityRecord[]): void {
  writeArray(ACTIVITY_KEY, items.slice(0, MAX_ACTIVITY));
}
