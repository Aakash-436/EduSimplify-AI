export type SectionId =
  | 'home'
  | 'tutor'
  | 'pdf'
  | 'quiz'
  | 'notes'
  | 'about'
  | 'settings';

export type LearningLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type LearningLanguage = 'English' | 'Tamil' | 'Tanglish';
export type ThemeMode = 'light' | 'dark';
export type ChatPanelMode = 'closed' | 'docked' | 'expanded';

export type NoteStyle =
  | 'Summary'
  | 'Bullet Points'
  | 'Key Definitions'
  | 'Exam Cheat Sheet'
  | '2-Mark Answer'
  | '5-Mark Answer'
  | '13-Mark Answer'
  | '16-Mark Answer';

export type ActivityKind = 'tutor' | 'pdf' | 'quiz' | 'notes' | 'general';
export type RoutingSource = 'app' | 'intent' | 'sdk-doc' | 'native' | 'manual';

export interface UserPreferences {
  level: LearningLevel;
  language: LearningLanguage;
  mcqCount: number;
  theme: ThemeMode;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  level: 'Beginner',
  language: 'English',
  mcqCount: 5,
  theme: 'light',
};

export interface ConversationEntry {
  id: string;
  messageId?: string;
  kind: ActivityKind;
  routingSource?: RoutingSource;
  sdkDocEvidence?: boolean;
  topic: string;
  prompt: string;
  reply: string;
  level: LearningLevel;
  language: LearningLanguage;
  noteStyle?: NoteStyle;
  mcqCount?: number;
  createdAt: number;
  updatedAt: number;
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  explanation: string;
}

export interface QuizData {
  title: string;
  questions: QuizQuestion[];
  source: 'json' | 'markdown';
  warnings: string[];
}

export interface QuizAttempt {
  id: string;
  topic: string;
  score: number;
  total: number;
  accuracy: number;
  level: LearningLevel;
  language: LearningLanguage;
  completedAt: number;
}

export interface SavedNote {
  id: string;
  title: string;
  topic: string;
  format: NoteStyle | 'Tutor Explanation' | 'PDF Summary';
  content: string;
  level: LearningLevel;
  language: LearningLanguage;
  createdAt: number;
  updatedAt: number;
}

export interface ActivityRecord {
  id: string;
  kind: ActivityKind;
  title: string;
  detail: string;
  timestamp: number;
}

export interface PendingPromptMeta {
  kind: ActivityKind;
  routingSource?: RoutingSource;
  sdkDocEvidence?: boolean;
  topic: string;
  prompt: string;
  level: LearningLevel;
  language: LearningLanguage;
  noteStyle?: NoteStyle;
  mcqCount?: number;
  sentAt: number;
}
