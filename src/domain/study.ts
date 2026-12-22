import { lessonRevision, progressId } from './catalog-identity';
import { getPracticePositions } from './chess';
import type { MixedPracticeQuestion } from './mixed-practice';
import { openings } from './openings';
import { localDateKey, REVIEW_INTERVALS, type ProgressState } from './progress';
import { completedStageCount, trainingStages } from './training';

interface StudyPosition {
  cleanReviews: number;
  dueOn: string;
  reviewedOn?: string;
  assistedOn?: string;
}

interface StudyLine {
  variationId?: string;
  revision: number;
  positions: Record<string, StudyPosition>;
  completedOn?: string;
}

export interface OpeningStudy {
  activeId?: string;
  lines: Record<string, StudyLine>;
  studyDays: Record<string, true>;
  reminder: { enabled: boolean; time: string; dismissed?: string };
}

export const emptyStudy: OpeningStudy = {
  lines: {},
  studyDays: {},
  reminder: { enabled: false, time: '19:00' },
};

export function studyVariation(id?: string) {
  const opening = openings.find(
    (entry) => entry.available && entry.variations.some((line) => line.id === id),
  );
  const variation = opening?.variations.find((line) => line.id === id);
  return opening && variation ? { opening, variation } : undefined;
}

function dateAfter(now: Date, days: number) {
  const date = new Date(now);
  date.setDate(date.getDate() + days);
  return localDateKey(date);
}

function getLine(state: ProgressState, id: string): StudyLine {
  const revision = lessonRevision(id);
  const line = state.study?.lines[progressId(id)];
  return line?.revision === revision ? line : { revision, positions: {} };
}

function saveLine(state: ProgressState, id: string, line: StudyLine): ProgressState {
  const study = state.study ?? emptyStudy;
  return {
    ...state,
    study: {
      ...study,
      lines: { ...study.lines, [progressId(id)]: { ...line, variationId: id } },
    },
  };
}

export function selectStudyVariation(state: ProgressState, activeId: string): ProgressState {
  if (!studyVariation(activeId)) return state;
  return { ...state, study: { ...(state.study ?? emptyStudy), activeId } };
}

export function nextStudyStage(state: ProgressState, id: string) {
  return trainingStages[Math.min(completedStageCount(state, id), trainingStages.length - 1)];
}

export function resumeStudyStage(state: ProgressState, id: string) {
  const resume = state.resume;
  const selected = studyVariation(id);
  if (
    resume?.variationId === id && selected &&
    resume.ply > 0 && resume.ply < selected.variation.moves.length
  ) return resume.mode;
  return nextStudyStage(state, id);
}

export function studyCompletedOn(state: ProgressState, id: string) {
  return getLine(state, id).completedOn;
}

export function completeStudy(state: ProgressState, id: string, now = new Date()) {
  const line = getLine(state, id);
  if (line.completedOn || completedStageCount(state, id) < trainingStages.length) return state;
  return saveLine(state, id, { ...line, completedOn: localDateKey(now) });
}

export function dueStudyQuestions(
  state: ProgressState,
  id: string,
  now = new Date(),
): MixedPracticeQuestion[] {
  const selected = studyVariation(id);
  if (!selected || completedStageCount(state, id) === 0) return [];
  const { opening, variation } = selected;
  const today = localDateKey(now);
  const positions = getLine(state, id).positions;
  const remaining = 3 - Object.values(positions).filter((p) => p.reviewedOn === today).length;
  if (remaining <= 0) return [];

  return getPracticePositions(variation, opening.side === 'White' ? 'w' : 'b')
    .filter(({ ply }) => {
      const entry = positions[ply];
      return !entry || (entry.reviewedOn !== today && entry.dueOn <= today);
    })
    .sort((a, b) => {
      const left = positions[a.ply];
      const right = positions[b.ply];
      return (
        Number(Boolean(right?.assistedOn)) - Number(Boolean(left?.assistedOn)) ||
        (left?.dueOn ?? today).localeCompare(right?.dueOn ?? today)
      );
    })
    .slice(0, remaining)
    .map(({ id: puzzleId, fen, ply }) => {
      const focus = {
        openingId: opening.id,
        openingName: opening.name,
        variationId: id,
        variationName: variation.name,
        side: opening.side,
        ply,
        move: variation.moves[ply],
      };
      return { focus, puzzle: { id: puzzleId, fen, sources: [focus] } };
    });
}

export function studyPositionAssisted(state: ProgressState, id: string, ply: number) {
  const position = getLine(state, id).positions[ply];
  return Boolean(position?.assistedOn && position.assistedOn !== position.reviewedOn);
}

export function noteStudyAssistance(
  state: ProgressState,
  id: string,
  ply: number,
  now = new Date(),
) {
  const line = getLine(state, id);
  const today = localDateKey(now);
  const position = line.positions[ply] ?? { cleanReviews: 0, dueOn: today };
  if (position.reviewedOn === today || studyPositionAssisted(state, id, ply)) return state;
  return saveLine(state, id, {
    ...line,
    positions: { ...line.positions, [ply]: { ...position, assistedOn: today } },
  });
}

export function creditStudyDay(state: ProgressState, now = new Date()): ProgressState {
  const study = state.study ?? emptyStudy;
  const day = localDateKey(now);
  if (study.studyDays[day]) return state;
  return { ...state, study: { ...study, studyDays: { ...study.studyDays, [day]: true } } };
}

export function recordStudyAnswer(
  state: ProgressState,
  id: string,
  ply: number,
  firstTry: boolean,
  now = new Date(),
): ProgressState {
  const line = getLine(state, id);
  const today = localDateKey(now);
  const previous = line.positions[ply];
  if (previous && (previous.reviewedOn === today || previous.dueOn > today)) return state;
  const clean = firstTry && !studyPositionAssisted(state, id, ply);
  const cleanReviews = clean ? Math.min((previous?.cleanReviews ?? 0) + 1, 4) : 0;
  const dueOn = dateAfter(now, clean ? REVIEW_INTERVALS[cleanReviews - 1] : 1);
  const updated = saveLine(state, id, {
    ...line,
    positions: {
      ...line.positions,
      [ply]: { cleanReviews, dueOn, reviewedOn: today, assistedOn: clean ? undefined : today },
    },
  });
  return dueStudyQuestions(updated, id, now).length ? updated : creditStudyDay(updated, now);
}

export function studyStreak(study: OpeningStudy, now = new Date()) {
  const days = Object.keys(study.studyDays).sort();
  let current = 0;
  let best = 0;
  let previous = '';
  for (const day of days) {
    const date = new Date(`${day}T12:00:00`);
    current = previous === dateAfter(date, -1) ? current + 1 : 1;
    best = Math.max(best, current);
    previous = day;
  }
  if (previous < dateAfter(now, -1)) current = 0;
  return { current, best };
}

export const studyStageLabels = {
  learn: 'Learn',
  understand: 'Understand',
  recall: 'Recall',
  puzzle: 'Practice',
  review: 'Master',
};

export function studyReminder(state: ProgressState, dueCount: number, now = new Date()) {
  const study = state.study;
  const selected = studyVariation(study?.activeId);
  if (!study?.reminder.enabled || !selected) return undefined;
  const today = localDateKey(now);
  const time = now.toTimeString().slice(0, 5);
  const id = selected.variation.id;
  const key = `${id}:${today}`;
  if (time < study.reminder.time || study.reminder.dismissed === key) return undefined;
  const completedOn = studyCompletedOn(state, id);
  if (completedOn) {
    return completedOn === dateAfter(now, -1)
      ? {
          key,
          kind: 'next' as const,
          text: `Ready for a new opening after ${selected.opening.name}?`,
        }
      : undefined;
  }
  if (study.studyDays[today] && dueCount === 0) return undefined;
  return dueCount
    ? {
        key,
        kind: 'review' as const,
        text: `You have ${dueCount} ${selected.opening.name} ${dueCount === 1 ? 'position' : 'positions'} to review.`,
      }
    : {
        key,
        kind: 'continue' as const,
        text: `Ready for ${studyStageLabels[nextStudyStage(state, id)]} in ${selected.opening.name}?`,
      };
}
