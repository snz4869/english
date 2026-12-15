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

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export interface SpeakOptions {
  rate?: number;
  pitch?: number;
  voiceName?: string;
  gender?: 'female' | 'male';
  avoidVoiceName?: string;
}

export function speakText(text: string, opts: SpeakOptions = {}): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve(false);
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = opts.rate ?? 0.96;
    utterance.pitch = opts.pitch ?? 1.0;

    const chosen = pickVoice(opts.voiceName, opts.gender ?? 'female', opts.avoidVoiceName);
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
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startSpeechCheck(
  onResult: (transcript: string, isFinal: boolean) => void,
  onEnd: () => void,
  onError?: (err: string) => void
): (() => void) | null {
  if (!isSpeechRecognitionSupported()) return null;
  const w = window as unknown as Record<string, new () => BrowserSpeechRecognition>;
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  const recognition = new Ctor();
  recognition.lang = 'en-US';
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    let full = '';
    let isFinal = false;
    for (let i = 0; i < event.results.length; i++) {
      full += event.results[i][0].transcript;
      if (event.results[i].isFinal) isFinal = true;
    }
    onResult(full.trim(), isFinal);
  };

  recognition.onerror = (e) => {
    onError?.(e.error);
  };

  recognition.onend = () => {
    onEnd();
  };

  recognition.start();
  return () => {
    try {
      recognition.stop();
    } catch {
      // ignore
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

export function evaluateSpokenLine(target: string, spoken: string): SpeechEvaluation {
  const clean = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, '');
  const spokenSet = new Set(
    spoken
      .split(/\s+/)
      .map(clean)
      .filter(Boolean)
  );

  const rawTokens = target.trim().split(/\s+/).filter(Boolean);
  let countable = 0;
  let hits = 0;

  const words: WordEvaluation[] = rawTokens.map((raw) => {
    const norm = clean(raw);
    if (!norm) return { raw, matched: true };
    countable++;
    const matched =
      spokenSet.has(norm) ||
      spokenSet.has(norm.replace(/'/g, '')) ||
      (norm.length > 3 && Array.from(spokenSet).some((s) => s.startsWith(norm.slice(0, -1))));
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
