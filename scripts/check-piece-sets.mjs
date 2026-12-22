import { enterTrainer, openAtlas } from './browser-navigation.mjs';
import { chromium, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const base = process.env.CHESSMAHAL_TEST_URL || 'http://127.0.0.1:5184/';
const output = resolve('output/qa-piece-sets-20261103');
mkdirSync(output, { recursive: true });
const sets = [
  'classic',
  'chaturanga',
  'salerno',
  'samarkand',
  'ager',
  'turquoise',
  'kashan',
  'rajasthan',
];
const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
});
const checks = [],
  errors = [];
const key = 'chessmahal.piece-set.v1';
function check(name, value) {
  if (!value) throw Error(name);
  checks.push(name);
}
async function settings(page) {
  await page.getByRole('button', { name: 'Open practice settings', exact: true }).click();
}
async function choose(page, id) {
  await page.locator(`input[name="piece-set"][value="${id}"]`).check();
}
async function loaded(page) {
  await expect
    .poll(() =>
      page
        .locator('.piece-set-picker img')
        .evaluateAll((imgs) => imgs.every((img) => img.complete && img.naturalWidth > 0)),
    )
    .toBe(true);
}
async function openLine(page) {
  await (
    await openAtlas(page)
  )
    .locator('.opening-card')
    .filter({ hasText: 'Queen’s Gambit' })
    .click();
  await page
    .locator('.variation-list button')
    .filter({ hasText: 'Queen’s Gambit Accepted · Classical' })
    .click();
}
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
    colorScheme: 'dark',
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await enterTrainer(page);
  await settings(page);
  await loaded(page);
  await expect(page.getByRole('radio')).toHaveCount(8);
  check('eight options including Classic and all seven referenced sets', true);
  check(
    '84 heritage previews decode successfully',
    (await page.locator('.piece-set-picker img').count()) === 84,
  );
  await choose(page, 'turquoise');
  await page
    .locator('.piece-set-picker')
    .screenshot({ path: resolve(output, 'piece-set-selection.png') });
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await openLine(page);
  await page.locator('.lesson-footer .primary').click();
  const position = await page
    .locator('.chessboard button')
    .evaluateAll((items) => items.map((i) => i.getAttribute('aria-label')));
  const progress = await page.evaluate(() => localStorage.getItem('first-move.progress.v1'));
  for (const id of sets) {
    await settings(page);
    await choose(page, id);
    await page.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(page.locator('.chessboard .chess-piece')).toHaveCount(32);
    check(
      `${id}: changing set preserves position`,
      JSON.stringify(position) ===
        JSON.stringify(
          await page
            .locator('.chessboard button')
            .evaluateAll((items) => items.map((i) => i.getAttribute('aria-label'))),
        ),
    );
    if (id === 'classic') await expect(page.locator('.chessboard img')).toHaveCount(0);
    else {
      await expect(page.locator(`.chessboard [data-piece-set="${id}"]`)).toHaveCount(32);
      await expect
        .poll(() =>
          page
            .locator('.chessboard img')
            .evaluateAll((imgs) => imgs.every((img) => img.complete && img.naturalWidth > 0)),
        )
        .toBe(true);
    }
    await page.locator('.chessboard').screenshot({ path: resolve(output, `board-${id}.png`) });
  }
  check(
    'appearance changes do not change progress',
    progress === (await page.evaluate(() => localStorage.getItem('first-move.progress.v1'))),
  );
  // The next repertoire move is d7-d5. Verify the selected set is used while dragging.
  await page.locator('.chessboard').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const a = await page.locator('[data-square="d7"]').boundingBox(),
    b = await page.locator('[data-square="d5"]').boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await expect(page.locator('.dragged-piece [data-piece-set="rajasthan"]')).toBeVisible();
  await page.mouse.up();
  await expect(page.locator('[data-square="d5"]')).toHaveAttribute('aria-label', 'd5 black pawn');
  check('chosen set is used by drag ghost and a legal move still plays', true);
  await page
    .locator('.training-board-panel')
    .screenshot({ path: resolve(output, 'selected-set-in-game.png') });
  await page.reload();
  await enterTrainer(page);
  await settings(page);
  await expect(page.locator('input[value="rajasthan"]')).toBeChecked();
  check('choice survives page reload', true);
  const second = await context.newPage();
  await second.goto(base);
  await choose(page, 'ager');
  await settings(second);
  await expect(second.locator('input[value="ager"]')).toBeChecked();
  check('selection synchronizes between tabs', true);
  // Native radios remain keyboard operable.
  await second.locator('input[value="ager"]').focus();
  await second.keyboard.press('ArrowRight');
  await expect(second.locator('input[value="turquoise"]')).toBeChecked();
  check('keyboard selects the next set', true);
  for (const width of [390, 320]) {
    await second.setViewportSize({ width, height: 844 });
    await second.locator('input[value="rajasthan"]').check();
    await expect(second.locator('input[value="rajasthan"]')).toBeChecked();
    check(
      `all choices reachable without horizontal overflow at ${width}px`,
      await second.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    );
    await second.getByRole('dialog').screenshot({ path: resolve(output, `picker-${width}.png`) });
  }
  await second.close();
  await page.evaluate((k) => localStorage.setItem(k, 'unknown-set'), key);
  await page.reload();
  await enterTrainer(page);
  await settings(page);
  await expect(page.locator('input[value="classic"]')).toBeChecked();
  check('invalid saved choice falls back to Classic', true);
  const blocked = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  await blocked.addInitScript(() => {
    Object.defineProperty(Storage.prototype, 'setItem', {
      value() {
        throw new Error('storage unavailable');
      },
    });
    Object.defineProperty(Storage.prototype, 'getItem', {
      value() {
        throw new Error('storage unavailable');
      },
    });
  });
  const noStorage = await blocked.newPage();
  await noStorage.goto(base);
  await settings(noStorage);
  await choose(noStorage, 'salerno');
  await noStorage.getByRole('button', { name: 'Done', exact: true }).click();
  await openLine(noStorage);
  await expect(noStorage.locator('.chessboard [data-piece-set="salerno"]')).toHaveCount(32);
  check('selection works when local storage is unavailable', true);
  await blocked.close();
  check('no browser errors', errors.length === 0);
  writeFileSync(
    resolve(output, 'validation.json'),
    JSON.stringify({ base, checks, errors }, null, 2),
  );
  console.log(JSON.stringify({ checks: checks.length, errors, output }));
} finally {
  await browser.close();
}
