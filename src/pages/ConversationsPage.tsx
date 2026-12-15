import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Headphones,
  Info,
  MessageCircle,
  Mic,
  Play,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Square,
  Users,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { HighlightText } from '../components/HighlightText';
import { VoiceRecorder } from '../components/VoiceRecorder';
import { useApp } from '../context/AppContext';
import {
  estimateShadowPauseMs,
  evaluateSpokenLine,
  formatSpeechError,
  isSpeechRecognitionSupported,
  prefetchSpeech,
  speakText,
  startSpeechCheck,
  stopSpeaking,
  type SpeechEvaluation,
} from '../lib/speech';
import type { Conversation, Level, QuickExchange } from '../types/content';

interface ConversationsPageProps {
  conversations: Conversation[];
  quickExchanges: QuickExchange[];
  initialId?: string;
  initialSubTab?: 'full' | 'quick';
}

type DisplayMode = 'both' | 'blur-id' | 'hide-en';
type PlayMode = 'idle' | 'listen' | 'shadow' | 'roleplay';

const FULL_PAGE_SIZE = 18;
const QUICK_PAGE_SIZE = 20;

export const ConversationsPage: React.FC<ConversationsPageProps> = ({
  conversations,
  quickExchanges,
  initialId,
  initialSubTab,
}) => {
  const {
    progress,
    toggleConversationDone,
    toggleQuickExchangeDone,
    incrementShadowing,
    addXp,
    addSrsCard,
    isCardInDeck,
  } = useApp();

  const [subTab, setSubTab] = useState<'full' | 'quick'>(initialSubTab ?? 'full');
  const [selectedId, setSelectedId] = useState<string | null>(initialId ?? null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [levelFilter, setLevelFilter] = useState<'All' | Level>('All');
  const [fullPage, setFullPage] = useState(1);

  // Quick exchanges state
  const [quickSearch, setQuickSearch] = useState('');
  const [quickCat, setQuickCat] = useState('All');
  const [quickLevel, setQuickLevel] = useState<'All' | Level>('All');
  const [quickPage, setQuickPage] = useState(1);
  const [quickDisplay, setQuickDisplay] = useState<DisplayMode>('both');
  const [quickRevealed, setQuickRevealed] = useState<Record<string, boolean>>({});
  const [activeQuickId, setActiveQuickId] = useState<string | null>(null);
  const [activeQuickTurn, setActiveQuickTurn] = useState<number | null>(null);
  const [quickCruiseActive, setQuickCruiseActive] = useState(false);
  const [quickShadowGap, setQuickShadowGap] = useState(false);

  // Studio controls (Full Dialogues)
  const [displayMode, setDisplayMode] = useState<DisplayMode>(
    progress.preferences.defaultDisplayMode
  );
  const [revealedLines, setRevealedLines] = useState<Record<number, boolean>>({});
  const [speed, setSpeed] = useState(progress.preferences.speechRate);
  const [playMode, setPlayMode] = useState<PlayMode>('idle');
  const [roleplayUserSpeaker, setRoleplayUserSpeaker] = useState<'A' | 'B'>('B');
  const [activeLineIdx, setActiveLineIdx] = useState<number | null>(null);
  const [shadowState, setShadowState] = useState<{
    phase: 'listening' | 'repeating';
    progressPct: number;
  } | null>(null);
  const [showRecorder, setShowRecorder] = useState(false);

  // Per-line ELSA-style speech recognition check
  const [micLineIdx, setMicLineIdx] = useState<number | null>(null);
  const [micListening, setMicListening] = useState(false);
  const [micTranscript, setMicTranscript] = useState('');
  const [micEval, setMicEval] = useState<SpeechEvaluation | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const stopMicRef = useRef<((abort?: boolean) => void) | null>(null);
  const micSessionRef = useRef(0);

  const playRunRef = useRef(0);
  const lineRefs = useRef<(HTMLDivElement | null)[]>([]);
  const toolbarRef = useRef<HTMLDivElement | null>(null);

  const scrollLineIntoSafeView = (el: HTMLDivElement | null) => {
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
    if (initialId) {
      setSubTab('full');
      setSelectedId(initialId);
    }
  }, [initialId]);

  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    return () => {
      playRunRef.current += 1;
      micSessionRef.current += 1;
      stopSpeaking();
      stopMicRef.current?.(true);
      stopMicRef.current = null;
    };
  }, [selectedId, subTab]);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(conversations.map((c) => c.category)))],
    [conversations]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (category !== 'All' && c.category !== category) return false;
      if (levelFilter !== 'All' && c.level !== levelFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.keyChunks.some(
          (k) =>
            k.phrase.toLowerCase().includes(q) ||
            k.meaningId.toLowerCase().includes(q)
        )
      );
    });
  }, [conversations, search, category, levelFilter]);

  const fullTotalPages = Math.max(1, Math.ceil(filtered.length / FULL_PAGE_SIZE));
  const safeFullPage = Math.min(fullPage, fullTotalPages);
  const fullPageItems = filtered.slice(
    (safeFullPage - 1) * FULL_PAGE_SIZE,
    safeFullPage * FULL_PAGE_SIZE
  );

  // Quick exchanges filters
  const quickCategories = useMemo(
    () => ['All', ...Array.from(new Set(quickExchanges.map((q) => q.category)))],
    [quickExchanges]
  );

  const filteredQuick = useMemo(() => {
    const q = quickSearch.trim().toLowerCase();
    return quickExchanges.filter((item) => {
      if (quickCat !== 'All' && item.category !== quickCat) return false;
      if (quickLevel !== 'All' && item.level !== quickLevel) return false;
      if (!q) return true;
      return (
        item.situation.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.keyPhrase.toLowerCase().includes(q) ||
        item.keyMeaningId.toLowerCase().includes(q) ||
        item.turns.some(
          (t) => t.en.toLowerCase().includes(q) || t.id.toLowerCase().includes(q)
        )
      );
    });
  }, [quickExchanges, quickSearch, quickCat, quickLevel]);

  const quickTotalPages = Math.max(1, Math.ceil(filteredQuick.length / QUICK_PAGE_SIZE));
  const safeQuickPage = Math.min(quickPage, quickTotalPages);
  const quickPageItems = filteredQuick.slice(
    (safeQuickPage - 1) * QUICK_PAGE_SIZE,
    safeQuickPage * QUICK_PAGE_SIZE
  );

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === selectedId) ?? null,
    [conversations, selectedId]
  );

  // Pre-warm opening lines (Speaker A immediately, Speaker B staggered 350ms) so Turn 1->2 handoff has 0ms network gap.
  useEffect(() => {
    if (!activeConv || progress.preferences.ttsEngine !== 'neural') return;
    const warmLine = (idx: number) => {
      const line = activeConv.lines[idx];
      if (!line) return;
      const speaker =
        activeConv.speakers.find((s) => s.id === line.speaker) ?? activeConv.speakers[0];
      prefetchSpeech(line.en, {
        rate: speed,
        gender: speaker.voiceGender,
        speaker: line.speaker,
        voiceName:
          line.speaker === 'A'
            ? progress.preferences.voiceNameA || undefined
            : progress.preferences.voiceNameB || undefined,
        avoidVoiceName:
          line.speaker === 'B' ? progress.preferences.voiceNameA || undefined : undefined,
      });
    };
    warmLine(0);
    const timer = window.setTimeout(() => warmLine(1), 350);
    return () => window.clearTimeout(timer);
  }, [
    activeConv,
    progress.preferences.ttsEngine,
    speed,
    progress.preferences.voiceNameA,
    progress.preferences.voiceNameB,
    progress.preferences.neuralVoiceA,
    progress.preferences.neuralVoiceB,
  ]);

  const stopPlayback = () => {
    playRunRef.current += 1;
    stopSpeaking();
    setPlayMode('idle');
    setActiveLineIdx(null);
    setShadowState(null);
    setActiveQuickId(null);
    setActiveQuickTurn(null);
    setQuickCruiseActive(false);
  };

  const waitWithProgress = (
    ms: number,
    runId: number,
    onProgress: (pct: number) => void
  ) =>
    new Promise<boolean>((resolve) => {
      const start = performance.now();
      const tick = () => {
        if (playRunRef.current !== runId) {
          resolve(false);
          return;
        }
        const elapsed = performance.now() - start;
        const pct = Math.min(100, (elapsed / ms) * 100);
        onProgress(pct);
        if (elapsed >= ms) {
          resolve(true);
        } else {
          window.requestAnimationFrame(tick);
        }
      };
      window.requestAnimationFrame(tick);
    });

  const getLineSpeakOpts = (
    conv: Conversation,
    lineIndex: number,
    customRate?: number
  ) => {
    const line = conv.lines[lineIndex];
    const speaker = conv.speakers.find((s) => s.id === line.speaker) ?? conv.speakers[0];
    const voiceName =
      line.speaker === 'A'
        ? progress.preferences.voiceNameA || undefined
        : progress.preferences.voiceNameB || undefined;
    const avoidVoiceName =
      line.speaker === 'B'
        ? progress.preferences.voiceNameA || undefined
        : undefined;

    return {
      rate: customRate ?? speed,
      gender: speaker.voiceGender,
      speaker: line.speaker,
      voiceName,
      avoidVoiceName,
    };
  };

  const speakSingleLine = async (
    conv: Conversation,
    lineIndex: number,
    customRate?: number,
    prefetchIndices?: number[]
  ) => {
    const line = conv.lines[lineIndex];
    const prefetchNext = (prefetchIndices ?? [])
      .map((idx) =>
        conv.lines[idx]
          ? { text: conv.lines[idx].en, opts: getLineSpeakOpts(conv, idx, customRate) }
          : null
      )
      .filter((x): x is NonNullable<typeof x> => x !== null);
    await speakText(line.en, {
      ...getLineSpeakOpts(conv, lineIndex, customRate),
      prefetchNext: prefetchNext.length > 0 ? prefetchNext : undefined,
    });
  };

  const runSequence = async (mode: 'listen' | 'shadow' | 'roleplay') => {
    if (!activeConv) return;
    stopPlayback();
    stopMicRef.current?.(true);
    stopMicRef.current = null;
    setMicListening(false);
    const runId = ++playRunRef.current;
    setPlayMode(mode);

    for (let i = 0; i < activeConv.lines.length; i++) {
      if (playRunRef.current !== runId) return;
      const line = activeConv.lines[i];
      setActiveLineIdx(i);
      // Defer scroll one frame when playback just started so the compact sticky toolbar height is measured accurately.
      window.requestAnimationFrame(() => scrollLineIntoSafeView(lineRefs.current[i]));

      const isUserRoleTurn = mode === 'roleplay' && line.speaker === roleplayUserSpeaker;

      if (isUserRoleTurn) {
        // Prepare the partner's next reply in parallel while the user speaks.
        const nextLine = activeConv.lines[i + 1];
        if (nextLine && nextLine.speaker !== roleplayUserSpeaker) {
          prefetchSpeech(nextLine.en, getLineSpeakOpts(activeConv, i + 1));
        }
        setShadowState({ phase: 'repeating', progressPct: 0 });
        const gapMs = estimateShadowPauseMs(
          line.en,
          speed,
          progress.preferences.shadowPauseMultiplier * 1.25
        );
        const ok = await waitWithProgress(gapMs, runId, (pct) =>
          setShadowState({ phase: 'repeating', progressPct: pct })
        );
        if (!ok) return;
      } else {
        setShadowState({ phase: 'listening', progressPct: 0 });
        const prefetchIndices = [i + 1, i + 2].filter((idx) => {
          const upcoming = activeConv.lines[idx];
          return (
            Boolean(upcoming) &&
            !(mode === 'roleplay' && upcoming.speaker === roleplayUserSpeaker)
          );
        });
        await speakSingleLine(activeConv, i, undefined, prefetchIndices);
        if (playRunRef.current !== runId) return;

        if (mode === 'shadow') {
          const gapMs = estimateShadowPauseMs(
            line.en,
            speed,
            progress.preferences.shadowPauseMultiplier
          );
          const ok = await waitWithProgress(gapMs, runId, (pct) =>
            setShadowState({ phase: 'repeating', progressPct: pct })
          );
          if (!ok) return;
        } else {
          const ok = await waitWithProgress(180, runId, () => {});
          if (!ok) return;
        }
      }
    }

    if (playRunRef.current === runId) {
      if (mode === 'shadow' || mode === 'roleplay') {
        incrementShadowing();
      } else {
        addXp(10);
      }
      setPlayMode('idle');
      setActiveLineIdx(null);
      setShadowState(null);
    }
  };

  // Play a single Quick Exchange (or cruise through the current page hands-free!)
  const playQuickExchange = async (item: QuickExchange, shadow = false) => {
    stopPlayback();
    const runId = ++playRunRef.current;
    await playQuickOne(item, runId, shadow);
    if (playRunRef.current === runId) {
      setActiveQuickId(null);
      setActiveQuickTurn(null);
    }
  };

  const getQuickTurnOpts = (turn: QuickExchange['turns'][number]) => ({
    rate: speed,
    gender: (turn.speaker === 'A' ? 'female' : 'male') as 'female' | 'male',
    speaker: turn.speaker,
    voiceName:
      turn.speaker === 'A'
        ? progress.preferences.voiceNameA || undefined
        : progress.preferences.voiceNameB || undefined,
    avoidVoiceName:
      turn.speaker === 'B' ? progress.preferences.voiceNameA || undefined : undefined,
  });

  const playQuickOne = async (
    item: QuickExchange,
    runId: number,
    shadow: boolean
  ): Promise<boolean> => {
    setActiveQuickId(item.id);
    for (let t = 0; t < item.turns.length; t++) {
      if (playRunRef.current !== runId) return false;
      const turn = item.turns[t];
      const nextTurn = item.turns[t + 1];
      setActiveQuickTurn(t);
      await speakText(turn.en, {
        ...getQuickTurnOpts(turn),
        prefetchNext: nextTurn
          ? { text: nextTurn.en, opts: getQuickTurnOpts(nextTurn) }
          : undefined,
      });
      if (playRunRef.current !== runId) return false;
      const pauseMs = shadow
        ? estimateShadowPauseMs(turn.en, speed, progress.preferences.shadowPauseMultiplier)
        : 150;
      const ok = await waitWithProgress(pauseMs, runId, () => {});
      if (!ok) return false;
    }
    return true;
  };

  const startQuickCruise = async () => {
    if (quickPageItems.length === 0) return;
    stopPlayback();
    const runId = ++playRunRef.current;
    setQuickCruiseActive(true);
    for (const item of quickPageItems) {
      if (playRunRef.current !== runId) return;
      const ok = await playQuickOne(item, runId, quickShadowGap);
      if (!ok) return;
      const gapOk = await waitWithProgress(850, runId, () => {});
      if (!gapOk) return;
    }
    if (playRunRef.current === runId) {
      addXp(15);
      setQuickCruiseActive(false);
      setActiveQuickId(null);
      setActiveQuickTurn(null);
    }
  };

  const closeMic = () => {
    micSessionRef.current += 1;
    stopMicRef.current?.(true);
    stopMicRef.current = null;
    setMicLineIdx(null);
    setMicListening(false);
    setMicTranscript('');
    setMicEval(null);
    setMicError(null);
  };

  const toggleLineMic = (idx: number, targetText: string) => {
    if (micLineIdx === idx && micListening) {
      stopMicRef.current?.(false);
      setMicListening(false);
      return;
    }

    stopPlayback();
    const sessionId = ++micSessionRef.current;
    stopMicRef.current?.(true);
    stopMicRef.current = null;

    setMicLineIdx(idx);
    setMicListening(true);
    setMicTranscript('');
    setMicEval(null);
    setMicError(null);

    const stopFn = startSpeechCheck(
      (transcript) => {
        if (micSessionRef.current !== sessionId) return;
        setMicError(null);
        setMicTranscript(transcript);
        setMicEval(evaluateSpokenLine(targetText, transcript));
      },
      () => {
        if (micSessionRef.current !== sessionId) return;
        stopMicRef.current = null;
        setMicListening(false);
      },
      (errCode) => {
        if (micSessionRef.current !== sessionId) return;
        setMicError(formatSpeechError(errCode));
        setMicListening(false);
      }
    );

    if (stopFn) {
      stopMicRef.current = stopFn;
    } else {
      setMicListening(false);
    }
  };

  // Detailed Full Dialogue Studio View
  if (activeConv) {
    const isDone = progress.completedConversations.includes(activeConv.id);
    const speakerMap = {
      A: activeConv.speakers.find((s) => s.id === 'A') ?? activeConv.speakers[0],
      B: activeConv.speakers.find((s) => s.id === 'B') ?? activeConv.speakers[1],
    };

    return (
      <div className="space-y-4 sm:space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              stopPlayback();
              closeMic();
              setSelectedId(null);
              setRevealedLines({});
            }}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold cursor-pointer hover:opacity-75"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ArrowLeft className="h-4 w-4" /> Back to Conversations
          </button>

          <button
            type="button"
            onClick={() => toggleConversationDone(activeConv.id)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
            style={{
              backgroundColor: isDone ? 'var(--accent)' : 'var(--bg-subtle)',
              color: isDone ? '#ffffff' : 'var(--text-primary)',
            }}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isDone ? 'Completed (+25 XP)' : 'Mark as Practiced (+25 XP)'}
          </button>
        </div>

        {/* Header Card */}
        <div className="surface-card rounded-xl p-4 sm:p-5 space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span
              className="font-semibold px-2 py-0.5 rounded-md"
              style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent)' }}
            >
              {activeConv.category}
            </span>
            <span
              className="font-semibold px-2 py-0.5 rounded-md"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
            >
              {activeConv.level}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              {activeConv.lines.length} lines • ~{activeConv.durationMin} min
            </span>
          </div>

          <div>
            <h1 className="text-lg sm:text-xl font-bold leading-snug">{activeConv.title}</h1>
            <p className="text-xs sm:text-[13px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {activeConv.subtitle}
            </p>
            <p className="text-[11px] mt-1 italic" style={{ color: 'var(--text-muted)' }}>
              Setting: {activeConv.setting}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 pt-0.5">
            {activeConv.speakers.map((sp) => (
              <div
                key={sp.id}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px]"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <span
                  className="h-4 w-4 rounded-full flex items-center justify-center font-bold text-[10px] text-white shrink-0"
                  style={{
                    backgroundColor: sp.id === 'A' ? 'var(--accent)' : 'var(--amber-bright)',
                  }}
                >
                  {sp.id}
                </span>
                <span className="font-semibold">{sp.name}</span>
                <span style={{ color: 'var(--text-muted)' }}>({sp.role})</span>
              </div>
            ))}
          </div>
        </div>

        {/* Sticky Practice Toolbar (compact on mobile while playing so active line is never covered) */}
        <div
          ref={toolbarRef}
          className={`surface-card rounded-xl p-2.5 sm:p-3 z-20 space-y-2 ${
            playMode !== 'idle' ? 'sticky top-14' : 'sm:sticky sm:top-14'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {playMode === 'idle' ? (
                <>
                  <button
                    type="button"
                    onClick={() => void runSequence('listen')}
                    className="btn-3d btn-3d-sky px-3 py-1.5 text-xs"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" /> Listen All
                  </button>
                  <button
                    type="button"
                    onClick={() => void runSequence('shadow')}
                    className="btn-3d btn-3d-amber px-3 py-1.5 text-xs"
                    title="Plays each line, then pauses so you repeat aloud"
                  >
                    <Repeat className="h-3.5 w-3.5" /> Shadowing Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => void runSequence('roleplay')}
                    className="btn-3d btn-3d-violet px-3 py-1.5 text-xs"
                  >
                    <Users className="h-3.5 w-3.5" /> Roleplay as {speakerMap[roleplayUserSpeaker].name}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRoleplayUserSpeaker((prev) => (prev === 'A' ? 'B' : 'A'))
                    }
                    className="text-[11px] font-semibold px-2 py-1 rounded-lg cursor-pointer hover:underline"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Swap Role (A/B)
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={stopPlayback}
                  className="btn-3d btn-3d-rose px-3 py-1.5 text-xs"
                >
                  <Square className="h-3.5 w-3.5 fill-current" /> Stop ({playMode})
                </button>
              )}
            </div>

            <div
              className={`${
                playMode !== 'idle' ? 'hidden sm:flex' : 'flex'
              } flex-wrap items-center gap-1.5`}
            >
              <div
                className="inline-flex rounded-lg p-0.5 text-[11px]"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                {[0.78, 0.94, 1.08].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSpeed(r)}
                    className="px-2 py-1 rounded-md font-mono font-semibold cursor-pointer transition-colors"
                    style={{
                      backgroundColor: speed === r ? 'var(--bg-surface)' : 'transparent',
                      color: speed === r ? 'var(--accent)' : 'var(--text-muted)',
                    }}
                  >
                    {r === 0.78 ? 'Slow' : r === 0.94 ? 'Natural' : 'Fast'}
                  </button>
                ))}
              </div>

              <div
                className="inline-flex rounded-lg p-0.5 text-[11px]"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                {(
                  [
                    ['both', 'EN + ID'],
                    ['blur-id', 'Blur ID'],
                    ['hide-en', 'Speak from ID'],
                  ] as const
                ).map(([modeKey, label]) => (
                  <button
                    key={modeKey}
                    type="button"
                    onClick={() => {
                      setDisplayMode(modeKey);
                      setRevealedLines({});
                    }}
                    className="px-2 py-1 rounded-md font-semibold cursor-pointer transition-colors"
                    style={{
                      backgroundColor:
                        displayMode === modeKey ? 'var(--bg-surface)' : 'transparent',
                      color:
                        displayMode === modeKey ? 'var(--accent)' : 'var(--text-muted)',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowRecorder((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: showRecorder ? 'var(--bg-amber-soft)' : 'transparent',
                  borderColor: 'var(--border-subtle)',
                  color: showRecorder ? 'var(--amber)' : 'var(--text-secondary)',
                }}
              >
                <Mic className="h-3.5 w-3.5" /> Recorder
              </button>
            </div>
          </div>

          {shadowState && activeLineIdx !== null && (
            <div className="space-y-1 pt-0.5">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span
                  style={{
                    color:
                      shadowState.phase === 'repeating'
                        ? 'var(--amber)'
                        : 'var(--accent)',
                  }}
                >
                  {shadowState.phase === 'repeating'
                    ? playMode === 'roleplay'
                      ? `Your turn! Speak line #${activeLineIdx + 1} aloud...`
                      : `Repeat line #${activeLineIdx + 1} aloud now!`
                    : `Listening to line #${activeLineIdx + 1}...`}
                </span>
                <span style={{ color: 'var(--text-muted)' }}>
                  Line {activeLineIdx + 1} / {activeConv.lines.length}
                </span>
              </div>
              {shadowState.phase === 'repeating' && (
                <div
                  className="h-1.5 w-full rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div
                    className="h-full transition-all duration-75 rounded-full"
                    style={{
                      width: `${shadowState.progressPct}%`,
                      backgroundColor: 'var(--amber-bright)',
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {showRecorder && <VoiceRecorder compact />}
        </div>

        {/* Dialogue Lines */}
        <div className="space-y-2.5">
          {activeConv.lines.map((line, idx) => {
            const sp = speakerMap[line.speaker];
            const isActive = activeLineIdx === idx;
            const isRevealed = Boolean(revealedLines[idx]);
            const cardId = `conv:${activeConv.id}:${idx}`;
            const inDeck = isCardInDeck(cardId);
            const isRoleUser =
              playMode === 'roleplay' && line.speaker === roleplayUserSpeaker;

            return (
              <div
                key={idx}
                ref={(el) => {
                  lineRefs.current[idx] = el;
                }}
                className="surface-card rounded-xl p-3.5 sm:p-4 space-y-2.5 transition-all"
                style={{
                  borderColor: isActive
                    ? isRoleUser
                      ? 'var(--amber-bright)'
                      : 'var(--accent)'
                    : 'var(--border-subtle)',
                  boxShadow: isActive
                    ? isRoleUser
                      ? '0 0 0 2px rgba(217, 119, 6, 0.16)'
                      : '0 0 0 2px rgba(15, 118, 110, 0.14)'
                    : undefined,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                      style={{
                        backgroundColor:
                          line.speaker === 'A' ? 'var(--accent)' : 'var(--amber-bright)',
                      }}
                    >
                      {line.speaker}
                    </span>
                    <span className="text-xs font-semibold truncate">{sp.name}</span>
                    {isRoleUser && (
                      <span
                        className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-md shrink-0"
                        style={{
                          backgroundColor: 'var(--bg-amber-soft)',
                          color: 'var(--amber)',
                        }}
                      >
                        Your Line
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void speakSingleLine(activeConv, idx)}
                      className="p-1.5 rounded-lg cursor-pointer hover:opacity-80 transition-opacity"
                      style={{
                        backgroundColor: 'var(--bg-accent-soft)',
                        color: 'var(--accent)',
                      }}
                      title="Play line"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void speakSingleLine(activeConv, idx, 0.74)}
                      className="px-2 py-1 rounded-lg text-[11px] font-mono font-semibold cursor-pointer hover:opacity-80 transition-opacity"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                      title="Play slowly (0.74x)"
                    >
                      0.7x
                    </button>
                    {isSpeechRecognitionSupported() && (
                      <button
                        type="button"
                        onClick={() => toggleLineMic(idx, line.en)}
                        className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                          micLineIdx === idx && micListening ? 'animate-pulse' : ''
                        }`}
                        style={{
                          backgroundColor:
                            micLineIdx === idx && micListening
                              ? 'var(--rose)'
                              : 'var(--bg-subtle)',
                          color:
                            micLineIdx === idx && micListening
                              ? '#fff'
                              : 'var(--text-secondary)',
                        }}
                        title={
                          micLineIdx === idx && micListening
                            ? 'Stop listening'
                            : 'ELSA-style word-by-word speaking check'
                        }
                      >
                        <Mic className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={inDeck}
                      onClick={() =>
                        addSrsCard({
                          id: cardId,
                          en: line.en,
                          idText: line.id,
                          note: line.note,
                          source: 'conversation',
                        })
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        color: 'var(--accent)',
                      }}
                    >
                      {inDeck ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <Plus className="h-3 w-3" />
                      )}
                      Deck
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {displayMode === 'hide-en' && !isRevealed ? (
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedLines((prev) => ({ ...prev, [idx]: true }))
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-dashed px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      style={{
                        borderColor: 'var(--border-strong)',
                        color: 'var(--accent)',
                      }}
                    >
                      <Eye className="h-3.5 w-3.5" /> Say it in English first — tap to reveal
                    </button>
                  ) : (
                    <div className="text-[15px] font-medium leading-relaxed">
                      <HighlightText
                        text={line.en}
                        highlights={line.chunks}
                        speechRate={speed}
                      />
                    </div>
                  )}

                  <div
                    onClick={() =>
                      setRevealedLines((prev) => ({ ...prev, [idx]: !prev[idx] }))
                    }
                    className={`text-xs sm:text-[13px] leading-relaxed ${
                      displayMode === 'blur-id' && !isRevealed
                        ? 'blur-reveal'
                        : ''
                    }`}
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {line.id}
                  </div>

                  {line.note && (
                    <div
                      className="flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] mt-1.5"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <Info
                        className="h-3.5 w-3.5 shrink-0 mt-0.5"
                        style={{ color: 'var(--accent)' }}
                      />
                      <span>{line.note}</span>
                    </div>
                  )}

                  {/* ELSA-style Word-by-Word Pronunciation Feedback */}
                  {micLineIdx === idx && (
                    <div
                      className="rounded-lg p-2.5 sm:p-3 text-xs space-y-2 mt-1.5"
                      style={{
                        backgroundColor: 'var(--bg-accent-soft)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[11px]">
                        <span
                          className="inline-flex items-center gap-1.5"
                          style={{ color: micListening ? 'var(--rose)' : 'var(--accent)' }}
                        >
                          {micListening && (
                            <span
                              className="h-2 w-2 rounded-full animate-pulse"
                              style={{ backgroundColor: 'var(--rose)' }}
                            />
                          )}
                          {micListening
                            ? micTranscript
                              ? 'Listening... keep speaking or tap Stop'
                              : 'Listening... speak the English line clearly!'
                            : micEval
                            ? 'Word-by-Word Clarity Check:'
                            : 'Mic stopped'}
                        </span>

                        <div className="flex items-center gap-1.5">
                          {micEval && (
                            <span
                              className="font-mono px-2 py-0.5 rounded-md text-white text-[11px]"
                              style={{
                                backgroundColor:
                                  micEval.score >= 80
                                    ? '#059669'
                                    : micEval.score >= 55
                                    ? '#d97706'
                                    : '#be123c',
                              }}
                            >
                              {micEval.score}% clarity
                            </span>
                          )}
                          {micListening ? (
                            <button
                              type="button"
                              onClick={() => toggleLineMic(idx, line.en)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-white cursor-pointer"
                              style={{ backgroundColor: 'var(--rose)' }}
                            >
                              <Square className="h-2.5 w-2.5 fill-current" /> Stop
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => toggleLineMic(idx, line.en)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  color: 'var(--accent)',
                                }}
                              >
                                <Mic className="h-3 w-3" /> Try Again
                              </button>
                              <button
                                type="button"
                                onClick={closeMic}
                                className="p-0.5 rounded-md cursor-pointer hover:opacity-70"
                                style={{ color: 'var(--text-muted)' }}
                                title="Close feedback"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      {micError && (
                        <p className="text-[11px] font-medium" style={{ color: 'var(--rose)' }}>
                          {micError}
                        </p>
                      )}
                      {micEval && (
                        <div className="flex flex-wrap gap-1">
                          {micEval.words.map((w, wi) => (
                            <span
                              key={wi}
                              className="px-1.5 py-0.5 rounded-md text-[11px] font-semibold"
                              style={{
                                backgroundColor: w.matched
                                  ? 'rgba(16, 185, 129, 0.16)'
                                  : 'rgba(225, 29, 72, 0.14)',
                                color: w.matched ? '#047857' : '#be123c',
                              }}
                            >
                              {w.raw}
                            </span>
                          ))}
                        </div>
                      )}
                      {micTranscript && (
                        <p className="text-[11px] italic opacity-80">
                          Heard: &ldquo;{micTranscript}&rdquo;
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Key Native Chunks & Cultural Note */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="surface-card rounded-xl p-4 lg:col-span-2 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <Sparkles className="h-4 w-4" style={{ color: 'var(--amber)' }} />
              Key Native Chunks from This Dialogue
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activeConv.keyChunks.map((chunk, idx) => {
                const cid = `chunk:${activeConv.id}:${idx}`;
                const saved = isCardInDeck(cid);
                return (
                  <div
                    key={idx}
                    className="rounded-lg p-3 border space-y-1"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-sm leading-snug">{chunk.phrase}</span>
                      <button
                        type="button"
                        onClick={() => void speakText(chunk.phrase, { rate: speed })}
                        className="p-1 rounded-md cursor-pointer shrink-0 hover:opacity-75"
                        style={{ color: 'var(--accent)' }}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-xs font-medium" style={{ color: 'var(--amber)' }}>
                      {chunk.meaningId}
                    </p>
                    {chunk.textbookAlt && (
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        Textbook: <span className="line-through">{chunk.textbookAlt}</span>
                      </p>
                    )}
                    {chunk.tip && (
                      <p className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                        {chunk.tip}
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={saved}
                      onClick={() =>
                        addSrsCard({
                          id: cid,
                          en: chunk.phrase,
                          idText: chunk.meaningId,
                          note: chunk.tip,
                          source: 'conversation',
                        })
                      }
                      className="text-[11px] font-semibold inline-flex items-center gap-1 pt-0.5 cursor-pointer disabled:opacity-50"
                      style={{ color: 'var(--accent)' }}
                    >
                      {saved ? 'Saved in Deck' : '+ Save to Deck'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="surface-card rounded-xl p-4 space-y-2.5 h-fit">
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <Headphones className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              Natural Speaking Vibe
            </h2>
            <p className="text-xs sm:text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {activeConv.culturalNote}
            </p>
            <div
              className="rounded-lg p-2.5 text-[11px] space-y-0.5"
              style={{ backgroundColor: 'var(--bg-amber-soft)', color: 'var(--amber)' }}
            >
              <div className="font-semibold">Pro Speaking Loop (Speak Method):</div>
              <div>1. Listen once with EN + ID</div>
              <div>2. Shadow at Natural speed</div>
              <div>3. Switch to &ldquo;Speak from ID&rdquo; or Roleplay!</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Library View (Full Dialogues + 1,000 Quick Exchanges Switcher)
  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold leading-tight">
            Natural Conversations ({(conversations.length + quickExchanges.length).toLocaleString()})
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {conversations.length} deep multi-turn dialogues + {quickExchanges.length.toLocaleString()} rapid real-life exchanges with Indonesian translations, shadowing &amp; roleplay.
          </p>
        </div>

        <div
          className="inline-flex rounded-lg p-0.5 border self-start sm:self-auto shrink-0"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => setSubTab('full')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors"
            style={{
              backgroundColor: subTab === 'full' ? 'var(--bg-surface)' : 'transparent',
              color: subTab === 'full' ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Full Dialogues ({conversations.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('quick')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors"
            style={{
              backgroundColor: subTab === 'quick' ? 'var(--bg-surface)' : 'transparent',
              color: subTab === 'quick' ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            <Zap className="h-3.5 w-3.5" />
            Quick Dialogues ({quickExchanges.length.toLocaleString()})
          </button>
        </div>
      </div>

      {/* SUBTAB 1: FULL DIALOGUES */}
      {subTab === 'full' && (
        <>
          <div className="surface-card rounded-xl p-3 space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search
                  className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setFullPage(1);
                  }}
                  placeholder="Search topic, situation, or native phrase..."
                  className="w-full rounded-lg border pl-8 pr-3 py-1.5 text-xs sm:text-[13px] outline-none"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
                {(['All', 'Everyday', 'Casual', 'Expressive'] as const).map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => {
                      setLevelFilter(lv);
                      setFullPage(1);
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer shrink-0 transition-colors"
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

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    setFullPage(1);
                  }}
                  className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor:
                      category === cat ? 'var(--bg-accent-soft)' : 'var(--bg-subtle)',
                    color: category === cat ? 'var(--accent)' : 'var(--text-secondary)',
                    border:
                      category === cat
                        ? '1px solid var(--accent)'
                        : '1px solid transparent',
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="text-[11px] flex items-center justify-between" style={{ color: 'var(--text-muted)' }}>
              <span>
                Showing <strong>{filtered.length}</strong> dialogues (page {safeFullPage} of {fullTotalPages})
              </span>
              <span>
                Practiced: <strong>{progress.completedConversations.length}</strong> / {conversations.length}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
            {fullPageItems.map((conv) => {
              const done = progress.completedConversations.includes(conv.id);
              return (
                <div
                  key={conv.id}
                  onClick={() => setSelectedId(conv.id)}
                  className="surface-card surface-card-interactive rounded-xl p-3.5 sm:p-4 flex flex-col justify-between gap-3 cursor-pointer group"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className="font-semibold px-2 py-0.5 rounded-md truncate max-w-[68%]"
                        style={{
                          backgroundColor: 'var(--bg-accent-soft)',
                          color: 'var(--accent)',
                        }}
                      >
                        {conv.category}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className="font-medium"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {conv.level}
                        </span>
                        {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
                      </div>
                    </div>

                    <h3 className="text-sm font-semibold leading-snug line-clamp-2 group-hover:underline">
                      {conv.title}
                    </h3>
                    <p
                      className="text-xs leading-relaxed line-clamp-2"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {conv.subtitle}
                    </p>

                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {conv.keyChunks.slice(0, 3).map((k, i) => (
                        <span
                          key={i}
                          className="text-[10px] px-1.5 py-0.5 rounded-md font-medium"
                          style={{
                            backgroundColor: 'var(--bg-subtle)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {k.phrase}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div
                    className="flex items-center justify-between pt-2.5 border-t text-[11px]"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                  >
                    <span className="truncate">
                      {conv.speakers[0].name} &amp; {conv.speakers[1].name} • {conv.lines.length} lines
                    </span>
                    <span className="font-semibold shrink-0 ml-2" style={{ color: 'var(--accent)' }}>
                      Practice →
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {fullTotalPages > 1 && (
            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={safeFullPage <= 1}
                onClick={() => {
                  setFullPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <span className="text-xs font-mono font-semibold" style={{ color: 'var(--text-secondary)' }}>
                {safeFullPage} / {fullTotalPages}
              </span>
              <button
                type="button"
                disabled={safeFullPage >= fullTotalPages}
                onClick={() => {
                  setFullPage((p) => Math.min(fullTotalPages, p + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {filtered.length === 0 && (
            <div className="surface-card rounded-xl p-8 text-center space-y-1.5">
              <EyeOff className="h-5 w-5 mx-auto" style={{ color: 'var(--text-muted)' }} />
              <p className="text-sm font-semibold">No conversations matched your filter.</p>
            </div>
          )}
        </>
      )}

      {/* SUBTAB 2: 1,000+ QUICK REAL-LIFE CONVERSATIONS */}
      {subTab === 'quick' && (
        <>
          <div className="surface-card rounded-xl p-3 space-y-2.5">
            <div className="flex flex-col md:flex-row gap-2">
              <div className="relative flex-1">
                <Search
                  className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                />
                <input
                  type="text"
                  value={quickSearch}
                  onChange={(e) => {
                    setQuickSearch(e.target.value);
                    setQuickPage(1);
                  }}
                  placeholder="Search 1,000+ quick exchanges (English, Indonesian, or situation)..."
                  className="w-full rounded-lg border pl-8 pr-3 py-1.5 text-xs sm:text-[13px] outline-none"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {!quickCruiseActive ? (
                  <button
                    type="button"
                    onClick={() => void startQuickCruise()}
                    className="btn-3d btn-3d-sky px-3 py-1.5 text-xs"
                  >
                    <Headphones className="h-3.5 w-3.5" /> Hands-Free Play Page
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopPlayback}
                    className="btn-3d btn-3d-rose px-3 py-1.5 text-xs"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" /> Stop Cruise
                  </button>
                )}

                <label
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer px-2.5 py-1.5 rounded-lg"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <input
                    type="checkbox"
                    checked={quickShadowGap}
                    onChange={(e) => setQuickShadowGap(e.target.checked)}
                    className="accent-teal-600"
                  />
                  Shadow Pause
                </label>

                <div
                  className="inline-flex rounded-lg p-0.5 text-[11px]"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  {(
                    [
                      ['both', 'EN + ID'],
                      ['blur-id', 'Blur ID'],
                      ['hide-en', 'Speak ID'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setQuickDisplay(k);
                        setQuickRevealed({});
                      }}
                      className="px-2 py-1 rounded-md font-semibold cursor-pointer transition-colors"
                      style={{
                        backgroundColor:
                          quickDisplay === k ? 'var(--bg-surface)' : 'transparent',
                        color: quickDisplay === k ? 'var(--accent)' : 'var(--text-muted)',
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {quickCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setQuickCat(cat);
                    setQuickPage(1);
                  }}
                  className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor:
                      quickCat === cat ? 'var(--bg-accent-soft)' : 'var(--bg-subtle)',
                    color: quickCat === cat ? 'var(--accent)' : 'var(--text-secondary)',
                    border:
                      quickCat === cat
                        ? '1px solid var(--accent)'
                        : '1px solid transparent',
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              <span>
                Showing <strong>{filteredQuick.length.toLocaleString()}</strong> quick conversations (page {safeQuickPage} of {quickTotalPages})
              </span>
              <div className="flex items-center gap-1">
                {(['All', 'Everyday', 'Casual', 'Expressive'] as const).map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => {
                      setQuickLevel(lv);
                      setQuickPage(1);
                    }}
                    className="px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors"
                    style={{
                      backgroundColor:
                        quickLevel === lv ? 'var(--accent)' : 'var(--bg-subtle)',
                      color: quickLevel === lv ? '#fff' : 'var(--text-secondary)',
                    }}
                  >
                    {lv}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Exchange Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {quickPageItems.map((item) => {
              const isPlayingCard = activeQuickId === item.id;
              const isDone = progress.completedQuickExchanges.includes(item.id);
              const deckId = `quick:${item.id}`;
              const inDeck = isCardInDeck(deckId);
              const revealed = Boolean(quickRevealed[item.id]);

              return (
                <div
                  key={item.id}
                  className="surface-card rounded-xl p-3.5 space-y-2.5 transition-all"
                  style={{
                    borderColor: isPlayingCard
                      ? 'var(--accent)'
                      : isDone
                      ? 'rgba(16, 185, 129, 0.4)'
                      : 'var(--border-subtle)',
                    boxShadow: isPlayingCard
                      ? '0 0 0 2px rgba(15, 118, 110, 0.14)'
                      : undefined,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span
                          className="font-semibold px-2 py-0.5 rounded-md"
                          style={{
                            backgroundColor: 'var(--bg-accent-soft)',
                            color: 'var(--accent)',
                          }}
                        >
                          {item.category}
                        </span>
                        <span
                          className="font-medium"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {item.level}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold leading-snug">{item.situation}</h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void playQuickExchange(item, false)}
                        className="p-1.5 rounded-lg cursor-pointer hover:opacity-80 transition-opacity"
                        style={{
                          backgroundColor: 'var(--bg-accent-soft)',
                          color: 'var(--accent)',
                        }}
                        title="Play mini dialogue"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void playQuickExchange(item, true)}
                        className="p-1.5 rounded-lg cursor-pointer hover:opacity-80 transition-opacity"
                        style={{
                          backgroundColor: 'var(--bg-amber-soft)',
                          color: 'var(--amber)',
                        }}
                        title="Shadow this mini dialogue (with repeat pauses)"
                      >
                        <Repeat className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Turns */}
                  <div className="space-y-1.5">
                    {item.turns.map((turn, ti) => {
                      const activeT = isPlayingCard && activeQuickTurn === ti;
                      return (
                        <div
                          key={ti}
                          className="rounded-lg px-2.5 py-1.5 text-xs space-y-0.5 transition-colors"
                          style={{
                            backgroundColor: activeT
                              ? 'var(--bg-accent-soft)'
                              : 'var(--bg-subtle)',
                          }}
                        >
                          <div className="flex items-start gap-2">
                            <span
                              className="h-4 w-4 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0 mt-0.5"
                              style={{
                                backgroundColor:
                                  turn.speaker === 'A'
                                    ? 'var(--accent)'
                                    : 'var(--amber-bright)',
                              }}
                            >
                              {turn.speaker}
                            </span>
                            <div className="flex-1 space-y-0.5 min-w-0">
                              {quickDisplay === 'hide-en' && !revealed ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setQuickRevealed((prev) => ({
                                      ...prev,
                                      [item.id]: true,
                                    }))
                                  }
                                  className="text-[11px] font-semibold underline cursor-pointer"
                                  style={{ color: 'var(--accent)' }}
                                >
                                  Tap to reveal English
                                </button>
                              ) : (
                                <p className="text-[13px] font-medium leading-snug">
                                  {turn.en}
                                </p>
                              )}
                              <p
                                onClick={() =>
                                  setQuickRevealed((prev) => ({
                                    ...prev,
                                    [item.id]: !prev[item.id],
                                  }))
                                }
                                className={`text-[11px] leading-snug ${
                                  quickDisplay === 'blur-id' && !revealed
                                    ? 'blur-reveal'
                                    : ''
                                }`}
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                {turn.id}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Footer: Key chunk + actions */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-[11px]"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="truncate max-w-[65%]">
                      <span className="font-semibold" style={{ color: 'var(--amber)' }}>
                        ★ {item.keyPhrase}
                      </span>{' '}
                      <span style={{ color: 'var(--text-muted)' }}>
                        — {item.keyMeaningId}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleQuickExchangeDone(item.id)}
                        className="inline-flex items-center gap-1 font-semibold cursor-pointer"
                        style={{
                          color: isDone ? '#059669' : 'var(--text-muted)',
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {isDone ? 'Done' : '+5 XP'}
                      </button>

                      <button
                        type="button"
                        disabled={inDeck}
                        onClick={() =>
                          addSrsCard({
                            id: deckId,
                            en: item.keyPhrase,
                            idText: item.keyMeaningId,
                            contextEn: item.turns.map((t) => `${t.speaker}: ${t.en}`).join(' / '),
                            contextId: item.turns.map((t) => `${t.speaker}: ${t.id}`).join(' / '),
                            source: 'conversation',
                          })
                        }
                        className="font-semibold cursor-pointer disabled:opacity-50"
                        style={{ color: 'var(--accent)' }}
                      >
                        {inDeck ? 'In Deck' : '+ Deck'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {quickTotalPages > 1 && (
            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={safeQuickPage <= 1}
                onClick={() => {
                  stopPlayback();
                  setQuickPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <span className="text-xs font-mono font-semibold" style={{ color: 'var(--text-secondary)' }}>
                {safeQuickPage} / {quickTotalPages}
              </span>
              <button
                type="button"
                disabled={safeQuickPage >= quickTotalPages}
                onClick={() => {
                  stopPlayback();
                  setQuickPage((p) => Math.min(quickTotalPages, p + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
