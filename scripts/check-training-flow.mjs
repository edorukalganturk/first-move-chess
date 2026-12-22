import { openAtlas } from './browser-navigation.mjs';
import { chromium, expect } from '@playwright/test';
import { Chess } from 'chess.js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const base = process.env.CHESSMAHAL_TEST_URL || 'http://127.0.0.1:5184/';
const output = resolve('output/qa-training-20261031');
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
});
const checks = [],
  errors = [],
  positions = [],
  stageShots = [];
const test = (name, ok) => {
  if (!ok) throw Error(name);
  checks.push(name);
};
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1100 },
    colorScheme: 'dark',
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await page.evaluate(() => document.fonts.ready);
  const stages = page.getByRole('navigation', { name: 'Training stages' }),
    footer = page.locator('.lesson-footer .primary');
  async function openLine() {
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
  async function shotStage(label) {
    stageShots.push({ label, image: (await stages.screenshot()).toString('base64') });
  }
  async function locks(enabled) {
    await expect(page.locator('.training-page .daily-card')).toHaveCount(1);
    await expect(page.locator('.court-scholar .daily-card')).toHaveCount(1);
    await expect(page.locator('.court-atlas-column .daily-card')).toHaveCount(0);
    for (const [i, label] of ['Learn', 'Understand', 'Recall', 'Practice', 'Master'].entries()) {
      const b = stages.getByRole('button', { name: label, exact: true });
      if (i <= enabled) await expect(b).toBeEnabled();
      else await expect(b).toBeDisabled();
    }
  }
  await openLine();
  await locks(0);
  await shotStage('01 · Başlangıç: yalnızca Learn açık');
  const sans = await page.locator('.move-sequence button').allTextContents();
  await page.locator('.move-sequence button').last().click();
  await expect(footer).toHaveText(/Continue lesson/);
  await footer.click();
  await locks(0);
  test('jumping to the last move cannot unlock a stage', true);
  await openLine();
  await footer.click();
  await footer.scrollIntoViewIfNeeded();
  const firstPanel = await page.locator('.learn-layout').screenshot();
  let firstY, secondPanel;
  for (let i = 1; i <= sans.length; i++) {
    const rect = await footer.evaluate((el) => {
      const r = el.getBoundingClientRect(),
        p = el.closest('.lesson-panel').getBoundingClientRect();
      return { documentY: r.y + scrollY, panelY: r.y - p.y };
    });
    if (i === 1) firstY = rect.documentY;
    test(
      `fixed Next move at move ${i}: ${rect.documentY} vs ${firstY}`,
      Math.abs(rect.documentY - firstY) < 0.5,
    );
    positions.push({ move: i, ...rect });
    if (i === 6) secondPanel = await page.locator('.learn-layout').screenshot();
    if (i < sans.length) await footer.click();
  }
  await expect(footer).toHaveText(/Complete Learn/);
  await footer.click();
  await page.getByRole('button', { name: 'Understand the ideas', exact: true }).click();
  await locks(1);
  await shotStage('02 · Learn tamamlandı → Understand açıldı');
  await page.reload();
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
  await locks(1);
  test('unlocks survive reload', true);
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: 'Puzzles', exact: true })
    .click();
  await page.getByLabel('Filter puzzle openings').selectOption('queens-gambit');
  await page
    .getByRole('navigation', { name: 'Puzzle variations' })
    .getByRole('button', { name: 'Queen’s Gambit Accepted · Classical', exact: true })
    .click();
  await page.getByRole('button', { name: 'Understand this line', exact: true }).click();
  await expect(stages.getByRole('button', { name: 'Understand', exact: true })).toHaveAttribute(
    'aria-current',
    'step',
  );
  await locks(1);
  test('Practice entry cannot bypass Understand', true);
  await stages.getByRole('button', { name: 'Understand', exact: true }).click();
  await expect(page.locator('.why-explanation')).toBeVisible();
  for (let limit = 0; !(await footer.innerText()).includes('Complete Understand'); limit++) {
    if (limit > sans.length + 2) throw Error('Understand did not finish');
    await footer.click();
  }
  await footer.click();
  await page.getByRole('button', { name: 'Try active recall', exact: true }).click();
  await locks(2);
  await shotStage('03 · Understand tamamlandı → Recall açıldı');
  const moves = [],
    chess = new Chess();
  for (const [ply, san] of sans.entries()) {
    const m = chess.move(san);
    if (m.color === 'w') moves.push({ ply, from: m.from, to: m.to });
  }
  async function solve(items) {
    for (const m of items) {
      await page.locator(`.chessboard [data-square="${m.from}"]`).click();
      await page.locator(`.chessboard [data-square="${m.to}"]`).click();
      await page.locator('.lesson-panel > .primary').click();
    }
  }
  await solve(moves);
  await page.getByRole('button', { name: 'Put it into practice', exact: true }).click();
  await locks(3);
  await shotStage('04 · Recall tamamlandı → Practice açıldı');
  await solve([...moves.slice(1), moves[0]]);
  await page.getByRole('button', { name: 'Review the opening', exact: true }).click();
  await locks(4);
  await shotStage('05 · Practice tamamlandı → Master açıldı');
  test('all stages unlock in order after real completion', true);
  const beforeNavigation = await page.evaluate(() =>
    localStorage.getItem('first-move.progress.v1'),
  );
  for (const label of ['Learn', 'Understand', 'Recall', 'Learn', 'Recall', 'Understand']) {
    await stages.getByRole('button', { name: label, exact: true }).click();
    await expect(page.locator('.court-scholar .daily-card')).toHaveCount(1);
    await expect(page.locator('.court-atlas-column .daily-card')).toHaveCount(0);
  }
  test(
    'repeated Learn Understand Recall changes never add a Daily Goal below the piece cabinet',
    true,
  );
  await page
    .getByRole('navigation', { name: 'Opening path' })
    .getByRole('button', { name: 'Queen’s Gambit', exact: true })
    .click();
  await expect(page.getByRole('dialog', { name: 'Queen’s Gambit', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await page
    .getByRole('navigation', { name: 'Opening path' })
    .getByRole('button', { name: 'Browse Queen’s Gambit Accepted' })
    .click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await stages.getByRole('button', { name: 'Learn', exact: true }).click();
  await stages.getByRole('button', { name: 'Understand', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.why-explanation')).toBeVisible();
  test(
    'navigation preserves progress',
    beforeNavigation ===
      (await page.evaluate(() => localStorage.getItem('first-move.progress.v1'))),
  );
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.locator('.training-breadcrumb button').last().click();
    await footer.click();
    await footer.scrollIntoViewIfNeeded();
    const y = await footer.evaluate((el) => el.getBoundingClientRect().y + scrollY);
    for (let i = 0; i < sans.length - 1; i++) {
      await footer.click();
      test(
        `fixed controls ${width}px move ${i + 2}`,
        Math.abs((await footer.evaluate((el) => el.getBoundingClientRect().y + scrollY)) - y) < 1,
      );
    }
    test(
      `no overflow ${width}`,
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    );
    await page.getByRole('button', { name: 'Why this move?', exact: true }).click();
    test(
      `expanded explanation preserves controls ${width}`,
      Math.abs((await footer.evaluate((el) => el.getBoundingClientRect().y + scrollY)) - y) < 1,
    );
  }
  test('no browser errors', errors.length === 0);
  const proof = await browser.newPage({ viewport: { width: 1450, height: 1300 } });
  const css = `body{font-family:Segoe UI,sans-serif;background:#f2f4ee;color:#183d30;margin:0;padding:35px}h1{font-size:30px;margin:0 0 12px}p{font-size:17px;color:#536655;margin:0 0 25px}.row{display:flex;gap:25px;align-items:start}.card{background:white;border:1px solid #b5c4b1;padding:18px;border-radius:12px;flex:1;min-width:0}h2{font-size:21px;margin:0 0 12px}img{width:100%;display:block}.pass{margin:22px 0 0;background:#e0eed9;padding:17px;font-size:21px;border:1px solid #aac19e;border-radius:9px}.caption{font-size:14px;color:#73816c;margin-top:17px}`;
  const delta =
    Math.max(...positions.map((p) => p.documentY)) - Math.min(...positions.map((p) => p.documentY));
  await proof.setContent(
    `<style>${css}</style><h1>ÇÖZÜLDÜ · Next move düğmesi sabit</h1><p>Farklı uzunluktaki hamle açıklamaları; aynı kart boyu ve aynı kontrol konumu.</p><div class="row"><div class="card"><h2>Hamle 1</h2><img src="data:image/png;base64,${firstPanel.toString('base64')}"></div><div class="card"><h2>Hamle 6</h2><img src="data:image/png;base64,${secondPanel.toString('base64')}"></div></div><div class="pass">${positions.length} hamle geçişi ölçüldü · Düğme konum farkı: ${delta.toFixed(0)} px ✓</div><div class="caption">Gerçek uygulama ekranları · Masaüstü + 390 / 320 px kontrolleri geçti · ${base}</div>`,
  );
  await proof.screenshot({ path: resolve(output, 'kanit-1-sabit-next-move.png'), fullPage: true });
  await proof.setContent(
    `<style>${css}.card{margin:0 0 17px;padding:17px 23px}.card img{width:100%;height:auto}h2{font-size:19px}</style><h1>ÇÖZÜLDÜ · Aşamalar sırayla açılıyor</h1><p>Gerçek bir varyant baştan sona tamamlanarak alınan ekran görüntüleri. Kilitli adımlar tıklanamaz.</p>${stageShots.map((s) => `<div class="card"><h2>${s.label}</h2><img src="data:image/png;base64,${s.image}"></div>`).join('')}<div class="pass">Sıra: Learn → Understand → Recall → Practice → Master ✓</div><div class="caption">Tamamlanma kaydı sayfa yenilendiğinde korunuyor · ${base}</div>`,
  );
  await proof.setViewportSize({
    width: 1450,
    height: Math.ceil(
      await proof.locator('body').evaluate((el) => el.getBoundingClientRect().height),
    ),
  });
  await proof.screenshot({ path: resolve(output, 'kanit-2-sirali-asamalar.png'), fullPage: true });
  writeFileSync(
    resolve(output, 'validation.json'),
    JSON.stringify({ base, checks, errors, positions, buttonDelta: delta }, null, 2),
  );
  console.log(JSON.stringify({ checks: checks.length, buttonDelta: delta, errors, output }));
} finally {
  await browser.close();
}
