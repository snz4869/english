import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { speakText } from '../lib/speech';
import type { GrammarLesson } from '../types/content';

interface GrammarLabPageProps {
  lessons: GrammarLesson[];
  initialId?: string;
}

export const GrammarLabPage: React.FC<GrammarLabPageProps> = ({
  lessons,
  initialId,
}) => {
  const { progress, toggleGrammarDone } = useApp();
  const [selectedId, setSelectedId] = useState<string | null>(initialId ?? null);
  const [category, setCategory] = useState('All');
  const [revealedTry, setRevealedTry] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (initialId) setSelectedId(initialId);
  }, [initialId]);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(lessons.map((l) => l.category)))],
    [lessons]
  );

  const filtered = useMemo(
    () =>
      category === 'All'
        ? lessons
        : lessons.filter((l) => l.category === category),
    [lessons, category]
  );

  const active = useMemo(
    () => lessons.find((l) => l.id === selectedId) ?? null,
    [lessons, selectedId]
  );

  if (active) {
    const done = progress.completedGrammar.includes(active.id);

    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedId(null);
              setRevealedTry({});
            }}
            className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer hover:opacity-75"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ArrowLeft className="h-4 w-4" /> Back to Spoken Grammar Lab
          </button>

          <button
            type="button"
            onClick={() => toggleGrammarDone(active.id)}
            className="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: done ? 'var(--accent)' : 'var(--bg-subtle)',
              color: done ? '#fff' : 'var(--text-primary)',
            }}
          >
            <CheckCircle2 className="h-4 w-4" />
            {done ? 'Completed' : 'Mark Understood'}
          </button>
        </div>

        {/* Header */}
        <div className="surface-card rounded-3xl p-6 sm:p-7 space-y-3">
          <span
            className="text-xs font-semibold px-2.5 py-0.5 rounded-full inline-block"
            style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent)' }}
          >
            {active.category}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold">{active.title}</h1>
          <p className="text-sm font-semibold" style={{ color: 'var(--amber)' }}>
            {active.tagline}
          </p>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {active.whyItMatters}
          </p>
        </div>

        {/* Textbook vs Native */}
        {active.textbookVsNative.length > 0 && (
          <section className="surface-card rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Zap className="h-4 w-4" style={{ color: 'var(--amber)' }} />
              Textbook English vs. Real Native Speech
            </h2>
            <div className="space-y-3">
              {active.textbookVsNative.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl p-4 border space-y-2"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                        Stiff / Textbook
                      </div>
                      <p className="text-sm line-through opacity-75 mt-0.5">
                        {item.textbook}
                      </p>
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <span
                          className="text-[11px] font-bold uppercase tracking-wider"
                          style={{ color: 'var(--accent)' }}
                        >
                          Natural Spoken
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void speakText(item.native, {
                              rate: progress.preferences.speechRate,
                            })
                          }
                          className="p-1 rounded cursor-pointer"
                          style={{ color: 'var(--accent)' }}
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="text-sm font-bold mt-0.5">{item.native}</p>
                    </div>
                  </div>
                  <p className="text-xs font-medium" style={{ color: 'var(--amber)' }}>
                    Arti: {item.meaningId}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {item.why}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Indoglish Fixes */}
        {active.indoglishFixes && active.indoglishFixes.length > 0 && (
          <section className="surface-card rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Sparkles className="h-4 w-4" style={{ color: 'var(--rose)' }} />
              Indoglish Trap → Native Fix
            </h2>
            <div className="space-y-3">
              {active.indoglishFixes.map((fix, i) => (
                <div
                  key={i}
                  className="rounded-xl p-4 border space-y-1.5"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="line-through font-medium" style={{ color: 'var(--rose)' }}>
                        &ldquo;{fix.indoglish}&rdquo;
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
                      <span className="font-bold" style={{ color: 'var(--accent)' }}>
                        &ldquo;{fix.natural}&rdquo;
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void speakText(fix.natural, {
                          rate: progress.preferences.speechRate,
                        })
                      }
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-accent-soft)',
                        color: 'var(--accent)',
                      }}
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {fix.explanationId}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Reusable Speaking Patterns */}
        {active.patterns.length > 0 && (
          <section className="surface-card rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold">Plug-and-Play Speaking Patterns</h2>
            <div className="space-y-4">
              {active.patterns.map((pat, idx) => (
                <div
                  key={idx}
                  className="rounded-xl p-4 border space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div>
                    <div
                      className="inline-block font-mono text-xs font-bold px-2.5 py-1 rounded-lg"
                      style={{
                        backgroundColor: 'var(--bg-accent-soft)',
                        color: 'var(--accent)',
                      }}
                    >
                      {pat.formula}
                    </div>
                    <p className="text-xs mt-2" style={{ color: 'var(--text-secondary)' }}>
                      {pat.explanationId}
                    </p>
                  </div>
                  <div className="space-y-2">
                    {pat.examples.map((ex, j) => (
                      <div
                        key={j}
                        className="rounded-lg p-3 flex items-start justify-between gap-2"
                        style={{ backgroundColor: 'var(--bg-surface)' }}
                      >
                        <div>
                          <p className="text-sm font-semibold">{ex.en}</p>
                          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                            {ex.id}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void speakText(ex.en, {
                              rate: progress.preferences.speechRate,
                            })
                          }
                          className="p-1.5 rounded-lg shrink-0 cursor-pointer"
                          style={{ color: 'var(--accent)' }}
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Quick Try Out-Loud Drill */}
        {active.quickTry.length > 0 && (
          <section className="surface-card rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-bold">Quick Out-Loud Drill</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Say the natural English version out loud first, then tap Reveal &amp; Listen!
              </p>
            </div>
            <div className="space-y-3">
              {active.quickTry.map((q, i) => {
                const shown = Boolean(revealedTry[i]);
                return (
                  <div
                    key={i}
                    className="rounded-xl p-4 border space-y-2"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <p className="text-sm font-semibold">
                      {i + 1}. {q.promptId}
                    </p>
                    {!shown ? (
                      <button
                        type="button"
                        onClick={() => {
                          setRevealedTry((prev) => ({ ...prev, [i]: true }));
                          void speakText(q.answerEn, {
                            rate: progress.preferences.speechRate,
                          });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        <Eye className="h-3.5 w-3.5" /> Reveal &amp; Listen
                      </button>
                    ) : (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <p className="text-sm font-bold" style={{ color: 'var(--accent)' }}>
                          → {q.answerEn}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            void speakText(q.answerEn, {
                              rate: progress.preferences.speechRate,
                            })
                          }
                          className="p-1.5 rounded-lg cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-accent-soft)',
                            color: 'var(--accent)',
                          }}
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    );
  }

  // Index View
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Spoken Grammar &amp; Native Patterns</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            {lessons.length} bite-sized guides on how native speakers actually bend grammar, shorten phrases, and sound warm — plus Indonesian-to-English trap fixes.
          </p>
        </div>
        <span
          className="text-xs font-semibold px-3 py-1.5 rounded-full self-start sm:self-auto"
          style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent)' }}
        >
          {progress.completedGrammar.length} / {lessons.length} completed
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor:
                category === cat ? 'var(--accent)' : 'var(--bg-surface)',
              color: category === cat ? '#fff' : 'var(--text-secondary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((lesson) => {
          const done = progress.completedGrammar.includes(lesson.id);
          return (
            <div
              key={lesson.id}
              onClick={() => setSelectedId(lesson.id)}
              className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:-translate-y-0.5 transition-all cursor-pointer group"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                    style={{
                      backgroundColor:
                        lesson.category === 'Indoglish Fixes'
                          ? 'var(--bg-amber-soft)'
                          : 'var(--bg-accent-soft)',
                      color:
                        lesson.category === 'Indoglish Fixes'
                          ? 'var(--amber)'
                          : 'var(--accent)',
                    }}
                  >
                    {lesson.category}
                  </span>
                  {done && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                </div>
                <h3 className="text-base font-bold group-hover:underline">
                  {lesson.title}
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {lesson.tagline}
                </p>
              </div>
              <div
                className="flex items-center justify-between pt-3 border-t text-xs"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <span>
                  {lesson.textbookVsNative.length} upgrades • {lesson.quickTry.length} drills
                </span>
                <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                  Open →
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
