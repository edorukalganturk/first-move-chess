import { chromium, expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Chess } from 'chess.js';
import { enterTrainer, openAtlas } from './browser-navigation.mjs';

const require = createRequire(import.meta.url);
const esbuild = createRequire(require.resolve('vite/package.json'))('esbuild');
const bundle = esbuild.buildSync({ entryPoints: ['src/domain/openings.ts'], bundle: true, format: 'esm', platform: 'node', write: false });
const { getVariation } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const base = process.env.CHESSMAHAL_TEST_URL || 'http://127.0.0.1:5189/';
const output = resolve('output/qa-opening-catalog-20261105');
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const checks = [], errors = [];
const checked = name => checks.push(name);
async function newLesson(id, seed) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, colorScheme: 'light' });
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(({ id, seed }) => {
    if (!localStorage.getItem('chessmahal.last-opening.v1')) localStorage.setItem('chessmahal.last-opening.v1', id);
    if (seed && !localStorage.getItem('first-move.progress.v1')) localStorage.setItem('first-move.progress.v1', JSON.stringify(seed));
    localStorage.setItem('chessmahal.court-motion.v1', 'off');
  }, { id, seed });
  await page.goto(base);
  await enterTrainer(page);
  await expect(page.locator('.lesson-panel')).toBeVisible();
  return page;
}
try {
  const transition = await newLesson('nimzo-indian-three-knights-central');
  await expect(transition.getByLabel('Opening connection')).toHaveCount(0);
  await transition.getByRole('button', { name: /^Explore move 8:/ }).click();
  await expect(transition.getByLabel('Opening connection')).toContainText('Ragozin');
  checked('connection appears at the verified move, not before');
  await transition.locator('.opening-source summary').click();
  await expect(transition.locator('.opening-source a')).toHaveAttribute('href', /lichess-org\/chess-openings\/blob\//);
  checked('the lesson exposes a pinned reference source');
  for (const width of [390, 320]) {
    await transition.setViewportSize({ width, height: 844 });
    await expect(transition.getByLabel('Opening connection')).toBeVisible();
    expect(await transition.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await transition.screenshot({ path: resolve(output, `connection-${width}.png`) });
    checked(`connection and source fit ${width}px without horizontal overflow`);
  }
  await transition.emulateMedia({ colorScheme: 'dark' });
  await transition.screenshot({ path: resolve(output, 'connection-dark.png') });
  checked('dark appearance retains connection content');
  await transition.close();

  const oldEntry = { variationId: 'four-knights-scotch', learned: true, attempts: 7, correct: 6, successfulReviews: 2, mastery: 'Good', dueAt: null, lastPracticedAt: null, completedStages: ['learn', 'understand', 'recall', 'puzzle'] };
  const shared = await newLesson('four-knights-scotch', { version: 1, variations: { 'four-knights-scotch': oldEntry }, dailyGoal: 8, activity: {} });
  await expect(shared.locator('.lesson-panel .shared-line-note')).toContainText('Scotch Game');
  await expect.poll(() => shared.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('first-move.progress.v1')).variations))).toEqual(['scotch-four-knights']);
  await shared.reload();
  expect(await shared.evaluate(() => JSON.parse(localStorage.getItem('first-move.progress.v1')).variations['scotch-four-knights'].attempts)).toBe(7);
  checked('legacy shared progress migrates and survives reload without duplicating attempts');
  await (await openAtlas(shared)).locator('.opening-card').filter({ hasText: 'Four Knights Game' }).click();
  await expect(shared.locator('.variation-list .shared-line-note')).toHaveText('Also in Scotch Game · progress is shared');
  checked('the category list identifies the shared lesson');
  await shared.close();

  for (const id of ['alekhine-karpov', 'alekhine-voronezh', 'alekhine-korchnoi']) {
    const entry = { ...oldEntry, variationId: id, completedStages: ['learn', 'understand', 'recall', 'puzzle', 'review'] };
    const page = await newLesson(id, { version: 1, variations: { [id]: entry }, dailyGoal: 8, activity: {} });
    await expect(page.locator('.lesson-update-note')).toBeVisible();
    const footer = page.locator('.lesson-footer .primary');
    const line = getVariation(id);
    for (let i = 0; i < line.moves.length; i++) await footer.click();
    await expect(page.locator('.move-badge')).toContainText(line.moves.at(-1).san);
    await footer.click();
    await expect.poll(() => page.evaluate(id => JSON.parse(localStorage.getItem('first-move.progress.v1')).variations[id].contentRevision, id)).toBe(2);
    expect(await page.evaluate(id => JSON.parse(localStorage.getItem('first-move.progress.v1')).variations[id].attempts, id)).toBe(7);
    checked(`${id}: every added move is reachable and completing Learn keeps earned history`);
    await page.close();
  }

  // Odd-length reference lines still finish Black recall without inventing a reply.
  const recallId = 'alekhine-voronezh';
  const recall = await newLesson(recallId, { version: 1, variations: { [recallId]: { ...oldEntry, variationId: recallId, contentRevision: 2, completedStages: ['learn', 'understand'] } }, dailyGoal: 8, activity: {} });
  await recall.getByRole('button', { name: /Recall/ }).click();
  await expect(recall.locator('.opening-connections')).toHaveCount(0);
  const chess = new Chess();
  for (const lesson of getVariation(recallId).moves) {
    const side = chess.turn();
    const move = chess.move(lesson.san);
    if (side !== 'b') continue;
    await recall.locator(`.square[data-square="${move.from}"]`).click();
    await recall.locator(`.square[data-square="${move.to}"]`).click();
    await expect(recall.locator('.board-feedback.correct')).toBeVisible();
    await recall.locator('.lesson-panel .primary').click();
  }
  await expect.poll(() => recall.evaluate(id => JSON.parse(localStorage.getItem('first-move.progress.v1')).variations[id].completedStages, recallId)).toEqual(['learn', 'understand', 'recall']);
  checked('odd-length Black recall completes and never reveals source or transition spoilers');
  await recall.close();
  expect(errors).toEqual([]);
  checked('no browser runtime errors');
  writeFileSync(resolve(output, 'validation.json'), JSON.stringify({ base, checks, errors }, null, 2));
  console.log(JSON.stringify({ checks: checks.length, errors, output }));
} finally { await browser.close(); }
