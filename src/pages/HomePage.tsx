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

  return (
    <div className="space-y-8">
      {/* Vibrant Interactive Hero Banner (Duolingo x Speak x Brilliant energy) */}
      <section
        className="rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-lg"
        style={{
          background: 'var(--hero-gradient)',
          borderBottom: '5px solid rgba(0, 0, 0, 0.18)',
        }}
      >
        {/* Decorative playful geometric shapes */}
        <div
          className="pointer-events-none absolute -top-12 -right-12 h-48 w-48 rounded-full opacity-20"
          style={{ backgroundColor: '#ffffff' }}
        />
        <div
          className="pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full opacity-10"
          style={{ backgroundColor: '#FFC800' }}
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
          <div className="lg:col-span-2 space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-extrabold bg-white/20 backdrop-blur-xs border border-white/30">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              Real-World Spoken English — Speak Naturally, Not Like a Textbook
            </div>

            <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
              Train your speaking reflex with real casual English every day.
            </h1>

            <p className="text-sm sm:text-base text-white/90 leading-relaxed max-w-2xl">
              <strong>{totalConversations.toLocaleString()}</strong> natural dialogues ({conversations.length} full + {quickExchanges.length.toLocaleString()} quick exchanges),{' '}
              <strong>{stories.length}</strong> bilingual short stories,{' '}
              <strong>{phrases.length.toLocaleString()}+</strong> everyday chunks, and hands-free reflex drills — ready to speak out loud!
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              {todayConv && (
                <button
                  type="button"
                  onClick={() => onNavigate('conversations', todayConv.id, 'full')}
                  className="btn-3d btn-3d-green px-5 py-3 text-sm"
                >
                  <Headphones className="h-4 w-4" />
                  Start Today&apos;s Shadowing
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('speaking', undefined, 'reflex')}
                className="btn-3d btn-3d-amber px-4 py-3 text-sm"
              >
                <Zap className="h-4 w-4 fill-current" />
                Hands-Free Reflex
              </button>
              <button
                type="button"
                onClick={() => onNavigate('conversations', undefined, 'quick')}
                className="btn-3d px-4 py-3 text-sm bg-white text-slate-900"
                style={{ borderBottomColor: '#cbd5e1' }}
              >
                <MessageCircle className="h-4 w-4 text-sky-500" />
                {quickExchanges.length.toLocaleString()} Quick Dialogues
              </button>
            </div>
          </div>

          {/* Gamified Daily Quest XP Card */}
          <div className="rounded-2xl p-5 bg-white/15 backdrop-blur-md border-2 border-white/25 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 rounded-xl bg-amber-400 text-amber-950 flex items-center justify-center shadow-xs">
                  <Trophy className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-black">{rank}</div>
                  <div className="text-xs text-white/80 font-semibold">
                    {(progress.totalXp || 0).toLocaleString()} Total XP
                  </div>
                </div>
              </div>
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-amber-400 text-amber-950">
                <Flame className="h-3.5 w-3.5 fill-current" /> {progress.streakDays}d
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Daily XP Quest</span>
                <span className="font-mono">
                  {progress.dailyXp || 0} / {progress.dailyXpGoal || 100} XP
                </span>
              </div>
              <div className="h-3.5 w-full rounded-full overflow-hidden bg-black/25 p-0.5">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(6, dailyXpPct)}%`,
                    background:
                      dailyXpPct >= 100
                        ? 'linear-gradient(90deg, #58CC02, #89E219)'
                        : 'linear-gradient(90deg, #FFC800, #FF9600)',
                  }}
                />
              </div>
              <p className="text-[11px] text-white/85 font-medium">
                {dailyXpPct >= 100
                  ? 'Quest complete! You crushed your speaking goal today!'
                  : `${Math.max(0, (progress.dailyXpGoal || 100) - (progress.dailyXp || 0))} XP left to complete today's quest.`}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onNavigate('speaking', undefined, 'builder')}
                className="rounded-xl p-2.5 text-left text-xs font-extrabold bg-white/15 hover:bg-white/25 transition-colors cursor-pointer border border-white/20"
              >
                <Puzzle className="h-4 w-4 mb-1 text-lime-300" />
                Chunk Builder
              </button>
              <button
                type="button"
                onClick={() => onNavigate('speaking', undefined, 'srs')}
                className="rounded-xl p-2.5 text-left text-xs font-extrabold bg-white/15 hover:bg-white/25 transition-colors cursor-pointer border border-white/20"
              >
                <Layers className="h-4 w-4 mb-1 text-amber-300" />
                {dueCount > 0 ? `${dueCount} Cards Due` : 'SRS Flashcards'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Vibrant Color-Coded Stat Tiles */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div
          onClick={() => onNavigate('conversations', undefined, 'full')}
          className="surface-card surface-card-interactive rounded-2xl p-4 flex items-center gap-3.5 cursor-pointer"
          style={{ borderBottomWidth: '4px', borderBottomColor: 'var(--sky)' }}
        >
          <div
            className="h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 text-white"
            style={{ backgroundColor: 'var(--sky)', borderBottom: '3px solid var(--sky-dark)' }}
          >
            <MessageCircle className="h-6 w-6" />
          </div>
          <div>
            <div className="text-2xl font-display font-black leading-none">
              {totalConversations.toLocaleString()}
            </div>
            <div className="text-xs font-bold mt-1" style={{ color: 'var(--text-muted)' }}>
              Conversations
            </div>
          </div>
        </div>

        <div
          onClick={() => onNavigate('stories')}
          className="surface-card surface-card-interactive rounded-2xl p-4 flex items-center gap-3.5 cursor-pointer"
          style={{ borderBottomWidth: '4px', borderBottomColor: 'var(--violet)' }}
        >
          <div
            className="h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 text-white"
            style={{ backgroundColor: 'var(--violet)', borderBottom: '3px solid var(--violet-dark)' }}
          >
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <div className="text-2xl font-display font-black leading-none">
              {progress.completedStories.length}/{stories.length}
            </div>
            <div className="text-xs font-bold mt-1" style={{ color: 'var(--text-muted)' }}>
              Short Stories
            </div>
          </div>
        </div>

        <div
          onClick={() => onNavigate('phrases')}
          className="surface-card surface-card-interactive rounded-2xl p-4 flex items-center gap-3.5 cursor-pointer"
          style={{ borderBottomWidth: '4px', borderBottomColor: 'var(--accent)' }}
        >
          <div
            className="h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 text-white"
            style={{ backgroundColor: 'var(--accent)', borderBottom: '3px solid var(--accent-dark)' }}
          >
            <Layers className="h-6 w-6" />
          </div>
          <div>
            <div className="text-2xl font-display font-black leading-none">
              {progress.masteredPhrases.length}/{phrases.length}
            </div>
            <div className="text-xs font-bold mt-1" style={{ color: 'var(--text-muted)' }}>
              Chunks Mastered
            </div>
          </div>
        </div>

        <div
          onClick={() => onNavigate('speaking', undefined, 'monologue')}
          className="surface-card surface-card-interactive rounded-2xl p-4 flex items-center gap-3.5 cursor-pointer"
          style={{ borderBottomWidth: '4px', borderBottomColor: 'var(--amber-bright)' }}
        >
          <div
            className="h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 text-white"
            style={{
              backgroundColor: 'var(--amber-bright)',
              borderBottom: '3px solid var(--amber-dark)',
            }}
          >
            <Mic className="h-6 w-6" />
          </div>
          <div>
            <div className="text-2xl font-display font-black leading-none">
              {progress.shadowingSessions}
            </div>
            <div className="text-xs font-bold mt-1" style={{ color: 'var(--text-muted)' }}>
              Shadowing Runs
            </div>
          </div>
        </div>
      </section>

      {/* Color-Coded 4-Step Daily Quest Routine */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-black">Today&apos;s 15-Minute Speaking Quest</h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
              Complete all 4 bite-sized quests to hit 80+ XP with fresh material every day.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {todayConv && (
            <div
              onClick={() => onNavigate('conversations', todayConv.id, 'full')}
              className="surface-card surface-card-interactive rounded-2xl p-5 cursor-pointer group flex flex-col justify-between gap-4"
              style={{ borderLeftWidth: '6px', borderLeftColor: 'var(--sky)' }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full"
                    style={{ backgroundColor: 'var(--bg-sky-soft)', color: 'var(--sky-dark)' }}
                  >
                    Quest 1 • Shadow Dialogue
                  </span>
                  <span
                    className="text-[11px] font-black px-2 py-0.5 rounded-lg"
                    style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent-dark)' }}
                  >
                    +25 XP
                  </span>
                </div>
                <h3 className="text-lg font-extrabold group-hover:underline">{todayConv.title}</h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {todayConv.subtitle}
                </p>
              </div>
              <div
                className="flex items-center justify-between text-xs font-extrabold"
                style={{ color: 'var(--sky-dark)' }}
              >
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
              className="surface-card surface-card-interactive rounded-2xl p-5 cursor-pointer group flex flex-col justify-between gap-4"
              style={{ borderLeftWidth: '6px', borderLeftColor: 'var(--violet)' }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full"
                    style={{ backgroundColor: 'var(--bg-violet-soft)', color: 'var(--violet)' }}
                  >
                    Quest 2 • Read &amp; Retell Story
                  </span>
                  <span
                    className="text-[11px] font-black px-2 py-0.5 rounded-lg"
                    style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent-dark)' }}
                  >
                    +20 XP
                  </span>
                </div>
                <h3 className="font-story text-xl font-semibold group-hover:underline">
                  {todayStory.title}
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {todayStory.summary}
                </p>
              </div>
              <div
                className="flex items-center justify-between text-xs font-extrabold"
                style={{ color: 'var(--violet)' }}
              >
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
              className="surface-card surface-card-interactive rounded-2xl p-5 cursor-pointer group flex flex-col justify-between gap-4"
              style={{ borderLeftWidth: '6px', borderLeftColor: 'var(--amber-bright)' }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full"
                    style={{ backgroundColor: 'var(--bg-amber-soft)', color: 'var(--amber)' }}
                  >
                    Quest 3 • Spoken Pattern Fix
                  </span>
                  <span
                    className="text-[11px] font-black px-2 py-0.5 rounded-lg"
                    style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent-dark)' }}
                  >
                    +15 XP
                  </span>
                </div>
                <h3 className="text-lg font-extrabold group-hover:underline">{todayGrammar.title}</h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {todayGrammar.tagline}
                </p>
              </div>
              <div
                className="flex items-center justify-between text-xs font-extrabold"
                style={{ color: 'var(--amber)' }}
              >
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
              className="surface-card surface-card-interactive rounded-2xl p-5 cursor-pointer group flex flex-col justify-between gap-4"
              style={{ borderLeftWidth: '6px', borderLeftColor: 'var(--accent)' }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full"
                    style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent-dark)' }}
                  >
                    Quest 4 • 60s Monologue
                  </span>
                  <span
                    className="text-[11px] font-black px-2 py-0.5 rounded-lg"
                    style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent-dark)' }}
                  >
                    +20 XP
                  </span>
                </div>
                <h3 className="text-lg font-extrabold group-hover:underline">{todayPrompt.title}</h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  &ldquo;{todayPrompt.promptEn}&rdquo;
                </p>
              </div>
              <div
                className="flex items-center justify-between text-xs font-extrabold"
                style={{ color: 'var(--accent-dark)' }}
              >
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
              <h2 className="text-xl font-black">Fresh Native Chunks to Use Today</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Tap audio, repeat out loud twice, and drop favorites into your SRS flashcard deck.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('phrases')}
              className="text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer hover:underline"
              style={{ color: 'var(--sky-dark)' }}
            >
              Browse all {phrases.length.toLocaleString()}+ <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {todayPhrases.map((p) => {
              const saved = isCardInDeck(`phrase:${p.id}`);
              return (
                <div
                  key={p.id}
                  className="surface-card surface-card-interactive rounded-2xl p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-display font-extrabold text-base leading-snug">
                        {p.en}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void speakText(p.en, { rate: progress.preferences.speechRate })
                        }
                        className="p-2 rounded-xl shrink-0 cursor-pointer text-white"
                        style={{
                          backgroundColor: 'var(--sky)',
                          borderBottom: '3px solid var(--sky-dark)',
                        }}
                        title="Listen"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-xs font-bold" style={{ color: 'var(--amber)' }}>
                      {p.idText}
                    </p>
                    <p className="text-xs italic leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      &ldquo;{p.exampleEn}&rdquo;
                    </p>
                  </div>
                  <div
                    className="flex items-center justify-between pt-2 border-t"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 rounded-md"
                      style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
                    >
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
                      className="inline-flex items-center gap-1 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                      style={{ color: 'var(--accent-dark)' }}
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
