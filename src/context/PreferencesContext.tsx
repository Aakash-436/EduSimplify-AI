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
  clampMcqCount,
  loadPreferences,
  savePreferences,
} from '../lib/storage';
import type {
  LearningLanguage,
  LearningLevel,
  ThemeMode,
  UserPreferences,
} from '../types/app';

interface PreferencesContextValue extends UserPreferences {
  setLevel: (level: LearningLevel) => void;
  setLanguage: (language: LearningLanguage) => void;
  setMcqCount: (count: number) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<UserPreferences>(() => loadPreferences());

  useEffect(() => {
    savePreferences(prefs);
  }, [prefs]);

  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [prefs.theme]);

  const setLevel = useCallback((level: LearningLevel) => {
    setPrefs((prev) => ({ ...prev, level }));
  }, []);

  const setLanguage = useCallback((language: LearningLanguage) => {
    setPrefs((prev) => ({ ...prev, language }));
  }, []);

  const setMcqCount = useCallback((mcqCount: number) => {
    setPrefs((prev) => ({ ...prev, mcqCount: clampMcqCount(mcqCount) }));
  }, []);

  const setTheme = useCallback((theme: ThemeMode) => {
    setPrefs((prev) => ({ ...prev, theme }));
  }, []);

  const toggleTheme = useCallback(() => {
    setPrefs((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      ...prefs,
      setLevel,
      setLanguage,
      setMcqCount,
      setTheme,
      toggleTheme,
    }),
    [prefs, setLevel, setLanguage, setMcqCount, setTheme, toggleTheme],
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider');
  }
  return ctx;
}
