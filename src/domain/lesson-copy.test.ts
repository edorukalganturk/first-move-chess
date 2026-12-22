import { describe, expect, it } from 'vitest';
import { lessonCopy, translatedLessonIds, translatedMove } from './lesson-copy';
import { getVariation } from './openings';

describe('five-language lesson preview', () => {
  const identity = (source: string) => source;
  for (const language of ['tr', 'de', 'es', 'fr'] as const) {
    for (const id of translatedLessonIds) {
      it(`covers the canonical ${id} moves in ${language}`, () => {
        const variation = getVariation(id)!;
        const copy = lessonCopy[language][id];
        expect(copy.description.trim()).not.toBe('');
        expect(copy.moves.map(([san]) => san)).toEqual(variation.moves.map(({ san }) => san));
        variation.moves.forEach((original, index) => {
          const move = translatedMove(language, variation, index, identity);
          expect(move).not.toBe(original);
          expect(move.san).toBe(original.san);
          expect(
            [move.title, move.explanation, move.why, move.hint].every((field) => field.trim()),
          ).toBe(true);
        });
      });
    }
  }

  it('uses the existing English content and keeps translated prose separate from notation', () => {
    const italian = getVariation('giuoco-piano')!;
    const other = getVariation('giuoco-pianissimo')!;
    expect(translatedMove('en', italian, 0, identity)).toBe(italian.moves[0]);
    expect(translatedMove('es', other, 0, (source) => `es: ${source}`)).toEqual({
      san: other.moves[0].san,
      title: `es: ${other.moves[0].title}`,
      explanation: `es: ${other.moves[0].explanation}`,
      why: `es: ${other.moves[0].why}`,
      hint: `es: ${other.moves[0].hint}`,
    });
  });
});
