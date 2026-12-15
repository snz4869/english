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
      <div className="space-y-4 sm:space-y-5 max-w-3xl mx-auto">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedId(null);
              setRevealedTry({});
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:opacity-75"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Grammar Lab
          </button>

          <button
            type="button"
            onClick={() => toggleGrammarDone(active.id)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer border transition-colors"
            style={{
              backgroundColor: done ? 'var(--accent)' : 'var(--bg-surface)',
              borderColor: done ? 'var(--accent)' : 'var(--border-subtle)',
              color: done ? '#fff' : 'var(--text-primary)',
            }}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {done ? 'Completed' : 'Mark Understood'}
          </button>
        </div>

        {/* Compact Header Card */}
        <div className="surface-card rounded-xl p-4 sm:p-5 space-y-2">
          <span
            className="text-[11px] font-semibold px-2 py-0.5 rounded-md inline-block"
            style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent)' }}
          >
            {active.category}
          </span>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight">{active.title}</h1>
          <p className="text-xs font-semibold" style={{ color: 'var(--amber)' }}>
            {active.tagline}
          </p>
          <p className="text-xs sm:text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {active.whyItMatters}
          </p>
        </div>

        {/* Textbook vs Native */}
        {active.textbookVsNative.length > 0 && (
          <section className="surface-card rounded-xl p-4 sm:p-5 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5" style={{ color: 'var(--amber)' }} />
              Textbook English vs. Real Native Speech
            </h2>
            <div className="space-y-2.5">
              {active.textbookVsNative.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-lg p-3.5 border space-y-2.5"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div
                      className="rounded-lg p-2.5 border"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div
                        className="text-[11px] font-semibold uppercase tracking-wide"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Stiff / Textbook
                      </div>
                      <p
                        className="text-[13px] leading-relaxed line-through mt-1"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {item.textbook}
                      </p>
                    </div>
                    <div
                      className="rounded-lg p-2.5 border"
                      style={{
                        backgroundColor: 'var(--bg-accent-soft)',
                        borderColor: 'var(--accent)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-[11px] font-semibold uppercase tracking-wide"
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
                          className="h-6 w-6 rounded-md flex items-center justify-center cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--accent)',
                          }}
                          title="Listen"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="text-[15px] font-semibold leading-relaxed mt-0.5">
                        {item.native}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-medium" style={{ color: 'var(--amber)' }}>
                      Arti: {item.meaningId}
                    </p>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {item.why}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Indoglish Fixes */}
        {active.indoglishFixes && active.indoglishFixes.length > 0 && (
          <section className="surface-card rounded-xl p-4 sm:p-5 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--rose)' }} />
              Indoglish Trap → Native Fix
            </h2>
            <div className="space-y-2.5">
              {active.indoglishFixes.map((fix, i) => (
                <div
                  key={i}
                  className="rounded-lg p-3.5 border space-y-1.5"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span
                        className="text-xs sm:text-[13px] line-through font-medium"
                        style={{ color: 'var(--rose)' }}
                      >
                        &ldquo;{fix.indoglish}&rdquo;
                      </span>
                      <ArrowRight
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: 'var(--text-muted)' }}
                      />
                      <span
                        className="text-[15px] font-semibold leading-relaxed"
                        style={{ color: 'var(--accent)' }}
                      >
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
                      className="h-7 w-7 rounded-lg shrink-0 flex items-center justify-center cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--accent)',
                      }}
                      title="Listen"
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
          <section className="surface-card rounded-xl p-4 sm:p-5 space-y-3">
            <h2 className="text-sm font-bold">Plug-and-Play Speaking Patterns</h2>
            <div className="space-y-2.5">
              {active.patterns.map((pat, idx) => (
                <div
                  key={idx}
                  className="rounded-lg p-3.5 border space-y-2.5"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="space-y-1">
                    <div
                      className="inline-block font-mono text-xs font-semibold px-2 py-0.5 rounded-md"
                      style={{
                        backgroundColor: 'var(--bg-accent-soft)',
                        color: 'var(--accent)',
                      }}
                    >
                      {pat.formula}
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {pat.explanationId}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    {pat.examples.map((ex, j) => (
                      <div
                        key={j}
                        className="rounded-lg px-3 py-2.5 border flex items-start justify-between gap-2"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="min-w-0">
                          <p className="text-[15px] font-medium leading-relaxed">{ex.en}</p>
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
                          className="h-7 w-7 rounded-lg shrink-0 flex items-center justify-center cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-subtle)',
                            color: 'var(--accent)',
                          }}
                          title="Listen"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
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
          <section className="surface-card rounded-xl p-4 sm:p-5 space-y-3">
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold">Quick Out-Loud Drill</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Say the natural English version out loud first, then tap Reveal &amp; Listen.
              </p>
            </div>
            <div className="space-y-2">
              {active.quickTry.map((q, i) => {
                const shown = Boolean(revealedTry[i]);
                return (
                  <div
                    key={i}
                    className="rounded-lg p-3.5 border space-y-2"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <p className="text-xs sm:text-[13px] font-semibold leading-snug">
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
                        className="btn-3d btn-3d-green rounded-lg px-3 py-1.5 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5" /> Reveal &amp; Listen
                      </button>
                    ) : (
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <p
                          className="text-[15px] font-semibold leading-relaxed"
                          style={{ color: 'var(--accent)' }}
                        >
                          → {q.answerEn}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            void speakText(q.answerEn, {
                              rate: progress.preferences.speechRate,
                            })
                          }
                          className="h-7 w-7 rounded-lg shrink-0 flex items-center justify-center cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--accent)',
                          }}
                          title="Listen"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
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
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-0.5">
          <h1 className="text-lg sm:text-xl font-bold tracking-tight">
            Spoken Grammar &amp; Native Patterns
          </h1>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {lessons.length} bite-sized guides on how natives bend grammar, shorten phrases, and fix Indoglish habits.
          </p>
        </div>
        <span
          className="text-[11px] font-semibold px-2.5 py-1 rounded-lg self-start sm:self-auto shrink-0 tabular-nums"
          style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent)' }}
        >
          {progress.completedGrammar.length} / {lessons.length} completed
        </span>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {categories.map((cat) => {
          const isActive = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer border transition-colors"
              style={{
                backgroundColor: isActive ? 'var(--accent)' : 'var(--bg-surface)',
                borderColor: isActive ? 'var(--accent)' : 'var(--border-subtle)',
                color: isActive ? '#fff' : 'var(--text-secondary)',
              }}
            >
              {cat}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
        {filtered.map((lesson) => {
          const done = progress.completedGrammar.includes(lesson.id);
          return (
            <div
              key={lesson.id}
              onClick={() => setSelectedId(lesson.id)}
              className="surface-card surface-card-interactive rounded-xl p-3.5 sm:p-4 flex flex-col justify-between gap-3 cursor-pointer group"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-semibold px-2 py-0.5 rounded-md"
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
                  {done && (
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: 'var(--accent)' }}
                    />
                  )}
                </div>
                <h3 className="text-sm font-semibold leading-snug group-hover:underline">
                  {lesson.title}
                </h3>
                <p
                  className="text-xs leading-relaxed line-clamp-2"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {lesson.tagline}
                </p>
              </div>
              <div
                className="flex items-center justify-between pt-2.5 border-t text-[11px]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <span>
                  {lesson.textbookVsNative.length} upgrades · {lesson.quickTry.length} drills
                </span>
                <span
                  className="inline-flex items-center gap-1 font-semibold"
                  style={{ color: 'var(--accent)' }}
                >
                  Open <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
