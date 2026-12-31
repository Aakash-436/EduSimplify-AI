import { DEFAULT_PREFERENCES, type UserPreferences } from '../types/app';

const PREFS_KEY = 'edusimplify_preferences_v1';
const SIDEBAR_KEY = 'edusimplify_sidebar_collapsed_v1';

const VALID_LEVELS = new Set(['Beginner', 'Intermediate', 'Advanced']);
const VALID_LANGS = new Set(['English', 'Tamil', 'Tanglish']);

export function clampMcqCount(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PREFERENCES.mcqCount;
  return Math.max(1, Math.min(10, Math.round(value)));
}

export function loadPreferences(): UserPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) {
      const prefersDark =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      return {
        ...DEFAULT_PREFERENCES,
        theme: prefersDark ? 'dark' : 'light',
      };
    }
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      level: VALID_LEVELS.has(String(parsed.level))
        ? (parsed.level as UserPreferences['level'])
        : DEFAULT_PREFERENCES.level,
      language: VALID_LANGS.has(String(parsed.language))
        ? (parsed.language as UserPreferences['language'])
        : DEFAULT_PREFERENCES.language,
      mcqCount: clampMcqCount(Number(parsed.mcqCount)),
      theme:
        parsed.theme === 'dark' || parsed.theme === 'light'
          ? parsed.theme
          : DEFAULT_PREFERENCES.theme,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function loadSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveSidebarCollapsed(collapsed: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SIDEBAR_KEY, String(collapsed));
  } catch {
    // Ignore storage errors
  }
}
