import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Mic,
  Play,
  Plus,
  Search,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { HighlightText } from '../components/HighlightText';
import { VoiceRecorder } from '../components/VoiceRecorder';
import { useApp } from '../context/AppContext';
import { prefetchSpeech, speakText, stopSpeaking } from '../lib/speech';
import type { Level, Story } from '../types/content';

interface StoriesPageProps {
  stories: Story[];
  initialId?: string;
}

type StoryDisplay = 'both' | 'tap-id' | 'en-only';

export const StoriesPage: React.FC<StoriesPageProps> = ({ stories, initialId }) => {
  const { progress, toggleStoryDone, addSrsCard, isCardInDeck } = useApp();

  const [selectedId, setSelectedId] = useState<string | null>(initialId ?? null);
  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState('All');
  const [levelFilter, setLevelFilter] = useState<'All' | Level>('All');

  // Reader state
  const [display, setDisplay] = useState<StoryDisplay>('both');
  const [largeFont, setLargeFont] = useState(false);
  const [revealedSegs, setRevealedSegs] = useState<Record<number, boolean>>({});
  const [readingIdx, setReadingIdx] = useState<number | null>(null);
  const [speed, setSpeed] = useState(progress.preferences.speechRate);

  const runRef = useRef(0);
  const segRefs = useRef<(HTMLDivElement | null)[]>([]);
  const toolbarRef = useRef<HTMLDivElement | null>(null);

  const scrollSegIntoSafeView = (el: HTMLDivElement | null) => {
    if (!el) return;
    const headerBottom = document.querySelector('header')?.getBoundingClientRect().bottom ?? 64;
    const toolbarHeight =
      toolbarRef.current && getComputedStyle(toolbarRef.current).position === 'sticky'
        ? toolbarRef.current.getBoundingClientRect().height
        : 0;
    const topOffset = headerBottom + toolbarHeight + 12;
    const bottomLimit = window.innerWidth < 768 ? window.innerHeight - 68 : window.innerHeight - 16;
    const visibleHeight = Math.max(120, bottomLimit - topOffset);
    const rect = el.getBoundingClientRect();
    const desiredTop =
      rect.height >= visibleHeight
        ? topOffset
        : topOffset + (visibleHeight - rect.height) / 2;
    window.scrollTo({
      top: Math.max(0, window.scrollY + rect.top - desiredTop),
      behavior: 'smooth',
    });
  };

  useEffect(() => {
    if (initialId) setSelectedId(initialId);
  }, [initialId]);

  useEffect(() => {
    return () => {
      runRef.current += 1;
      stopSpeaking();
    };
  }, [selectedId]);

  const genres = useMemo(
    () => ['All', ...Array.from(new Set(stories.map((s) => s.genre)))],
    [stories]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stories.filter((s) => {
      if (genre !== 'All' && s.genre !== genre) return false;
      if (levelFilter !== 'All' && s.level !== levelFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.subtitle.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.glossary.some((g) => g.term.toLowerCase().includes(q))
      );
    });
  }, [stories, search, genre, levelFilter]);

  const activeStory = useMemo(
    () => stories.find((s) => s.id === selectedId) ?? null,
    [stories, selectedId]
  );

  // Pre-warm the opening paragraph when a story opens so clicking Play is instant.
  useEffect(() => {
    if (!activeStory || progress.preferences.ttsEngine !== 'neural') return;
    const firstSeg = activeStory.segments[0];
    if (!firstSeg) return;
    prefetchSpeech(firstSeg.en, {
      rate: speed,
      speaker: 'A',
      voiceName: progress.preferences.voiceNameA || undefined,
    });
  }, [
    activeStory,
    progress.preferences.ttsEngine,
    speed,
    progress.preferences.voiceNameA,
    progress.preferences.neuralVoiceA,
  ]);

  const stopReading = () => {
    runRef.current += 1;
    stopSpeaking();
    setReadingIdx(null);
  };

  const playFullStory = async (startIdx = 0) => {
    if (!activeStory) return;
    stopReading();
    const runId = ++runRef.current;

    for (let i = startIdx; i < activeStory.segments.length; i++) {
      if (runRef.current !== runId) return;
      setReadingIdx(i);
      window.requestAnimationFrame(() => scrollSegIntoSafeView(segRefs.current[i]));
      const baseOpts = {
        rate: speed,
        speaker: 'A' as const,
        voiceName: progress.preferences.voiceNameA || undefined,
      };
      const prefetchNext = [activeStory.segments[i + 1], activeStory.segments[i + 2]]
        .filter((s): s is NonNullable<typeof s> => Boolean(s))
        .map((s) => ({ text: s.en, opts: baseOpts }));
      const ok = await speakText(activeStory.segments[i].en, {
        ...baseOpts,
        prefetchNext: prefetchNext.length > 0 ? prefetchNext : undefined,
      });
      if (!ok || runRef.current !== runId) return;
    }

    if (runRef.current === runId) {
      setReadingIdx(null);
    }
  };

  if (activeStory) {
    const done = progress.completedStories.includes(activeStory.id);
    const wordCount = activeStory.segments.reduce(
      (sum, seg) => sum + seg.en.split(/\s+/).filter(Boolean).length,
      0
    );

    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              stopReading();
              setSelectedId(null);
              setRevealedSegs({});
            }}
            className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer hover:opacity-75"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ArrowLeft className="h-4 w-4" /> Back to Short Stories
          </button>

          <button
            type="button"
            onClick={() => toggleStoryDone(activeStory.id)}
            className="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: done ? 'var(--accent)' : 'var(--bg-subtle)',
              color: done ? '#fff' : 'var(--text-primary)',
            }}
          >
            <CheckCircle2 className="h-4 w-4" />
            {done ? 'Finished Reading' : 'Mark Story Read'}
          </button>
        </div>

        {/* Story Title Header */}
        <article className="surface-card rounded-3xl p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className="font-semibold px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--bg-amber-soft)', color: 'var(--amber)' }}
            >
              {activeStory.genre}
            </span>
            <span
              className="font-semibold px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent)' }}
            >
              {activeStory.level}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              {wordCount} words • ~{activeStory.readTimeMin} min read
            </span>
          </div>

          <h1 className="font-story text-3xl sm:text-4xl font-semibold leading-tight">
            {activeStory.title}
          </h1>
          <p className="text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
            {activeStory.subtitle}
          </p>
        </article>

        {/* Reader Controls */}
        <div
          ref={toolbarRef}
          className={`surface-card rounded-2xl p-3 sm:p-3.5 z-20 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 ${
            readingIdx !== null ? 'sticky top-16' : 'sm:sticky sm:top-16'
          }`}
        >
          <div className="flex items-center gap-2">
            {readingIdx === null ? (
              <button
                type="button"
                onClick={() => void playFullStory(0)}
                className="btn-3d btn-3d-violet px-4 py-2 text-xs"
              >
                <Play className="h-3.5 w-3.5 fill-current" /> Listen to Story
              </button>
            ) : (
              <button
                type="button"
                onClick={stopReading}
                className="btn-3d btn-3d-rose px-4 py-2 text-xs"
              >
                <Square className="h-3.5 w-3.5 fill-current" /> Stop Reading
              </button>
            )}

            <div
              className="inline-flex rounded-xl p-0.5 text-xs"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              {[0.8, 0.94, 1.08].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSpeed(r)}
                  className="px-2 py-1 rounded-lg font-mono font-semibold cursor-pointer"
                  style={{
                    backgroundColor: speed === r ? 'var(--bg-surface)' : 'transparent',
                    color: speed === r ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                >
                  {r === 0.8 ? 'Slow' : r === 0.94 ? 'Normal' : 'Fast'}
                </button>
              ))}
            </div>
          </div>

          <div
            className={`${
              readingIdx !== null ? 'hidden sm:flex' : 'flex'
            } items-center gap-2`}
          >
            <div
              className="inline-flex rounded-xl p-0.5 text-xs"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              {(
                [
                  ['both', 'EN + ID'],
                  ['tap-id', 'Tap ID'],
                  ['en-only', 'EN Only'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setDisplay(k);
                    setRevealedSegs({});
                  }}
                  className="px-2.5 py-1 rounded-lg font-semibold cursor-pointer"
                  style={{
                    backgroundColor: display === k ? 'var(--bg-surface)' : 'transparent',
                    color: display === k ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setLargeFont((v) => !v)}
              className="px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {largeFont ? 'A-' : 'A+'}
            </button>
          </div>
        </div>

        {/* Story Segments */}
        <div className="surface-card rounded-3xl p-6 sm:p-9 space-y-7">
          {activeStory.segments.map((seg, idx) => {
            const isReading = readingIdx === idx;
            const revealed = Boolean(revealedSegs[idx]);
            return (
              <div
                key={idx}
                ref={(el) => {
                  segRefs.current[idx] = el;
                }}
                className="rounded-2xl p-3 -mx-3 transition-colors space-y-2.5"
                style={{
                  backgroundColor: isReading ? 'var(--bg-accent-soft)' : 'transparent',
                }}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => void playFullStory(idx)}
                    className="mt-1.5 p-1.5 rounded-lg shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--accent)',
                    }}
                    title="Play from this paragraph"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                  <div className="space-y-2 flex-1">
                    <p
                      className={`font-story leading-relaxed ${
                        largeFont ? 'text-xl sm:text-2xl' : 'text-lg sm:text-[19px]'
                      }`}
                    >
                      <HighlightText
                        text={seg.en}
                        highlights={seg.highlight}
                        speechRate={speed}
                      />
                    </p>

                    {display !== 'en-only' && (
                      <p
                        onClick={() =>
                          setRevealedSegs((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className={`text-sm leading-relaxed ${
                          display === 'tap-id' && !revealed ? 'blur-reveal' : ''
                        }`}
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {seg.id}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Story Glossary */}
        <section className="surface-card rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Sparkles className="h-4 w-4" style={{ color: 'var(--amber)' }} />
            Natural Phrases &amp; Vocab in This Story
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {activeStory.glossary.map((g, i) => {
              const cardId = `story:${activeStory.id}:${i}`;
              const saved = isCardInDeck(cardId);
              return (
                <div
                  key={i}
                  className="rounded-xl p-4 border space-y-1.5"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-bold text-sm">{g.term}</span>
                      <span
                        className="ml-2 text-[10px] uppercase font-mono px-1.5 py-0.5 rounded"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {g.type}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void speakText(g.term, { rate: speed })}
                      className="p-1 rounded cursor-pointer"
                      style={{ color: 'var(--accent)' }}
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-xs font-medium" style={{ color: 'var(--amber)' }}>
                    {g.meaningId}
                  </p>
                  <p className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>
                    &ldquo;{g.exampleEn}&rdquo;
                  </p>
                  <button
                    type="button"
                    disabled={saved}
                    onClick={() =>
                      addSrsCard({
                        id: cardId,
                        en: g.term,
                        idText: g.meaningId,
                        contextEn: g.exampleEn,
                        source: 'story',
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold pt-1 cursor-pointer disabled:opacity-50"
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
              );
            })}
          </div>
        </section>

        {/* Retell Aloud Speaking Practice */}
        <section className="surface-card rounded-2xl p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Mic className="h-4 w-4" style={{ color: 'var(--rose)' }} />
              Speak &amp; Retell Aloud
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Reading becomes speaking when you summarize the story in your own casual words! Pick one prompt and talk for 45 seconds.
            </p>
          </div>
          <ul className="space-y-2">
            {activeStory.retellPrompts.map((rp, i) => (
              <li
                key={i}
                className="rounded-xl px-4 py-2.5 text-sm font-medium"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                {i + 1}. {rp}
              </li>
            ))}
          </ul>
          <VoiceRecorder label="Record your retelling and listen to your own flow" />
        </section>
      </div>
    );
  }

  // Library View
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Short Stories</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            {stories.length} modern, relatable short stories written in natural conversational English with paragraph-by-paragraph Indonesian translation.
          </p>
        </div>
        <span
          className="text-xs font-semibold px-3 py-1.5 rounded-full self-start sm:self-auto"
          style={{ backgroundColor: 'var(--bg-amber-soft)', color: 'var(--amber)' }}
        >
          {progress.completedStories.length} / {stories.length} stories read
        </span>
      </div>

      {/* Filters */}
      <div className="surface-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search story title, summary, or vocabulary..."
              className="w-full rounded-xl border pl-9 pr-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
          <div className="flex items-center gap-1.5">
            {(['All', 'Everyday', 'Casual', 'Expressive'] as const).map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => setLevelFilter(lv)}
                className="px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor:
                    levelFilter === lv ? 'var(--accent)' : 'var(--bg-subtle)',
                  color: levelFilter === lv ? '#fff' : 'var(--text-secondary)',
                }}
              >
                {lv}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {genres.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGenre(g)}
              className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor:
                  genre === g ? 'var(--bg-amber-soft)' : 'var(--bg-subtle)',
                color: genre === g ? 'var(--amber)' : 'var(--text-secondary)',
                border:
                  genre === g ? '1px solid var(--amber-bright)' : '1px solid transparent',
              }}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Story Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((st) => {
          const done = progress.completedStories.includes(st.id);
          return (
            <div
              key={st.id}
              onClick={() => setSelectedId(st.id)}
              className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:-translate-y-0.5 transition-all cursor-pointer group"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--bg-amber-soft)', color: 'var(--amber)' }}
                  >
                    {st.genre}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
                      {st.level}
                    </span>
                    {done && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                  </div>
                </div>

                <h3 className="font-story text-xl font-semibold leading-snug group-hover:underline">
                  {st.title}
                </h3>
                <p
                  className="text-xs leading-relaxed line-clamp-3"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {st.summary}
                </p>
              </div>

              <div
                className="flex items-center justify-between pt-3 border-t text-xs"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5" /> {st.readTimeMin} min • {st.glossary.length} vocab
                </span>
                <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                  Read →
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
