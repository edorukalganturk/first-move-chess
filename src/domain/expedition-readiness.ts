import { openings } from './openings';
import { canAccessVariation, puzzlePool, type JourneyState } from './journey';
import { completedStageCount } from './training';
import type { ProgressState } from './progress';

export function expeditionReadiness(state: JourneyState, progress?: ProgressState) {
  const candidates = openings
    .filter((o) => o.available)
    .flatMap((opening) =>
      opening.variations.slice(2).map((variation) => ({
        opening,
        variation,
        unlocked: canAccessVariation(state, variation.id),
        completed: progress
          ? completedStageCount(progress, variation.id)
          : state.learned.includes(variation.id)
            ? 3
            : 0,
      })),
    );
  const positions = puzzlePool(state).length;
  const unlocked = candidates.filter((v) => v.unlocked);
  const recalled = unlocked.filter((v) => v.completed >= 3);
  const remaining = unlocked
    .filter((v) => v.completed < 3)
    .sort(
      (a, b) =>
        Number(b.opening.id === state.selectedOpening) -
          Number(a.opening.id === state.selectedOpening) || b.completed - a.completed,
    );
  const nextLocked =
    candidates.find((v) => !v.unlocked && v.opening.id === state.selectedOpening) ??
    candidates.find((v) => !v.unlocked);
  const freeMaster = openings
    .filter((o) => o.available)
    .sort((a, b) => Number(b.id === state.selectedOpening) - Number(a.id === state.selectedOpening))
    .map((o) => ({ opening: o, variation: o.variations[0] }))
    .find(({ variation }) => !state.mastered.includes(variation.id));
  return {
    positions,
    unlocked: unlocked.length,
    recalled: recalled.length,
    remaining: remaining.slice(0, 3),
    nextLocked,
    freeMaster,
    ready: positions >= 8 && state.energy >= 1,
  };
}
