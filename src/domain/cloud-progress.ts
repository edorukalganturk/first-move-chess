import { createInitialProgress, normalizeSharedProgress, type ProgressState } from './progress';
import { parseProgress } from './storage';

export interface ProgressChange {
  id: string;
  writer: string;
  sequence: number;
  before: ProgressState;
  after: ProgressState;
  imported?: boolean;
  replace?: boolean;
}

export interface AccountProgress {
  revision: number;
  progress: ProgressState;
  writers: Record<string, number>;
}

export interface AccountRecord {
  remote: AccountProgress;
  pending: ProgressChange[];
}

export function emptyAccountRecord(): AccountRecord {
  return {
    remote: { revision: 0, progress: createInitialProgress(), writers: {} },
    pending: [],
  };
}

const changed = (left: unknown, right: unknown) => JSON.stringify(left) !== JSON.stringify(right);
const latestDate = (...dates: (string | undefined | null)[]) =>
  dates
    .filter((date): date is string => Boolean(date))
    .sort()
    .at(-1);

/** Apply only this device's changes to the latest account state. */
export function mergeProgress(change: ProgressChange, remote: ProgressState): ProgressState {
  const { before, after, imported } = change;
  if (change.replace) return normalizeSharedProgress(after);
  const count = (current = 0, next = 0, previous = 0) =>
    imported ? Math.max(current, next) : Math.max(0, current + next - previous);
  const variations = { ...remote.variations };
  for (const [id, next] of Object.entries(after.variations)) {
    const previous = before.variations[id];
    if (!changed(next, previous)) continue;
    const current = variations[id];
    if (!current) {
      variations[id] = next;
      continue;
    }
    const newerContent = (next.contentRevision ?? 1) > (current.contentRevision ?? 1);
    const sameContent = (next.contentRevision ?? 1) === (current.contentRevision ?? 1);
    const latestPractice = (next.lastPracticedAt ?? '') >= (current.lastPracticedAt ?? '');
    const selected = newerContent || (sameContent && latestPractice) ? next : current;
    const attempts = count(current.attempts, next.attempts, previous?.attempts);
    variations[id] = {
      ...selected,
      learned: sameContent ? current.learned || next.learned : selected.learned,
      attempts,
      correct: Math.min(attempts, count(current.correct, next.correct, previous?.correct)),
      lastPracticedAt: latestDate(current.lastPracticedAt, next.lastPracticedAt) ?? null,
      ...(sameContent && (current.completedStages || next.completedStages)
        ? {
            completedStages: [
              ...new Set([...(current.completedStages ?? []), ...(next.completedStages ?? [])]),
            ],
          }
        : {}),
    };
  }
  const activity = { ...remote.activity };
  for (const [day, total] of Object.entries(after.activity)) {
    activity[day] = count(activity[day], total, before.activity[day]);
  }
  const merged: ProgressState = {
    ...remote,
    variations,
    activity,
    dailyGoal:
      changed(before.dailyGoal, after.dailyGoal) && !(imported && remote.study)
        ? after.dailyGoal
        : remote.dailyGoal,
  };
  if (after.study) {
    const currentStudy = remote.study;
    const lines = { ...currentStudy?.lines };
    for (const [id, next] of Object.entries(after.study.lines)) {
      const previous = before.study?.lines[id];
      if (!changed(next, previous)) continue;
      const current = lines[id];
      if (!current || next.revision > current.revision) {
        lines[id] = next;
        continue;
      }
      if (next.revision < current.revision) continue;
      const positions = { ...current.positions };
      for (const [ply, position] of Object.entries(next.positions)) {
        if (!changed(position, previous?.positions[ply])) continue;
        const existing = positions[ply];
        const chosen =
          !existing || (position.reviewedOn ?? '') > (existing.reviewedOn ?? '')
            ? position
            : existing;
        const sameReview = existing && position.reviewedOn === existing.reviewedOn;
        positions[ply] = {
          ...chosen,
          ...(sameReview
            ? {
                cleanReviews: Math.min(existing.cleanReviews, position.cleanReviews),
                dueOn: [existing.dueOn, position.dueOn].sort()[0],
              }
            : {}),
          assistedOn: latestDate(existing?.assistedOn, position.assistedOn),
        };
      }
      lines[id] = {
        ...current,
        variationId: next.variationId ?? current.variationId,
        positions,
        completedOn: [current.completedOn, next.completedOn]
          .filter((day): day is string => Boolean(day))
          .sort()[0],
      };
    }
    const reminder = { ...(currentStudy?.reminder ?? after.study.reminder) };
    for (const key of ['enabled', 'time', 'dismissed'] as const) {
      if (
        changed(before.study?.reminder[key], after.study.reminder[key]) &&
        !(imported && currentStudy)
      ) {
        Object.assign(reminder, { [key]: after.study.reminder[key] });
      }
    }
    merged.study = {
      activeId:
        changed(before.study?.activeId, after.study.activeId) &&
        !(imported && currentStudy?.activeId)
          ? after.study.activeId
          : currentStudy?.activeId,
      lines,
      studyDays: { ...currentStudy?.studyDays, ...after.study.studyDays },
      reminder,
    };
  }
  if (changed(before.resume, after.resume) && !(imported && remote.resume))
    merged.resume = after.resume;
  return normalizeSharedProgress(merged);
}

export function pendingChanges(record: AccountRecord): ProgressChange[] {
  return record.pending.filter(
    (change) => (record.remote.writers[change.writer] ?? 0) < change.sequence,
  );
}

export function accountProgress(record: AccountRecord): ProgressState {
  return pendingChanges(record).reduce(
    (progress, change) => mergeProgress(change, progress),
    record.remote.progress,
  );
}

export function decodeAccountProgress(data: Record<string, unknown>): AccountProgress {
  if (
    data.schemaVersion !== 1 ||
    !Number.isSafeInteger(data.revision) ||
    (data.revision as number) < 1 ||
    typeof data.progressJson !== 'string' ||
    !data.writers ||
    typeof data.writers !== 'object' ||
    Array.isArray(data.writers) ||
    !Object.values(data.writers).every(
      (sequence) => Number.isSafeInteger(sequence) && sequence >= 0,
    )
  )
    throw new Error('Invalid account progress');
  const progress = parseProgress(data.progressJson);
  if (!progress) throw new Error('Invalid account progress');
  return {
    revision: data.revision as number,
    progress,
    writers: data.writers as Record<string, number>,
  };
}
