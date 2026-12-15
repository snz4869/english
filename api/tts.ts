import type { IncomingMessage, ServerResponse } from 'node:http';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const ALLOWED_VOICES = new Set([
  'en-US-AriaNeural',
  'en-US-JennyNeural',
  'en-US-AvaMultilingualNeural',
  'en-US-EmmaMultilingualNeural',
  'en-US-GuyNeural',
  'en-US-SteffanNeural',
  'en-US-AndrewMultilingualNeural',
  'en-US-BrianMultilingualNeural',
  'en-GB-SoniaNeural',
  'en-GB-LibbyNeural',
  'en-GB-RyanNeural',
  'en-AU-NatashaNeural',
  'en-AU-WilliamNeural',
]);

const MALE_VOICES = new Set([
  'en-US-GuyNeural',
  'en-US-SteffanNeural',
  'en-US-AndrewMultilingualNeural',
  'en-US-BrianMultilingualNeural',
  'en-GB-RyanNeural',
  'en-AU-WilliamNeural',
]);

const DEFAULT_VOICE = 'en-US-AriaNeural';
const MAX_TEXT_LENGTH = 1000;
const MAX_SERVER_CACHE = 120;

const mp3ServerCache = new Map<string, Buffer>();
const inFlightSynth = new Map<string, Promise<Buffer>>();

interface PooledClient {
  tts: MsEdgeTTS;
  ready: Promise<void>;
  inFlight: number;
  lastUsed: number;
  retired: boolean;
}

const clientPool = new Map<string, PooledClient>();

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatRate(rawRate: number): string {
  const clamped = Math.max(0.6, Math.min(1.5, Number.isFinite(rawRate) ? rawRate : 1));
  const pct = Math.round((clamped - 1) * 100);
  return `${pct >= 0 ? '+' : ''}${pct}%`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createFreshClient(voice: string): PooledClient {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 12_000, synthesisTimeoutMs: 20_000 });
  return {
    tts,
    ready: tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3),
    inFlight: 0,
    lastUsed: Date.now(),
    retired: false,
  };
}

function acquireClient(voice: string, forceFresh: boolean): PooledClient {
  const existing = clientPool.get(voice);
  if (!forceFresh && existing && !existing.retired && Date.now() - existing.lastUsed < 25_000) {
    existing.inFlight += 1;
    existing.lastUsed = Date.now();
    return existing;
  }

  if (existing && existing.inFlight === 0) {
    clientPool.delete(voice);
    try {
      existing.tts.close();
    } catch {
      // ignore
    }
  } else if (existing) {
    // Let active streams finish cleanly before closing.
    existing.retired = true;
    clientPool.delete(voice);
  }

  const fresh = createFreshClient(voice);
  fresh.inFlight = 1;
  clientPool.set(voice, fresh);
  return fresh;
}

function releaseClient(voice: string, entry: PooledClient, failed: boolean): void {
  entry.inFlight = Math.max(0, entry.inFlight - 1);
  entry.lastUsed = Date.now();
  if (failed) {
    entry.retired = true;
    if (clientPool.get(voice) === entry) {
      clientPool.delete(voice);
    }
  }
  if (entry.retired && entry.inFlight === 0) {
    try {
      entry.tts.close();
    } catch {
      // ignore
    }
  }
}

async function synthesizeOnce(
  text: string,
  voice: string,
  rate: string,
  forceFresh: boolean
): Promise<Buffer> {
  const entry = acquireClient(voice, forceFresh);
  let failed = false;
  try {
    await entry.ready;
    const { audioStream } = entry.tts.toStream(escapeXml(text), { rate });
    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const audio = Buffer.concat(chunks);
    if (audio.length === 0) throw new Error('Empty audio stream');
    return audio;
  } catch (err) {
    failed = true;
    throw err;
  } finally {
    releaseClient(voice, entry, failed);
  }
}

export async function synthesizeEdgeTts(
  text: string,
  voice: string,
  rate = 0.96
): Promise<Buffer> {
  const safeVoice = ALLOWED_VOICES.has(voice) ? voice : DEFAULT_VOICE;
  const safeRate = formatRate(rate);
  const cacheKey = `${safeVoice}|${safeRate}|${text}`;

  const cached = mp3ServerCache.get(cacheKey);
  if (cached) {
    mp3ServerCache.delete(cacheKey);
    mp3ServerCache.set(cacheKey, cached);
    return cached;
  }

  const existing = inFlightSynth.get(cacheKey);
  if (existing) return existing;

  const task = (async () => {
    let lastErr: unknown;
    const fallbackVoice = MALE_VOICES.has(safeVoice) ? 'en-US-GuyNeural' : 'en-US-AriaNeural';
    const plan: { voice: string; delay: number; fresh: boolean }[] = [
      { voice: safeVoice, delay: 0, fresh: false },
      { voice: safeVoice, delay: 250, fresh: true },
    ];
    if (fallbackVoice !== safeVoice) {
      plan.push({ voice: fallbackVoice, delay: 250, fresh: false });
    } else {
      plan.push({ voice: safeVoice, delay: 600, fresh: true });
    }

    for (const step of plan) {
      if (step.delay > 0) await sleep(step.delay);
      try {
        const audio = await synthesizeOnce(text, step.voice, safeRate, step.fresh);
        mp3ServerCache.set(cacheKey, audio);
        if (mp3ServerCache.size > MAX_SERVER_CACHE) {
          const oldest = mp3ServerCache.keys().next().value;
          if (oldest) mp3ServerCache.delete(oldest);
        }
        return audio;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('TTS synthesis failed');
  })().finally(() => {
    inFlightSynth.delete(cacheKey);
  });

  inFlightSynth.set(cacheKey, task);
  return task;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  const parsedUrl = new URL(req.url || '/', 'http://localhost');
  const text = (parsedUrl.searchParams.get('text') || '').trim();
  const voice = parsedUrl.searchParams.get('voice') || DEFAULT_VOICE;
  const rateParam = Number(parsedUrl.searchParams.get('rate') ?? '0.96');

  if (!text || text.length > MAX_TEXT_LENGTH) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: `text query param is required and must be <= ${MAX_TEXT_LENGTH} chars`,
      })
    );
    return;
  }

  if (!ALLOWED_VOICES.has(voice)) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Unsupported voice' }));
    return;
  }

  try {
    const mp3 = await synthesizeEdgeTts(text, voice, rateParam);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', String(mp3.length));
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800');
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(mp3);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'TTS synthesis failed';
    console.error('[api/tts]', voice, message);
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: message }));
  }
}
