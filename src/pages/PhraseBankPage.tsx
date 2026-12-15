import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { speakText } from '../lib/speech';
import type { Level, PhraseItem, PhraseType } from '../types/content';

interface PhraseBankPageProps {
  phrases: PhraseItem[];
}

const PAGE_SIZE = 36;

export const PhraseBankPage: React.FC<PhraseBankPageProps> = ({ phrases }) => {
  const {
    progress,
    togglePhraseMastered,
    addSrsCard,
    isCardInDeck,
    addCustomPhrase,
    deleteCustomPhrase,
  } = useApp();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [typeFilter, setTypeFilter] = useState<'All' | PhraseType>('All');
  const [registerFilter, setRegisterFilter] = useState<'All' | Level>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'New' | 'Mastered'>('All');
  const [page, setPage] = useState(1);

  // Add custom phrase form
  const [showAdd, setShowAdd] = useState(false);
  const [newEn, setNewEn] = useState('');
  const [newId, setNewId] = useState('');
  const [newExampleEn, setNewExampleEn] = useState('');
  const [newExampleId, setNewExampleId] = useState('');
  const [newTip, setNewTip] = useState('');
  const [newType, setNewType] = useState<PhraseType>('chunk');

  const allPhrases = useMemo(
    () => [...progress.customPhrases, ...phrases],
    [progress.customPhrases, phrases]
  );

  const categories = useMemo(
    () => [
      'All',
      ...(progress.customPhrases.length > 0 ? ['My Custom'] : []),
      ...Array.from(new Set(phrases.map((p) => p.category))),
    ],
    [phrases, progress.customPhrases.length]
  );

  const masteredSet = useMemo(
    () => new Set(progress.masteredPhrases),
    [progress.masteredPhrases]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allPhrases.filter((p) => {
      if (category === 'My Custom' && !p.id.startsWith('custom-')) return false;
      if (category !== 'All' && category !== 'My Custom' && p.category !== category) {
        return false;
      }
      if (typeFilter !== 'All' && p.type !== typeFilter) return false;
      if (registerFilter !== 'All' && p.register !== registerFilter) return false;
      if (statusFilter === 'Mastered' && !masteredSet.has(p.id)) return false;
      if (statusFilter === 'New' && masteredSet.has(p.id)) return false;

      if (!q) return true;
      return (
        p.en.toLowerCase().includes(q) ||
        p.idText.toLowerCase().includes(q) ||
        p.exampleEn.toLowerCase().includes(q) ||
        (p.textbookAlt && p.textbookAlt.toLowerCase().includes(q)) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [allPhrases, search, category, typeFilter, registerFilter, statusFilter, masteredSet]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEn.trim() || !newId.trim()) return;
    addCustomPhrase({
      en: newEn.trim(),
      idText: newId.trim(),
      category: 'My Custom',
      type: newType,
      register: 'Casual',
      exampleEn: newExampleEn.trim() || newEn.trim(),
      exampleId: newExampleId.trim() || newId.trim(),
      spokenTip: newTip.trim() || undefined,
    });
    setNewEn('');
    setNewId('');
    setNewExampleEn('');
    setNewExampleId('');
    setNewTip('');
    setShowAdd(false);
    setCategory('All');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Natural Phrase &amp; Chunk Bank</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            {allPhrases.length.toLocaleString()} real spoken expressions, phrasal verbs, idioms, fillers &amp; slang — searchable and ready to shadow.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className="text-xs font-semibold px-3 py-2 rounded-xl"
            style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent)' }}
          >
            {progress.masteredPhrases.length} mastered
          </span>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="h-4 w-4" /> Add My Phrase
          </button>
        </div>
      </div>

      {/* Add Custom Phrase Drawer */}
      {showAdd && (
        <form
          onSubmit={handleAddCustom}
          className="surface-card rounded-2xl p-5 space-y-4 border-2"
          style={{ borderColor: 'var(--accent)' }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <Sparkles className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              Add Your Own Phrase (Heard in a movie, podcast, or chat)
            </h2>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="p-1 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              value={newEn}
              onChange={(e) => setNewEn(e.target.value)}
              placeholder="English phrase (e.g., I'm down for whatever)"
              className="rounded-xl border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            <input
              required
              value={newId}
              onChange={(e) => setNewId(e.target.value)}
              placeholder="Arti natural (e.g., Aku ikut aja deh, terserah)"
              className="rounded-xl border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            <input
              value={newExampleEn}
              onChange={(e) => setNewExampleEn(e.target.value)}
              placeholder="Example sentence in English (optional)"
              className="rounded-xl border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            <input
              value={newExampleId}
              onChange={(e) => setNewExampleId(e.target.value)}
              placeholder="Terjemahan contoh kalimat (opsional)"
              className="rounded-xl border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as PhraseType)}
                className="rounded-xl border px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="chunk">Chunk</option>
                <option value="phrasal-verb">Phrasal Verb</option>
                <option value="idiom">Idiom</option>
                <option value="slang">Slang</option>
                <option value="vocab">Vocab</option>
                <option value="connector">Connector</option>
              </select>
              <input
                value={newTip}
                onChange={(e) => setNewTip(e.target.value)}
                placeholder="Spoken nuance / note (optional)"
                className="flex-1 min-w-[200px] rounded-xl border px-3 py-2 text-xs"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <button
              type="submit"
              className="rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Save Phrase
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="surface-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search English phrase, Indonesian meaning, or example..."
              className="w-full rounded-xl border pl-9 pr-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as 'All' | PhraseType);
                setPage(1);
              }}
              className="rounded-xl border px-3 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="All">All Types</option>
              <option value="chunk">Chunks</option>
              <option value="phrasal-verb">Phrasal Verbs</option>
              <option value="idiom">Idioms</option>
              <option value="slang">Slang</option>
              <option value="connector">Connectors</option>
              <option value="vocab">Natural Vocab</option>
            </select>

            <select
              value={registerFilter}
              onChange={(e) => {
                setRegisterFilter(e.target.value as 'All' | Level);
                setPage(1);
              }}
              className="rounded-xl border px-3 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="All">All Vibes</option>
              <option value="Everyday">Everyday</option>
              <option value="Casual">Casual</option>
              <option value="Expressive">Expressive</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'All' | 'New' | 'Mastered');
                setPage(1);
              }}
              className="rounded-xl border px-3 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="All">All Status</option>
              <option value="New">Not Mastered Yet</option>
              <option value="Mastered">Mastered</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setPage(1);
              }}
              className="px-3 py-1 rounded-full text-xs font-semibold cursor-pointer"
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

        <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
          <span>
            Showing <strong>{filtered.length.toLocaleString()}</strong> expressions (page {safePage} of {totalPages})
          </span>
        </div>
      </div>

      {/* Phrase Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {pageItems.map((p) => {
          const isMastered = masteredSet.has(p.id);
          const cardId = `phrase:${p.id}`;
          const inDeck = isCardInDeck(cardId);
          const isCustom = p.id.startsWith('custom-');

          return (
            <div
              key={p.id}
              className="surface-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3"
              style={{
                borderColor: isMastered ? 'var(--accent)' : 'var(--border-subtle)',
              }}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded font-semibold"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {p.type}
                      </span>
                      <span
                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                        style={{
                          backgroundColor: 'var(--bg-amber-soft)',
                          color: 'var(--amber)',
                        }}
                      >
                        {p.register}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold leading-snug">{p.en}</h3>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      void speakText(p.en, { rate: progress.preferences.speechRate })
                    }
                    className="p-2 rounded-xl shrink-0 cursor-pointer hover:opacity-80"
                    style={{
                      backgroundColor: 'var(--bg-accent-soft)',
                      color: 'var(--accent)',
                    }}
                    title="Pronounce phrase"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>

                <p className="text-sm font-semibold" style={{ color: 'var(--amber)' }}>
                  {p.idText}
                </p>

                {p.textbookAlt && (
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Instead of textbook:{' '}
                    <span className="line-through">{p.textbookAlt}</span>
                  </p>
                )}

                <div
                  className="rounded-xl p-3 space-y-1 text-xs"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium leading-relaxed">&ldquo;{p.exampleEn}&rdquo;</p>
                    <button
                      type="button"
                      onClick={() =>
                        void speakText(p.exampleEn, {
                          rate: progress.preferences.speechRate,
                        })
                      }
                      className="p-1 rounded shrink-0 cursor-pointer hover:opacity-75"
                      style={{ color: 'var(--accent)' }}
                      title="Listen to example sentence"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p style={{ color: 'var(--text-secondary)' }}>{p.exampleId}</p>
                </div>

                {p.spokenTip && (
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    💡 {p.spokenTip}
                  </p>
                )}
              </div>

              <div
                className="flex items-center justify-between pt-2.5 border-t text-xs"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <button
                  type="button"
                  onClick={() => togglePhraseMastered(p.id)}
                  className="inline-flex items-center gap-1 font-semibold cursor-pointer"
                  style={{
                    color: isMastered ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isMastered ? 'Mastered' : 'Mark Mastered'}
                </button>

                <div className="flex items-center gap-2">
                  {isCustom && (
                    <button
                      type="button"
                      onClick={() => deleteCustomPhrase(p.id)}
                      className="p-1 cursor-pointer hover:opacity-75"
                      style={{ color: 'var(--rose)' }}
                      title="Delete custom phrase"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={inDeck}
                    onClick={() =>
                      addSrsCard({
                        id: cardId,
                        en: p.en,
                        idText: p.idText,
                        contextEn: p.exampleEn,
                        contextId: p.exampleId,
                        note: p.spokenTip,
                        source: isCustom ? 'custom' : 'phrase',
                      })
                    }
                    className="inline-flex items-center gap-1 font-semibold cursor-pointer disabled:opacity-50"
                    style={{ color: 'var(--accent)' }}
                  >
                    {inDeck ? 'In Deck' : '+ SRS Deck'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-1 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          <span className="text-xs font-mono font-semibold">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => {
              setPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-1 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
};
