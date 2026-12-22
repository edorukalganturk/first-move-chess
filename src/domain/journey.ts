import type { Square } from 'chess.js';
import { validateMove, generatePuzzles } from './chess';
import { openings } from './openings';
import { progressId } from './catalog-identity';
import { createInitialProgress } from './progress';
import { getUnlockedMixedPuzzlePool, createMixedPracticeSession } from './mixed-practice';
import type { MixedPracticeQuestion } from './mixed-practice';
import type { PieceSetId } from '../ui/pieceSets';

export const RULES = {
  maxEnergy: 25,
  wrongCost: 3,
  adEnergy: 5,
  streakEvery: 5,
  streakEnergy: 3,
  rechargeMs: 15 * 60 * 1000,
  variationCost: 10,
  setCost: 40,
};
export const leagues = ['Bronz', 'Gümüş', 'Altın', 'Zümrüt', 'Taç'];
export type Upgrade = 'shield' | 'renew' | 'bounty';
export type Trial = {
  questions: MixedPracticeQuestion[];
  index: number;
  errors: number;
  assisted: boolean;
  failed: boolean;
  solved: boolean;
  answerSan?: string;
  phase: 'playing' | 'upgrade' | 'won' | 'lost';
  shields: number;
  bounty: number;
  earnedSeals: number;
  earnedPoints: number;
  upgrades: Upgrade[];
};
export type JourneyState = {
  version: 1;
  energy: number;
  rechargeAt: number;
  seals: number;
  openingIds: string[];
  entitlementVersion?: 2;
  /** Canonical IDs of permanently unlocked variations; first variations are always free. */
  variationIds?: string[];
  selectedOpening: string;
  learned: string[];
  mastered: string[];
  sets: PieceSetId[];
  selectedSet: PieceSetId;
  streak: number;
  dayRewards: Record<string, string>;
  weekRewards: Record<string, string>;
  dailyDate: string;
  week: string;
  points: number;
  league: number;
  weeks: { week: string; points: number; rank: number; league: number; promoted: boolean }[];
  run: Trial | null;
  nickname: string;
  clockOffset: number;
  requests?: string[];
  legacy?: boolean;
  dailyClaims?: Record<string, number>;
};

export function weekKey(now: number) {
  const date = new Date(now + 3 * 3600000);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}
export function initialJourney(now = Date.now()): JourneyState {
  return {
    version: 1,
    energy: 25,
    rechargeAt: now,
    seals: 0,
    openingIds: openings.filter((o) => o.available).map((o) => o.id),
    entitlementVersion: 2,
    variationIds: [],
    selectedOpening: '',
    learned: [],
    mastered: [],
    sets: ['carved-wood'],
    selectedSet: 'carved-wood',
    streak: 0,
    dayRewards: {},
    weekRewards: {},
    dailyDate: '',
    week: weekKey(now),
    points: 0,
    league: 0,
    weeks: [],
    run: null,
    nickname: 'Saray Gezgini',
    clockOffset: 0,
  };
}
export function tick(state: JourneyState, now: number): JourneyState {
  state = migrateVariationAccess(state);
  let next = state;
  const intervals = Math.max(0, Math.floor((now - state.rechargeAt) / RULES.rechargeMs));
  if (state.energy >= RULES.maxEnergy) next = { ...next, rechargeAt: now };
  else if (intervals > 0) {
    const energy = Math.min(RULES.maxEnergy, state.energy + intervals);
    next = {
      ...next,
      energy,
      rechargeAt:
        energy === RULES.maxEnergy ? now : state.rechargeAt + intervals * RULES.rechargeMs,
    };
  }
  return next;
}
const freeVariations = new Set(
  openings.filter((o) => o.available).map((o) => progressId(o.variations[0].id)),
);
export function migrateVariationAccess(state: JourneyState): JourneyState {
  if (state.entitlementVersion === 2) return state;
  // Old opening purchases included every variation. Never take that access away.
  const retained = openings
    .filter((o) => state.openingIds.includes(o.id))
    .flatMap((o) => o.variations.map((v) => progressId(v.id)));
  return {
    ...state,
    openingIds: openings.filter((o) => o.available).map((o) => o.id),
    entitlementVersion: 2,
    variationIds: [...new Set([...retained, ...state.learned, ...state.mastered].map(progressId))],
  };
}
export function canAccessVariation(state: JourneyState | null | undefined, id: string): boolean {
  if (!openings.some((o) => o.available && o.variations.some((v) => v.id === id))) return false;
  const canonical = progressId(id);
  return (
    freeVariations.has(canonical) ||
    (!!state && !!migrateVariationAccess(state).variationIds?.includes(canonical))
  );
}
export function chooseOpening(state: JourneyState, id: string): JourneyState {
  if (!openings.some((o) => o.id === id && o.available)) return state;
  return { ...migrateVariationAccess(state), selectedOpening: id };
}
export function unlockVariation(state: JourneyState, id: string): JourneyState {
  const owner = openings.find((o) => o.available && o.variations.some((v) => v.id === id));
  if (!owner) return state;
  if (canAccessVariation(state, id)) return chooseOpening(state, owner.id);
  if (state.seals < RULES.variationCost) return state;
  state = migrateVariationAccess(state);
  return {
    ...state,
    selectedOpening: owner.id,
    variationIds: [...new Set([...(state.variationIds ?? []), progressId(id)])],
    seals: state.seals - RULES.variationCost,
  };
}
export function buySet(state: JourneyState, id: PieceSetId): JourneyState {
  if (
    ![
      'carved-wood',
      'classic',
      'chaturanga',
      'salerno',
      'samarkand',
      'ager',
      'turquoise',
      'kashan',
      'rajasthan',
    ].includes(id)
  )
    return state;
  if (state.sets.includes(id)) return { ...state, selectedSet: id };
  if (state.seals < RULES.setCost) return state;
  return {
    ...state,
    seals: state.seals - RULES.setCost,
    sets: [...state.sets, id],
    selectedSet: id,
  };
}
export function markLesson(state: JourneyState, id: string, master = false): JourneyState {
  const owner = openings.find((o) => o.variations.some((v) => v.id === id));
  if (!owner || !canAccessVariation(state, id)) return state;
  if (master && !state.learned.includes(id)) return state;
  const firstMaster = master && !state.mastered.includes(id);
  return {
    ...state,
    learned: [...new Set([...state.learned, id])],
    mastered: firstMaster ? [...state.mastered, id] : state.mastered,
    seals: state.seals + (firstMaster ? 20 : 0),
  };
}
export function puzzlePool(state: JourneyState) {
  const progress = createInitialProgress();
  for (const id of state.learned.filter((id) => canAccessVariation(state, id)))
    progress.variations[id] = {
      variationId: id,
      learned: true,
      attempts: 0,
      correct: 0,
      successfulReviews: 0,
      mastery: 'Familiar',
      dueAt: null,
      lastPracticedAt: null,
      contentRevision: 999,
      completedStages: ['learn', 'understand', 'recall'],
    };
  return getUnlockedMixedPuzzlePool(
    openings.filter((o) => o.available),
    progress,
  );
}
export function startRun(state: JourneyState, now: number, random = Math.random): JourneyState {
  state = tick(state, now);
  if (state.run && ['playing', 'upgrade'].includes(state.run.phase)) return state;
  const questions = createMixedPracticeSession(puzzlePool(state), 8, random);
  if (state.energy <= 0 || questions.length < 8) return state;
  return {
    ...state,
    run: {
      questions,
      index: 0,
      errors: 0,
      assisted: false,
      failed: false,
      solved: false,
      phase: 'playing',
      shields: 0,
      bounty: 0,
      earnedSeals: 0,
      earnedPoints: 0,
      upgrades: [],
    },
  };
}
export function useHint(state: JourneyState): JourneyState {
  if (!state.run || state.run.phase !== 'playing' || state.run.solved || state.energy <= 0)
    return state;
  return { ...state, streak: 0, run: { ...state.run, assisted: true } };
}
export function playRunMove(state: JourneyState, from: Square, to: Square, now: number) {
  state = tick(state, now);
  const run = state.run;
  if (!run || run.phase !== 'playing' || run.solved || state.energy <= 0)
    return { state, kind: 'blocked' as const };
  const question = run.questions[run.index];
  const move = validateMove(question.puzzle.fen, from, to);
  if (!move.legal) return { state, kind: 'illegal' as const };
  const correct = question.puzzle.sources.some((source) => source.move.san === move.san);
  if (!correct) {
    const shielded = run.shields > 0;
    const energy = shielded ? state.energy : Math.max(0, state.energy - RULES.wrongCost);
    const errors = run.errors + 1;
    return {
      kind: shielded ? ('shielded' as const) : ('wrong' as const),
      state: {
        ...state,
        energy,
        rechargeAt:
          state.energy === RULES.maxEnergy && energy < RULES.maxEnergy ? now : state.rechargeAt,
        streak: 0,
        run: {
          ...run,
          failed: true,
          errors,
          shields: Math.max(0, run.shields - 1),
          phase: errors >= 3 ? ('lost' as const) : ('playing' as const),
        },
      },
    };
  }
  const day = new Date(now + 3 * 3600000).toISOString().slice(0, 10);
  const id = question.puzzle.id;
  const eligible = !run.failed && !run.assisted;
  const freshDay = eligible && state.dayRewards[id] !== day;
  const freshWeek = eligible && state.weekRewards[id] !== state.week;
  const seals = freshDay ? 2 + run.bounty : 0;
  const streak = eligible && freshWeek ? state.streak + 1 : 0;
  const boost = streak > 0 && streak % RULES.streakEvery === 0 ? RULES.streakEnergy : 0;
  const points = freshWeek ? (question.focus.ply >= 10 ? 15 : 10) + (boost ? 5 : 0) : 0;
  const energy = Math.min(RULES.maxEnergy, state.energy + boost);
  return {
    kind: 'correct' as const,
    state: {
      ...state,
      energy,
      rechargeAt: energy === RULES.maxEnergy ? now : state.rechargeAt,
      seals: state.seals + seals,
      points: state.points + points,
      streak,
      dayRewards: freshDay ? { ...state.dayRewards, [id]: day } : state.dayRewards,
      weekRewards: freshWeek ? { ...state.weekRewards, [id]: state.week } : state.weekRewards,
      run: {
        ...run,
        solved: true,
        answerSan: move.san,
        earnedSeals: run.earnedSeals + seals,
        earnedPoints: run.earnedPoints + points,
      },
    },
  };
}
export function nextQuestion(state: JourneyState, now: number): JourneyState {
  const run = state.run;
  if (!run || !run.solved || run.phase !== 'playing') return state;
  const next = run.index + 1;
  if (next === run.questions.length) {
    const day = new Date(now + 3 * 3600000).toISOString().slice(0, 10);
    const bonus = state.dayRewards['run-bonus'] === day ? 0 : 10;
    const leagueBonusKey = 'run-bonus:' + day;
    const leagueBonus =
      run.earnedPoints > 0 && state.weekRewards[leagueBonusKey] !== state.week ? 20 : 0;
    return {
      ...state,
      seals: state.seals + bonus,
      points: state.points + leagueBonus,
      dayRewards: { ...state.dayRewards, 'run-bonus': day },
      weekRewards: leagueBonus
        ? { ...state.weekRewards, [leagueBonusKey]: state.week }
        : state.weekRewards,
      run: {
        ...run,
        phase: 'won',
        earnedSeals: run.earnedSeals + bonus,
        earnedPoints: run.earnedPoints + leagueBonus,
      },
    };
  }
  return {
    ...state,
    run: {
      ...run,
      index: next,
      solved: false,
      failed: false,
      assisted: false,
      phase: next === 3 || next === 6 ? 'upgrade' : 'playing',
    },
  };
}
export function chooseUpgrade(state: JourneyState, upgrade: Upgrade, now: number): JourneyState {
  if (!state.run || state.run.phase !== 'upgrade') return state;
  const energy = upgrade === 'renew' ? Math.min(RULES.maxEnergy, state.energy + 3) : state.energy;
  return {
    ...state,
    energy,
    rechargeAt: energy === RULES.maxEnergy ? now : state.rechargeAt,
    run: {
      ...state.run,
      phase: 'playing',
      shields: state.run.shields + Number(upgrade === 'shield'),
      bounty: state.run.bounty + Number(upgrade === 'bounty'),
      upgrades: [...state.run.upgrades, upgrade],
    },
  };
}
export function rewardAd(state: JourneyState, now: number): JourneyState {
  state = tick(state, now);
  const energy = Math.min(RULES.maxEnergy, state.energy + RULES.adEnergy);
  return { ...state, energy, rechargeAt: energy === RULES.maxEnergy ? now : state.rechargeAt };
}
export function claimDaily(state: JourneyState, now: number): JourneyState {
  const day = new Date(now + 3 * 3600000).toISOString().slice(0, 10);
  if (state.dailyDate === day) return state;
  return { ...state, dailyDate: day, seals: state.seals + 5 };
}
export function dailyQuestions(state: JourneyState) {
  return openings
    .filter((o) => o.available)
    .flatMap((o) =>
      o.variations
        .filter((v) => state.learned.includes(v.id) && canAccessVariation(state, v.id))
        .flatMap((v) => generatePuzzles(v, o.side === 'White' ? 'w' : 'b')),
    )
    .slice(-3);
}
