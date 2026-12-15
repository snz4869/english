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
  if (totalXp >= 1500) return 'Effortless Speaker';
  if (totalXp >= 700) return 'Smooth Talker';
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
  const xpLeft = Math.max(0, (progress.dailyXpGoal || 100) - (progress.dailyXp || 0));

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact Studio Dashboard Header */}
      <section className="surface-card rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              Daily Spoken English Studio
            </h1>
            <p
              className="text-xs leading-relaxed line-clamp-2"
              style={{ color: 'var(--text-secondary)' }}
            >
              {totalConversations.toLocaleString()} dialogues, {stories.length} bilingual stories, and{' '}
              {phrases.length.toLocaleString()}+ everyday chunks ready for out-loud practice.
            </p>
          </div>

          {/* Inline Rank, Streak & Daily XP Progress */}
          <div
            className="rounded-lg p-3 border lg:w-80 shrink-0 space-y-2"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 min-w-0">
                <Trophy className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--amber)' }} />
                <span className="font-semibold truncate">{rank}</span>
                <span className="font-mono" style={{ color: 'var(--text-muted)' }}>
                  · {(progress.totalXp || 0).toLocaleString()} XP
                </span>
              </div>
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold shrink-0"
                style={{
                  backgroundColor: 'var(--bg-amber-soft)',
                  color: 'var(--amber)',
                }}
              >
                <Flame className="h-3 w-3" /> {progress.streakDays}d
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span style={{ color: 'var(--text-secondary)' }}>
                  {dailyXpPct >= 100 ? 'Daily goal reached' : `${xpLeft} XP to daily goal`}
                </span>
                <span className="font-mono font-semibold">
                  {progress.dailyXp || 0}/{progress.dailyXpGoal || 100}
                </span>
              </div>
              <div
                className="h-1.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--border-subtle)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(dailyXpPct > 0 ? 4 : 0, dailyXpPct)}%`,
                    backgroundColor: dailyXpPct >= 100 ? 'var(--accent)' : 'var(--amber-bright)',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Compact Action Row */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center gap-2">
            {todayConv && (
              <button
                type="button"
                onClick={() => onNavigate('conversations', todayConv.id, 'full')}
                className="btn-3d btn-3d-green py-2 px-3.5 text-xs rounded-lg"
              >
                <Headphones className="h-3.5 w-3.5" />
                Start Today&apos;s Shadowing
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('speaking', undefined, 'reflex')}
              className="btn-3d btn-3d-surface py-2 px-3.5 text-xs rounded-lg"
            >
              <Zap className="h-3.5 w-3.5" style={{ color: 'var(--amber-bright)' }} />
              Hands-Free Reflex
            </button>
            <button
              type="button"
              onClick={() => onNavigate('conversations', undefined, 'quick')}
              className="btn-3d btn-3d-surface py-2 px-3.5 text-xs rounded-lg"
            >
              <MessageCircle className="h-3.5 w-3.5" style={{ color: 'var(--sky)' }} />
              {quickExchanges.length.toLocaleString()} Quick Dialogues
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onNavigate('speaking', undefined, 'builder')}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <Puzzle className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              Chunk Builder
            </button>
            <button
              type="button"
              onClick={() => onNavigate('speaking', undefined, 'srs')}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: dueCount > 0 ? 'var(--bg-amber-soft)' : 'var(--bg-subtle)',
                color: dueCount > 0 ? 'var(--amber)' : 'var(--text-secondary)',
              }}
            >
              <Layers className="h-3.5 w-3.5" />
              {dueCount > 0 ? `${dueCount} Due` : 'SRS Deck'}
            </button>
          </div>
        </div>
      </section>

      {/* Compact Studio Modules Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div
          onClick={() => onNavigate('conversations', undefined, 'full')}
          className="surface-card surface-card-interactive rounded-xl p-3.5 flex items-center gap-3 cursor-pointer"
        >
          <div
            className="h-9 w-9 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--bg-sky-soft)', color: 'var(--sky)' }}
          >
            <MessageCircle className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold leading-tight tabular-nums">
              {totalConversations.toLocaleString()}
            </div>
            <div className="text-[11px] font-medium truncate" style={{ color: 'var(--text-muted)' }}>
              Conversations
            </div>
          </div>
        </div>

        <div
          onClick={() => onNavigate('stories')}
          className="surface-card surface-card-interactive rounded-xl p-3.5 flex items-center gap-3 cursor-pointer"
        >
          <div
            className="h-9 w-9 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--bg-violet-soft)', color: 'var(--violet)' }}
          >
            <BookOpen className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold leading-tight tabular-nums">
              {progress.completedStories.length}/{stories.length}
            </div>
            <div className="text-[11px] font-medium truncate" style={{ color: 'var(--text-muted)' }}>
              Short Stories
            </div>
          </div>
        </div>

        <div
          onClick={() => onNavigate('phrases')}
          className="surface-card surface-card-interactive rounded-xl p-3.5 flex items-center gap-3 cursor-pointer"
        >
          <div
            className="h-9 w-9 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent)' }}
          >
            <Layers className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold leading-tight tabular-nums">
              {progress.masteredPhrases.length}/{phrases.length}
            </div>
            <div className="text-[11px] font-medium truncate" style={{ color: 'var(--text-muted)' }}>
              Phrases
            </div>
          </div>
        </div>

        <div
          onClick={() => onNavigate('speaking', undefined, 'monologue')}
          className="surface-card surface-card-interactive rounded-xl p-3.5 flex items-center gap-3 cursor-pointer"
        >
          <div
            className="h-9 w-9 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--bg-amber-soft)', color: 'var(--amber)' }}
          >
            <Mic className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold leading-tight tabular-nums">
              {progress.shadowingSessions}
            </div>
            <div className="text-[11px] font-medium truncate" style={{ color: 'var(--text-muted)' }}>
              Shadowing Runs
            </div>
          </div>
        </div>
      </section>

      {/* Today's Plan (4-Step Daily Routine) */}
      <section className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-bold">Today&apos;s 15-Minute Plan</h2>
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            4 fresh steps · 80 XP total
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
          {todayConv && (
            <div
              onClick={() => onNavigate('conversations', todayConv.id, 'full')}
              className="surface-card surface-card-interactive rounded-xl p-3.5 sm:p-4 cursor-pointer group flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-semibold uppercase tracking-wide"
                    style={{ color: 'var(--sky)' }}
                  >
                    01 · Shadow Dialogue
                  </span>
                  <span
                    className="text-[11px] font-mono font-semibold"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    +25 XP
                  </span>
                </div>
                <h3 className="text-sm font-semibold truncate group-hover:underline">
                  {todayConv.title}
                </h3>
                <p
                  className="text-xs leading-relaxed line-clamp-2"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {todayConv.subtitle}
                </p>
              </div>
              <div
                className="flex items-center justify-between text-[11px] pt-2 border-t"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <span>
                  {todayConv.category} · {todayConv.lines.length} lines
                </span>
                <span
                  className="inline-flex items-center gap-1 font-semibold"
                  style={{ color: 'var(--accent)' }}
                >
                  Open Studio <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            </div>
          )}

          {todayStory && (
            <div
              onClick={() => onNavigate('stories', todayStory.id)}
              className="surface-card surface-card-interactive rounded-xl p-3.5 sm:p-4 cursor-pointer group flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-semibold uppercase tracking-wide"
                    style={{ color: 'var(--violet)' }}
                  >
                    02 · Read &amp; Retell
                  </span>
                  <span
                    className="text-[11px] font-mono font-semibold"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    +20 XP
                  </span>
                </div>
                <h3 className="font-story text-[15px] font-semibold truncate group-hover:underline">
                  {todayStory.title}
                </h3>
                <p
                  className="text-xs leading-relaxed line-clamp-2"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {todayStory.summary}
                </p>
              </div>
              <div
                className="flex items-center justify-between text-[11px] pt-2 border-t"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <span>
                  {todayStory.genre} · {todayStory.readTimeMin} min read
                </span>
                <span
                  className="inline-flex items-center gap-1 font-semibold"
                  style={{ color: 'var(--accent)' }}
                >
                  Read Story <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            </div>
          )}

          {todayGrammar && (
            <div
              onClick={() => onNavigate('grammar', todayGrammar.id)}
              className="surface-card surface-card-interactive rounded-xl p-3.5 sm:p-4 cursor-pointer group flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-semibold uppercase tracking-wide"
                    style={{ color: 'var(--amber)' }}
                  >
                    03 · Spoken Pattern
                  </span>
                  <span
                    className="text-[11px] font-mono font-semibold"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    +15 XP
                  </span>
                </div>
                <h3 className="text-sm font-semibold truncate group-hover:underline">
                  {todayGrammar.title}
                </h3>
                <p
                  className="text-xs leading-relaxed line-clamp-2"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {todayGrammar.tagline}
                </p>
              </div>
              <div
                className="flex items-center justify-between text-[11px] pt-2 border-t"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <span>{todayGrammar.category}</span>
                <span
                  className="inline-flex items-center gap-1 font-semibold"
                  style={{ color: 'var(--accent)' }}
                >
                  Learn Pattern <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            </div>
          )}

          {todayPrompt && (
            <div
              onClick={() => onNavigate('speaking', todayPrompt.id, 'monologue')}
              className="surface-card surface-card-interactive rounded-xl p-3.5 sm:p-4 cursor-pointer group flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-semibold uppercase tracking-wide"
                    style={{ color: 'var(--accent)' }}
                  >
                    04 · 60s Monologue
                  </span>
                  <span
                    className="text-[11px] font-mono font-semibold"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    +20 XP
                  </span>
                </div>
                <h3 className="text-sm font-semibold truncate group-hover:underline">
                  {todayPrompt.title}
                </h3>
                <p
                  className="text-xs leading-relaxed line-clamp-2"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  &ldquo;{todayPrompt.promptEn}&rdquo;
                </p>
              </div>
              <div
                className="flex items-center justify-between text-[11px] pt-2 border-t"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <span>{todayPrompt.suggestedChunks.length} target chunks</span>
                <span
                  className="inline-flex items-center gap-1 font-semibold"
                  style={{ color: 'var(--accent)' }}
                >
                  Start Talking <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Today's 6 Phrases */}
      {todayPhrases.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold">Today&apos;s 6 Native Phrases</h2>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Listen, repeat out loud twice, and save favorites to your SRS deck.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('phrases')}
              className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:underline shrink-0"
              style={{ color: 'var(--accent)' }}
            >
              All {phrases.length.toLocaleString()}+ <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {todayPhrases.map((p) => {
              const saved = isCardInDeck(`phrase:${p.id}`);
              return (
                <div
                  key={p.id}
                  className="surface-card rounded-xl p-3 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[15px] font-semibold leading-snug">{p.en}</div>
                      <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                        {p.idText}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void speakText(p.en, { rate: progress.preferences.speechRate })
                      }
                      className="h-7 w-7 rounded-lg shrink-0 flex items-center justify-center cursor-pointer transition-colors"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        color: 'var(--accent)',
                      }}
                      title="Listen"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p
                    className="text-xs leading-relaxed line-clamp-1"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    &ldquo;{p.exampleEn}&rdquo;
                  </p>

                  <div
                    className="flex items-center justify-between pt-2 border-t"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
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
                          <CheckCircle2 className="h-3 w-3" /> In Deck
                        </>
                      ) : (
                        <>
                          <Plus className="h-3 w-3" /> +Deck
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
