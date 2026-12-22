import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { getOpening, getVariation, openings } from './openings';
import { createPosition, generatePuzzles } from './chess';
import { progressId } from './catalog-identity';

const position = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

describe('sourced opening identities', () => {
  it('reaches the cited named position in every lesson, including transposed move orders', () => {
    for (const opening of openings)
      for (const line of opening.variations) {
        expect(line.reference, line.id).toBeDefined();
        const reference = new Chess();
        reference.loadPgn(line.reference!.pgn, { strict: true });
        const chess = new Chess(),
          visited = new Set<string>();
        for (const move of line.moves) {
          chess.move(move.san, { strict: true });
          visited.add(position(chess.fen()));
        }
        expect(visited.has(position(reference.fen())), line.id).toBe(true);
      }
  });

  it('only shares progress for identical complete lines and reuses their authored content', () => {
    const groups = new Map<string, string[]>();
    for (const opening of openings)
      for (const line of opening.variations) {
        const signature = line.moves.map((m) => m.san).join(' ');
        groups.set(signature, [...(groups.get(signature) ?? []), line.id]);
      }
    expect(groups.size).toBe(199);
    for (const ids of groups.values())
      if (ids.length > 1) {
        expect(new Set(ids.map(progressId)).size).toBe(1);
        expect(ids.every((id) => getVariation(id)!.sharedLineId === progressId(id))).toBe(true);
      }
    expect(getVariation('four-knights-scotch')!.moves).toBe(
      getVariation('scotch-four-knights')!.moves,
    );
    // A shared end position does not make different routes the same lesson.
    expect(progressId('vienna-falkbeer-quiet')).not.toBe(progressId('vienna-anderssen'));
  });

  it('shows connections only at verified matching positions', () => {
    for (const opening of openings)
      for (const line of opening.variations)
        for (const note of line.transpositions ?? []) {
          const actual = createPosition(line.moves, note.afterPly);
          const reference = new Chess();
          if (note.referencePgn) reference.loadPgn(note.referencePgn, { strict: true });
          else
            reference.loadPgn(
              getVariation(note.relatedLineId!)!
                .moves.map((m, i) => `${i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}${m.san}`)
                .join(' '),
              { strict: true },
            );
          expect(position(actual.fen()), `${line.id}: ${note.name}`).toBe(
            position(reference.fen()),
          );
        }
  });

  it.each([
    ['alekhine-karpov', 21, 'Bf4'],
    ['alekhine-voronezh', 17, 'b3'],
    ['alekhine-korchnoi', 20, 'f6'],
  ] as const)(
    'completes %s at its reference position and supports Black recall',
    (id, length, lastSan) => {
      const line = getVariation(id)!;
      expect(line.moves).toHaveLength(length);
      expect(line.moves.at(-1)!.san).toBe(lastSan);
      const reference = new Chess();
      reference.loadPgn(line.reference!.pgn, { strict: true });
      expect(position(createPosition(line.moves, length).fen())).toBe(position(reference.fen()));
      expect(generatePuzzles(line, 'b')).toHaveLength(Math.floor(length / 2));
      expect(getOpening('alekhine-defense')!.variations).toHaveLength(10);
    },
  );
});
