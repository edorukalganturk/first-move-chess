import { createInitialProgress, normalizeSharedProgress } from './progress';
import type { Mastery, ProgressState } from './progress';
import { trainingStages } from './training';
import type { OpeningStudy } from './study';

export const PROGRESS_STORAGE_KEY = 'first-move.progress.v1';
const MASTERY_LEVELS: Mastery[] = ['New', 'Learning', 'Familiar', 'Good', 'Mastered'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isDateOrNull(value: unknown): value is string | null {
  return value === null || (typeof value === 'string' && Number.isFinite(Date.parse(value)));
}

function isStudyDay(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function isOpeningStudy(value: unknown): value is OpeningStudy {
  if (!isRecord(value) || !isRecord(value.lines) || !isRecord(value.studyDays)) return false;
  if (value.activeId !== undefined && typeof value.activeId !== 'string') return false;
  if (
    !isRecord(value.reminder) ||
    typeof value.reminder.enabled !== 'boolean' ||
    typeof value.reminder.time !== 'string' ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.reminder.time) ||
    (value.reminder.dismissed !== undefined && typeof value.reminder.dismissed !== 'string')
  )
    return false;
  if (!Object.entries(value.studyDays).every(([day, earned]) => isStudyDay(day) && earned === true))
    return false;
  return Object.values(value.lines).every(
    (line) =>
      isRecord(line) &&
      (line.variationId === undefined || typeof line.variationId === 'string') &&
      isCount(line.revision) &&
      isRecord(line.positions) &&
      (line.completedOn === undefined || isStudyDay(line.completedOn)) &&
      Object.values(line.positions).every(
        (position) =>
          isRecord(position) &&
          isCount(position.cleanReviews) &&
          position.cleanReviews <= 4 &&
          isStudyDay(position.dueOn) &&
          (position.reviewedOn === undefined || isStudyDay(position.reviewedOn)) &&
          (position.assistedOn === undefined || isStudyDay(position.assistedOn)),
      ),
  );
}

function isProgressState(value: unknown): value is ProgressState {
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    !isRecord(value.variations) ||
    !isRecord(value.activity)
  ) {
    return false;
  }
  if (!isCount(value.dailyGoal) || value.dailyGoal < 1 || value.dailyGoal > 100) return false;
  if (value.resume !== undefined) {
    const resume = value.resume;
    if (
      !isRecord(resume) ||
      typeof resume.variationId !== 'string' ||
      !['learn', 'understand'].includes(String(resume.mode)) ||
      !isCount(resume.ply) ||
      !Array.isArray(resume.visited) ||
      !resume.visited.every(isCount)
    ) return false;
  }
  for (const [id, entry] of Object.entries(value.variations)) {
    if (!isRecord(entry) || entry.variationId !== id || typeof entry.learned !== 'boolean')
      return false;
    if (!isCount(entry.attempts) || !isCount(entry.correct) || entry.correct > entry.attempts)
      return false;
    if (!isCount(entry.successfulReviews) || !MASTERY_LEVELS.includes(entry.mastery as Mastery))
      return false;
    if (!isDateOrNull(entry.dueAt) || !isDateOrNull(entry.lastPracticedAt)) return false;
    if (
      entry.contentRevision !== undefined &&
      (!isCount(entry.contentRevision) || entry.contentRevision < 1)
    )
      return false;
    if (
      entry.completedStages !== undefined &&
      (!Array.isArray(entry.completedStages) ||
        entry.completedStages.some((stage) => !trainingStages.includes(stage)))
    )
      return false;
  }
  return Object.entries(value.activity).every(
    ([day, count]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && isCount(count),
  );
}

export function parseProgress(serialized: string): ProgressState | null {
  try {
    const parsed: unknown = JSON.parse(serialized);
    if (!isProgressState(parsed)) return null;
    const { study, ...progress } = parsed;
    return normalizeSharedProgress(isOpeningStudy(study) ? { ...progress, study } : progress);
  } catch {
    return null;
  }
}

/** Loading and saving remain usable when storage is unavailable, full, or damaged. */
export function loadProgress(): ProgressState {
  try {
    const saved = globalThis.localStorage?.getItem(PROGRESS_STORAGE_KEY);
    return (saved && parseProgress(saved)) || createInitialProgress();
  } catch {
    return createInitialProgress();
  }
}

export function saveProgress(state: ProgressState): boolean {
  try {
    if (!globalThis.localStorage) return false;
    globalThis.localStorage.setItem(
      PROGRESS_STORAGE_KEY,
      JSON.stringify(normalizeSharedProgress(state)),
    );
    return true;
  } catch {
    return false;
  }
}
