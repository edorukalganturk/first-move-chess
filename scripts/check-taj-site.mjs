import { openAtlas } from './browser-navigation.mjs';
import { chromium, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Chess } from 'chess.js';
const base = process.env.CHESSMAHAL_TEST_URL || 'http://127.0.0.1:5184/';
const out = resolve('output/qa-taj-site-20261105');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
});
const checks = [],
  errors = [];
function check(name, ok) {
  if (!ok) throw Error(name);
  checks.push(name);
}
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1100 },
    colorScheme: 'light',
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: resolve(out, 'home-desktop.png') });
  await (
    await openAtlas(page)
  )
    .locator('.opening-card')
    .filter({ hasText: 'Italian Game' })
    .click();
  await page.locator('.variation-list button').filter({ hasText: 'Giuoco Piano' }).first().click();
  await expect(page.locator('.court-atlas')).toBeVisible();
  check(
    'opening atlas retains the full available catalog',
    (await page.locator('.court-atlas-options button').count()) === 20,
  );
  await expect.poll(() => page.locator('.taj-backdrop').getAttribute('data-axis')).not.toBeNull();
  const footer = page.locator('.lesson-footer .primary');
  await footer.click();
  await page.locator('.court-lantern').click();
  await expect(page.locator('.court-lantern')).toHaveClass(/lit/);
  await expect(page.locator('.square.hinted')).toHaveCount(1);
  check('real hint controls light the lantern and highlight the expected piece', true);
  await page.locator('.why-button').click();
  await expect(page.locator('.why-explanation')).toBeVisible();
  check('book reveals the actual lesson explanation', true);
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(700);
  await page.screenshot({ path: resolve(out, 'lesson-desktop.png') });
  const progress = await page.evaluate(() => localStorage.getItem('first-move.progress.v1'));
  for (const [width, height] of [
    [1440, 1000],
    [1024, 900],
    [768, 1024],
    [390, 844],
    [320, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    const m = await page.evaluate(() => {
      const rect = (s) => document.querySelector(s).getBoundingClientRect().toJSON();
      return {
        board: rect('.training-board-panel > .board-wrap'),
        title: rect('.training-heading'),
        stages: rect('.training-stages'),
        axis: Number(document.querySelector('.taj-backdrop').dataset.axis),
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    check(`no horizontal overflow at ${width}px`, !m.overflow);
    check(
      `Taj Mahal aligned with board at ${width}px`,
      Math.abs(m.axis - m.board.x - m.board.width / 2) < 1,
    );
    if (height > width) {
      check(
        `portrait stages precede title and board ${width}px`,
        m.stages.bottom <= m.title.y && m.title.bottom < m.board.y,
      );
      check(
        `portrait title fills board width ${width}px`,
        Math.abs(m.title.x - m.board.x) < 1 && Math.abs(m.title.width - m.board.width) < 1,
      );
    } else if (width > 1100)
      check('desktop medallions remain below board', m.stages.y > m.board.bottom);
    await page.mouse.move(0, 0);
    await page.waitForTimeout(700);
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: resolve(out, `lesson-${width}.png`) });
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('button', { name: 'Open practice settings', exact: true }).click();
  await page.getByRole('button', { name: 'Pause courtyard motion', exact: true }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  check(
    'motion preference disables lantern animation',
    await page
      .locator('.court-lantern svg')
      .evaluate((e) => getComputedStyle(e).animationName === 'none'),
  );
  check(
    'visual preferences and resizing preserve progress',
    progress === (await page.evaluate(() => localStorage.getItem('first-move.progress.v1'))),
  );
  await page.reload();
  await (
    await openAtlas(page)
  )
    .locator('.opening-card')
    .filter({ hasText: 'Italian Game' })
    .click();
  await page.locator('.variation-list button').filter({ hasText: 'Giuoco Piano' }).first().click();
  check(
    'motion choice persists after reload',
    await page
      .locator('.app-shell')
      .getAttribute('class')
      .then((s) => s.includes('motion-paused')),
  );
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: 'My progress', exact: true })
    .click();
  await page.screenshot({ path: resolve(out, 'progress-desktop.png'), fullPage: true });
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: 'Puzzles', exact: true })
    .click();
  await page.screenshot({ path: resolve(out, 'puzzles-desktop.png'), fullPage: true });
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  check(
    'dark appearance is available',
    (await page.locator('html').getAttribute('data-theme')) === 'dark',
  );
  await page.screenshot({ path: resolve(out, 'puzzles-dark.png'), fullPage: true });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: 'Learn', exact: true })
    .click();
  await (
    await openAtlas(page)
  )
    .locator('.opening-card')
    .filter({ hasText: 'Italian Game' })
    .click();
  await page.locator('.variation-list button').filter({ hasText: 'Giuoco Piano' }).first().click();
  check(
    'reduced-motion preference hides page curl',
    await page.locator('.court-page-turn').evaluate((e) => getComputedStyle(e).display === 'none'),
  );
  const old = {
    version: 1,
    dailyGoal: 20,
    activity: { '2026-11-04': 9 },
    variations: {
      'giuoco-piano': {
        variationId: 'giuoco-piano',
        learned: true,
        attempts: 9,
        correct: 7,
        successfulReviews: 1,
        mastery: 'Familiar',
        dueAt: '2026-11-04T10:00:00.000Z',
        lastPracticedAt: '2026-11-04T10:00:00.000Z',
        completedStages: ['learn', 'understand', 'recall'],
      },
    },
  };
  const returning = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await returning.addInitScript(
    ({ old }) => {
      if (!localStorage.getItem('first-move.progress.v1')) {
        localStorage.setItem('first-move.progress.v1', JSON.stringify(old));
        localStorage.setItem('chessmahal.piece-set.v1', 'rajasthan');
      }
    },
    { old },
  );
  const returningPage = await returning.newPage();
  returningPage.on('pageerror', (e) => errors.push(e.message));
  await returningPage.goto(base);
  const restored = await returningPage.evaluate(() =>
    JSON.parse(localStorage.getItem('first-move.progress.v1')),
  );
  check(
    'existing learning history, dates, goals and mastery survive redesign',
    JSON.stringify(restored) === JSON.stringify(old),
  );
  await (
    await openAtlas(returningPage)
  )
    .locator('.opening-card')
    .filter({ hasText: 'Italian Game' })
    .click();
  await returningPage
    .locator('.variation-list button')
    .filter({ hasText: 'Giuoco Piano' })
    .first()
    .click();
  const sans = await returningPage.locator('.move-sequence button').allTextContents();
  await returningPage
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: 'Puzzles', exact: true })
    .click();
  await returningPage.getByRole('button', { name: 'Start mixed practice', exact: true }).click();
  await expect(returningPage.locator('.mixed-position-grid .chessboard')).toBeVisible();
  await expect(returningPage.getByLabel('Opening revealed')).toHaveCount(0);
  check('mixed practice keeps its opening hidden until the move is played', true);
  await returningPage.locator('.court-lantern').click();
  await expect(returningPage.locator('.court-lantern')).toHaveClass(/lit/);
  const signature = await returningPage.locator('.chessboard .square').evaluateAll((squares) =>
    squares
      .filter((s) => !s.getAttribute('aria-label').includes('empty'))
      .map((s) => {
        const l = s.getAttribute('aria-label');
        return (
          s.dataset.square +
          (l.includes('white') ? 'w' : 'b') +
          { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' }[l.split(' ')[2]]
        );
      })
      .sort()
      .join('|'),
  );
  const replay = new Chess();
  let answer;
  for (const san of sans) {
    const before = replay
      .board()
      .flat()
      .filter(Boolean)
      .map((p) => p.square + p.color + p.type)
      .sort()
      .join('|');
    const move = replay.move(san);
    if (before === signature) {
      answer = move;
      break;
    }
  }
  if (!answer) throw Error('No repertoire move found for mixed question');
  await returningPage.locator(`[data-square="${answer.from}"]`).click();
  await returningPage.locator(`[data-square="${answer.to}"]`).click();
  await expect(returningPage.getByLabel('Opening revealed')).toBeVisible();
  const after = await returningPage.evaluate(
    () => JSON.parse(localStorage.getItem('first-move.progress.v1')).variations['giuoco-piano'],
  );
  check(
    'mixed lantern and move record one attempt without promoting full-line mastery',
    after.attempts === 10 && after.mastery === 'Familiar' && after.successfulReviews === 1,
  );
  await returningPage.evaluate(() => scrollTo(0, 0));
  await returningPage.waitForTimeout(700);
  await returningPage.screenshot({ path: resolve(out, 'mixed-desktop.png') });
  await returningPage.setViewportSize({ width: 390, height: 844 });
  check(
    'mixed practice also fits mobile',
    await returningPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
  );
  await returning.close();
  check('no browser errors', errors.length === 0);
  writeFileSync(resolve(out, 'validation.json'), JSON.stringify({ base, checks, errors }, null, 2));
  console.log(JSON.stringify({ checks: checks.length, errors, out }));
} finally {
  await browser.close();
}
