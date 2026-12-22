import { describe, expect, it } from 'vitest';
import { openings } from './openings';
import { translatedMove } from './lesson-copy';
import { interfaceCopy } from '../ui/interface-copy';

const catalogs = import.meta.glob<Record<string, string>>('./catalog-copy/*.json', {
  eager: true,
  import: 'default',
});

describe('localized opening catalog', () => {
  it.each(['tr', 'de', 'es', 'fr'] as const)('covers the entire %s catalog', (language) => {
    const catalog = catalogs[`./catalog-copy/${language}.json`];
    expect(catalog).toBeDefined();
    const check = (source: string) => {
      expect(catalog[source]?.trim(), `${language}: ${source}`).toBeTruthy();
    };
    for (const opening of openings) {
      [opening.name, opening.description, opening.subtitle].forEach(check);
      for (const variation of opening.variations) {
        [variation.name, variation.description].forEach(check);
        if (variation.reference) check(variation.reference.name);
        for (const connection of variation.transpositions ?? []) {
          [connection.name, connection.explanation].forEach(check);
        }
        variation.moves.forEach((move, ply) => {
          [move.title, move.explanation, move.why, move.hint].forEach(check);
          expect(translatedMove(language, variation, ply, (source) => catalog[source]).san).toBe(
            move.san,
          );
        });
      }
    }
  });

  it('preserves all placeholders in translated interface copy', () => {
    const placeholders = (value: string) => (value.match(/\{\w+\}/g) ?? []).sort();
    for (const [source, copies] of Object.entries(interfaceCopy)) {
      for (const copy of copies) {
        expect(copy.trim(), source).toBeTruthy();
        expect(placeholders(copy), source).toEqual(placeholders(source));
      }
    }
  });
});
