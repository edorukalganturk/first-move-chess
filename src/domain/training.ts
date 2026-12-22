import { getVariationProgress, normalizeSharedProgress } from './progress';
import { lessonRevision, progressId } from './catalog-identity';
import type { ProgressState } from './progress';

export const trainingStages = ['learn', 'understand', 'recall', 'puzzle', 'review'] as const;
export type TrainingStage = (typeof trainingStages)[number];

/** Old progress remains valid; completed reviews are evidence of the old full workflow. */
export function completedStageCount(state: ProgressState, id: string): number {
  const entry = getVariationProgress(state, id);
  if (entry.learned && (entry.contentRevision ?? 1) < lessonRevision(id)) return 0;
  if (entry.completedStages) {
    let count = 0;
    while (count < trainingStages.length && entry.completedStages.includes(trainingStages[count]))
      count++;
    return count;
  }
  if (!entry.learned) return 0;
  if (entry.successfulReviews > 0) return 4;
  return entry.attempts > 0 ? 2 : 1;
}

export function availableTrainingStage(
  state: ProgressState,
  id: string,
  requested: TrainingStage,
): TrainingStage {
  return trainingStages[
    Math.min(trainingStages.indexOf(requested), completedStageCount(state, id), 4)
  ];
}

export function completeTrainingStage(
  state: ProgressState,
  id: string,
  stage: TrainingStage,
): ProgressState {
  state = normalizeSharedProgress(state);
  id = progressId(id);
  const count = completedStageCount(state, id),
    index = trainingStages.indexOf(stage);
  if (index !== count) return state;
  const entry = getVariationProgress(state, id);
  return {
    ...state,
    variations: {
      ...state.variations,
      [id]: { ...entry, completedStages: trainingStages.slice(0, count + 1) },
    },
  };
}
