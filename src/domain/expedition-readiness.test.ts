import { describe, it, expect } from 'vitest';
import { initialJourney, tick, RULES } from './journey';
import { expeditionReadiness } from './expedition-readiness';
import { createInitialProgress } from './progress';
import { openings } from './openings';

describe('focus regeneration', () => {
  it('adds one at exactly fifteen minutes and keeps the incomplete interval', () => {
    const s = { ...initialJourney(10000), energy: 20 };
    expect(tick(s, 10000 + 899999).energy).toBe(20);
    expect(tick(s, 10000 + 900000).energy).toBe(21);
    const caught = tick(s, 10000 + 31 * 60000);
    expect(caught.energy).toBe(22);
    expect(caught.rechargeAt).toBe(10000 + 30 * 60000);
    expect(tick(caught, 10000 + 45 * 60000).energy).toBe(23);
  });
  it('counts closed time, caps at 25, and does not bank full-wallet hours', () => {
    const s = { ...initialJourney(10000), energy: 1 };
    expect(tick(s, 10000 + 24 * RULES.rechargeMs).energy).toBe(25);
    const full = tick(initialJourney(10000), 10000 + 86400000);
    expect(tick({ ...full, energy: 24 }, full.rechargeAt + RULES.rechargeMs - 1).energy).toBe(24);
    expect(tick({ ...s, rechargeAt: 20000 }, 10000).energy).toBe(1);
  });
});
describe('expedition entry guidance', () => {
  it('explains the new player unlock requirement and free Master route', () => {
    const s = initialJourney(),
      r = expeditionReadiness(s, createInitialProgress());
    expect(r.ready).toBe(false);
    expect(r.unlocked).toBe(0);
    expect(r.positions).toBe(0);
    expect(r.nextLocked?.variation.id).toBe(openings[0].variations[2].id);
    expect(r.freeMaster).toBeDefined();
  });
  it('shows exactly which preliminary stages a purchased variation lacks', () => {
    const v = openings[0].variations[2],
      s = { ...initialJourney(), variationIds: [v.id] },
      p = createInitialProgress();
    p.variations[v.id] = {
      variationId: v.id,
      learned: true,
      completedStages: ['learn', 'understand'],
      attempts: 0,
      correct: 0,
      successfulReviews: 0,
      mastery: 'Familiar',
      dueAt: null,
      lastPracticedAt: null,
    };
    const r = expeditionReadiness(s, p);
    expect(r.unlocked).toBe(1);
    expect(r.recalled).toBe(0);
    expect(r.remaining[0].completed).toBe(2);
  });
  it('requires eight real positions and positive focus; first two variations never count', () => {
    const variants = openings[0].variations.slice(0, 7),
      s = {
        ...initialJourney(),
        variationIds: variants.map((v) => v.id),
        learned: variants.map((v) => v.id),
      };
    const r = expeditionReadiness(s);
    expect(r.positions).toBeGreaterThanOrEqual(8);
    expect(r.ready).toBe(true);
    expect(expeditionReadiness({ ...s, energy: 0 }).ready).toBe(false);
    expect(
      expeditionReadiness({ ...s, learned: variants.slice(0, 2).map((v) => v.id) }).positions,
    ).toBe(0);
  });
});
