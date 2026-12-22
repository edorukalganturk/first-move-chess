import { describe, expect, it } from 'vitest';
import { createInitialProgress, markLearned } from './progress';
import { parseProgress } from './storage';
import {
  completeStudy,
  creditStudyDay,
  dueStudyQuestions,
  nextStudyStage,
  resumeStudyStage,
  noteStudyAssistance,
  recordStudyAnswer,
  selectStudyVariation,
  studyCompletedOn,
  studyPositionAssisted,
  studyReminder,
  studyStreak,
} from './study';
import { completeTrainingStage, trainingStages } from './training';

const italian = 'giuoco-piano';
const sicilian = 'sicilian-najdorf';
const day = (date: number, hour = 19) => new Date(2026, 10, date, hour);

function learned(id = italian) {
  const state = selectStudyVariation(createInitialProgress(), id);
  return markLearned(completeTrainingStage(state, id, 'learn'), id, day(12));
}

describe('opening study', () => {
  it('continues a partial Learn replay at its saved stage after Learn was completed', () => {
    const state = learned();
    state.resume = { variationId: italian, mode: 'learn', ply: 4, visited: [1, 2, 3, 4] };
    expect(nextStudyStage(state, italian)).toBe('understand');
    expect(resumeStudyStage(parseProgress(JSON.stringify(state))!, italian)).toBe('learn');
  });

  it('advances a finished lesson and ignores a resume belonging to another variation', () => {
    const state = learned();
    state.resume = { variationId: italian, mode: 'learn', ply: 8, visited: [1, 2, 3, 4, 5, 6, 7, 8] };
    expect(resumeStudyStage(state, italian)).toBe('understand');
    state.resume = { variationId: sicilian, mode: 'learn', ply: 2, visited: [1, 2] };
    expect(resumeStudyStage(state, italian)).toBe('understand');
  });

  it('serves only positions from the chosen line and resumes within a daily limit', () => {
    let state = learned(sicilian);
    const questions = dueStudyQuestions(state, sicilian, day(12));
    expect(questions).toHaveLength(3);
    expect(
      questions.every(({ focus }) => focus.variationId === sicilian && focus.side === 'Black'),
    ).toBe(true);
    expect(dueStudyQuestions(state, italian, day(12))).toEqual([]);
    for (const { focus } of questions) {
      state = recordStudyAnswer(state, sicilian, focus.ply, true, day(12));
    }
    expect(dueStudyQuestions(state, sicilian, day(12))).toEqual([]);
    expect(studyStreak(state.study!, day(12))).toEqual({ current: 1, best: 1 });
    expect(dueStudyQuestions(state, sicilian, day(13))).toHaveLength(3);
  });

  it('keeps a hint across reload and prioritizes the position the next day', () => {
    const initial = learned();
    const ply = dueStudyQuestions(initial, italian, day(12))[2].focus.ply;
    const assisted = noteStudyAssistance(initial, italian, ply, day(12));
    const restored = parseProgress(JSON.stringify(assisted))!;
    expect(studyPositionAssisted(restored, italian, ply)).toBe(true);
    let state = recordStudyAnswer(restored, italian, ply, true, day(12));
    expect(state.study?.lines[italian].positions[ply]).toMatchObject({
      cleanReviews: 0,
      dueOn: '2026-11-13',
    });
    expect(dueStudyQuestions(state, italian, day(13))[0].focus.ply).toBe(ply);
    expect(studyPositionAssisted(state, italian, ply)).toBe(false);
    state = recordStudyAnswer(state, italian, ply, true, day(13));
    expect(state.study?.lines[italian].positions[ply]).toMatchObject({
      cleanReviews: 1,
      dueOn: '2026-11-14',
    });
  });

  it('schedules successful positions at 1, 3, 7 and 14 days and ignores duplicate answers', () => {
    let state = learned();
    const ply = dueStudyQuestions(state, italian, day(12))[0].focus.ply;
    for (const [date, due] of [
      [12, '2026-11-13'],
      [13, '2026-11-16'],
      [16, '2026-11-23'],
      [23, '2026-12-07'],
    ] as const) {
      state = recordStudyAnswer(state, italian, ply, true, day(date));
      expect(state.study?.lines[italian].positions[ply].dueOn).toBe(due);
      expect(recordStudyAnswer(state, italian, ply, false, day(date))).toBe(state);
    }
  });

  it('switches a scheduled reminder to a one-day invitation after Master', () => {
    let state = learned();
    state.study!.reminder = { enabled: true, time: '19:00' };
    expect(studyReminder(state, 3, day(12, 18))).toBeUndefined();
    expect(studyReminder(state, 3, day(12))?.kind).toBe('review');
    expect(studyReminder(state, 0, day(12))?.text).toContain('Understand');
    expect(completeStudy(state, italian, day(12))).toBe(state);
    for (const stage of trainingStages.slice(1))
      state = completeTrainingStage(state, italian, stage);
    state = completeStudy(state, italian, day(12));
    expect(studyCompletedOn(state, italian)).toBe('2026-11-12');
    expect(studyReminder(state, 0, day(12))).toBeUndefined();
    const invitation = studyReminder(state, 0, day(13))!;
    expect(invitation.kind).toBe('next');
    expect(studyReminder(state, 0, day(14))).toBeUndefined();
    state = {
      ...state,
      study: { ...state.study!, reminder: { ...state.study!.reminder, dismissed: invitation.key } },
    };
    expect(studyReminder(state, 0, day(13))).toBeUndefined();
    state = selectStudyVariation(state, sicilian);
    expect(nextStudyStage(state, sicilian)).toBe('learn');
    expect(studyReminder(state, 0, day(13))?.text).toContain('Sicilian');
  });

  it('keeps earned streak medals after a missed day and retains old saves', () => {
    const legacy = createInitialProgress();
    expect(parseProgress(JSON.stringify(legacy))).toEqual(legacy);
    expect(parseProgress(JSON.stringify({ ...legacy, study: {} }))).toEqual(legacy);
    let state = learned();
    for (let date = 12; date <= 18; date++) state = creditStudyDay(state, day(date));
    expect(studyStreak(state.study!, day(19))).toEqual({ current: 7, best: 7 });
    expect(studyStreak(state.study!, day(20))).toEqual({ current: 0, best: 7 });
  });
});
