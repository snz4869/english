import React from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Flame,
  Headphones,
  Layers,
  MessageCircle,
  Mic,
  Plus,
  Puzzle,
  Sparkles,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { pickDailyIndex, pickDailySlice } from '../lib/dataLoader';
import { speakText } from '../lib/speech';
import { getDueCards } from '../lib/srs';
import type {
  Conversation,
  GrammarLesson,
  PhraseItem,
  QuickExchange,
  SpeakingPrompt,
  Story,
} from '../types/content';
import type { SpeakingSubTab } from './SpeakingClubPage';

export type NavTab =
  | 'home'
  | 'conversations'
  | 'stories'
  | 'phrases'
  | 'grammar'
  | 'speaking';

interface HomePageProps {
  conversations: Conversation[];
  quickExchanges: QuickExchange[];
  stories: Story[];
  phrases: PhraseItem[];
  grammar: GrammarLesson[];
  prompts: SpeakingPrompt[];
  onNavigate: (
    tab: NavTab,
    itemId?: string,
    subTab?: 'full' | 'quick' | SpeakingSubTab
  ) => void;
}

function getSpeakerRank(totalXp: number): string {
  if (totalXp >= 3000) return 'Native Flow Legend';
  if (totalXp >= 1500) return 'Effortless Conversationalist';
  if (totalXp >= 700) return 'Smooth Everyday Speaker';
  if (totalXp >= 250) return 'Confident Chatter';
  return 'Warm-Up Speaker';
}

export const HomePage: React.FC<HomePageProps> = ({
  conversations,
  quickExchanges,
  stories,
  phrases,
  grammar,
  prompts,
  onNavigate,
}) => {
  const { progress, addSrsCard, isCardInDeck } = useApp();

  const todayConv = conversations[pickDailyIndex(conversations.length, 'conv')];
  const todayStory = stories[pickDailyIndex(stories.length, 'story')];
  const todayPrompt = prompts[pickDailyIndex(prompts.length, 'prompt')];
  const todayGrammar = grammar[pickDailyIndex(grammar.length, 'grammar')];
  const todayPhrases = pickDailySlice(phrases, 6, 'phrases');

  const dueCount = getDueCards(progress.srsCards).length;
  const totalConversations = conversations.length + quickExchanges.length;
  const dailyXpPct = Math.min(
    100,
    Math.round(((progress.dailyXp || 0) / Math.max(1, progress.dailyXpGoal || 100)) * 100)
  );
  const rank = getSpeakerRank(progress.totalXp || 0);

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section
        className="surface-card rounded-3xl p-6 sm:p-8 relative overflow-hidden"
        style={{
          background:
            progress.preferences.theme === 'dark'
              ? 'linear-gradient(135deg, #162725 0%, #1c1b19 60%, #261f14 100%)'
              : 'linear-gradient(135deg, #e9f6f3 0%, #ffffff 55%, #fef6e4 100%)',
        }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
          <div className="lg:col-span-2 space-y-4">
            <div
              className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--accent)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Real-World Spoken English — Built for Fluency, Not TOEFL
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Speak naturally, think in chunks, and master real-life English conversations.
            </h1>

            <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              <strong>{totalConversations.toLocaleString()}</strong> natural conversations ({conversations.length} full dialogues + {quickExchanges.length.toLocaleString()} quick exchanges),{' '}
              <strong>{stories.length}</strong> bilingual short stories,{' '}
              <strong>{phrases.length.toLocaleString()}+</strong> spoken chunks, and hands-free reflex drills — ready offline anytime.
            </p>

            <div className="flex flex-wrap gap-2.5 pt-1">
              {todayConv && (
                <button
                  type="button"
                  onClick={() => onNavigate('conversations', todayConv.id, 'full')}
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Headphones className="h-4 w-4" />
                  Shadow Today&apos;s Dialogue
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('speaking', undefined, 'reflex')}
                className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <Zap className="h-4 w-4" style={{ color: 'var(--amber)' }} />
                Hands-Free Reflex Drill
              </button>
              <button
                type="button"
                onClick={() => onNavigate('conversations', undefined, 'quick')}
                className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <MessageCircle className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                {quickExchanges.length.toLocaleString()} Quick Dialogues
              </button>
            </div>
          </div>

          {/* Daily XP & Rank Card (Duolingo-inspired motivation) */}
          <div
            className="rounded-2xl p-5 border space-y-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5" style={{ color: 'var(--amber)' }} />
                <div>
                  <div className="text-xs font-bold">{rank}</div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {(progress.totalXp || 0).toLocaleString()} Total XP
                  </div>
                </div>
              </div>
              <div
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold"
                style={{ backgroundColor: 'var(--bg-amber-soft)', color: 'var(--amber)' }}
              >
                <Flame className="h-3.5 w-3.5" /> {progress.streakDays}d
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Daily Speaking Goal</span>
                <span className="font-mono" style={{ color: 'var(--accent)' }}>
                  {progress.dailyXp || 0} / {progress.dailyXpGoal || 100} XP
                </span>
              </div>
              <div
                className="h-2.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${dailyXpPct}%`,
                    backgroundColor: dailyXpPct >= 100 ? '#059669' : 'var(--accent)',
                  }}
                />
              </div>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {dailyXpPct >= 100
                  ? 'Daily goal crushed! Keep flowing!'
                  : `${Math.max(0, (progress.dailyXpGoal || 100) - (progress.dailyXp || 0))} XP left to hit today's goal.`}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('speaking', undefined, 'builder')}
                className="rounded-xl p-2.5 text-left text-xs font-semibold cursor-pointer hover:opacity-85"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <Puzzle className="h-4 w-4 mb-1" style={{ color: 'var(--accent)' }} />
                Chunk Builder
              </button>
              <button
                type="button"
                onClick={() => onNavigate('speaking', undefined, 'srs')}
                className="rounded-xl p-2.5 text-left text-xs font-semibold cursor-pointer hover:opacity-85"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <Layers className="h-4 w-4 mb-1" style={{ color: 'var(--amber)' }} />
                {dueCount > 0 ? `${dueCount} Cards Due` : 'Flashcard Deck'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div
          onClick={() => onNavigate('conversations', undefined, 'full')}
          className="surface-card rounded-2xl p-4 flex items-center gap-3.5 cursor-pointer hover:-translate-y-0.5 transition-transform"
        >
          <div
            className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent)' }}
          >
            <MessageCircle className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold">{totalConversations.toLocaleString()}</div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Total Conversations
            </div>
          </div>
        </div>

        <div
          onClick={() => onNavigate('stories')}
          className="surface-card rounded-2xl p-4 flex items-center gap-3.5 cursor-pointer hover:-translate-y-0.5 transition-transform"
        >
          <div
            className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--bg-amber-soft)', color: 'var(--amber)' }}
          >
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold">
              {progress.completedStories.length}/{stories.length}
            </div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Short Stories Read
            </div>
          </div>
        </div>

        <div
          onClick={() => onNavigate('phrases')}
          className="surface-card rounded-2xl p-4 flex items-center gap-3.5 cursor-pointer hover:-translate-y-0.5 transition-transform"
        >
          <div
            className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent)' }}
          >
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold">
              {progress.masteredPhrases.length}/{phrases.length}
            </div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Chunks Mastered
            </div>
          </div>
        </div>

        <div
          onClick={() => onNavigate('speaking', undefined, 'monologue')}
          className="surface-card rounded-2xl p-4 flex items-center gap-3.5 cursor-pointer hover:-translate-y-0.5 transition-transform"
        >
          <div
            className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--bg-amber-soft)', color: 'var(--amber)' }}
          >
            <Mic className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold">{progress.shadowingSessions}</div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Shadowing Runs
            </div>
          </div>
        </div>
      </section>

      {/* Today's 15-Minute Speaking Routine */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold">Today&apos;s 15-Minute Routine</h2>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
            Auto-rotates fresh conversations, stories &amp; spoken patterns every single day.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {todayConv && (
            <div
              onClick={() => onNavigate('conversations', todayConv.id, 'full')}
              className="surface-card rounded-2xl p-5 hover:border-teal-600/50 transition-all cursor-pointer group flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span
                    className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent)' }}
                  >
                    1. Shadow a Conversation (~5m)
                  </span>
                  {progress.completedConversations.includes(todayConv.id) && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  )}
                </div>
                <h3 className="text-base font-bold group-hover:underline">{todayConv.title}</h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {todayConv.subtitle}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                <span>
                  {todayConv.category} • {todayConv.lines.length} lines
                </span>
                <span className="inline-flex items-center gap-1">
                  Open Studio <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          )}

          {todayStory && (
            <div
              onClick={() => onNavigate('stories', todayStory.id)}
              className="surface-card rounded-2xl p-5 hover:border-teal-600/50 transition-all cursor-pointer group flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span
                    className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--bg-amber-soft)', color: 'var(--amber)' }}
                  >
                    2. Read &amp; Retell a Story (~5m)
                  </span>
                  {progress.completedStories.includes(todayStory.id) && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  )}
                </div>
                <h3 className="text-base font-bold font-story text-lg group-hover:underline">
                  {todayStory.title}
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {todayStory.summary}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--amber)' }}>
                <span>
                  {todayStory.genre} • {todayStory.readTimeMin} min read
                </span>
                <span className="inline-flex items-center gap-1">
                  Read Story <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          )}

          {todayGrammar && (
            <div
              onClick={() => onNavigate('grammar', todayGrammar.id)}
              className="surface-card rounded-2xl p-5 hover:border-teal-600/50 transition-all cursor-pointer group flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <span
                  className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full inline-block"
                  style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
                >
                  3. Spoken Pattern &amp; Indoglish Fix (~3m)
                </span>
                <h3 className="text-base font-bold group-hover:underline">{todayGrammar.title}</h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {todayGrammar.tagline}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                <span>{todayGrammar.category}</span>
                <span className="inline-flex items-center gap-1">
                  Learn Pattern <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          )}

          {todayPrompt && (
            <div
              onClick={() => onNavigate('speaking', todayPrompt.id, 'monologue')}
              className="surface-card rounded-2xl p-5 hover:border-teal-600/50 transition-all cursor-pointer group flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <span
                  className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full inline-block"
                  style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent)' }}
                >
                  4. 60-Second Monologue (~2m)
                </span>
                <h3 className="text-base font-bold group-hover:underline">{todayPrompt.title}</h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  &ldquo;{todayPrompt.promptEn}&rdquo;
                </p>
              </div>
              <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                <span>{todayPrompt.suggestedChunks.length} target chunks included</span>
                <span className="inline-flex items-center gap-1">
                  Start Talking <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Today's 6 Natural Chunks */}
      {todayPhrases.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">Fresh Chunks to Use Today</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Click audio, repeat out loud twice, and save favorites to your SRS deck.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('phrases')}
              className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:underline"
              style={{ color: 'var(--accent)' }}
            >
              Browse all {phrases.length.toLocaleString()}+ <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {todayPhrases.map((p) => {
              const saved = isCardInDeck(`phrase:${p.id}`);
              return (
                <div key={p.id} className="surface-card rounded-2xl p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-sm leading-snug">{p.en}</span>
                      <button
                        type="button"
                        onClick={() =>
                          void speakText(p.en, { rate: progress.preferences.speechRate })
                        }
                        className="p-1.5 rounded-lg shrink-0 cursor-pointer hover:opacity-80"
                        style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent)' }}
                        title="Listen"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-xs font-medium" style={{ color: 'var(--amber)' }}>
                      {p.idText}
                    </p>
                    <p className="text-xs italic leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      &ldquo;{p.exampleEn}&rdquo;
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {p.category}
                    </span>
                    <button
                      type="button"
                      disabled={saved}
                      onClick={() =>
                        addSrsCard({
                          id: `phrase:${p.id}`,
                          en: p.en,
                          idText: p.idText,
                          contextEn: p.exampleEn,
                          contextId: p.exampleId,
                          note: p.spokenTip,
                          source: 'phrase',
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                      style={{ color: 'var(--accent)' }}
                    >
                      {saved ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> In Deck
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" /> Save to Deck
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
