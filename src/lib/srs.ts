import type { SrsCard } from '../types/content';

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

const DAY_MS = 24 * 60 * 60 * 1000;

export function createSrsCard(
  input: Omit<SrsCard, 'createdAt' | 'intervalDays' | 'easeFactor' | 'repetitions' | 'dueAt'>
): SrsCard {
  const now = Date.now();
  return {
    ...input,
    createdAt: now,
    intervalDays: 0,
    easeFactor: 2.5,
    repetitions: 0,
    dueAt: now,
  };
}

export function previewNextInterval(card: SrsCard, rating: ReviewRating): string {
  const updated = applySrsReview(card, rating);
  if (rating === 'again') return '10m';
  if (updated.intervalDays < 1) return '<1d';
  if (updated.intervalDays === 1) return '1d';
  if (updated.intervalDays < 30) return `${updated.intervalDays}d`;
  const months = Math.round((updated.intervalDays / 30) * 10) / 10;
  return `${months}mo`;
}

export function applySrsReview(card: SrsCard, rating: ReviewRating): SrsCard {
  const now = Date.now();
  let { intervalDays, easeFactor, repetitions } = card;

  if (rating === 'again') {
    repetitions = 0;
    intervalDays = 0;
    easeFactor = Math.max(1.3, easeFactor - 0.2);
    return {
      ...card,
      intervalDays,
      easeFactor,
      repetitions,
      dueAt: now + 10 * 60 * 1000, // 10 minutes
    };
  }

  const quality = rating === 'hard' ? 3 : rating === 'good' ? 4 : 5;

  if (repetitions === 0) {
    intervalDays = rating === 'hard' ? 1 : rating === 'good' ? 1 : 3;
  } else if (repetitions === 1) {
    intervalDays = rating === 'hard' ? 3 : rating === 'good' ? 6 : 9;
  } else {
    const mult = rating === 'hard' ? 1.2 : rating === 'good' ? easeFactor : easeFactor * 1.3;
    intervalDays = Math.max(intervalDays + 1, Math.round(intervalDays * mult));
  }

  repetitions += 1;
  easeFactor = Math.max(
    1.3,
    easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
  );

  return {
    ...card,
    intervalDays,
    easeFactor,
    repetitions,
    dueAt: now + intervalDays * DAY_MS,
  };
}

export function getDueCards(cards: SrsCard[]): SrsCard[] {
  const now = Date.now();
  return cards
    .filter((c) => c.dueAt <= now)
    .sort((a, b) => a.dueAt - b.dueAt);
}
