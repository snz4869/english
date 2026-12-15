import React, { useEffect, useRef, useState } from 'react';
import { Mic, Play, Square, Trash2 } from 'lucide-react';

interface VoiceRecorderProps {
  compact?: boolean;
  label?: string;
}

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({
  compact = false,
  label = 'Record yourself & listen back',
}) => {
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const startRecording = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Browser does not support microphone recording.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError('Microphone permission denied. Allow mic access to record.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  };

  const clearRecording = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setSeconds(0);
  };

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div
      className={`rounded-xl border p-3 ${compact ? 'flex flex-wrap items-center gap-3' : 'space-y-3'}`}
      style={{
        backgroundColor: 'var(--bg-subtle)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: 'var(--rose)' }}
            >
              <Mic className="h-4 w-4" />
              {audioUrl ? 'Record Again' : 'Record Voice'}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold text-white animate-pulse cursor-pointer"
              style={{ backgroundColor: 'var(--rose)' }}
            >
              <Square className="h-4 w-4 fill-current" />
              Stop ({fmt(seconds)})
            </button>
          )}
          {!compact && !recording && !audioUrl && (
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {label} (100% local in browser)
            </span>
          )}
        </div>

        {audioUrl && !recording && (
          <div className="flex items-center gap-2 flex-1 min-w-[220px]">
            <Play className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <audio src={audioUrl} controls className="h-8 w-full max-w-xs" />
            <button
              type="button"
              onClick={clearRecording}
              title="Delete recording"
              className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {error && (
        <p className="text-xs font-medium" style={{ color: 'var(--rose)' }}>
          {error}
        </p>
      )}
    </div>
  );
};
