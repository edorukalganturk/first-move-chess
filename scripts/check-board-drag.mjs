import { openAtlas } from './browser-navigation.mjs';
import { chromium, expect } from '@playwright/test';
import { Chess } from 'chess.js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const base = process.env.CHESSMAHAL_TEST_URL || 'http://127.0.0.1:5184/';
const output = resolve('output/qa-drag-20261031');
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
});
const checks = [],
  errors = [],
  shots = [];
async function open(page) {
  await page.goto(base);
  page.on('pageerror', (e) => errors.push(e.message));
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
  await page.locator('.chessboard').evaluate((el) => el.scrollIntoView({ block: 'center' }));
}
async function center(page, square) {
  const r = await page.locator(`.chessboard [data-square="${square}"]`).boundingBox();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}
async function drag(page, from, to, beforeUp) {
  const a = await center(page, from),
    b = typeof to === 'string' ? await center(page, to) : to;
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 12 });
  if (beforeUp) await beforeUp();
  await page.mouse.up();
}
async function piece(page, square, name) {
  await expect(page.locator(`.chessboard [data-square="${square}"]`)).toHaveAttribute(
    'aria-label',
    `${square} ${name}`,
  );
}
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1100 },
    colorScheme: 'dark',
  });
  await open(page);
  await drag(page, 'd7', 'd5');
  await piece(page, 'd7', 'black pawn');
  checks.push('opponent piece cannot be dragged');
  await drag(page, 'd2', 'd5');
  await piece(page, 'd2', 'white pawn');
  await expect(page.getByText('That piece can’t move there.', { exact: true })).toBeVisible();
  checks.push('illegal drop preserves position and shows feedback');
  await drag(page, 'd2', { x: 10, y: 10 });
  await piece(page, 'd2', 'white pawn');
  checks.push('outside drop returns piece');
  // Restart to capture an unmodified, real interaction for the evidence sheet.
  await page.reload();
  await open(page);
  shots.push({
    label: '1 · Taşı tut',
    data: await page.locator('.training-board-panel').screenshot(),
  });
  await drag(page, 'd2', 'd4', async () => {
    await expect(page.locator('.dragged-piece')).toBeVisible();
    await expect(page.locator('[data-square="d4"]')).toHaveClass(/drag-over/);
    shots.push({
      label: '2 · Sürükle · taş imleci takip ediyor',
      data: await page.locator('.training-board-panel').screenshot(),
    });
  });
  await piece(page, 'd4', 'white pawn');
  await piece(page, 'd2', 'empty');
  await expect(page.locator('.dragged-piece')).toHaveCount(0);
  shots.push({
    label: '3 · Bırak · d2 → d4 oynandı',
    data: await page.locator('.training-board-panel').screenshot(),
  });
  checks.push('mouse drag commits exactly one move and removes ghost');
  // Preserve click-click and keyboard behavior.
  await page.locator('[data-square="d7"]').click();
  await page.locator('[data-square="d5"]').click();
  await piece(page, 'd5', 'black pawn');
  checks.push('click-click remains supported');
  await page.locator('[data-square="c2"]').focus();
  await page.keyboard.press('Enter');
  await page.locator('[data-square="c4"]').focus();
  await page.keyboard.press('Enter');
  await piece(page, 'c4', 'white pawn');
  checks.push('keyboard remains supported');
  await page.getByRole('button', { name: 'Flip chessboard' }).click();
  await drag(page, 'd5', 'c4');
  await piece(page, 'c4', 'black pawn');
  await piece(page, 'd5', 'empty');
  checks.push('flipped board and capture target map correctly');
  const sans = await page.locator('.move-sequence button').allTextContents(),
    chess = new Chess();
  for (let i = 0; i < sans.length; i++) {
    const move = chess.move(sans[i]);
    if (i >= 4) {
      await drag(page, move.from, move.to);
      await piece(
        page,
        move.to,
        `${move.color === 'w' ? 'white' : 'black'} ${{ p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }[move.promotion || move.piece]}`,
      );
    }
  }
  await expect(page.locator('.square:not(:disabled)')).toHaveCount(0);
  checks.push('full lesson can be dragged including castling; completed board is disabled');
  for (const width of [390, 320]) {
    const context = await browser.newContext({
      viewport: { width, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
      colorScheme: 'dark',
    });
    const mobile = await context.newPage();
    await open(mobile);
    const cdp = await context.newCDPSession(mobile);
    const a = await center(mobile, 'd2'),
      b = await center(mobile, 'd4');
    const touch = (type, points) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map((p) => ({ ...p, id: 1 })),
      });
    const scroll = await mobile.evaluate(() => scrollY);
    const layout = await mobile.evaluate(() =>
      ['.court-navigation', '.training-heading', '.training-stages', '.training-board-panel'].map((s) => {
        const r = document.querySelector(s).getBoundingClientRect();
        return { s, y: r.y + scrollY, h: r.height };
      }),
    );
    await touch('touchStart', [a]);
    await touch('touchMove', [b]);
    await expect(mobile.locator('.dragged-piece')).toBeVisible();
    await touch('touchCancel', []);
    await piece(mobile, 'd2', 'white pawn');
    await expect(mobile.locator('.dragged-piece')).toHaveCount(0);
    checks.push(`touch cancellation restores piece at ${width}px`);
    await touch('touchStart', [a]);
    for (let i = 1; i <= 8; i++)
      await touch('touchMove', [
        { x: a.x + ((b.x - a.x) * i) / 8, y: a.y + ((b.y - a.y) * i) / 8 },
      ]);
    await touch('touchEnd', []);
    await piece(mobile, 'd4', 'white pawn');
    const afterScroll = await mobile.evaluate(() => scrollY);
    if (afterScroll !== scroll) {
      const after = await mobile.evaluate(() =>
        ['.court-navigation', '.training-heading', '.training-stages', '.training-board-panel'].map((s) => {
          const r = document.querySelector(s).getBoundingClientRect();
          return { s, y: r.y + scrollY, h: r.height };
        }),
      );
      throw Error(
        `Touch scrolled board at ${width}px: ${scroll} → ${afterScroll}. ${JSON.stringify({ layout, after })}`,
      );
    }
    checks.push(`real touch drag without scrolling at ${width}px`);
    await context.close();
  }
  if (errors.length) throw Error(errors.join('\n'));
  const sheet = await browser.newPage({
    viewport: { width: 1500, height: 910 },
    deviceScaleFactor: 1,
  });
  await sheet.setContent(
    `<html><head><meta charset="utf-8"><style>body{margin:0;padding:30px;background:#13271f;color:#f4f1df;font-family:Arial}h1{font-size:32px;margin:0 0 10px}p{color:#b8cbbc;font-size:19px;margin:0 0 22px}.grid{display:flex;gap:20px}.card{flex:1;min-width:0;background:#20382b;padding:14px;border-radius:14px}h2{font-size:19px;margin:0 0 12px;color:#e8c17a}img{width:100%;border-radius:8px}footer{font-size:15px;margin-top:22px;color:#b8cbbc}</style></head><body><h1>ÇÖZÜLDÜ · Taşları tutup sürükleyerek oynama</h1><p>Gerçek uygulama görüntüleri · Fareyle ve dokunmatik ekranda sürükle-bırak desteği</p><div class="grid">${shots.map((s) => `<div class="card"><h2>${s.label}</h2><img src="data:image/png;base64,${s.data.toString('base64')}"></div>`).join('')}</div><footer>Kontrol edildi: geçersiz / tahta dışı bırakma · taş alma · ters tahta · tıklama / klavye · 390 ve 320 px dokunmatik<br>${base}</footer></body></html>`,
  );
  await sheet.screenshot({ path: resolve(output, 'kanit-surukle-birak.png'), fullPage: true });
  writeFileSync(
    resolve(output, 'validation.json'),
    JSON.stringify({ base, checks, errors }, null, 2),
  );
  console.log(JSON.stringify({ checks: checks.length, errors, output }));
} finally {
  await browser.close();
}
