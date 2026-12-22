import { afterEach, expect, it, vi } from 'vitest';
import {
  completeReview,
  createInitialProgress,
  getReviewQueue,
  getStats,
  getVariationProgress,
  markLearned,
  normalizeSharedProgress,
  recordAttempt,
} from './progress';
import { completeTrainingStage, completedStageCount } from './training';
import { loadProgress, PROGRESS_STORAGE_KEY, saveProgress } from './storage';
import { buildMixedPuzzlePool } from './mixed-practice';
import { getOpening } from './openings';

const canonical = 'scotch-four-knights',
  alias = 'four-knights-scotch';
const now = new Date('2026-11-05T12:00:00Z');
it('preserves unknown legacy identifiers rather than treating object properties as shared routes', () => {
  const state = recordAttempt(createInitialProgress(), 'constructor', true, false, now);
  expect(getVariationProgress(state, 'constructor')).toMatchObject({
    variationId: 'constructor',
    attempts: 1,
  });
});
afterEach(() => vi.unstubAllGlobals());

it('merges both legacy records exactly once without inflating mastery or losing historical attempts', () => {
  const initial = createInitialProgress();
  const entry = getVariationProgress(initial, canonical);
  const old = {
    ...initial,
    activity: { '2026-11-05': 10 },
    variations: {
      [canonical]: {
        ...entry,
        learned: true,
        attempts: 7,
        correct: 5,
        successfulReviews: 1,
        mastery: 'Familiar' as const,
        dueAt: now.toISOString(),
        completedStages: ['learn', 'understand'] as ('learn' | 'understand')[],
      },
      [alias]: {
        ...entry,
        variationId: alias,
        learned: true,
        attempts: 3,
        correct: 2,
        successfulReviews: 2,
        mastery: 'Good' as const,
        dueAt: '2026-11-04T12:00:00Z',
        completedStages: ['learn', 'understand', 'recall'] as ('learn' | 'understand' | 'recall')[],
      },
    },
  };
  const merged = normalizeSharedProgress(old);
  expect(Object.keys(merged.variations)).toEqual([canonical]);
  expect(getVariationProgress(merged, alias)).toMatchObject({
    variationId: canonical,
    attempts: 10,
    correct: 7,
    successfulReviews: 2,
    mastery: 'Good',
    dueAt: '2026-11-04T12:00:00Z',
  });
  expect(completedStageCount(merged, alias)).toBe(3);
  expect(getReviewQueue(old, now)).toHaveLength(1);
  expect(getStats(old, now)).toMatchObject({ learnedCount: 1, attempts: 10, todayCount: 10 });
  expect(normalizeSharedProgress(merged)).toBe(merged);
  expect(old.variations[alias].attempts).toBe(3);
});

it('persists alias-only old progress and credits either route to one shared record', () => {
  const entry = {
    ...getVariationProgress(createInitialProgress(), canonical),
    variationId: alias,
    learned: true,
    attempts: 4,
    correct: 3,
  };
  let saved = JSON.stringify({ ...createInitialProgress(), variations: { [alias]: entry } });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => (key === PROGRESS_STORAGE_KEY ? saved : null),
    setItem: (_key: string, value: string) => {
      saved = value;
    },
  });
  let state = loadProgress();
  state = recordAttempt(state, alias, true, false, now);
  state = completeTrainingStage(state, alias, 'recall');
  expect(Object.keys(state.variations)).toEqual([canonical]);
  expect(getVariationProgress(state, canonical).attempts).toBe(5);
  expect(saveProgress(state)).toBe(true);
  expect(loadProgress()).toEqual(state);
});

it.each(['alekhine-karpov', 'alekhine-voronezh', 'alekhine-korchnoi'])(
  'keeps earned history while requiring Learn before the new tail of %s enters recall',
  (id) => {
    const entry = {
      ...getVariationProgress(createInitialProgress(), id),
      learned: true,
      attempts: 12,
      correct: 10,
      successfulReviews: 3,
      mastery: 'Mastered' as const,
      completedStages: ['learn', 'understand', 'recall', 'puzzle', 'review'] as const,
    };
    const legacy = {
      ...createInitialProgress(),
      variations: { [id]: { ...entry, completedStages: [...entry.completedStages] } },
    };
    expect(completedStageCount(legacy, id)).toBe(0);
    expect(completeReview(legacy, id, 1, now).variations[id].successfulReviews).toBe(3);
    const catalog = [getOpening('alekhine-defense')!];
    expect(
      buildMixedPuzzlePool(catalog, legacy)
        .flatMap((p) => p.sources)
        .every((source) => source.ply < 16),
    ).toBe(true);
    const updated = markLearned(completeTrainingStage(legacy, id, 'learn'), id, now);
    expect(getVariationProgress(updated, id)).toMatchObject({
      attempts: 12,
      correct: 10,
      mastery: 'Mastered',
      successfulReviews: 3,
      contentRevision: 2,
    });
    expect(completedStageCount(updated, id)).toBe(1);
    if (id !== 'alekhine-voronezh')
      expect(
        buildMixedPuzzlePool(catalog, updated)
          .flatMap((p) => p.sources)
          .some((source) => source.ply >= 16),
      ).toBe(true);
  },
);
