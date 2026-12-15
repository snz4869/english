import type { TtsEngine } from '../types/content';

export interface NeuralVoiceOption {
  id: string;
  label: string;
  accent: 'US' | 'UK' | 'AU';
  gender: 'female' | 'male';
}

export const NEURAL_VOICES: NeuralVoiceOption[] = [
  { id: 'en-US-AriaNeural', label: 'Aria (US Female · Natural & Fast)', accent: 'US', gender: 'female' },
  { id: 'en-US-JennyNeural', label: 'Jenny (US Female · Friendly)', accent: 'US', gender: 'female' },
  { id: 'en-US-AvaMultilingualNeural', label: 'Ava (US Female · Warm)', accent: 'US', gender: 'female' },
  { id: 'en-US-EmmaMultilingualNeural', label: 'Emma (US Female · Soft)', accent: 'US', gender: 'female' },
  { id: 'en-US-GuyNeural', label: 'Guy (US Male · Natural & Fast)', accent: 'US', gender: 'male' },
  { id: 'en-US-SteffanNeural', label: 'Steffan (US Male · Casual)', accent: 'US', gender: 'male' },
  { id: 'en-GB-SoniaNeural', label: 'Sonia (UK Female)', accent: 'UK', gender: 'female' },
  { id: 'en-GB-LibbyNeural', label: 'Libby (UK Female)', accent: 'UK', gender: 'female' },
  { id: 'en-GB-RyanNeural', label: 'Ryan (UK Male)', accent: 'UK', gender: 'male' },
  { id: 'en-AU-NatashaNeural', label: 'Natasha (AU Female)', accent: 'AU', gender: 'female' },
  { id: 'en-AU-WilliamNeural', label: 'William (AU Male)', accent: 'AU', gender: 'male' },
];

const NEURAL_VOICE_IDS = new Set(NEURAL_VOICES.map((v) => v.id));

export function isNeuralVoiceId(id?: string): boolean {
  return Boolean(id && NEURAL_VOICE_IDS.has(id));
}

export function pickNeuralVoice(
  preferredId: string | undefined,
  gender: 'female' | 'male' = 'female',
  avoidId?: string
): string {
  if (preferredId && NEURAL_VOICE_IDS.has(preferredId) && preferredId !== avoidId) {
    return preferredId;
  }
  const sameGender = NEURAL_VOICES.find((v) => v.gender === gender && v.id !== avoidId);
  if (sameGender) return sameGender.id;
  const distinct = NEURAL_VOICES.find((v) => v.id !== avoidId);
  return distinct ? distinct.id : 'en-US-AvaMultilingualNeural';
}

export interface RankedVoice {
  voice: SpeechSynthesisVoice;
  score: number;
  genderHint: 'female' | 'male' | 'unknown';
}

const FEMALE_HINTS = [
  'aria',
  'jenny',
  'samantha',
  'ava',
  'emma',
  'sonia',
  'libby',
  'zira',
  'victoria',
  'karen',
  'moira',
  'susan',
  'female',
  'fiona',
  'claire',
  'allison',
  'michelle',
  'ana',
];

const MALE_HINTS = [
  'guy',
  'andrew',
  'brian',
  'christopher',
  'eric',
  'ryan',
  'david',
  'mark',
  'daniel',
  'alex',
  'tom',
  'oliver',
  'male',
  'george',
  'steffan',
  'roger',
  'tony',
];

function detectGender(name: string): 'female' | 'male' | 'unknown' {
  const lower = name.toLowerCase();
  if (FEMALE_HINTS.some((h) => lower.includes(h))) return 'female';
  if (MALE_HINTS.some((h) => lower.includes(h))) return 'male';
  return 'unknown';
}

function scoreVoice(v: SpeechSynthesisVoice): number {
  const lang = v.lang.toLowerCase();
  if (!lang.startsWith('en')) return -1;

  let score = 0;
  if (lang === 'en-us') score += 40;
  else if (lang === 'en-gb') score += 34;
  else if (lang === 'en-au' || lang === 'en-ca') score += 28;
  else score += 15;

  const n = v.name.toLowerCase();
  if (n.includes('natural')) score += 60;
  if (n.includes('online')) score += 30;
  if (n.includes('neural')) score += 40;
  if (n.includes('google')) score += 38;
  if (n.includes('enhanced') || n.includes('premium')) score += 35;
  if (n.includes('samantha') || n.includes('aria') || n.includes('guy') || n.includes('jenny')) {
    score += 20;
  }
  if (n.includes('espeak') || n.includes('compact')) score -= 30;

  return score;
}

export function getEnglishVoices(): RankedVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  const voices = window.speechSynthesis.getVoices();
  return voices
    .map((voice) => ({
      voice,
      score: scoreVoice(voice),
      genderHint: detectGender(voice.name),
    }))
    .filter((v) => v.score >= 0)
    .sort((a, b) => b.score - a.score);
}

export function pickVoice(
  preferredName: string | undefined,
  gender: 'female' | 'male' = 'female',
  avoidName?: string
): SpeechSynthesisVoice | null {
  const ranked = getEnglishVoices();
  if (ranked.length === 0) return null;

  if (preferredName) {
    const exact = ranked.find((r) => r.voice.name === preferredName);
    if (exact) return exact.voice;
  }

  const genderMatch = ranked.find(
    (r) => r.genderHint === gender && r.voice.name !== avoidName
  );
  if (genderMatch) return genderMatch.voice;

  const differentVoice = ranked.find((r) => r.voice.name !== avoidName);
  if (differentVoice) return differentVoice.voice;

  return ranked[0].voice;
}

let engineConfig: {
  engine: TtsEngine;
  neuralVoiceA: string;
  neuralVoiceB: string;
} = {
  engine: 'neural',
  neuralVoiceA: 'en-US-AriaNeural',
  neuralVoiceB: 'en-US-GuyNeural',
};

export function configureSpeechEngine(patch: Partial<typeof engineConfig>): void {
  engineConfig = { ...engineConfig, ...patch };
}

const MAX_AUDIO_CACHE = 80;
const mp3Cache = new Map<string, ArrayBuffer>();
const decodedCache = new Map<string, AudioBuffer>();
const inFlightFetches = new Map<string, Promise<ArrayBuffer>>();

let playbackSeq = 0;
let sharedAudioCtx: AudioContext | null = null;
let abortCurrentAudio: (() => void) | null = null;

function getUnlockedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function stopSpeaking(): void {
  playbackSeq += 1;
  abortCurrentAudio?.();
  abortCurrentAudio = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export interface PrefetchItem {
  text: string;
  opts?: Omit<SpeakOptions, 'prefetchNext'>;
}

export interface SpeakOptions {
  rate?: number;
  pitch?: number;
  voiceName?: string;
  gender?: 'female' | 'male';
  avoidVoiceName?: string;
  speaker?: 'A' | 'B';
  prefetchNext?: PrefetchItem | PrefetchItem[];
}

function resolveNeuralVoice(opts: SpeakOptions): string {
  if (isNeuralVoiceId(opts.voiceName)) return opts.voiceName!;
  const gender = opts.gender ?? 'female';
  if (opts.speaker === 'A') {
    return pickNeuralVoice(engineConfig.neuralVoiceA, gender);
  }
  if (opts.speaker === 'B') {
    return pickNeuralVoice(engineConfig.neuralVoiceB, gender, engineConfig.neuralVoiceA || undefined);
  }
  const preferred = gender === 'male' ? engineConfig.neuralVoiceB : engineConfig.neuralVoiceA;
  const avoid = isNeuralVoiceId(opts.avoidVoiceName) ? opts.avoidVoiceName : undefined;
  return pickNeuralVoice(preferred, gender, avoid);
}

function makeAudioKey(text: string, voice: string, rate: number): string {
  const clampedRate = Number(Math.max(0.6, Math.min(1.5, rate)).toFixed(2));
  return `${voice}|${clampedRate}|${text.trim()}`;
}

function fetchNeuralMp3(text: string, voice: string, rate: number): Promise<ArrayBuffer> {
  const cleanText = text.trim();
  if (!cleanText) return Promise.reject(new Error('Empty text'));

  const clampedRate = Number(Math.max(0.6, Math.min(1.5, rate)).toFixed(2));
  const key = makeAudioKey(cleanText, voice, clampedRate);

  const cached = mp3Cache.get(key);
  if (cached) {
    mp3Cache.delete(key);
    mp3Cache.set(key, cached);
    return Promise.resolve(cached);
  }

  const existing = inFlightFetches.get(key);
  if (existing) return existing;

  const params = new URLSearchParams({
    text: cleanText,
    voice,
    rate: String(clampedRate),
  });

  const promise = (async () => {
    let lastErr: Error | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt > 0) await new Promise((r) => setTimeout(r, 250));
      const res = await fetch(`/api/tts?${params.toString()}`);
      if (res.ok) {
        const buf = await res.arrayBuffer();
        if (buf.byteLength === 0) throw new Error('Empty audio response');
        mp3Cache.set(key, buf);
        if (mp3Cache.size > MAX_AUDIO_CACHE) {
          const oldestKey = mp3Cache.keys().next().value;
          if (oldestKey) {
            mp3Cache.delete(oldestKey);
            decodedCache.delete(oldestKey);
          }
        }
        return buf;
      }
      lastErr = new Error(`TTS HTTP ${res.status}`);
      if (res.status < 500) break;
    }
    throw lastErr ?? new Error('TTS request failed');
  })().finally(() => {
    inFlightFetches.delete(key);
  });

  inFlightFetches.set(key, promise);
  return promise;
}

async function getDecodedNeuralBuffer(
  text: string,
  voice: string,
  rate: number,
  ctx: AudioContext
): Promise<AudioBuffer> {
  const key = makeAudioKey(text, voice, rate);
  const ready = decodedCache.get(key);
  if (ready) {
    decodedCache.delete(key);
    decodedCache.set(key, ready);
    return ready;
  }
  const mp3 = await fetchNeuralMp3(text, voice, rate);
  const decoded = await ctx.decodeAudioData(mp3.slice(0));
  decodedCache.set(key, decoded);
  if (decodedCache.size > MAX_AUDIO_CACHE) {
    const oldestKey = decodedCache.keys().next().value;
    if (oldestKey) decodedCache.delete(oldestKey);
  }
  return decoded;
}

function speakWithBrowser(text: string, opts: SpeakOptions, seq: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve(false);
      return;
    }

    if (seq !== playbackSeq) {
      resolve(false);
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = opts.rate ?? 0.96;
    utterance.pitch = opts.pitch ?? 1.0;

    const browserVoicePref = isNeuralVoiceId(opts.voiceName) ? undefined : opts.voiceName;
    const browserAvoid = isNeuralVoiceId(opts.avoidVoiceName) ? undefined : opts.avoidVoiceName;
    const chosen = pickVoice(browserVoicePref, opts.gender ?? 'female', browserAvoid);
    if (chosen) {
      utterance.voice = chosen;
      utterance.lang = chosen.lang;
    }

    let settled = false;
    const finish = (ok: boolean) => {
      if (!settled) {
        settled = true;
        resolve(ok);
      }
    };

    utterance.onend = () => finish(true);
    utterance.onerror = () => finish(false);

    // Chrome bug workaround: resume if paused
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
    window.speechSynthesis.speak(utterance);
  });
}

async function playDecodedBuffer(
  decoded: AudioBuffer,
  ctx: AudioContext,
  seq: number,
  onStart?: () => void
): Promise<boolean> {
  if (seq !== playbackSeq) return false;
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }
  if (seq !== playbackSeq) return false;

  return new Promise<boolean>((resolve) => {
    if (seq !== playbackSeq) {
      resolve(false);
      return;
    }

    const source = ctx.createBufferSource();
    source.buffer = decoded;
    source.connect(ctx.destination);

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (abortCurrentAudio === abortPlay) abortCurrentAudio = null;
      source.onended = null;
      resolve(ok);
    };

    const abortPlay = () => {
      try {
        source.stop();
      } catch {
        // ignore if already stopped
      }
      source.disconnect();
      finish(false);
    };

    abortCurrentAudio = abortPlay;
    source.onended = () => {
      source.disconnect();
      finish(true);
    };

    source.start(0);
    onStart?.();
  });
}

export function prefetchSpeech(text: string, opts: SpeakOptions = {}): void {
  if (engineConfig.engine !== 'neural') return;
  const clean = text.trim();
  if (!clean) return;
  const voice = resolveNeuralVoice(opts);
  const rate = opts.rate ?? 0.96;
  if (sharedAudioCtx) {
    void getDecodedNeuralBuffer(clean, voice, rate, sharedAudioCtx).catch(() => {});
  } else {
    void fetchNeuralMp3(clean, voice, rate).catch(() => {});
  }
}

export async function speakText(text: string, opts: SpeakOptions = {}): Promise<boolean> {
  // Unlock AudioContext synchronously inside user click gesture before any await.
  const ctx = getUnlockedAudioContext();
  stopSpeaking();
  const seq = playbackSeq;

  if (engineConfig.engine === 'neural' && ctx) {
    try {
      const voice = resolveNeuralVoice(opts);
      const rate = opts.rate ?? 0.96;
      const decoded = await getDecodedNeuralBuffer(text, voice, rate, ctx);
      if (seq !== playbackSeq) return false;

      return await playDecodedBuffer(decoded, ctx, seq, () => {
        if (!opts.prefetchNext) return;
        const items = Array.isArray(opts.prefetchNext)
          ? opts.prefetchNext
          : [opts.prefetchNext];
        for (const item of items) {
          prefetchSpeech(item.text, item.opts);
        }
      });
    } catch (err) {
      console.warn('[SpeakFlow TTS] Neural voice failed, falling back to browser voice:', err);
      if (seq !== playbackSeq) return false;
    }
  }

  return speakWithBrowser(text, opts, seq);
}

export function estimateShadowPauseMs(text: string, rate = 1.0, multiplier = 1.15): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  // ~145 wpm base speaking pace => ~415ms per word
  const baseMs = Math.max(1800, words * 415);
  return Math.round((baseMs / Math.max(0.6, rate)) * multiplier);
}

// Browser Speech Recognition (optional speaking practice check)
interface BrowserSpeechRecognitionEvent {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
      isFinal: boolean;
    };
    length: number;
  };
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

let activeRecognitionAbort: (() => void) | null = null;

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function formatSpeechError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Akses mikrofon ditolak. Izinkan mic di browser (butuh HTTPS atau localhost).';
    case 'audio-capture':
      return 'Mikrofon tidak terdeteksi. Pastikan mic tersambung dan aktif.';
    case 'no-speech':
      return 'Suara belum terdeteksi. Coba bicara lebih dekat ke mikrofon lalu coba lagi.';
    case 'network':
      return 'Layanan Speech Recognition browser gagal terhubung (butuh internet di Chrome/Edge; Brave memblokir layanan ini).';
    default:
      return `Mic berhenti karena error (${code}). Coba klik lagi.`;
  }
}

export function startSpeechCheck(
  onResult: (transcript: string, isFinal: boolean) => void,
  onEnd: () => void,
  onError?: (err: string) => void
): ((abort?: boolean) => void) | null {
  if (!isSpeechRecognitionSupported()) return null;

  // Silence and tear down any prior session before starting a new one.
  activeRecognitionAbort?.();

  const w = window as unknown as Record<string, new () => BrowserSpeechRecognition>;
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  const recognition = new Ctor();
  recognition.lang = 'en-US';
  recognition.interimResults = true;
  recognition.continuous = true;
  recognition.maxAlternatives = 1;

  let silenced = false;
  let ended = false;

  const abortSession = () => {
    silenced = true;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    if (activeRecognitionAbort === abortSession) {
      activeRecognitionAbort = null;
    }
    try {
      recognition.abort();
    } catch {
      // ignore
    }
  };

  const finishEnd = () => {
    if (activeRecognitionAbort === abortSession) {
      activeRecognitionAbort = null;
    }
    if (!ended && !silenced) {
      ended = true;
      onEnd();
    }
  };

  recognition.onresult = (event) => {
    if (silenced) return;
    const parts: string[] = [];
    let isFinal = false;
    for (let i = 0; i < event.results.length; i++) {
      const piece = event.results[i][0]?.transcript?.trim();
      if (piece) parts.push(piece);
      if (event.results[i].isFinal) isFinal = true;
    }
    const full = parts.join(' ');
    if (full) onResult(full, isFinal);
  };

  recognition.onerror = (e) => {
    if (silenced) return;
    if (e.error !== 'aborted') {
      onError?.(e.error);
    }
  };

  recognition.onend = () => {
    finishEnd();
  };

  activeRecognitionAbort = abortSession;

  try {
    recognition.start();
  } catch {
    if (activeRecognitionAbort === abortSession) {
      activeRecognitionAbort = null;
    }
    onError?.('start-failed');
    finishEnd();
    return null;
  }

  return (abort = false) => {
    if (abort) {
      abortSession();
      return;
    }
    try {
      recognition.stop();
    } catch {
      finishEnd();
    }
  };
}

export interface WordEvaluation {
  raw: string;
  matched: boolean;
}

export interface SpeechEvaluation {
  score: number;
  words: WordEvaluation[];
}

const NUMBER_WORDS: Record<string, string> = {
  zero: '0',
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10',
  eleven: '11',
  twelve: '12',
  thirteen: '13',
  fourteen: '14',
  fifteen: '15',
  sixteen: '16',
  seventeen: '17',
  eighteen: '18',
  nineteen: '19',
  twenty: '20',
  thirty: '30',
  forty: '40',
  fifty: '50',
  sixty: '60',
  seventy: '70',
  eighty: '80',
  ninety: '90',
  hundred: '100',
};

const SPOKEN_EXPANSIONS: Record<string, string[]> = {
  gonna: ['going', 'to'],
  wanna: ['want', 'to'],
  gotta: ['got', 'to'],
  kinda: ['kind', 'of'],
  sorta: ['sort', 'of'],
  dunno: ['do', 'not', 'know'],
  alright: ['all', 'right'],
  cannot: ['can', 'not'],
  "i'm": ['i', 'am'],
  "i've": ['i', 'have'],
  "i'll": ['i', 'will'],
  "i'd": ['i', 'would'],
  "you're": ['you', 'are'],
  "you've": ['you', 'have'],
  "you'll": ['you', 'will'],
  "we're": ['we', 'are'],
  "we've": ['we', 'have'],
  "we'll": ['we', 'will'],
  "they're": ['they', 'are'],
  "they've": ['they', 'have'],
  "what's": ['what', 'is'],
  "what're": ['what', 'are'],
  "that's": ['that', 'is'],
  "there's": ['there', 'is'],
  "here's": ['here', 'is'],
  "it's": ['it', 'is'],
  "he's": ['he', 'is'],
  "she's": ['she', 'is'],
  "let's": ['let', 'us'],
  "don't": ['do', 'not'],
  "doesn't": ['does', 'not'],
  "didn't": ['did', 'not'],
  "won't": ['will', 'not'],
  "can't": ['can', 'not'],
  "isn't": ['is', 'not'],
  "aren't": ['are', 'not'],
  "wasn't": ['was', 'not'],
  "weren't": ['were', 'not'],
  "haven't": ['have', 'not'],
  "hasn't": ['has', 'not'],
  "wouldn't": ['would', 'not'],
  "couldn't": ['could', 'not'],
  "shouldn't": ['should', 'not'],
};

function normalizeTokenParts(token: string): string[] {
  const prepped = token
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/(\d+):00\b/g, '$1')
    .replace(/%/g, ' percent ')
    .replace(/[—–\-/]/g, ' ');

  return prepped
    .split(/\s+/)
    .map((part) => part.replace(/[^a-z0-9']/g, ''))
    .filter(Boolean)
    .map((part) => {
      const noApos = part.replace(/'/g, '');
      return NUMBER_WORDS[noApos] ?? part;
    });
}

function addToWordSet(set: Set<string>, token: string): void {
  for (const part of normalizeTokenParts(token)) {
    const noApos = part.replace(/'/g, '');
    set.add(part);
    set.add(noApos);
    const expanded = SPOKEN_EXPANSIONS[part];
    if (expanded) {
      for (const w of expanded) set.add(w);
    }
  }
}

export function evaluateSpokenLine(target: string, spoken: string): SpeechEvaluation {
  const spokenSet = new Set<string>();
  for (const word of spoken.trim().split(/\s+/).filter(Boolean)) {
    addToWordSet(spokenSet, word);
  }
  const spokenList = Array.from(spokenSet);

  const hasWord = (w: string): boolean => {
    const noApos = w.replace(/'/g, '');
    if (spokenSet.has(w) || spokenSet.has(noApos)) return true;
    const expanded = SPOKEN_EXPANSIONS[w];
    if (expanded && expanded.every((part) => spokenSet.has(part))) return true;
    return noApos.length > 3 && spokenList.some((s) => s.startsWith(noApos.slice(0, -1)));
  };

  const rawTokens = target.trim().split(/\s+/).filter(Boolean);
  let countable = 0;
  let hits = 0;

  const words: WordEvaluation[] = rawTokens.map((raw) => {
    const parts = normalizeTokenParts(raw);
    if (parts.length === 0) return { raw, matched: true };
    countable++;
    const matched = parts.every(hasWord);
    if (matched) hits++;
    return { raw, matched };
  });

  return {
    score: countable === 0 ? 0 : Math.round((hits / countable) * 100),
    words,
  };
}

export function computeWordMatchScore(target: string, spoken: string): number {
  return evaluateSpokenLine(target, spoken).score;
}
