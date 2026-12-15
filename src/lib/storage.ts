import type { AppTheme, UserProgress } from '../types/content';
import { getTodayKey } from './dataLoader';

const STORAGE_KEY = 'speakflow_progress_v1';

const VALID_THEMES: AppTheme[] = ['arcade', 'midnight', 'sunset', 'ocean'];

function normalizeTheme(raw: unknown): AppTheme {
  if (raw === 'dark') return 'midnight';
  if (raw === 'light') return 'arcade';
  if (typeof raw === 'string' && VALID_THEMES.includes(raw as AppTheme)) {
    return raw as AppTheme;
  }
  return 'arcade';
}

export function getDefaultProgress(): UserProgress {
  const today = getTodayKey();
  return {
    completedConversations: [],
    completedQuickExchanges: [],
    completedStories: [],
    completedGrammar: [],
    completedPrompts: [],
    masteredPhrases: [],
    shadowingSessions: 0,
    streakDays: 1,
    lastActiveDate: today,
    dailyXp: 0,
    dailyXpDate: today,
    dailyXpGoal: 100,
    totalXp: 0,
    srsCards: [],
    customPhrases: [],
    preferences: {
      theme: 'arcade',
      soundEffects: true,
      speechRate: 0.96,
      shadowPauseMultiplier: 1.15,
      ttsEngine: 'neural',
      neuralVoiceA: 'en-US-AriaNeural',
      neuralVoiceB: 'en-US-GuyNeural',
      voiceNameA: '',
      voiceNameB: '',
      defaultDisplayMode: 'both',
    },
  };
}

function diffDays(dateA: string, dateB: string): number {
  const a = new Date(`${dateA}T00:00:00`).getTime();
  const b = new Date(`${dateB}T00:00:00`).getTime();
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

export function loadProgress(): UserProgress {
  if (typeof window === 'undefined') return getDefaultProgress();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    const defaults = getDefaultProgress();
    const merged: UserProgress = {
      ...defaults,
      ...parsed,
      completedQuickExchanges: parsed.completedQuickExchanges ?? [],
      preferences: {
        ...defaults.preferences,
        ...(parsed.preferences ?? {}),
        theme: normalizeTheme(parsed.preferences?.theme),
        ttsEngine:
          parsed.preferences?.ttsEngine === 'browser' ? 'browser' : 'neural',
        neuralVoiceB:
          parsed.preferences?.neuralVoiceB === 'en-US-AndrewMultilingualNeural' ||
          parsed.preferences?.neuralVoiceB === 'en-US-BrianMultilingualNeural'
            ? 'en-US-GuyNeural'
            : parsed.preferences?.neuralVoiceB || defaults.preferences.neuralVoiceB,
      },
    };

    const today = getTodayKey();
    if (merged.dailyXpDate !== today) {
      merged.dailyXp = 0;
      merged.dailyXpDate = today;
    }

    if (merged.lastActiveDate !== today) {
      const gap = diffDays(merged.lastActiveDate, today);
      if (gap === 1) {
        merged.streakDays = (merged.streakDays || 0) + 1;
      } else if (gap > 1) {
        merged.streakDays = 1;
      }
      merged.lastActiveDate = today;
    }

    return merged;
  } catch {
    return getDefaultProgress();
  }
}

export function saveProgress(progress: UserProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // storage quota exceeded or disabled
  }
}

export function exportProgressFile(progress: UserProgress): void {
  const blob = new Blob([JSON.stringify(progress, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `speakflow-backup-${getTodayKey()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
