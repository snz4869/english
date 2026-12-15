import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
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
  X,
  Zap,
} from 'lucide-react';
import { VoiceRecorder } from '../components/VoiceRecorder';
import { useApp } from '../context/AppContext';
import {
  evaluateSpokenLine,
  formatSpeechError,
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
  const [selectedPickedPos, setSelectedPickedPos] = useState<number | null>(null);
  const [draggingPickedIdx, setDraggingPickedIdx] = useState<number | null>(null);
  const [builderStatus, setBuilderStatus] = useState<'playing' | 'correct' | 'wrong'>('playing');
  const [builderStreak, setBuilderStreak] = useState(0);
  const pickedPillRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const dragStateRef = useRef<{
    tokenIdx: number;
    currentPos: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  // --- TAB 4: SRS Flashcard + ELSA Mic Check ---
  const [flipped, setFlipped] = useState(false);
  const [idFirst, setIdFirst] = useState(true);
  const [srsMicActive, setSrsMicActive] = useState(false);
  const [srsMicTranscript, setSrsMicTranscript] = useState('');
  const [srsMicEval, setSrsMicEval] = useState<SpeechEvaluation | null>(null);
  const [srsMicError, setSrsMicError] = useState<string | null>(null);
  const stopSrsMicRef = useRef<((abort?: boolean) => void) | null>(null);
  const srsMicSessionRef = useRef(0);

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
      srsMicSessionRef.current += 1;
      stopSpeaking();
      stopSrsMicRef.current?.(true);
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

  const movePickedWord = (from: number, to: number) => {
    setPickedIndices((prev) => {
      if (from === to || from < 0 || to < 0 || from >= prev.length || to >= prev.length) {
        return prev;
      }
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
    setSelectedPickedPos(to);
    setBuilderStatus('playing');
  };

  const removePickedWord = (pos: number) => {
    setPickedIndices((prev) => prev.filter((_, i) => i !== pos));
    setSelectedPickedPos(null);
    setBuilderStatus('playing');
  };

  const handlePickedPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    tokenIdx: number,
    pos: number
  ) => {
    if (builderStatus === 'correct') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      tokenIdx,
      currentPos: pos,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
  };

  const handlePickedPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || builderStatus === 'correct') return;

    if (!drag.moved) {
      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      if (dist < 8) return;
      drag.moved = true;
      setDraggingPickedIdx(drag.tokenIdx);
      setSelectedPickedPos(drag.currentPos);
    }

    // Find the pill under (or horizontally closest on the same row to) the pointer.
    let targetPos = -1;
    let bestDist = Infinity;
    for (let i = 0; i < pickedIndices.length; i++) {
      const el = pickedPillRefs.current[i];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        targetPos = i;
        break;
      }
      const cy = (rect.top + rect.bottom) / 2;
      if (Math.abs(e.clientY - cy) <= rect.height * 0.9) {
        const cx = (rect.left + rect.right) / 2;
        const dx = Math.abs(e.clientX - cx);
        if (dx < bestDist && dx <= rect.width) {
          bestDist = dx;
          targetPos = i;
        }
      }
    }

    if (targetPos !== -1 && targetPos !== drag.currentPos) {
      const from = drag.currentPos;
      drag.currentPos = targetPos;
      movePickedWord(from, targetPos);
    }
  };

  const handlePickedPointerUp = (
    e: React.PointerEvent<HTMLButtonElement>,
    pos: number
  ) => {
    const drag = dragStateRef.current;
    dragStateRef.current = null;
    setDraggingPickedIdx(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!drag || drag.moved || builderStatus === 'correct') return;
    // Tap once to select for left/right nudging; tap the selected word again to remove it.
    if (selectedPickedPos === pos) {
      removePickedWord(pos);
    } else {
      setSelectedPickedPos(pos);
    }
  };

  const checkBuilderAnswer = () => {
    if (!builderQ) return;
    const built = pickedIndices.map((i) => builderQ.shuffled[i]).join(' ');
    const target = builderQ.tokens.join(' ');
    if (built === target) {
      setBuilderStatus('correct');
      setSelectedPickedPos(null);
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
    setSelectedPickedPos(null);
    setDraggingPickedIdx(null);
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
    srsMicSessionRef.current += 1;
    stopSrsMicRef.current?.(true);
    stopSrsMicRef.current = null;
    setSrsMicActive(false);
    setSrsMicTranscript('');
    setSrsMicEval(null);
    setSrsMicError(null);
    reviewSrsCard(currentCard.id, rating);
    setFlipped(false);
  };

  const toggleSrsMic = () => {
    if (!currentCard) return;
    if (srsMicActive) {
      stopSrsMicRef.current?.(false);
      setSrsMicActive(false);
      return;
    }
    const sessionId = ++srsMicSessionRef.current;
    stopSrsMicRef.current?.(true);
    stopSrsMicRef.current = null;
    setSrsMicActive(true);
    setSrsMicTranscript('');
    setSrsMicEval(null);
    setSrsMicError(null);
    const stopFn = startSpeechCheck(
      (transcript) => {
        if (srsMicSessionRef.current !== sessionId) return;
        setSrsMicError(null);
        setSrsMicTranscript(transcript);
        setSrsMicEval(evaluateSpokenLine(currentCard.en, transcript));
      },
      () => {
        if (srsMicSessionRef.current !== sessionId) return;
        stopSrsMicRef.current = null;
        setSrsMicActive(false);
      },
      (errCode) => {
        if (srsMicSessionRef.current !== sessionId) return;
        setSrsMicError(formatSpeechError(errCode));
        setSrsMicActive(false);
      }
    );
    if (stopFn) {
      stopSrsMicRef.current = stopFn;
    } else {
      setSrsMicActive(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5 max-w-3xl mx-auto">
      <div className="space-y-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight">
            Speaking Club &amp; Active Drills
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Four focused speaking trainers — reflex recall, timed monologues, chunk assembly &amp; spaced repetition.
          </p>
        </div>

        {/* 4-Mode Switcher */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl border"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {(
            [
              ['reflex', 'Reflex Drill', Headphones],
              ['monologue', `Monologue (${prompts.length})`, Mic],
              ['builder', 'Chunk Builder', Puzzle],
              ['srs', `SRS Deck (${dueCards.length})`, Layers],
            ] as const
          ).map(([key, label, Icon]) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  stopReflex();
                  setTab(key);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-all"
                style={{
                  backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  boxShadow: active ? 'var(--shadow-card)' : 'none',
                }}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: PIMSLEUR-STYLE HANDS-FREE REFLEX DRILL */}
      {tab === 'reflex' && currentReflex && (
        <div className="space-y-3.5">
          <div className="surface-card rounded-xl p-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={reflexSource}
                onChange={(e) => {
                  stopReflex();
                  setReflexSource(e.target.value as 'phrases' | 'quick');
                  setReflexCategory('All');
                  setReflexIdx(0);
                }}
                className="rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none"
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
                className="rounded-lg border px-2.5 py-1.5 text-xs font-medium max-w-[180px] outline-none"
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
                className="rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value={3}>3s gap (Fast)</option>
                <option value={4}>4s gap (Natural)</option>
                <option value={6}>6s gap (Relaxed)</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  stopReflex();
                  setReflexIdx(Math.floor(Math.random() * reflexPool.length));
                  setReflexPhase('think');
                }}
                className="p-1.5 rounded-lg border cursor-pointer hover:opacity-80"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-secondary)',
                }}
                title="Jump to random prompt"
              >
                <Shuffle className="h-3.5 w-3.5" />
              </button>
              {!reflexRunning ? (
                <button
                  type="button"
                  onClick={() => void runReflexLoop(reflexIdx)}
                  className="btn-3d btn-3d-green px-3.5 py-1.5 text-xs"
                >
                  <Play className="h-3.5 w-3.5 fill-current" /> Start Hands-Free
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopReflex}
                  className="btn-3d btn-3d-rose px-3.5 py-1.5 text-xs"
                >
                  <Square className="h-3.5 w-3.5 fill-current" /> Stop
                </button>
              )}
            </div>
          </div>

          {/* Reflex Stage */}
          <div className="surface-card rounded-xl p-4 sm:p-6 text-center space-y-5">
            <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
              <span
                className="font-semibold px-2 py-0.5 rounded-md"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
              >
                {currentReflex.category}
              </span>
              <span className="font-mono font-medium">
                {reflexCompleted} drilled (+{reflexCompleted * 5} XP)
              </span>
            </div>

            <div className="space-y-2 py-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Say this naturally in English before the timer finishes
              </div>
              <div className="text-xl sm:text-2xl font-bold leading-snug">
                {currentReflex.promptId}
              </div>
            </div>

            {/* Countdown bar */}
            <div className="max-w-sm mx-auto space-y-1.5">
              <div
                className="h-1.5 w-full rounded-full overflow-hidden"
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
              <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                {reflexRunning
                  ? reflexPhase === 'think'
                    ? 'Speak aloud now...'
                    : 'Listen & shadow the native version...'
                  : 'Press "Start Hands-Free" for automatic back-to-back audio training'}
              </div>
            </div>

            {reflexPhase === 'reveal' ? (
              <div
                className="rounded-xl p-4 max-w-lg mx-auto space-y-1.5 border animate-pop"
                style={{
                  backgroundColor: 'var(--bg-accent-soft)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="text-lg sm:text-xl font-bold leading-snug" style={{ color: 'var(--accent)' }}>
                  {currentReflex.answerEn}
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {currentReflex.exampleEn}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    void speakText(currentReflex.answerEn, {
                      rate: progress.preferences.speechRate,
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold pt-1 cursor-pointer hover:opacity-80"
                  style={{ color: 'var(--accent)' }}
                >
                  <Volume2 className="h-3.5 w-3.5" /> Replay
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setReflexPhase('reveal');
                    void speakText(currentReflex.answerEn, {
                      rate: progress.preferences.speechRate,
                    });
                  }}
                  className="rounded-lg border px-3.5 py-1.5 text-xs font-semibold cursor-pointer hover:opacity-85"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Reveal &amp; Listen
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReflexIdx((i) => (i + 1) % reflexPool.length);
                    setReflexPhase('think');
                    setReflexProgress(0);
                  }}
                  className="rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--text-secondary)',
                  }}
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
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 flex-1 min-w-0">
              {promptCategories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setPromptCat(c);
                    setPromptIdx(0);
                    setShowSample(false);
                  }}
                  className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor:
                      promptCat === c ? 'var(--bg-accent-soft)' : 'var(--bg-surface)',
                    color: promptCat === c ? 'var(--accent)' : 'var(--text-secondary)',
                    border:
                      promptCat === c
                        ? '1px solid var(--accent)'
                        : '1px solid var(--border-subtle)',
                  }}
                >
                  {c}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={pickRandomPrompt}
              className="shrink-0 btn-3d btn-3d-green px-3 py-1.5 text-xs"
            >
              <Shuffle className="h-3.5 w-3.5" /> Random
            </button>
          </div>

          <div className="surface-card rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-md"
                  style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
                >
                  {activePrompt.category}
                </span>
                <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  {activePrompt.level}
                </span>
              </div>

              <button
                type="button"
                onClick={() => togglePromptDone(activePrompt.id)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg cursor-pointer transition-colors border"
                style={{
                  backgroundColor: progress.completedPrompts.includes(activePrompt.id)
                    ? 'var(--bg-accent-soft)'
                    : 'var(--bg-subtle)',
                  color: progress.completedPrompts.includes(activePrompt.id)
                    ? 'var(--accent)'
                    : 'var(--text-secondary)',
                  borderColor: progress.completedPrompts.includes(activePrompt.id)
                    ? 'var(--accent)'
                    : 'var(--border-subtle)',
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {progress.completedPrompts.includes(activePrompt.id)
                  ? 'Practiced (+20 XP)'
                  : 'Mark Practiced (+20 XP)'}
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2.5">
                <h2 className="text-base sm:text-lg font-bold leading-snug">
                  {activePrompt.promptEn}
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    void speakText(activePrompt.promptEn, {
                      rate: progress.preferences.speechRate,
                    })
                  }
                  className="p-1.5 rounded-lg shrink-0 cursor-pointer hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--bg-accent-soft)',
                    color: 'var(--accent)',
                  }}
                  title="Listen to prompt"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="text-xs sm:text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {activePrompt.promptId}
              </p>
            </div>

            <div
              className="rounded-lg p-3 border flex flex-wrap items-center justify-between gap-2.5"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <span className="font-mono text-lg sm:text-xl font-bold tabular-nums">
                  {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}
                </span>
                <div className="flex items-center gap-1">
                  {[60, 90, 120].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        setTimerSec(sec);
                        setTimeLeft(sec);
                        setRunning(false);
                      }}
                      className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold cursor-pointer"
                      style={{
                        backgroundColor:
                          timerSec === sec ? 'var(--bg-surface)' : 'transparent',
                        color: timerSec === sec ? 'var(--accent)' : 'var(--text-muted)',
                        boxShadow: timerSec === sec ? 'var(--shadow-card)' : 'none',
                      }}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className={`btn-3d px-3.5 py-1.5 text-xs ${
                    running ? 'btn-3d-amber' : 'btn-3d-green'
                  }`}
                >
                  {running ? 'Pause Timer' : 'Start Timer'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setTimeLeft(timerSec);
                  }}
                  className="p-1.5 rounded-lg border cursor-pointer hover:opacity-80"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                  title="Reset timer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                Weave at least 2 of these natural chunks into your answer
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activePrompt.suggestedChunks.map((ch, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      void speakText(ch.en, { rate: progress.preferences.speechRate })
                    }
                    className="text-left rounded-lg p-2.5 border flex items-start justify-between gap-2 cursor-pointer hover:opacity-85 transition-opacity"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold leading-snug">{ch.en}</div>
                      <div className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--text-secondary)' }}>
                        {ch.id}
                      </div>
                    </div>
                    <Volume2 className="h-3.5 w-3.5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                  </button>
                ))}
              </div>
            </div>

            <VoiceRecorder label="Record your monologue — keep talking without pausing for small mistakes!" />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div
                className="rounded-lg p-3.5 border space-y-1.5"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="text-xs font-bold">Keep talking with these follow-ups</div>
                <ul className="space-y-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {activePrompt.followUps.map((f, i) => (
                    <li key={i}>• {f}</li>
                  ))}
                </ul>
              </div>

              <div
                className="rounded-lg p-3.5 border space-y-1.5"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Sample Casual Opener</span>
                  <button
                    type="button"
                    onClick={() => setShowSample((v) => !v)}
                    className="text-[11px] font-semibold cursor-pointer hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    {showSample ? 'Hide' : 'Show'}
                  </button>
                </div>
                {showSample ? (
                  <div className="space-y-1 text-xs">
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
                        className="p-1 rounded shrink-0 cursor-pointer hover:opacity-75"
                        style={{ color: 'var(--accent)' }}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {activePrompt.sampleOpenerId}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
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
        <div className="surface-card rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span
              className="font-semibold px-2.5 py-1 rounded-lg"
              style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent)' }}
            >
              {builderQ.phrase.category} • {builderQ.phrase.en}
            </span>
            <span
              className="inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-md"
              style={{ backgroundColor: 'var(--bg-amber-soft)', color: 'var(--amber)' }}
            >
              <Zap className="h-3 w-3" /> Streak: {builderStreak}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Build the natural English sentence for
            </div>
            <p className="text-lg sm:text-xl font-bold leading-snug">
              &ldquo;{builderQ.phrase.exampleId}&rdquo;
            </p>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Hint: uses <strong style={{ color: 'var(--text-primary)' }}>{builderQ.phrase.en}</strong> ({builderQ.phrase.idText})
            </p>
          </div>

          {/* Answer Drop Zone (drag any word left/right or tap to nudge/remove) */}
          <div className="space-y-2">
            <div
              className="min-h-[58px] rounded-xl border border-dashed p-3 flex flex-wrap gap-1.5 items-center"
              style={{
                borderColor:
                  builderStatus === 'correct'
                    ? 'var(--accent)'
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
                pickedIndices.map((idx, pos) => {
                  const isSelected = selectedPickedPos === pos && builderStatus !== 'correct';
                  const isDragging = draggingPickedIdx === idx;
                  return (
                    <button
                      key={idx}
                      ref={(el) => {
                        pickedPillRefs.current[pos] = el;
                      }}
                      type="button"
                      disabled={builderStatus === 'correct'}
                      onPointerDown={(e) => handlePickedPointerDown(e, idx, pos)}
                      onPointerMove={handlePickedPointerMove}
                      onPointerUp={(e) => handlePickedPointerUp(e, pos)}
                      onPointerCancel={() => {
                        dragStateRef.current = null;
                        setDraggingPickedIdx(null);
                      }}
                      className={`btn-3d btn-3d-sky px-3 py-1.5 text-xs sm:text-sm touch-none select-none ${
                        isDragging ? 'scale-105 opacity-90 cursor-grabbing' : 'cursor-grab'
                      }`}
                      style={
                        isSelected
                          ? {
                              boxShadow: '0 0 0 2px var(--amber-bright)',
                            }
                          : undefined
                      }
                      title="Drag left/right to reorder, or tap to move/remove"
                    >
                      {builderQ.shuffled[idx]}
                    </button>
                  );
                })
              )}
            </div>

            {builderStatus !== 'correct' && pickedIndices.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                {selectedPickedPos !== null && selectedPickedPos < pickedIndices.length ? (
                  <div
                    className="inline-flex flex-wrap items-center gap-1.5 rounded-lg px-2.5 py-1 border"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      &ldquo;{builderQ.shuffled[pickedIndices[selectedPickedPos]]}&rdquo;
                    </span>
                    <button
                      type="button"
                      disabled={selectedPickedPos <= 0}
                      onClick={() => movePickedWord(selectedPickedPos, selectedPickedPos - 1)}
                      className="inline-flex items-center gap-0.5 rounded-md px-2 py-0.5 text-[11px] font-semibold cursor-pointer disabled:opacity-35"
                      style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--accent)' }}
                      title="Geser ke kiri"
                    >
                      <ChevronLeft className="h-3 w-3" /> Kiri
                    </button>
                    <button
                      type="button"
                      disabled={selectedPickedPos >= pickedIndices.length - 1}
                      onClick={() => movePickedWord(selectedPickedPos, selectedPickedPos + 1)}
                      className="inline-flex items-center gap-0.5 rounded-md px-2 py-0.5 text-[11px] font-semibold cursor-pointer disabled:opacity-35"
                      style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--accent)' }}
                      title="Geser ke kanan"
                    >
                      Kanan <ChevronRight className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removePickedWord(selectedPickedPos)}
                      className="inline-flex items-center gap-0.5 rounded-md px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--bg-rose-soft)', color: 'var(--rose)' }}
                      title="Hapus kata ini"
                    >
                      <X className="h-3 w-3" /> Hapus
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Geser kata ke kiri/kanan langsung (drag) atau ketuk kata untuk tombol Kiri/Kanan/Hapus.
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Shuffled Word Bank */}
          <div className="flex flex-wrap gap-1.5">
            {builderQ.shuffled.map((tok, idx) => {
              const used = pickedIndices.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={used || builderStatus === 'correct'}
                  onClick={() => {
                    setPickedIndices((prev) => [...prev, idx]);
                    setSelectedPickedPos(null);
                    setBuilderStatus('playing');
                  }}
                  className="btn-3d btn-3d-surface px-3 py-1.5 text-xs sm:text-sm disabled:opacity-25"
                >
                  {tok}
                </button>
              );
            })}
          </div>

          {/* Feedback & Controls */}
          {builderStatus === 'correct' && (
            <div
              className="rounded-lg p-3 border flex flex-wrap items-center justify-between gap-2.5 animate-pop"
              style={{
                backgroundColor: 'var(--bg-accent-soft)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div>
                <div className="text-xs font-bold" style={{ color: 'var(--accent)' }}>
                  Spot on! +10 XP — Now say it out loud twice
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
                className="p-1.5 rounded-lg cursor-pointer hover:opacity-80"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--accent)' }}
                title="Listen to sentence"
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {builderStatus === 'wrong' && (
            <div
              className="rounded-lg p-3 border space-y-0.5 animate-pop"
              style={{
                backgroundColor: 'var(--bg-rose-soft)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="text-xs font-semibold" style={{ color: 'var(--rose)' }}>
                Close! Try reordering or check the natural order:
              </div>
              <p className="text-xs font-medium">{builderQ.phrase.exampleEn}</p>
            </div>
          )}

          <div
            className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => {
                setPickedIndices([]);
                setSelectedPickedPos(null);
                setBuilderStatus('playing');
              }}
              className="rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer hover:opacity-80"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
              }}
            >
              Reset Words
            </button>

            <div className="flex items-center gap-1.5">
              {builderStatus !== 'correct' ? (
                <button
                  type="button"
                  disabled={pickedIndices.length !== builderQ.tokens.length}
                  onClick={checkBuilderAnswer}
                  className="btn-3d btn-3d-green px-4 py-1.5 text-xs"
                >
                  Check Sentence
                </button>
              ) : (
                <button
                  type="button"
                  onClick={nextBuilderQuestion}
                  className="btn-3d btn-3d-sky px-4 py-1.5 text-xs"
                >
                  Next Challenge →
                </button>
              )}
              <button
                type="button"
                onClick={nextBuilderQuestion}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                Skip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SM-2 SPACED REPETITION DECK */}
      {tab === 'srs' && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Saved cards: <strong style={{ color: 'var(--text-primary)' }}>{progress.srsCards.length}</strong> • Due now:{' '}
              <strong style={{ color: 'var(--accent)' }}>{dueCards.length}</strong>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIdFirst((v) => !v);
                  setFlipped(false);
                }}
                className="rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                Mode: {idFirst ? 'ID → Speak EN' : 'EN → Recall ID'}
              </button>
              {progress.srsCards.length < 5 && (
                <button
                  type="button"
                  onClick={loadStarterDeck}
                  className="btn-3d btn-3d-green px-3 py-1.5 text-[11px]"
                >
                  + Load 15 Starter Chunks
                </button>
              )}
            </div>
          </div>

          {progress.srsCards.length === 0 ? (
            <div className="surface-card rounded-xl p-6 sm:p-8 text-center space-y-3">
              <Layers className="h-8 w-8 mx-auto" style={{ color: 'var(--accent)' }} />
              <h2 className="text-sm font-bold">Your Personal Flashcard Deck is Empty</h2>
              <p className="text-xs max-w-md mx-auto leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Tap <strong>+ Deck</strong> on any conversation line, quick exchange, story vocab, or phrase — or load 15 starter chunks right now.
              </p>
              <button
                type="button"
                onClick={loadStarterDeck}
                className="btn-3d btn-3d-green px-4 py-2 text-xs"
              >
                Load 15 Starter Chunks
              </button>
            </div>
          ) : !currentCard ? (
            <div className="surface-card rounded-xl p-6 sm:p-8 text-center space-y-2.5">
              <CheckCircle2 className="h-8 w-8 mx-auto" style={{ color: 'var(--accent)' }} />
              <h2 className="text-sm font-bold">All caught up for today!</h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                You reviewed every due card in your deck ({progress.srsCards.length} total saved).
              </p>
            </div>
          ) : (
            <div className="surface-card rounded-xl p-5 sm:p-6 space-y-5 text-center">
              <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
                <span
                  className="uppercase font-mono px-2 py-0.5 rounded font-semibold"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  {currentCard.source}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    removeSrsCard(currentCard.id);
                    setFlipped(false);
                  }}
                  className="inline-flex items-center gap-1 cursor-pointer hover:opacity-75 font-medium"
                  style={{ color: 'var(--rose)' }}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>

              <div className="py-3 space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  {idFirst
                    ? 'Say this naturally in English aloud'
                    : 'What does this mean in natural Indonesian?'}
                </div>
                <div className="text-xl sm:text-2xl font-bold leading-snug">
                  {idFirst ? currentCard.idText : currentCard.en}
                </div>

                {/* Optional ELSA mic check right on flashcard */}
                {isSpeechRecognitionSupported() && idFirst && (
                  <div className="pt-2 space-y-1.5">
                    <button
                      type="button"
                      onClick={toggleSrsMic}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
                      style={{
                        backgroundColor: srsMicActive ? 'var(--rose)' : 'var(--bg-subtle)',
                        borderColor: srsMicActive ? 'var(--rose)' : 'var(--border-subtle)',
                        color: srsMicActive ? '#fff' : 'var(--text-primary)',
                      }}
                    >
                      <Mic className="h-3.5 w-3.5" />
                      {srsMicActive ? 'Listening... Stop' : 'Speak Answer with Mic'}
                    </button>
                    {srsMicError && (
                      <p className="text-[11px] font-medium" style={{ color: 'var(--rose)' }}>
                        {srsMicError}
                      </p>
                    )}
                    {srsMicEval && (
                      <div className="text-xs">
                        <span
                          className="inline-block px-2.5 py-1 rounded-lg font-semibold"
                          style={{
                            backgroundColor: 'var(--bg-accent-soft)',
                            color: 'var(--accent)',
                          }}
                        >
                          Clarity Match: {srsMicEval.score}% — &ldquo;{srsMicTranscript}&rdquo;
                        </span>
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
                  className="btn-3d btn-3d-green w-full sm:w-auto px-6 py-2.5 text-xs sm:text-sm"
                >
                  Show Answer &amp; Listen
                </button>
              ) : (
                <div
                  className="space-y-4 pt-4 border-t animate-pop"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="space-y-2">
                    <div className="text-lg sm:text-xl font-bold leading-snug" style={{ color: 'var(--accent)' }}>
                      {idFirst ? currentCard.en : currentCard.idText}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void speakText(currentCard.en, {
                          rate: progress.preferences.speechRate,
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer hover:opacity-80"
                      style={{ color: 'var(--accent)' }}
                    >
                      <Volume2 className="h-3.5 w-3.5" /> Replay Audio
                    </button>

                    {currentCard.contextEn && (
                      <div
                        className="rounded-lg p-3 max-w-md mx-auto text-xs space-y-0.5 text-left border mt-2"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <p className="font-medium leading-relaxed">&ldquo;{currentCard.contextEn}&rdquo;</p>
                        {currentCard.contextId && (
                          <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                            {currentCard.contextId}
                          </p>
                        )}
                      </div>
                    )}
                    {currentCard.note && (
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        💡 {currentCard.note}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-4 gap-2 max-w-md mx-auto">
                    {(
                      [
                        ['again', 'Again', 'var(--bg-rose-soft)', 'var(--rose)'],
                        ['hard', 'Hard', 'var(--bg-amber-soft)', 'var(--amber)'],
                        ['good', 'Good', 'var(--bg-sky-soft)', 'var(--sky)'],
                        ['easy', 'Easy', 'var(--bg-accent-soft)', 'var(--accent)'],
                      ] as const
                    ).map(([rating, label, bg, fg]) => (
                      <button
                        key={rating}
                        type="button"
                        onClick={() => handleRate(rating)}
                        className="rounded-lg py-2 px-1.5 border flex flex-col items-center gap-0.5 cursor-pointer hover:opacity-85 transition-opacity"
                        style={{
                          backgroundColor: bg,
                          color: fg,
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <span className="text-xs font-bold">{label}</span>
                        <span className="text-[10px] opacity-80 font-mono">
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
