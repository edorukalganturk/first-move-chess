import { chromium, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const base = process.env.CHESSMAHAL_TEST_URL || 'http://127.0.0.1:5186/';
const out = resolve('output/court-upper-layout-20261105');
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
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('.court-goal-dock .daily-card')).toBeVisible();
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
        milestones: r('.court-milestones'),
        goal: r('.daily-card'),
        stages: r('.training-stages'),
        title: r('.training-heading'),
        board: r('.board-wrap'),
        atlas: r('.court-atlas'),
        shelf: r('.court-piece-shelf'),
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    check(`no horizontal overflow ${width}px`, !m.overflow);
    check(
      `one set of medallions ${width}px`,
      (await page.getByRole('navigation', { name: 'Training stages' }).count()) === 1,
    );
    check(
      `title stays on board axis ${width}px`,
      Math.abs(m.title.x + m.title.width / 2 - m.board.x - m.board.width / 2) < 1,
    );
    if (width > 900 && width > height) {
      check(
        `upper left milestones ${width}px`,
        m.milestones.bottom <= m.atlas.top && m.milestones.x < m.board.x,
      );
      check(
        `upper right daily goal ${width}px`,
        m.goal.x > m.board.right && m.goal.bottom <= m.shelf.top,
      );
      check(
        `stages directly above compact title ${width}px`,
        m.stages.bottom <= m.title.top && m.title.bottom < m.board.top,
      );
      check(`no lower duplicate stages ${width}px`, m.stages.bottom < m.board.top);
      check(`short readable title ${width}px`, m.title.height < 85);
      check(
        `top panels share starting line ${width}px`,
        Math.max(m.milestones.y, m.goal.y, m.stages.y) -
          Math.min(m.milestones.y, m.goal.y, m.stages.y) <
          2,
      );
    }
    await page.screenshot({ path: resolve(out, `layout-${width}.png`), fullPage: width === 1440 });
  }
  await page.getByRole('button', { name: 'Change daily goal', exact: true }).click();
  await page.getByRole('dialog').getByRole('button').filter({ hasText: '20 moves' }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.locator('.daily-card .goal-ring strong')).toContainText('/ 20');
  check('moved goal opens settings and updates normally', true);
  await page.locator('.lesson-footer .primary').click();
  await expect(page.locator('.move-badge')).toContainText('e4');
  check('real lesson still advances', true);
  await page.locator('.court-lantern').click();
  await expect(page.locator('.court-lantern')).toHaveClass(/lit/);
  check('hint lantern still works', true);
  check('no React or browser errors after rotations and portal moves', errors.length === 0);
  writeFileSync(resolve(out, 'validation.json'), JSON.stringify({ base, checks, errors }, null, 2));
  console.log(JSON.stringify({ checks: checks.length, errors, out }));
} finally {
  await browser.close();
}
