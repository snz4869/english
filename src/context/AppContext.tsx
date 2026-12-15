import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getTodayKey } from '../lib/dataLoader';
import { playPop, playSuccessChime } from '../lib/sfx';
import {
  configureSpeechEngine,
  getEnglishVoices,
  type RankedVoice,
} from '../lib/speech';
import { applySrsReview, createSrsCard, type ReviewRating } from '../lib/srs';
import { loadProgress, saveProgress } from '../lib/storage';
import type { AppTheme, PhraseItem, SrsCard, UserProgress } from '../types/content';

interface AppContextValue {
  progress: UserProgress;
  voices: RankedVoice[];
  setTheme: (theme: AppTheme) => void;
  cycleTheme: () => void;
  updatePreferences: (patch: Partial<UserProgress['preferences']>) => void;
  addXp: (amount: number) => void;
  toggleConversationDone: (id: string) => void;
  toggleQuickExchangeDone: (id: string) => void;
  toggleStoryDone: (id: string) => void;
  toggleGrammarDone: (id: string) => void;
  togglePromptDone: (id: string) => void;
  togglePhraseMastered: (id: string) => void;
  incrementShadowing: () => void;
  addSrsCard: (
    card: Omit<SrsCard, 'createdAt' | 'intervalDays' | 'easeFactor' | 'repetitions' | 'dueAt'>
  ) => void;
  removeSrsCard: (id: string) => void;
  reviewSrsCard: (id: string, rating: ReviewRating) => void;
  isCardInDeck: (id: string) => boolean;
  addCustomPhrase: (phrase: Omit<PhraseItem, 'id'>) => void;
  deleteCustomPhrase: (id: string) => void;
  replaceProgress: (next: UserProgress) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const THEME_ORDER: AppTheme[] = ['arcade', 'midnight', 'sunset', 'ocean'];

function toggleInList(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

function withXp(prev: UserProgress, amount: number): UserProgress {
  const today = getTodayKey();
  const baseDaily = prev.dailyXpDate === today ? prev.dailyXp : 0;
  return {
    ...prev,
    dailyXp: baseDaily + amount,
    dailyXpDate: today,
    totalXp: (prev.totalXp || 0) + amount,
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [voices, setVoices] = useState<RankedVoice[]>([]);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', progress.preferences.theme);
  }, [progress.preferences.theme]);

  useEffect(() => {
    configureSpeechEngine({
      engine: progress.preferences.ttsEngine,
      neuralVoiceA: progress.preferences.neuralVoiceA,
      neuralVoiceB: progress.preferences.neuralVoiceB,
    });
  }, [
    progress.preferences.ttsEngine,
    progress.preferences.neuralVoiceA,
    progress.preferences.neuralVoiceB,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const refresh = () => setVoices(getEnglishVoices());
    refresh();
    window.speechSynthesis.addEventListener('voiceschanged', refresh);
    const timer = window.setTimeout(refresh, 400);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', refresh);
      window.clearTimeout(timer);
    };
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      progress,
      voices,
      setTheme: (theme) =>
        setProgress((prev) => ({
          ...prev,
          preferences: { ...prev.preferences, theme },
        })),
      cycleTheme: () =>
        setProgress((prev) => {
          const idx = THEME_ORDER.indexOf(prev.preferences.theme);
          const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
          return {
            ...prev,
            preferences: { ...prev.preferences, theme: next },
          };
        }),
      updatePreferences: (patch) =>
        setProgress((prev) => ({
          ...prev,
          preferences: { ...prev.preferences, ...patch },
        })),
      addXp: (amount) =>
        setProgress((prev) => {
          if (amount >= 10) playSuccessChime(prev.preferences.soundEffects);
          else playPop(prev.preferences.soundEffects);
          return withXp(prev, amount);
        }),
      toggleConversationDone: (id) =>
        setProgress((prev) => {
          const adding = !prev.completedConversations.includes(id);
          if (adding) playSuccessChime(prev.preferences.soundEffects);
          const next = {
            ...prev,
            completedConversations: toggleInList(prev.completedConversations, id),
          };
          return adding ? withXp(next, 25) : next;
        }),
      toggleQuickExchangeDone: (id) =>
        setProgress((prev) => {
          const adding = !prev.completedQuickExchanges.includes(id);
          if (adding) playPop(prev.preferences.soundEffects);
          const next = {
            ...prev,
            completedQuickExchanges: toggleInList(prev.completedQuickExchanges, id),
          };
          return adding ? withXp(next, 5) : next;
        }),
      toggleStoryDone: (id) =>
        setProgress((prev) => {
          const adding = !prev.completedStories.includes(id);
          if (adding) playSuccessChime(prev.preferences.soundEffects);
          const next = {
            ...prev,
            completedStories: toggleInList(prev.completedStories, id),
          };
          return adding ? withXp(next, 20) : next;
        }),
      toggleGrammarDone: (id) =>
        setProgress((prev) => {
          const adding = !prev.completedGrammar.includes(id);
          if (adding) playSuccessChime(prev.preferences.soundEffects);
          const next = {
            ...prev,
            completedGrammar: toggleInList(prev.completedGrammar, id),
          };
          return adding ? withXp(next, 15) : next;
        }),
      togglePromptDone: (id) =>
        setProgress((prev) => {
          const adding = !prev.completedPrompts.includes(id);
          if (adding) playSuccessChime(prev.preferences.soundEffects);
          const next = {
            ...prev,
            completedPrompts: toggleInList(prev.completedPrompts, id),
          };
          return adding ? withXp(next, 20) : next;
        }),
      togglePhraseMastered: (id) =>
        setProgress((prev) => {
          const adding = !prev.masteredPhrases.includes(id);
          if (adding) playPop(prev.preferences.soundEffects);
          const next = {
            ...prev,
            masteredPhrases: toggleInList(prev.masteredPhrases, id),
          };
          return adding ? withXp(next, 4) : next;
        }),
      incrementShadowing: () =>
        setProgress((prev) => {
          playSuccessChime(prev.preferences.soundEffects);
          return withXp(
            {
              ...prev,
              shadowingSessions: prev.shadowingSessions + 1,
            },
            25
          );
        }),
      addSrsCard: (input) =>
        setProgress((prev) => {
          if (prev.srsCards.some((c) => c.id === input.id)) return prev;
          playPop(prev.preferences.soundEffects);
          return {
            ...prev,
            srsCards: [createSrsCard(input), ...prev.srsCards],
          };
        }),
      removeSrsCard: (id) =>
        setProgress((prev) => ({
          ...prev,
          srsCards: prev.srsCards.filter((c) => c.id !== id),
        })),
      reviewSrsCard: (id, rating) =>
        setProgress((prev) => {
          if (rating !== 'again') playPop(prev.preferences.soundEffects);
          return withXp(
            {
              ...prev,
              srsCards: prev.srsCards.map((c) =>
                c.id === id ? applySrsReview(c, rating) : c
              ),
            },
            5
          );
        }),
      isCardInDeck: (id) => progress.srsCards.some((c) => c.id === id),
      addCustomPhrase: (phrase) =>
        setProgress((prev) => {
          playSuccessChime(prev.preferences.soundEffects);
          const item: PhraseItem = {
            ...phrase,
            id: `custom-${Date.now()}`,
          };
          return withXp(
            {
              ...prev,
              customPhrases: [item, ...prev.customPhrases],
            },
            5
          );
        }),
      deleteCustomPhrase: (id) =>
        setProgress((prev) => ({
          ...prev,
          customPhrases: prev.customPhrases.filter((p) => p.id !== id),
        })),
      replaceProgress: (next) => setProgress(next),
    }),
    [progress, voices]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
