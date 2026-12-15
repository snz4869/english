import React, { useRef, useState } from 'react';
import { Download, Upload, Volume2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { speakText } from '../lib/speech';
import { exportProgressFile } from '../lib/storage';
import type { UserProgress } from '../types/content';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose }) => {
  const { progress, voices, updatePreferences, replaceProgress } = useApp();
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="surface-card w-full max-w-lg rounded-2xl p-6 max-h-[90vh] overflow-y-auto space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">Audio, Shadowing & Backup</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Tip: Microsoft Edge & Chrome offer the most natural English voices.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:opacity-75 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Speech speed */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <label className="font-semibold">Default Speaking Speed</label>
            <span className="font-mono text-xs font-semibold" style={{ color: 'var(--accent)' }}>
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
            className="w-full accent-teal-600"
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
            <label className="font-semibold">Shadowing Repeat Gap</label>
            <span className="font-mono text-xs font-semibold" style={{ color: 'var(--accent)' }}>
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
            className="w-full accent-teal-600"
          />
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Higher value gives you more breathing room to repeat each sentence aloud.
          </p>
        </div>

        {/* Voices */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold block">Speaker A Voice</label>
            <select
              value={progress.preferences.voiceNameA}
              onChange={(e) => updatePreferences({ voiceNameA: e.target.value })}
              className="w-full rounded-lg border px-2.5 py-2 text-xs"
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
            <button
              type="button"
              onClick={() =>
                void speakText("Hey! How's your week going so far?", {
                  voiceName: progress.preferences.voiceNameA || undefined,
                  gender: 'female',
                  rate: progress.preferences.speechRate,
                })
              }
              className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              <Volume2 className="h-3.5 w-3.5" /> Test Speaker A
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold block">Speaker B Voice</label>
            <select
              value={progress.preferences.voiceNameB}
              onChange={(e) => updatePreferences({ voiceNameB: e.target.value })}
              className="w-full rounded-lg border px-2.5 py-2 text-xs"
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
            <button
              type="button"
              onClick={() =>
                void speakText("Honestly, it's been pretty hectic, but I'm hanging in there!", {
                  voiceName: progress.preferences.voiceNameB || undefined,
                  gender: 'male',
                  avoidVoiceName: progress.preferences.voiceNameA || undefined,
                  rate: progress.preferences.speechRate,
                })
              }
              className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              <Volume2 className="h-3.5 w-3.5" /> Test Speaker B
            </button>
          </div>
        </div>

        {/* Backup */}
        <div
          className="rounded-xl border p-4 space-y-3"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div>
            <h3 className="text-sm font-bold">Progress & Custom Deck Backup</h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              All your streaks, saved flashcards, mastered phrases, and custom notes stay locally in your browser. Export anytime to move across devices.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportProgressFile(progress)}
              className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Download className="h-3.5 w-3.5" /> Export Backup JSON
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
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
            <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
              {statusMsg}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
