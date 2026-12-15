import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Headphones,
  Layers,
  Mic,
  Play,
  Puzzle,
  RotateCcw,
  Shuffle,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  Zap,
} from 'lucide-react';
import { VoiceRecorder } from '../components/VoiceRecorder';
import { useApp } from '../context/AppContext';
import {
  evaluateSpokenLine,
  isSpeechRecognitionSupported,
  speakText,
  startSpeechCheck,
  stopSpeaking,
  type SpeechEvaluation,
} from '../lib/speech';
import { getDueCards, previewNextInterval, type ReviewRating } from '../lib/srs';
import type { PhraseItem, QuickExchange, SpeakingPrompt } from '../types/content';

export type SpeakingSubTab = 'reflex' | 'monologue' | 'builder' | 'srs';

interface SpeakingClubPageProps {
  prompts: SpeakingPrompt[];
  phrases: PhraseItem[];
  quickExchanges: QuickExchange[];
  initialPromptId?: string;
  initialSubTab?: SpeakingSubTab;
}

interface BuilderQuestion {
  phrase: PhraseItem;
  tokens: string[];
  shuffled: string[];
}

function makeBuilderQuestion(phrases: PhraseItem[], seed: number): BuilderQuestion | null {
  const candidates = phrases.filter((p) => {
    const words = p.exampleEn.trim().split(/\s+/);
    return words.length >= 5 && words.length <= 12;
  });
  if (candidates.length === 0) return null;
  const phrase = candidates[seed % candidates.length];
  const tokens = phrase.exampleEn.trim().split(/\s+/);
  const shuffled = [...tokens];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = (seed * 13 + i * 7) % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  if (shuffled.join(' ') === tokens.join(' ') && shuffled.length > 1) {
    [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
  }
  return { phrase, tokens, shuffled };
}

export const SpeakingClubPage: React.FC<SpeakingClubPageProps> = ({
  prompts,
  phrases,
  quickExchanges,
  initialPromptId,
  initialSubTab,
}) => {
  const {
    progress,
    reviewSrsCard,
    removeSrsCard,
    addSrsCard,
    togglePromptDone,
    addXp,
  } = useApp();

  const [tab, setTab] = useState<SpeakingSubTab>(
    initialSubTab ?? (initialPromptId ? 'monologue' : 'reflex')
  );

  // --- TAB 1: Pimsleur Hands-Free Reflex Mode ---
  const [reflexSource, setReflexSource] = useState<'phrases' | 'quick'>('phrases');
  const [reflexCategory, setReflexCategory] = useState('All');
  const [reflexThinkSec, setReflexThinkSec] = useState(4);
  const [reflexRunning, setReflexRunning] = useState(false);
  const [reflexIdx, setReflexIdx] = useState(0);
  const [reflexPhase, setReflexPhase] = useState<'think' | 'reveal'>('think');
  const [reflexProgress, setReflexProgress] = useState(0);
  const [reflexCompleted, setReflexCompleted] = useState(0);
  const reflexRunIdRef = useRef(0);

  // --- TAB 2: 60s Monologue state ---
  const [promptIdx, setPromptIdx] = useState(() => {
    if (initialPromptId) {
      const idx = prompts.findIndex((p) => p.id === initialPromptId);
      if (idx >= 0) return idx;
    }
    return 0;
  });
  const [promptCat, setPromptCat] = useState('All');
  const [timerSec, setTimerSec] = useState(60);
  const [timeLeft, setTimeLeft] = useState(60);
  const [running, setRunning] = useState(false);
  const [showSample, setShowSample] = useState(false);
  const timerRef = useRef<number | null>(null);

  // --- TAB 3: Duolingo/Babbel Sentence Builder ---
  const [builderSeed, setBuilderSeed] = useState(() => Math.floor(Math.random() * 500));
  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const [builderStatus, setBuilderStatus] = useState<'playing' | 'correct' | 'wrong'>('playing');
  const [builderStreak, setBuilderStreak] = useState(0);

  // --- TAB 4: SRS Flashcard + ELSA Mic Check ---
  const [flipped, setFlipped] = useState(false);
  const [idFirst, setIdFirst] = useState(true);
  const [srsMicActive, setSrsMicActive] = useState(false);
  const [srsMicTranscript, setSrsMicTranscript] = useState('');
  const [srsMicEval, setSrsMicEval] = useState<SpeechEvaluation | null>(null);
  const stopSrsMicRef = useRef<(() => void) | null>(null);

  const dueCards = useMemo(() => getDueCards(progress.srsCards), [progress.srsCards]);
  const currentCard = dueCards[0] ?? null;

  useEffect(() => {
    if (initialPromptId) {
      const idx = prompts.findIndex((p) => p.id === initialPromptId);
      if (idx >= 0) {
        setPromptIdx(idx);
        setTab('monologue');
      }
    }
  }, [initialPromptId, prompts]);

  useEffect(() => {
    if (initialSubTab) setTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    return () => {
      reflexRunIdRef.current += 1;
      stopSpeaking();
      stopSrsMicRef.current?.();
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!running) {
      if (timerRef.current) window.clearInterval(timerRef.current);
      return;
    }
    timerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          addXp(20);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [running, addXp]);

  // Reflex pool
  const reflexPool = useMemo(() => {
    if (reflexSource === 'phrases') {
      const list =
        reflexCategory === 'All'
          ? phrases
          : phrases.filter((p) => p.category === reflexCategory);
      return list.map((p) => ({
        id: p.id,
        category: p.category,
        promptId: p.idText,
        answerEn: p.en,
        exampleEn: p.exampleEn,
        exampleId: p.exampleId,
      }));
    }
    const list =
      reflexCategory === 'All'
        ? quickExchanges
        : quickExchanges.filter((q) => q.category === reflexCategory);
    return list.map((q) => ({
      id: q.id,
      category: q.category,
      promptId: `${q.situation} — "${q.turns[0]?.id ?? ''}"`,
      answerEn: q.turns[0]?.en ?? q.keyPhrase,
      exampleEn: q.turns.map((t) => `${t.speaker}: ${t.en}`).join(' / '),
      exampleId: q.turns.map((t) => `${t.speaker}: ${t.id}`).join(' / '),
    }));
  }, [reflexSource, reflexCategory, phrases, quickExchanges]);

  const reflexCategories = useMemo(() => {
    const src = reflexSource === 'phrases' ? phrases : quickExchanges;
    return ['All', ...Array.from(new Set(src.map((x) => x.category)))];
  }, [reflexSource, phrases, quickExchanges]);

  const currentReflex = reflexPool[reflexIdx % Math.max(1, reflexPool.length)] ?? null;

  const stopReflex = () => {
    reflexRunIdRef.current += 1;
    stopSpeaking();
    setReflexRunning(false);
    setReflexProgress(0);
  };

  const runReflexLoop = async (startIndex: number) => {
    if (reflexPool.length === 0) return;
    stopReflex();
    const runId = ++reflexRunIdRef.current;
    setReflexRunning(true);

    let cursor = startIndex;
    for (let step = 0; step < 25; step++) {
      if (reflexRunIdRef.current !== runId) return;
      const idx = cursor % reflexPool.length;
      const item = reflexPool[idx];
      setReflexIdx(idx);
      setReflexPhase('think');
      setReflexProgress(0);

      // Countdown for user to say it aloud
      const thinkMs = reflexThinkSec * 1000;
      const startTs = performance.now();
      while (performance.now() - startTs < thinkMs) {
        if (reflexRunIdRef.current !== runId) return;
        setReflexProgress(Math.min(100, ((performance.now() - startTs) / thinkMs) * 100));
        await new Promise((r) => window.setTimeout(r, 60));
      }
      if (reflexRunIdRef.current !== runId) return;

      // Reveal & play native English audio twice (normal + natural example)
      setReflexPhase('reveal');
      setReflexProgress(100);
      await speakText(item.answerEn, { rate: progress.preferences.speechRate });
      if (reflexRunIdRef.current !== runId) return;

      await new Promise((r) => window.setTimeout(r, 700));
      if (reflexRunIdRef.current !== runId) return;

      await speakText(item.answerEn, { rate: Math.max(0.8, progress.preferences.speechRate - 0.1) });
      if (reflexRunIdRef.current !== runId) return;

      setReflexCompleted((c) => c + 1);
      addXp(5);

      await new Promise((r) => window.setTimeout(r, 1100));
      cursor = (cursor + 1) % reflexPool.length;
    }

    if (reflexRunIdRef.current === runId) {
      setReflexRunning(false);
    }
  };

  // Monologue helpers
  const promptCategories = useMemo(
    () => ['All', ...Array.from(new Set(prompts.map((p) => p.category)))],
    [prompts]
  );

  const filteredPrompts = useMemo(
    () =>
      promptCat === 'All'
        ? prompts
        : prompts.filter((p) => p.category === promptCat),
    [prompts, promptCat]
  );

  const activePrompt =
    filteredPrompts[promptIdx % Math.max(1, filteredPrompts.length)] ?? prompts[0];

  const pickRandomPrompt = () => {
    if (filteredPrompts.length <= 1) return;
    setPromptIdx(Math.floor(Math.random() * filteredPrompts.length));
    setRunning(false);
    setTimeLeft(timerSec);
    setShowSample(false);
  };

  // Sentence builder question
  const builderQ = useMemo(
    () => makeBuilderQuestion(phrases, builderSeed),
    [phrases, builderSeed]
  );

  const checkBuilderAnswer = () => {
    if (!builderQ) return;
    const built = pickedIndices.map((i) => builderQ.shuffled[i]).join(' ');
    const target = builderQ.tokens.join(' ');
    if (built === target) {
      setBuilderStatus('correct');
      setBuilderStreak((s) => s + 1);
      addXp(10);
      void speakText(target, { rate: progress.preferences.speechRate });
    } else {
      setBuilderStatus('wrong');
      setBuilderStreak(0);
    }
  };

  const nextBuilderQuestion = () => {
    setBuilderSeed((s) => s + 17 + Math.floor(Math.random() * 40));
    setPickedIndices([]);
    setBuilderStatus('playing');
  };

  // SRS helpers
  const loadStarterDeck = () => {
    const step = Math.max(1, Math.floor(phrases.length / 15));
    for (let i = 0; i < Math.min(15, phrases.length); i++) {
      const p = phrases[(i * step) % phrases.length];
      addSrsCard({
        id: `phrase:${p.id}`,
        en: p.en,
        idText: p.idText,
        contextEn: p.exampleEn,
        contextId: p.exampleId,
        note: p.spokenTip,
        source: 'phrase',
      });
    }
  };

  const handleRate = (rating: ReviewRating) => {
    if (!currentCard) return;
    stopSrsMicRef.current?.();
    setSrsMicActive(false);
    setSrsMicTranscript('');
    setSrsMicEval(null);
    reviewSrsCard(currentCard.id, rating);
    setFlipped(false);
  };

  const toggleSrsMic = () => {
    if (!currentCard) return;
    if (srsMicActive) {
      stopSrsMicRef.current?.();
      stopSrsMicRef.current = null;
      setSrsMicActive(false);
      return;
    }
    setSrsMicActive(true);
    setSrsMicTranscript('');
    setSrsMicEval(null);
    stopSrsMicRef.current = startSpeechCheck(
      (transcript) => {
        setSrsMicTranscript(transcript);
        setSrsMicEval(evaluateSpokenLine(currentCard.en, transcript));
      },
      () => {
        setSrsMicActive(false);
      },
      () => {
        setSrsMicActive(false);
      }
    );
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="space-y-3">
        <div>
          <h1 className="text-2xl font-extrabold">Speaking Club &amp; Active Drills</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Four proven speaking trainers inspired by Pimsleur, Speak, Duolingo &amp; ELSA — designed to make natural English come out effortlessly.
          </p>
        </div>

        {/* 4-Mode Switcher */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 rounded-2xl"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          {(
            [
              ['reflex', 'Reflex Drill', Headphones],
              ['monologue', `Monologue (${prompts.length})`, Mic],
              ['builder', 'Chunk Builder', Puzzle],
              ['srs', `SRS Deck (${dueCards.length})`, Layers],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                stopReflex();
                setTab(key);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-colors"
              style={{
                backgroundColor: tab === key ? 'var(--bg-surface)' : 'transparent',
                color: tab === key ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: PIMSLEUR-STYLE HANDS-FREE REFLEX DRILL */}
      {tab === 'reflex' && currentReflex && (
        <div className="space-y-5">
          <div className="surface-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={reflexSource}
                onChange={(e) => {
                  stopReflex();
                  setReflexSource(e.target.value as 'phrases' | 'quick');
                  setReflexCategory('All');
                  setReflexIdx(0);
                }}
                className="rounded-xl border px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="phrases">1,200+ Natural Phrases</option>
                <option value="quick">1,000+ Quick Conversations</option>
              </select>

              <select
                value={reflexCategory}
                onChange={(e) => {
                  stopReflex();
                  setReflexCategory(e.target.value);
                  setReflexIdx(0);
                }}
                className="rounded-xl border px-3 py-2 text-xs font-semibold max-w-[200px]"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {reflexCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={reflexThinkSec}
                onChange={(e) => setReflexThinkSec(Number(e.target.value))}
                className="rounded-xl border px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value={3}>3s think gap (Fast)</option>
                <option value={4}>4s think gap (Natural)</option>
                <option value={6}>6s think gap (Relaxed)</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  stopReflex();
                  setReflexIdx(Math.floor(Math.random() * reflexPool.length));
                  setReflexPhase('think');
                }}
                className="p-2 rounded-xl border cursor-pointer"
                style={{ borderColor: 'var(--border-strong)' }}
                title="Jump to random prompt"
              >
                <Shuffle className="h-4 w-4" />
              </button>
              {!reflexRunning ? (
                <button
                  type="button"
                  onClick={() => void runReflexLoop(reflexIdx)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Play className="h-3.5 w-3.5 fill-current" /> Start Hands-Free Reflex
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopReflex}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--rose)' }}
                >
                  <Square className="h-3.5 w-3.5 fill-current" /> Stop Session
                </button>
              )}
            </div>
          </div>

          {/* Reflex Stage */}
          <div className="surface-card rounded-3xl p-6 sm:p-10 text-center space-y-6">
            <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
              <span
                className="font-semibold px-2.5 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--bg-amber-soft)', color: 'var(--amber)' }}
              >
                {currentReflex.category}
              </span>
              <span className="font-mono font-semibold">
                {reflexCompleted} drilled (+{reflexCompleted * 5} XP)
              </span>
            </div>

            <div className="space-y-3 py-4">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Say this naturally in English before the timer finishes!
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold leading-snug">
                {currentReflex.promptId}
              </div>
            </div>

            {/* Countdown bar */}
            <div className="max-w-md mx-auto space-y-1.5">
              <div
                className="h-2.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-75"
                  style={{
                    width: `${reflexProgress}%`,
                    backgroundColor:
                      reflexPhase === 'reveal' ? 'var(--accent)' : 'var(--amber-bright)',
                  }}
                />
              </div>
              <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                {reflexRunning
                  ? reflexPhase === 'think'
                    ? 'Speak aloud now!'
                    : 'Listen & shadow the native version...'
                  : 'Press "Start Hands-Free Reflex" for automatic back-to-back audio training'}
              </div>
            </div>

            {reflexPhase === 'reveal' ? (
              <div
                className="rounded-2xl p-5 max-w-xl mx-auto space-y-2 border"
                style={{
                  backgroundColor: 'var(--bg-accent-soft)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="text-xl sm:text-2xl font-extrabold" style={{ color: 'var(--accent)' }}>
                  {currentReflex.answerEn}
                </div>
                <p className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>
                  {currentReflex.exampleEn}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    void speakText(currentReflex.answerEn, {
                      rate: progress.preferences.speechRate,
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-bold pt-1 cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  <Volume2 className="h-4 w-4" /> Replay
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setReflexPhase('reveal');
                    void speakText(currentReflex.answerEn, {
                      rate: progress.preferences.speechRate,
                    });
                  }}
                  className="rounded-xl border px-4 py-2 text-xs font-bold cursor-pointer"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  Reveal &amp; Listen Manually
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReflexIdx((i) => (i + 1) % reflexPool.length);
                    setReflexPhase('think');
                    setReflexProgress(0);
                  }}
                  className="rounded-xl px-4 py-2 text-xs font-bold cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  Skip →
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: 60-SECOND MONOLOGUE STUDIO */}
      {tab === 'monologue' && activePrompt && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {promptCategories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setPromptCat(c);
                    setPromptIdx(0);
                    setShowSample(false);
                  }}
                  className="px-3 py-1 rounded-full text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor:
                      promptCat === c ? 'var(--bg-accent-soft)' : 'var(--bg-surface)',
                    color: promptCat === c ? 'var(--accent)' : 'var(--text-secondary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  {c}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={pickRandomPrompt}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Shuffle className="h-3.5 w-3.5" /> Random Topic
            </button>
          </div>

          <div className="surface-card rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="text-xs font-semibold px-2.5 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--bg-amber-soft)', color: 'var(--amber)' }}
                >
                  {activePrompt.category}
                </span>
                <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  {activePrompt.level}
                </span>
              </div>

              <button
                type="button"
                onClick={() => togglePromptDone(activePrompt.id)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl cursor-pointer"
                style={{
                  backgroundColor: progress.completedPrompts.includes(activePrompt.id)
                    ? 'var(--accent)'
                    : 'var(--bg-subtle)',
                  color: progress.completedPrompts.includes(activePrompt.id)
                    ? '#fff'
                    : 'var(--text-primary)',
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {progress.completedPrompts.includes(activePrompt.id)
                  ? 'Practiced (+20 XP)'
                  : 'Mark Practiced (+20 XP)'}
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-xl sm:text-2xl font-extrabold leading-snug">
                  {activePrompt.promptEn}
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    void speakText(activePrompt.promptEn, {
                      rate: progress.preferences.speechRate,
                    })
                  }
                  className="p-2 rounded-xl shrink-0 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                {activePrompt.promptId}
              </p>
            </div>

            <div
              className="rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              <div className="flex items-center gap-3">
                <Clock className="h-5 w-5" style={{ color: 'var(--accent)' }} />
                <span className="font-mono text-2xl font-extrabold">
                  {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}
                </span>
                <div className="flex gap-1">
                  {[60, 90, 120].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        setTimerSec(sec);
                        setTimeLeft(sec);
                        setRunning(false);
                      }}
                      className="px-2 py-1 rounded-lg text-[11px] font-mono font-semibold cursor-pointer"
                      style={{
                        backgroundColor:
                          timerSec === sec ? 'var(--bg-surface)' : 'transparent',
                        color: timerSec === sec ? 'var(--accent)' : 'var(--text-muted)',
                      }}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  style={{
                    backgroundColor: running ? 'var(--amber-bright)' : 'var(--accent)',
                  }}
                >
                  {running ? 'Pause Timer' : 'Start Speaking Timer'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setTimeLeft(timerSec);
                  }}
                  className="p-2 rounded-xl border cursor-pointer"
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--amber)' }}>
                <Sparkles className="h-3.5 w-3.5" /> Weave at least 2 of these natural chunks into your answer:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activePrompt.suggestedChunks.map((ch, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      void speakText(ch.en, { rate: progress.preferences.speechRate })
                    }
                    className="text-left rounded-xl p-3 border flex items-start justify-between gap-2 cursor-pointer hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div>
                      <div className="text-xs font-bold">{ch.en}</div>
                      <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {ch.id}
                      </div>
                    </div>
                    <Volume2 className="h-3.5 w-3.5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                  </button>
                ))}
              </div>
            </div>

            <VoiceRecorder label="Record your monologue — keep talking without pausing for small mistakes!" />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div className="rounded-2xl p-4 space-y-2" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <div className="text-xs font-bold">Keep talking with these follow-ups:</div>
                <ul className="space-y-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {activePrompt.followUps.map((f, i) => (
                    <li key={i}>• {f}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl p-4 space-y-2" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Sample Casual Opener</span>
                  <button
                    type="button"
                    onClick={() => setShowSample((v) => !v)}
                    className="text-xs font-semibold cursor-pointer hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    {showSample ? 'Hide' : 'Show'}
                  </button>
                </div>
                {showSample ? (
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium leading-relaxed">
                        &ldquo;{activePrompt.sampleOpenerEn}&rdquo;
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          void speakText(activePrompt.sampleOpenerEn, {
                            rate: progress.preferences.speechRate,
                          })
                        }
                        className="p-1 rounded shrink-0 cursor-pointer"
                        style={{ color: 'var(--accent)' }}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p style={{ color: 'var(--text-secondary)' }}>
                      {activePrompt.sampleOpenerId}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Try starting on your own first, then compare with a natural native opener.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DUOLINGO/BABBEL-STYLE NATURAL SENTENCE BUILDER */}
      {tab === 'builder' && builderQ && (
        <div className="surface-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between text-xs">
            <span
              className="font-semibold px-2.5 py-1 rounded-full"
              style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent)' }}
            >
              {builderQ.phrase.category} • Key chunk: {builderQ.phrase.en}
            </span>
            <span
              className="inline-flex items-center gap-1 font-bold"
              style={{ color: 'var(--amber)' }}
            >
              <Zap className="h-3.5 w-3.5" /> Streak: {builderStreak}
            </span>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Build the natural English sentence for:
            </div>
            <p className="text-xl sm:text-2xl font-extrabold leading-snug">
              &ldquo;{builderQ.phrase.exampleId}&rdquo;
            </p>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Hint: uses <strong>{builderQ.phrase.en}</strong> ({builderQ.phrase.idText})
            </p>
          </div>

          {/* Answer Drop Zone */}
          <div
            className="min-h-[68px] rounded-2xl border-2 border-dashed p-3.5 flex flex-wrap gap-2 items-center"
            style={{
              borderColor:
                builderStatus === 'correct'
                  ? '#059669'
                  : builderStatus === 'wrong'
                  ? 'var(--rose)'
                  : 'var(--border-strong)',
              backgroundColor: 'var(--bg-subtle)',
            }}
          >
            {pickedIndices.length === 0 ? (
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Tap words below in natural spoken order...
              </span>
            ) : (
              pickedIndices.map((idx, pos) => (
                <button
                  key={`${idx}-${pos}`}
                  type="button"
                  disabled={builderStatus === 'correct'}
                  onClick={() => {
                    setPickedIndices((prev) => prev.filter((_, i) => i !== pos));
                    setBuilderStatus('playing');
                  }}
                  className="px-3 py-1.5 rounded-xl text-sm font-bold shadow-xs cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                  }}
                >
                  {builderQ.shuffled[idx]}
                </button>
              ))
            )}
          </div>

          {/* Shuffled Word Bank */}
          <div className="flex flex-wrap gap-2">
            {builderQ.shuffled.map((tok, idx) => {
              const used = pickedIndices.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={used || builderStatus === 'correct'}
                  onClick={() => {
                    setPickedIndices((prev) => [...prev, idx]);
                    setBuilderStatus('playing');
                  }}
                  className="px-3.5 py-2 rounded-xl text-sm font-semibold border transition-all cursor-pointer disabled:opacity-25"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  {tok}
                </button>
              );
            })}
          </div>

          {/* Feedback & Controls */}
          {builderStatus === 'correct' && (
            <div
              className="rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
              style={{ backgroundColor: 'var(--bg-accent-soft)' }}
            >
              <div>
                <div className="text-sm font-extrabold" style={{ color: '#059669' }}>
                  Spot on! +10 XP — Now say it out loud twice!
                </div>
                <p className="text-xs mt-0.5 font-medium">{builderQ.phrase.exampleEn}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  void speakText(builderQ.phrase.exampleEn, {
                    rate: progress.preferences.speechRate,
                  })
                }
                className="p-2 rounded-xl cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--accent)' }}
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
          )}

          {builderStatus === 'wrong' && (
            <div className="rounded-2xl p-4 space-y-1" style={{ backgroundColor: 'rgba(190, 18, 60, 0.08)' }}>
              <div className="text-xs font-bold" style={{ color: 'var(--rose)' }}>
                Close! Try reordering or peek at the natural order:
              </div>
              <p className="text-xs font-semibold">{builderQ.phrase.exampleEn}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setPickedIndices([]);
                setBuilderStatus('playing');
              }}
              className="rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              Reset Words
            </button>

            <div className="flex items-center gap-2">
              {builderStatus !== 'correct' ? (
                <button
                  type="button"
                  disabled={pickedIndices.length !== builderQ.tokens.length}
                  onClick={checkBuilderAnswer}
                  className="rounded-xl px-5 py-2.5 text-xs font-bold text-white cursor-pointer disabled:opacity-40"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Check Sentence
                </button>
              ) : (
                <button
                  type="button"
                  onClick={nextBuilderQuestion}
                  className="rounded-xl px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Next Challenge →
                </button>
              )}
              <button
                type="button"
                onClick={nextBuilderQuestion}
                className="rounded-xl px-3.5 py-2.5 text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                Skip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SM-2 SPACED REPETITION DECK */}
      {tab === 'srs' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Total saved cards: <strong>{progress.srsCards.length}</strong> • Due now:{' '}
              <strong style={{ color: 'var(--accent)' }}>{dueCards.length}</strong>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setIdFirst((v) => !v);
                  setFlipped(false);
                }}
                className="rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                Mode: {idFirst ? 'ID → Speak EN (Active)' : 'EN → Recall ID'}
              </button>
              {progress.srsCards.length < 5 && (
                <button
                  type="button"
                  onClick={loadStarterDeck}
                  className="rounded-xl px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  + Load 15 Starter Chunks
                </button>
              )}
            </div>
          </div>

          {progress.srsCards.length === 0 ? (
            <div className="surface-card rounded-3xl p-10 text-center space-y-4">
              <Layers className="h-10 w-10 mx-auto" style={{ color: 'var(--accent)' }} />
              <h2 className="text-lg font-bold">Your Personal Flashcard Deck is Empty</h2>
              <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
                Tap <strong>+ Deck</strong> on any conversation line, quick exchange, story vocab, or phrase — or load 15 starter chunks right now!
              </p>
              <button
                type="button"
                onClick={loadStarterDeck}
                className="rounded-xl px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Load 15 High-Frequency Starter Chunks
              </button>
            </div>
          ) : !currentCard ? (
            <div className="surface-card rounded-3xl p-10 text-center space-y-3">
              <CheckCircle2 className="h-10 w-10 mx-auto text-emerald-500" />
              <h2 className="text-lg font-bold">All caught up for today!</h2>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                You reviewed every due card in your deck ({progress.srsCards.length} total saved).
              </p>
            </div>
          ) : (
            <div className="surface-card rounded-3xl p-6 sm:p-10 space-y-6 text-center">
              <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                <span className="uppercase font-mono">{currentCard.source}</span>
                <button
                  type="button"
                  onClick={() => {
                    removeSrsCard(currentCard.id);
                    setFlipped(false);
                  }}
                  className="inline-flex items-center gap-1 cursor-pointer hover:opacity-75"
                  style={{ color: 'var(--rose)' }}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>

              <div className="py-5 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  {idFirst
                    ? 'Say this naturally in English aloud!'
                    : 'What does this mean in natural Indonesian?'}
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold leading-snug">
                  {idFirst ? currentCard.idText : currentCard.en}
                </div>

                {/* Optional ELSA mic check right on flashcard */}
                {isSpeechRecognitionSupported() && idFirst && (
                  <div className="pt-2 space-y-2">
                    <button
                      type="button"
                      onClick={toggleSrsMic}
                      className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer"
                      style={{
                        backgroundColor: srsMicActive ? 'var(--rose)' : 'var(--bg-subtle)',
                        color: srsMicActive ? '#fff' : 'var(--text-primary)',
                      }}
                    >
                      <Mic className="h-3.5 w-3.5" />
                      {srsMicActive ? 'Listening... Stop' : 'Speak Answer with Mic'}
                    </button>
                    {srsMicEval && (
                      <div className="text-xs space-y-1">
                        <div className="font-bold" style={{ color: 'var(--accent)' }}>
                          Clarity Match: {srsMicEval.score}% — &ldquo;{srsMicTranscript}&rdquo;
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {!flipped ? (
                <button
                  type="button"
                  onClick={() => {
                    setFlipped(true);
                    void speakText(currentCard.en, {
                      rate: progress.preferences.speechRate,
                    });
                  }}
                  className="w-full sm:w-auto rounded-2xl px-8 py-3.5 text-sm font-bold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Show Answer &amp; Listen
                </button>
              ) : (
                <div className="space-y-6 pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="space-y-2">
                    <div className="text-2xl font-extrabold" style={{ color: 'var(--accent)' }}>
                      {idFirst ? currentCard.en : currentCard.idText}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void speakText(currentCard.en, {
                          rate: progress.preferences.speechRate,
                        })
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                      style={{ color: 'var(--accent)' }}
                    >
                      <Volume2 className="h-4 w-4" /> Replay Audio
                    </button>

                    {currentCard.contextEn && (
                      <div
                        className="rounded-xl p-3.5 max-w-lg mx-auto text-xs space-y-1 text-left mt-3"
                        style={{ backgroundColor: 'var(--bg-subtle)' }}
                      >
                        <p className="font-semibold">&ldquo;{currentCard.contextEn}&rdquo;</p>
                        {currentCard.contextId && (
                          <p style={{ color: 'var(--text-secondary)' }}>
                            {currentCard.contextId}
                          </p>
                        )}
                      </div>
                    )}
                    {currentCard.note && (
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        💡 {currentCard.note}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-4 gap-2 max-w-md mx-auto">
                    {(
                      [
                        ['again', 'Again', '#be123c'],
                        ['hard', 'Hard', '#d97706'],
                        ['good', 'Good', '#0f766e'],
                        ['easy', 'Easy', '#059669'],
                      ] as const
                    ).map(([rating, label, color]) => (
                      <button
                        key={rating}
                        type="button"
                        onClick={() => handleRate(rating)}
                        className="rounded-xl py-2.5 px-2 text-white flex flex-col items-center gap-0.5 cursor-pointer hover:opacity-90"
                        style={{ backgroundColor: color }}
                      >
                        <span className="text-xs font-bold">{label}</span>
                        <span className="text-[10px] opacity-85 font-mono">
                          {previewNextInterval(currentCard, rating)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
