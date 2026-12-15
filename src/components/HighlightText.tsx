import React from 'react';
import { speakText } from '../lib/speech';

interface HighlightTextProps {
  text: string;
  highlights?: string[];
  className?: string;
  speechRate?: number;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const HighlightText: React.FC<HighlightTextProps> = ({
  text,
  highlights,
  className = '',
  speechRate = 0.92,
}) => {
  if (!highlights || highlights.length === 0) {
    return <span className={className}>{text}</span>;
  }

  const valid = highlights
    .map((h) => h.trim())
    .filter((h) => h.length > 1)
    .sort((a, b) => b.length - a.length);

  if (valid.length === 0) {
    return <span className={className}>{text}</span>;
  }

  const regex = new RegExp(`(${valid.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(regex);

  return (
    <span className={className}>
      {parts.map((part, idx) => {
        const isMatch = valid.some((h) => h.toLowerCase() === part.toLowerCase());
        if (!isMatch) {
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        }
        return (
          <button
            key={idx}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void speakText(part, { rate: speechRate });
            }}
            title="Click to hear this natural chunk"
            className="inline rounded px-1 py-0.5 mx-0.5 font-medium transition-colors cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg-accent-soft)',
              color: 'var(--accent)',
              borderBottom: '1px solid var(--accent)',
            }}
          >
            {part}
          </button>
        );
      })}
    </span>
  );
};
