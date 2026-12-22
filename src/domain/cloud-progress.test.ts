import { describe, expect, it } from 'vitest';
import {
  accountProgress,
  decodeAccountProgress,
  emptyAccountRecord,
  mergeProgress,
  type ProgressChange,
} from './cloud-progress';
import {
  createInitialProgress,
  getVariationProgress,
  markLearned,
  recordAttempt,
} from './progress';
import { completeTrainingStage } from './training';
import { creditStudyDay, recordStudyAnswer, selectStudyVariation } from './study';
import { parseProgress } from './storage';

function change(
  before = createInitialProgress(),
  after = before,
  writer = 'phone',
  sequence = 1,
): ProgressChange {
  return { id: writer + sequence, writer, sequence, before, after };
}

describe('account progress merging', () => {
  it('adds independent attempts from two devices without losing either device’s completed lessons', () => {
    const initial = createInitialProgress();
    const phone = recordAttempt(markLearned(initial, 'giuoco-piano'), 'giuoco-piano', true);
    const desktop = recordAttempt(
      markLearned(initial, 'giuoco-pianissimo'),
      'giuoco-pianissimo',
      false,
    );
    const result = mergeProgress(change(initial, phone), desktop);
    expect(getVariationProgress(result, 'giuoco-piano').correct).toBe(1);
    expect(getVariationProgress(result, 'giuoco-pianissimo').attempts).toBe(1);
    expect(Object.values(result.activity)).toEqual([2]);
  });

  it('replays a second local change as a delta instead of adding previous attempts twice', () => {
    const initial = markLearned(createInitialProgress(), 'giuoco-piano');
    const first = recordAttempt(initial, 'giuoco-piano', true);
    const second = recordAttempt(first, 'giuoco-piano', true);
    const desktop = recordAttempt(initial, 'giuoco-piano', false);
    const record = emptyAccountRecord();
    record.remote.progress = desktop;
    record.pending = [change(initial, first), change(first, second, 'phone', 2)];
    const result = accountProgress(record);
    expect(getVariationProgress(result, 'giuoco-piano')).toMatchObject({ attempts: 3, correct: 2 });
  });

  it('does not replay an acknowledged write after a lost network response or reload', () => {
    const before = createInitialProgress();
    const after = recordAttempt(before, 'giuoco-piano', true);
    const record = emptyAccountRecord();
    record.remote = { revision: 1, progress: after, writers: { phone: 1 } };
    record.pending = [change(before, after)];
    expect(accountProgress(record)).toEqual(after);
  });

  it('merges legacy progress conservatively while retaining a cloud account’s current opening', () => {
    const initial = createInitialProgress();
    const legacy = selectStudyVariation(
      recordAttempt(initial, 'giuoco-piano', true),
      'giuoco-piano',
    );
    const cloud = selectStudyVariation(
      recordAttempt(initial, 'giuoco-piano', true),
      'italian-classical-center',
    );
    const result = mergeProgress({ ...change(initial, legacy), imported: true }, cloud);
    expect(getVariationProgress(result, 'giuoco-piano').attempts).toBe(1);
    expect(result.study?.activeId).toBe('italian-classical-center');
  });

  it('retains sequential stage completion and study days from both devices', () => {
    const initial = createInitialProgress();
    const learned = markLearned(
      completeTrainingStage(initial, 'giuoco-piano', 'learn'),
      'giuoco-piano',
    );
    const next = completeTrainingStage(learned, 'giuoco-piano', 'understand');
    const phone = creditStudyDay(next, new Date('2026-11-18T12:00:00Z'));
    const desktop = creditStudyDay(learned, new Date('2026-11-19T12:00:00Z'));
    const result = mergeProgress(change(learned, phone), desktop);
    expect(result.variations['giuoco-piano'].completedStages).toEqual(['learn', 'understand']);
    expect(Object.keys(result.study!.studyDays).sort()).toEqual(['2026-11-18', '2026-11-19']);
    expect(parseProgress(JSON.stringify(result))).toEqual(result);
  });

  it('keeps the newest position review when an older offline review arrives later', () => {
    const initial = createInitialProgress();
    const phone = recordStudyAnswer(
      initial,
      'giuoco-piano',
      2,
      false,
      new Date('2026-11-18T12:00:00Z'),
    );
    const desktop = recordStudyAnswer(
      initial,
      'giuoco-piano',
      2,
      true,
      new Date('2026-11-19T12:00:00Z'),
    );
    const result = mergeProgress(change(initial, phone), desktop);
    expect(result.study?.lines['giuoco-piano'].positions[2].reviewedOn).toBe('2026-11-19');
    expect(result.study?.lines['giuoco-piano'].positions[2].cleanReviews).toBe(1);
  });

  it('saves the active Learn move and visited moves while keeping unrelated cloud progress', () => {
    const initial = createInitialProgress();
    const after = {
      ...initial,
      resume: {
        variationId: 'giuoco-piano',
        mode: 'learn' as const,
        ply: 4,
        visited: [1, 2, 3, 4],
      },
    };
    const result = mergeProgress(change(initial, after), markLearned(initial, 'giuoco-pianissimo'));
    expect(result.resume).toEqual(after.resume);
    expect(result.variations['giuoco-pianissimo'].learned).toBe(true);
    expect(parseProgress(JSON.stringify(result))?.resume).toEqual(after.resume);
  });

  it('rejects malformed server records instead of overwriting them with an empty profile', () => {
    expect(() => decodeAccountProgress({})).toThrow();
    expect(() =>
      decodeAccountProgress({
        schemaVersion: 1,
        revision: 1,
        writers: {},
        progressJson: 'broken',
      }),
    ).toThrow();
    expect(() =>
      decodeAccountProgress({
        schemaVersion: 1,
        revision: 1,
        writers: { phone: -1 },
        progressJson: JSON.stringify(createInitialProgress()),
      }),
    ).toThrow();
  });
});
