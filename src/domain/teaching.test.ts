import { Chess } from 'chess.js';
import { expect, it } from 'vitest';
import { openings, getVariation } from './openings';
import { createPosition } from './chess';

it('does not describe pawn-occupied files as currently open in lesson explanations', () => {
  for (const opening of openings)
    for (const line of opening.variations) {
      const chess = new Chess();
      for (const move of line.moves) {
        chess.move(move.san, { strict: true });
        for (const text of [move.explanation, move.why, move.hint]) {
          for (const match of text.matchAll(/(?:the|an|an already) open ([a-h])-file/g)) {
            const pawns = chess
              .board()
              .flat()
              .filter((piece) => piece?.type === 'p' && piece.square[0] === match[1]);
            expect(pawns, `${line.id}: ${move.san}: ${text}`).toHaveLength(0);
          }
        }
      }
    }
});

it('gives pawn-distance hints that agree with the actual legal move', () => {
  for (const opening of openings)
    for (const line of opening.variations) {
      const chess = new Chess();
      for (const lesson of line.moves) {
        const move = chess.move(lesson.san, { strict: true });
        if (move.piece !== 'p') continue;
        const distance = Math.abs(Number(move.to[1]) - Number(move.from[1]));
        if (/two squares/.test(lesson.hint)) expect(distance, `${line.id}: ${lesson.hint}`).toBe(2);
        if (/one square/.test(lesson.hint)) expect(distance, `${line.id}: ${lesson.hint}`).toBe(1);
      }
    }
});

it('distinguishes a future queen setup from the current Sicilian position', () => {
  for (const id of [
    'sicilian-najdorf',
    'sicilian-dragon',
    'sicilian-taimanov',
    'sicilian-accelerated-dragon',
  ]) {
    const line = getVariation(id)!;
    const index = line.moves.findIndex((move) => move.san === 'Be3');
    const chess = createPosition(line.moves, index + 1);
    expect(chess.get('d1')).toMatchObject({ type: 'q', color: 'w' });
    expect(chess.get('d2')).toBeUndefined();
    expect(line.moves[index].why).toContain('queen is still on d1');
    expect(chess.attackers('d4', 'w')).toContain('e3');
  }
});

it('explains the real blocker in the King’s Indian fianchetto plan', () => {
  const line = getVariation('kings-indian-fianchetto')!;
  const chess = createPosition(line.moves, 9);
  expect(chess.get('g2')).toMatchObject({ type: 'b', color: 'w' });
  expect(chess.get('f3')).toMatchObject({ type: 'n', color: 'w' });
  expect(chess.attackers('d5', 'w')).not.toContain('g2');
  expect(line.moves[6].why).toContain('initially blocks');
});

it('describes the Four Knights bishops on their actual squares', () => {
  const line = getVariation('four-knights-spanish-fianchetto')!;
  const chess = createPosition(line.moves, 8);
  expect(chess.get('b5')).toMatchObject({ type: 'b', color: 'w' });
  expect(chess.get('b4')).toBeUndefined();
  expect(line.moves[7].why).toContain('Your bishop is on b5');
});
