import React, { useRef, useState } from 'react';
import { Check, Download, Palette, Sparkles, Upload, Volume2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NEURAL_VOICES, speakText } from '../lib/speech';
import { exportProgressFile } from '../lib/storage';
import type { AppTheme, UserProgress } from '../types/content';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

const THEME_OPTIONS: {
  id: AppTheme;
  name: string;
  desc: string;
  swatches: [string, string, string, string];
  bg: string;
}[] = [
  {
    id: 'arcade',
    name: 'Arcade Pop',
    desc: 'Duolingo × Speak vibrant light',
    swatches: ['#58CC02', '#1CB0F6', '#7C3AED', '#FF9600'],
    bg: '#F4F7FC',
  },
  {
    id: 'midnight',
    name: 'Midnight Arcade',
    desc: 'Deep navy dark mode that pops',
    swatches: ['#58CC02', '#38BDF8', '#A78BFA', '#FFB020'],
    bg: '#131F24',
  },
  {
    id: 'sunset',
    name: 'Brilliant Sunset',
    desc: 'Energetic coral, indigo & gold',
    swatches: ['#FF5A36', '#4F46E5', '#9333EA', '#F59E0B'],
    bg: '#FFF8F3',
  },
  {
    id: 'ocean',
    name: 'Ocean Electric',
    desc: 'Fresh mint, cobalt & electric blue',
    swatches: ['#00B894', '#2563EB', '#6366F1', '#F59E0B'],
    bg: '#EEF6FF',
  },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose }) => {
  const { progress, voices, setTheme, updatePreferences, replaceProgress } = useApp();
  const isNeural = progress.preferences.ttsEngine === 'neural';
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as UserProgress;
      if (!parsed || !parsed.preferences || !Array.isArray(parsed.srsCards)) {
        throw new Error('Invalid backup format');
      }
      replaceProgress(parsed);
      setStatusMsg('Backup restored successfully!');
    } catch {
      setStatusMsg('Could not read backup JSON file.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="surface-card w-full max-w-lg rounded-3xl p-6 max-h-[90vh] overflow-y-auto space-y-5 animate-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-black">Theme, Audio &amp; Backup</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Customize your learning vibe, English voices &amp; shadowing pace.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:opacity-75 cursor-pointer"
            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Visual Color Themes */}
        <div className="space-y-2.5">
          <label className="text-sm font-extrabold flex items-center gap-1.5">
            <Palette className="h-4 w-4" style={{ color: 'var(--violet)' }} />
            Color Theme
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            {THEME_OPTIONS.map((t) => {
              const active = progress.preferences.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTheme(t.id)}
                  className="rounded-2xl p-3 text-left border-2 transition-all cursor-pointer relative"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: active ? 'var(--sky)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1">
                      <span
                        className="h-4 w-4 rounded-full border border-black/15"
                        style={{ backgroundColor: t.bg }}
                      />
                      {t.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="h-4 w-4 rounded-full"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    {active && (
                      <span
                        className="h-5 w-5 rounded-full flex items-center justify-center text-white"
                        style={{ backgroundColor: 'var(--sky)' }}
                      >
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-extrabold">{t.name}</div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {t.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sound Effects toggle */}
        <label
          className="flex items-center justify-between rounded-2xl p-3.5 border-2 cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div>
            <div className="text-xs font-extrabold">Interactive Sound Effects</div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Play joyful chime &amp; pop sounds when earning XP or completing drills.
            </div>
          </div>
          <input
            type="checkbox"
            checked={progress.preferences.soundEffects ?? true}
            onChange={(e) => updatePreferences({ soundEffects: e.target.checked })}
            className="h-5 w-5 accent-emerald-500"
          />
        </label>

        {/* Speech speed */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <label className="font-extrabold">Default Speaking Speed</label>
            <span className="font-mono text-xs font-bold" style={{ color: 'var(--sky)' }}>
              {progress.preferences.speechRate.toFixed(2)}x
            </span>
          </div>
          <input
            type="range"
            min={0.7}
            max={1.25}
            step={0.02}
            value={progress.preferences.speechRate}
            onChange={(e) =>
              updatePreferences({ speechRate: parseFloat(e.target.value) })
            }
            className="w-full accent-sky-500"
          />
          <div className="flex justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <span>0.70x (Clear shadowing)</span>
            <span>0.96x (Natural)</span>
            <span>1.25x (Fast native)</span>
          </div>
        </div>

        {/* Shadowing pause gap */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <label className="font-extrabold">Shadowing Repeat Gap</label>
            <span className="font-mono text-xs font-bold" style={{ color: 'var(--sky)' }}>
              {progress.preferences.shadowPauseMultiplier.toFixed(2)}x
            </span>
          </div>
          <input
            type="range"
            min={0.8}
            max={1.8}
            step={0.05}
            value={progress.preferences.shadowPauseMultiplier}
            onChange={(e) =>
              updatePreferences({ shadowPauseMultiplier: parseFloat(e.target.value) })
            }
            className="w-full accent-sky-500"
          />
        </div>

        {/* Narrator Engine */}
        <div
          className="rounded-2xl border-2 p-3.5 space-y-2"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--sky)' }} />
                Narrator Voice Engine
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Edge Neural streams natural studio voices instantly (auto-falls back to Browser offline).
              </div>
            </div>
            <div
              className="inline-flex rounded-xl p-0.5 text-xs"
              style={{ backgroundColor: 'var(--bg-surface)' }}
            >
              {(
                [
                  ['neural', 'Edge Neural'],
                  ['browser', 'Browser'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => updatePreferences({ ttsEngine: key })}
                  className="px-2.5 py-1 rounded-lg font-bold cursor-pointer"
                  style={{
                    backgroundColor:
                      progress.preferences.ttsEngine === key
                        ? 'var(--sky)'
                        : 'transparent',
                    color:
                      progress.preferences.ttsEngine === key
                        ? '#fff'
                        : 'var(--text-secondary)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Voices */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-extrabold block">Speaker A Voice</label>
            {isNeural ? (
              <select
                value={progress.preferences.neuralVoiceA}
                onChange={(e) => updatePreferences({ neuralVoiceA: e.target.value })}
                className="w-full rounded-xl border-2 px-2.5 py-2 text-xs"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {NEURAL_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={progress.preferences.voiceNameA}
                onChange={(e) => updatePreferences({ voiceNameA: e.target.value })}
                className="w-full rounded-xl border-2 px-2.5 py-2 text-xs"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="">Auto (Best Female/Natural)</option>
                {voices.map((v) => (
                  <option key={v.voice.name} value={v.voice.name}>
                    {v.voice.name} ({v.voice.lang})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() =>
                void speakText("Hey! How's your week going so far?", {
                  speaker: 'A',
                  voiceName: isNeural
                    ? progress.preferences.neuralVoiceA
                    : progress.preferences.voiceNameA || undefined,
                  gender: 'female',
                  rate: progress.preferences.speechRate,
                })
              }
              className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
              style={{ color: 'var(--sky)' }}
            >
              <Volume2 className="h-3.5 w-3.5" /> Test Speaker A
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-extrabold block">Speaker B Voice</label>
            {isNeural ? (
              <select
                value={progress.preferences.neuralVoiceB}
                onChange={(e) => updatePreferences({ neuralVoiceB: e.target.value })}
                className="w-full rounded-xl border-2 px-2.5 py-2 text-xs"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {NEURAL_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={progress.preferences.voiceNameB}
                onChange={(e) => updatePreferences({ voiceNameB: e.target.value })}
                className="w-full rounded-xl border-2 px-2.5 py-2 text-xs"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="">Auto (Best Male/Distinct)</option>
                {voices.map((v) => (
                  <option key={v.voice.name} value={v.voice.name}>
                    {v.voice.name} ({v.voice.lang})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() =>
                void speakText("Honestly, it's been pretty hectic, but I'm hanging in there!", {
                  speaker: 'B',
                  voiceName: isNeural
                    ? progress.preferences.neuralVoiceB
                    : progress.preferences.voiceNameB || undefined,
                  gender: 'male',
                  avoidVoiceName: isNeural
                    ? progress.preferences.neuralVoiceA
                    : progress.preferences.voiceNameA || undefined,
                  rate: progress.preferences.speechRate,
                })
              }
              className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
              style={{ color: 'var(--amber)' }}
            >
              <Volume2 className="h-3.5 w-3.5" /> Test Speaker B
            </button>
          </div>
        </div>

        {/* Backup */}
        <div
          className="rounded-2xl border-2 p-4 space-y-3"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div>
            <h3 className="text-sm font-extrabold">Progress &amp; Custom Deck Backup</h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Export your streaks, XP, saved flashcards &amp; custom phrases anytime.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportProgressFile(progress)}
              className="btn-3d btn-3d-green px-3.5 py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" /> Export Backup JSON
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="btn-3d btn-3d-surface px-3.5 py-2 text-xs"
            >
              <Upload className="h-3.5 w-3.5" /> Import Backup JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImport}
            />
          </div>
          {statusMsg && (
            <p className="text-xs font-bold" style={{ color: 'var(--accent-dark)' }}>
              {statusMsg}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
