export type Level = 'Everyday' | 'Casual' | 'Expressive';

export interface Speaker {
  id: 'A' | 'B';
  name: string;
  role: string;
  voiceGender: 'female' | 'male';
}

export interface DialogueLine {
  speaker: 'A' | 'B';
  en: string;
  id: string;
  note?: string;
  chunks?: string[];
}

export interface KeyChunk {
  phrase: string;
  meaningId: string;
  textbookAlt?: string;
  tip?: string;
}

export interface Conversation {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  level: Level;
  setting: string;
  durationMin: number;
  speakers: [Speaker, Speaker];
  lines: DialogueLine[];
  keyChunks: KeyChunk[];
  culturalNote: string;
}

export interface StorySegment {
  en: string;
  id: string;
  highlight?: string[];
}

export interface StoryGlossaryItem {
  term: string;
  meaningId: string;
  exampleEn: string;
  type: 'chunk' | 'phrasal-verb' | 'idiom' | 'vocab' | 'slang';
}

export interface Story {
  id: string;
  title: string;
  subtitle: string;
  genre: string;
  level: Level;
  readTimeMin: number;
  summary: string;
  segments: StorySegment[];
  glossary: StoryGlossaryItem[];
  retellPrompts: string[];
}

export type PhraseType =
  | 'chunk'
  | 'phrasal-verb'
  | 'idiom'
  | 'slang'
  | 'vocab'
  | 'connector';

export interface PhraseItem {
  id: string;
  en: string;
  idText: string;
  category: string;
  type: PhraseType;
  register: Level;
  textbookAlt?: string;
  exampleEn: string;
  exampleId: string;
  spokenTip?: string;
}

export interface TextbookVsNative {
  textbook: string;
  native: string;
  meaningId: string;
  why: string;
}

export interface GrammarPattern {
  formula: string;
  explanationId: string;
  examples: { en: string; id: string }[];
}

export interface IndoglishFix {
  indoglish: string;
  natural: string;
  explanationId: string;
}

export interface GrammarLesson {
  id: string;
  title: string;
  category: string;
  tagline: string;
  whyItMatters: string;
  textbookVsNative: TextbookVsNative[];
  patterns: GrammarPattern[];
  indoglishFixes?: IndoglishFix[];
  quickTry: { promptId: string; answerEn: string }[];
}

export interface SpeakingPrompt {
  id: string;
  title: string;
  category: string;
  level: Level;
  promptEn: string;
  promptId: string;
  suggestedChunks: { en: string; id: string }[];
  followUps: string[];
  sampleOpenerEn: string;
  sampleOpenerId: string;
}

export interface SrsCard {
  id: string;
  en: string;
  idText: string;
  contextEn?: string;
  contextId?: string;
  note?: string;
  source: 'phrase' | 'conversation' | 'story' | 'custom';
  createdAt: number;
  // SM-2 state
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  dueAt: number;
}

export type AppTheme = 'arcade' | 'midnight' | 'sunset' | 'ocean';
export type TtsEngine = 'neural' | 'browser';

export interface UserProgress {
  completedConversations: string[];
  completedQuickExchanges: string[];
  completedStories: string[];
  completedGrammar: string[];
  completedPrompts: string[];
  masteredPhrases: string[];
  shadowingSessions: number;
  streakDays: number;
  lastActiveDate: string; // YYYY-MM-DD
  dailyXp: number;
  dailyXpDate: string;
  dailyXpGoal: number;
  totalXp: number;
  srsCards: SrsCard[];
  customPhrases: PhraseItem[];
  preferences: {
    theme: AppTheme;
    soundEffects: boolean;
    speechRate: number;
    shadowPauseMultiplier: number;
    ttsEngine: TtsEngine;
    neuralVoiceA: string;
    neuralVoiceB: string;
    voiceNameA: string;
    voiceNameB: string;
    defaultDisplayMode: 'both' | 'blur-id' | 'hide-en';
  };
}

export interface QuickExchangeTurn {
  speaker: 'A' | 'B';
  en: string;
  id: string;
}

export interface QuickExchange {
  id: string;
  category: string;
  situation: string;
  level: Level;
  turns: QuickExchangeTurn[];
  keyPhrase: string;
  keyMeaningId: string;
}

export interface DataManifest {
  conversationPacks: { file: string; category: string; count: number }[];
  quickPacks?: { file: string; category: string; count: number }[];
  storyPacks: { file: string; genreGroup: string; count: number }[];
  phrasePacks: { file: string; category: string; count: number }[];
  grammarFile: string;
  promptsFile: string;
}
