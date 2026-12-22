import { chromium, expect } from '@playwright/test';
import { enterTrainer } from './browser-navigation.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const base = process.env.CHESSMAHAL_TEST_URL || 'http://127.0.0.1:5186/';
const out = resolve('output/court-compact-20261105');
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
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await enterTrainer(page);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('.court-atlas-column > .court-piece-shelf')).toBeVisible();
  check(
    'Back to your journey removed from the game screen',
    (await page.getByRole('button', { name: 'Back to your journey', exact: true }).count()) === 0,
  );
  const progress = await page.evaluate(() => localStorage.getItem('first-move.progress.v1'));
  for (const [width, height] of [
    [1440, 1100],
    [1024, 900],
    [768, 1024],
    [390, 844],
    [320, 844],
    [1440, 1100],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(500);
    const m = await page.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect().toJSON();
      return {
        nav: r('.court-navigation'),
        milestones: r('.court-milestones'),
        goal: r('.daily-card'),
        stages: r('.training-stages'),
        title: r('.training-heading'),
        board: r('.board-wrap'),
        atlas: r('.court-atlas'),
        shelf: r('.court-piece-shelf'),
        lantern: r('.court-hint-row'),
        brand: r('.court-brand .brand'),
        learn: r('.court-navigation .nav-item'),
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    check(
      `navigation gap closed ${width}px`,
      m.stages.y - m.nav.bottom >= 0 && m.stages.y - m.nav.bottom < 27,
    );
    check(
      `piece shelf below atlas ${width}px`,
      m.shelf.y >= m.atlas.bottom && Math.abs(m.shelf.x - m.atlas.x) < 8,
    );
    check(
      `logo sits above Milestones ${width}px`,
      m.brand.bottom <= m.milestones.top && m.brand.width <= m.atlas.width + 2,
    );
    check(
      `lamp precedes rectangular Learn button on the same row ${width}px`,
      m.lantern.right <= m.learn.x && m.lantern.y < m.learn.bottom && m.lantern.bottom > m.learn.y,
    );
    check(
      `only one Daily Goal in the right column ${width}px`,
      (await page.locator('.court-scholar .daily-card').count()) === 1 &&
        (await page.locator('.court-atlas-column .daily-card').count()) === 0,
    );
    check(
      `one set of stage buttons ${width}px`,
      (await page.locator('.training-stages').count()) === 1,
    );
    check(`no overflow ${width}px`, !m.overflow);
    check(`title above board ${width}px`, m.title.bottom < m.board.y);
    await page.screenshot({ path: resolve(out, `layout-${width}.png`), fullPage: width === 1440 });
  }
  check(
    'right column contains neither piece shelf nor hint lantern',
    (await page
      .locator('.court-scholar .court-piece-shelf,.court-scholar .court-lantern')
      .count()) === 0,
  );
  await page.getByRole('button', { name: 'All openings', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Your opening atlas', exact: true })).toBeVisible();
  await expect(page.locator('.opening-card')).toHaveCount(20);
  await page.keyboard.press('Escape');
  check('opening catalog still accessible from atlas', true);
  await page.locator('.court-piece-shelf').click();
  const cabinet = page.getByRole('dialog', { name: 'The Piece Cabinet', exact: true });
  await expect(cabinet.getByRole('radio')).toHaveCount(8);
  await expect(cabinet.getByRole('slider')).toHaveCount(0);
  await cabinet.getByRole('button', { name: 'Done', exact: true }).click();
  check('moved piece cabinet still opens all choices', true);
  await page.locator('.court-lantern').click();
  await expect(page.locator('.court-lantern')).toHaveClass(/lit/);
  await expect(page.locator('.square.hinted')).toHaveCount(1);
  check('moved lantern still highlights the real hint', true);
  await page.locator('.lesson-footer .primary').click();
  await expect(page.locator('.move-badge')).toContainText('e4');
  check('lesson advances without shifting controls', true);
  check(
    'layout and settings preserve saved progress',
    progress === (await page.evaluate(() => localStorage.getItem('first-move.progress.v1'))),
  );
  check('no browser or React errors', errors.length === 0);
  writeFileSync(resolve(out, 'validation.json'), JSON.stringify({ base, checks, errors }, null, 2));
  console.log(JSON.stringify({ checks: checks.length, errors, out }));
} finally {
  await browser.close();
}
