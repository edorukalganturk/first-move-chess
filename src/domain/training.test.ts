import { describe, expect, it } from 'vitest';
import { createInitialProgress, getVariationProgress, markLearned } from './progress';
import {
  availableTrainingStage,
  completedStageCount,
  completeTrainingStage,
  trainingStages,
} from './training';
const id = 'italian-giuoco-piano';
describe('sequential training stages', () => {
  it('starts with Learn only and guards every requested destination', () => {
    const p = createInitialProgress();
    for (const stage of trainingStages) expect(availableTrainingStage(p, id, stage)).toBe('learn');
  });
  it('only completes the next stage in sequence', () => {
    const p = createInitialProgress();
    expect(completeTrainingStage(p, id, 'recall')).toBe(p);
    let next = p;
    for (const [index, stage] of trainingStages.entries()) {
      next = completeTrainingStage(next, id, stage);
      expect(completedStageCount(next, id)).toBe(index + 1);
      expect(getVariationProgress(next, id).completedStages).toEqual(
        trainingStages.slice(0, index + 1),
      );
    }
  });
  it('does not award progress by navigating or revisiting a completed stage', () => {
    const p = completeTrainingStage(createInitialProgress(), id, 'learn');
    expect(availableTrainingStage(p, id, 'review')).toBe('understand');
    expect(completeTrainingStage(p, id, 'learn')).toBe(p);
    expect(p.activity).toEqual({});
    expect(getVariationProgress(p, id).attempts).toBe(0);
  });
  it('retains stage completion through serialization and markLearned', () => {
    const p = markLearned(completeTrainingStage(createInitialProgress(), id, 'learn'), id);
    const restored = JSON.parse(JSON.stringify(p));
    expect(completedStageCount(restored, id)).toBe(1);
    expect(availableTrainingStage(restored, id, 'recall')).toBe('understand');
  });
  it('preserves legacy learning and earned review history', () => {
    let p = markLearned(createInitialProgress(), id);
    expect(completedStageCount(p, id)).toBe(1);
    p = { ...p, variations: { [id]: { ...p.variations[id], successfulReviews: 2 } } };
    expect(availableTrainingStage(p, id, 'review')).toBe('review');
    expect(getVariationProgress(p, id).successfulReviews).toBe(2);
  });
  it('does not unlock missing stages from an out-of-order saved list', () => {
    const p = completeTrainingStage(createInitialProgress(), id, 'learn');
    p.variations[id].completedStages = ['learn', 'recall'];
    expect(availableTrainingStage(p, id, 'puzzle')).toBe('understand');
  });
});
