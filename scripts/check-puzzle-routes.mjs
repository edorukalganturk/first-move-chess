import { chromium, expect } from '@playwright/test';
import { Chess } from 'chess.js';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const esbuild = createRequire(require.resolve('vite/package.json'))('esbuild');
const bundle = esbuild.buildSync({
  stdin: {
    contents: `
      export { openings } from './src/domain/openings';
      export { lessonRevision, progressId } from './src/domain/catalog-identity';
    `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  write: false,
});
const { openings, lessonRevision, progressId } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64')
);
const base = process.env.CHESSMAHAL_TEST_URL || 'http://127.0.0.1:5186/';
const catalog = openings.filter((opening) => opening.available);
const labels = [
  'Learn this line first',
  'Understand this line',
  'Recall this line',
  'Start practice',
];
const stages = ['Learn', 'Understand', 'Recall', 'Practice'];
const pieces = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
});

function expectedPositions(variation, side) {
  const game = new Chess();
  const positions = [];
  for (const { san } of variation.moves) {
    const fen = game.fen();
    const move = game.move(san, { strict: true });
    if (move.color === (side === 'White' ? 'w' : 'b')) positions.push({ fen, move });
  }
  return positions;
}

async function assertBoard(board, fen) {
  const game = new Chess(fen);
  const expected = game
    .board()
    .flat()
    .filter(Boolean)
    .map(
      ({ square, color, type }) => `${square} ${color === 'w' ? 'white' : 'black'} ${pieces[type]}`,
    )
    .sort();
  await expect
    .poll(() =>
      board.locator('[data-square]').evaluateAll((squares) =>
        squares
          .map((square) => square.getAttribute('aria-label'))
          .filter((label) => !label.endsWith(' empty'))
          .sort(),
      ),
    )
    .toEqual(expected);
}

async function audit(group, unlocked, width = 1440) {
  const page = await browser.newPage({
    viewport: { width, height: 900 },
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  if (unlocked)
    await page.addInitScript(
      (entries) => {
        localStorage.setItem(
          'first-move.progress.v1',
          JSON.stringify({
            version: 1,
            dailyGoal: 8,
            activity: {},
            variations: Object.fromEntries(entries),
          }),
        );
      },
      catalog.flatMap(({ variations }) =>
        variations.map((variation) => {
          const id = progressId(variation.id);
          return [
            id,
            {
              variationId: id,
              learned: true,
              attempts: unlocked === 3 ? 1 : 0,
              correct: 0,
              successfulReviews: 0,
              mastery: 'Familiar',
              dueAt: null,
              lastPracticedAt: null,
              completedStages: ['learn', 'understand', 'recall'].slice(0, unlocked),
              contentRevision: lessonRevision(variation.id),
            },
          ];
        }),
      ),
    );
  await page.goto(base);
  await page.getByRole('button', { name: 'Start learning', exact: true }).click();
  const puzzles = page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: 'Puzzles', exact: true });
  const filter = page.getByLabel('Filter puzzle openings');
  const list = page.getByRole('navigation', { name: 'Puzzle variations' });
  let checked = 0;
  let positionsChecked = 0;
  try {
    for (const opening of group) {
      const seen = new Set();
      for (const variation of opening.variations) {
        const id = progressId(variation.id);
        if (seen.has(id)) continue;
        seen.add(id);
        await puzzles.click();
        await filter.selectOption(opening.id);
        if (width <= 900)
          await page.getByLabel('Choose puzzle variation').selectOption(variation.id);
        else await list.locator(`[data-variation-id="${variation.id}"]`).click();
        const positions = expectedPositions(variation, opening.side);
        const first = positions[1] ?? positions[0];
        const lesson = page.locator('.puzzle-lesson');
        const board = page.locator('.training-board-panel > .board-wrap');
        await expect(
          lesson.getByRole('heading', { name: variation.name, exact: true }),
        ).toBeVisible();
        await expect(lesson.locator('.practice-meta')).toContainText(
          `${positions.length} positions`,
        );
        await assertBoard(board, first.fen);
        expect(await board.locator('[data-square]').first().getAttribute('data-square')).toBe(
          opening.side === 'White' ? 'a8' : 'h1',
        );
        await expect(
          page.getByRole('button', { name: 'Start mixed practice', exact: true }),
        ).toHaveCount(unlocked === 3 ? 1 : 0);
        await lesson.getByRole('button', { name: labels[unlocked], exact: true }).click();
        await expect(page.locator('.training-heading h1')).toHaveText(opening.name);
        await expect(page.locator('.training-heading p')).toHaveText(variation.name);
        await expect(
          page
            .getByRole('navigation', { name: 'Training stages' })
            .getByRole('button', { name: stages[unlocked], exact: true }),
        ).toHaveAttribute('aria-current', 'step');
        expect(await page.evaluate(() => localStorage.getItem('chessmahal.last-opening.v1'))).toBe(
          variation.id,
        );
        if (unlocked === 3) {
          await assertBoard(board, first.fen);
          const answer = new Chess(first.fen);
          answer.move(first.move.san, { strict: true });
          await board.locator(`[data-square="${first.move.from}"]`).click();
          await board.locator(`[data-square="${first.move.to}"]`).click();
          await assertBoard(board, answer.fen());
          positionsChecked++;
        }
        checked++;
      }
    }
    expect(errors).toEqual([]);
    return { unlocked, checked, positionsChecked };
  } finally {
    await page.close();
  }
}

try {
  const jobs = [
    ...[0, 3].flatMap((stage) =>
      [0, 1].map((lane) =>
        audit(
          catalog.filter((_, index) => index % 2 === lane),
          stage,
        ),
      ),
    ),
    ...[1, 2].map((stage) => audit([catalog[0]], stage, 390)),
  ];
  const results = await Promise.allSettled(jobs);
  const failed = results.filter((result) => result.status === 'rejected');
  for (const result of results)
    console.log(result.status === 'fulfilled' ? result.value : result.reason);
  if (failed.length) process.exitCode = 1;
} finally {
  await browser.close();
}
