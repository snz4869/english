import type {
  Conversation,
  DataManifest,
  GrammarLesson,
  PhraseItem,
  QuickExchange,
  SpeakingPrompt,
  Story,
} from '../types/content';

const baseUrl = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');

const cache = new Map<string, unknown>();

async function fetchJson<T>(relativePath: string): Promise<T> {
  const key = relativePath;
  if (cache.has(key)) {
    return cache.get(key) as T;
  }
  const url = `${baseUrl}data/${relativePath}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load ${relativePath} (${res.status})`);
  }
  const data = (await res.json()) as T;
  cache.set(key, data);
  return data;
}

export async function loadManifest(): Promise<DataManifest> {
  return fetchJson<DataManifest>('manifest.json');
}

export async function loadAllConversations(): Promise<Conversation[]> {
  if (cache.has('__all_conversations__')) {
    return cache.get('__all_conversations__') as Conversation[];
  }
  const manifest = await loadManifest();
  const packs = await Promise.all(
    manifest.conversationPacks.map((p) => fetchJson<Conversation[]>(p.file))
  );
  const all = packs.flat();
  cache.set('__all_conversations__', all);
  return all;
}

export async function loadAllQuickExchanges(): Promise<QuickExchange[]> {
  if (cache.has('__all_quick__')) {
    return cache.get('__all_quick__') as QuickExchange[];
  }
  const manifest = await loadManifest();
  if (!manifest.quickPacks || manifest.quickPacks.length === 0) return [];
  const packs = await Promise.all(
    manifest.quickPacks.map((p) => fetchJson<QuickExchange[]>(p.file))
  );
  const all = packs.flat();
  cache.set('__all_quick__', all);
  return all;
}

export async function loadAllStories(): Promise<Story[]> {
  if (cache.has('__all_stories__')) {
    return cache.get('__all_stories__') as Story[];
  }
  const manifest = await loadManifest();
  const packs = await Promise.all(
    manifest.storyPacks.map((p) => fetchJson<Story[]>(p.file))
  );
  const all = packs.flat();
  cache.set('__all_stories__', all);
  return all;
}

export async function loadPhrasePack(file: string): Promise<PhraseItem[]> {
  return fetchJson<PhraseItem[]>(file);
}

export async function loadAllPhrases(): Promise<PhraseItem[]> {
  if (cache.has('__all_phrases__')) {
    return cache.get('__all_phrases__') as PhraseItem[];
  }
  const manifest = await loadManifest();
  const packs = await Promise.all(
    manifest.phrasePacks.map((p) => fetchJson<PhraseItem[]>(p.file))
  );
  const all = packs.flat();
  cache.set('__all_phrases__', all);
  return all;
}

export async function loadGrammarLessons(): Promise<GrammarLesson[]> {
  const manifest = await loadManifest();
  return fetchJson<GrammarLesson[]>(manifest.grammarFile);
}

export async function loadSpeakingPrompts(): Promise<SpeakingPrompt[]> {
  const manifest = await loadManifest();
  return fetchJson<SpeakingPrompt[]>(manifest.promptsFile);
}

function hashDateSeed(dateStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    h ^= dateStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function pickDailyIndex(length: number, salt = ''): number {
  if (length <= 0) return 0;
  return hashDateSeed(`${getTodayKey()}-${salt}`) % length;
}

export function pickDailySlice<T>(items: T[], count: number, salt = ''): T[] {
  if (items.length <= count) return items;
  const seed = hashDateSeed(`${getTodayKey()}-${salt}`);
  const picked: T[] = [];
  const used = new Set<number>();
  let step = 0;
  while (picked.length < count && used.size < items.length) {
    const idx = (seed + step * 37) % items.length;
    if (!used.has(idx)) {
      used.add(idx);
      picked.push(items[idx]);
    }
    step++;
  }
  return picked;
}
