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
  const streamRef = useRef<MediaStream | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.onstop = null;
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  const startRecording = async () => {
    setError(null);
    if (!window.isSecureContext) {
      setError('Microphone recording requires HTTPS or localhost.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Browser does not support microphone recording.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
        const nextUrl = URL.createObjectURL(blob);
        audioUrlRef.current = nextUrl;
        setAudioUrl(nextUrl);
        stream.getTracks().forEach((t) => t.stop());
        if (streamRef.current === stream) streamRef.current = null;
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setError('No microphone detected. Check your audio input device.');
      } else if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('Microphone permission denied. Allow mic access in browser settings.');
      } else {
        setError('Could not start microphone recording. Check browser mic permissions.');
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      if (mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setRecording(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  };

  const clearRecording = () => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setAudioUrl(null);
    setSeconds(0);
  };

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div
      className={`rounded-lg border p-2.5 ${compact ? 'flex flex-wrap items-center gap-2.5' : 'space-y-2.5'}`}
      style={{
        backgroundColor: 'var(--bg-subtle)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex items-center justify-between gap-2.5 flex-wrap">
        <div className="flex items-center gap-2">
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              className="btn-3d btn-3d-rose px-3 py-1.5 text-xs"
            >
              <Mic className="h-3.5 w-3.5" />
              {audioUrl ? 'Record Again' : 'Record Voice'}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="btn-3d btn-3d-rose px-3 py-1.5 text-xs animate-pulse"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop ({fmt(seconds)})
            </button>
          )}
          {!compact && !recording && !audioUrl && (
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {label} (local in browser)
            </span>
          )}
        </div>

        {audioUrl && !recording && (
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <Play className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <audio src={audioUrl} controls className="h-7 w-full max-w-xs" />
            <button
              type="button"
              onClick={clearRecording}
              title="Delete recording"
              className="p-1 rounded-md hover:opacity-75 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <Trash2 className="h-3.5 w-3.5" />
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
