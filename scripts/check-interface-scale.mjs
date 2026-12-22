import { chromium, expect } from '@playwright/test';
import { enterTrainer } from './browser-navigation.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const base = process.env.CHESSMAHAL_TEST_URL || 'http://127.0.0.1:5186/';
const out = resolve('output/interface-scale-20261105');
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
  await page.getByRole('button', { name: 'Open practice settings', exact: true }).click();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  const slider = page.getByRole('slider', { name: 'Interface size', exact: true });
  await expect(slider).toHaveValue('105');
  check('fresh visit uses 105%', true);
  const progress = await page.evaluate(() => localStorage.getItem('first-move.progress.v1'));
  const initialNav = await page.locator('header').boundingBox();
  const initialSlider = await slider.boundingBox();
  await slider.focus();
  await page.keyboard.press('End');
  await expect(slider).toHaveValue('125');
  await page.waitForTimeout(350);
  const largeNav = await page.locator('header').boundingBox();
  const largeSlider = await slider.boundingBox();
  check('scale visibly enlarges header controls', largeNav.height > initialNav.height * 1.1);
  check(
    'settings slider stays stationary while scaling',
    Math.abs(initialSlider.x - largeSlider.x) < 3 &&
      Math.abs(initialSlider.width - largeSlider.width) < 3,
  );
  await page.screenshot({ path: resolve(out, 'settings-desktop.png') });
  await page.keyboard.press('Home');
  await expect(slider).toHaveValue('75');
  const track = await slider.boundingBox();
  await page.mouse.move(track.x + 8, track.y + track.height / 2);
  await page.mouse.down();
  await page.mouse.move(track.x + track.width - 8, track.y + track.height / 2, { steps: 15 });
  await page.mouse.up();
  await expect(slider).toHaveValue('125');
  check('dragging the slider resizes the interface continuously', true);
  await slider.focus();
  await page.keyboard.press('Home');
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await page.reload();
  await enterTrainer(page);
  await page.getByRole('button', { name: 'Open practice settings', exact: true }).click();
  await expect(slider).toHaveValue('75');
  check('scale survives page reload', true);
  await page.getByRole('button', { name: 'Reset to 105%', exact: true }).click();
  await expect(slider).toHaveValue('105');
  check('reset restores 105%', true);
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: width > 1000 ? 900 : 844 });
    for (const scale of [75, 100, 105, 125]) {
      await page.getByRole('button', { name: 'Open practice settings', exact: true }).click();
      await slider.fill(String(scale));
      await page.getByRole('button', { name: 'Done', exact: true }).click();
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(250);
      const m = await page.evaluate(() => {
        const r = (s) => document.querySelector(s).getBoundingClientRect().toJSON();
        return {
          width: innerWidth,
          scroll: document.documentElement.scrollWidth,
          board: r('.board-wrap'),
          stage: r('.training-stages'),
          title: r('.training-heading'),
          nav: r('header'),
          menu: r('.court-menu'),
          actions: r('.topbar-actions'),
          lesson: r('.lesson-panel'),
          shelf: r('.court-piece-shelf'),
          backgroundAxis: Number(document.querySelector('.taj-backdrop').dataset.axis),
          zoom: Number(getComputedStyle(document.documentElement).zoom),
        };
      });
      check(`no horizontal overflow at ${width}px / ${scale}%`, m.scroll <= m.width + 1);
      check(
        `board and stages do not overlap at ${width}px / ${scale}%`,
        m.stage.bottom <= m.title.top + 1 && m.title.bottom < m.board.top,
      );
      check(
        `background stays centered at ${width}px / ${scale}%`,
        Math.abs(m.backgroundAxis * m.zoom - (m.board.left + m.board.width / 2)) < 3,
      );
      if (width > 1000) {
        check(
          `top menu is centered on board at ${width}px / ${scale}%`,
          Math.abs(m.menu.left + m.menu.width / 2 - m.board.left - m.board.width / 2) < 2,
        );
        check(
          `lesson extends to piece cabinet bottom at ${width}px / ${scale}%`,
          Math.abs(m.lesson.bottom - m.shelf.bottom) < 2,
        );
        check(
          `centered menu clears settings at ${width}px / ${scale}%`,
          m.menu.right < m.actions.left,
        );
      }
      if ((width === 1440 || width === 390) && scale !== 100)
        await page.screenshot({ path: resolve(out, `court-${width}-${scale}.png`) });
    }
  }
  for (const scale of [75, 125]) {
    await page.setViewportSize({ width: 1440, height: 1100 });
    await page.getByRole('button', { name: 'Open practice settings', exact: true }).click();
    await slider.fill(String(scale));
    await page.getByRole('button', { name: 'Done', exact: true }).click();
    await page.reload();
    await enterTrainer(page);
    await page.locator('.chessboard').scrollIntoViewIfNeeded();
    const from = await page.locator('[data-square="e2"]').boundingBox();
    const to = await page.locator('[data-square="e4"]').boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
    const ghost = await page.locator('.dragged-piece').boundingBox();
    check(
      `dragged piece follows pointer at ${scale}%`,
      Math.abs(ghost.x + ghost.width / 2 - to.x - to.width / 2) < 4 &&
        Math.abs(ghost.y + ghost.height / 2 - to.y - to.height / 2) < 4,
    );
    await page.mouse.up();
    await expect(page.locator('[data-square="e4"]')).toHaveAttribute('aria-label', 'e4 white pawn');
    check(`drag commits the correct square at ${scale}%`, true);
  }
  check(
    'scaling preserves learning progress',
    progress === (await page.evaluate(() => localStorage.getItem('first-move.progress.v1'))),
  );
  check('no browser errors', !errors.length);
  writeFileSync(resolve(out, 'validation.json'), JSON.stringify({ base, checks, errors }, null, 2));
  console.log(JSON.stringify({ checks: checks.length, errors, out }));
} finally {
  await browser.close();
}
