import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { chromium, expect } from '@playwright/test';

// Tests the exact bundled files, with all real network requests disabled from first launch.
const root = path.resolve(import.meta.dirname, '../..');
const assets = path.join(root, 'android/app/build/generated/offline-assets/www');
const output = path.join(root, 'builds/android/offline-qa');
fs.mkdirSync(output, { recursive: true });
const manifest = JSON.parse(fs.readFileSync(path.join(assets, 'offline-manifest.json'), 'utf8'));
const assetManifestSha256 = createHash('sha256').update(fs.readFileSync(path.join(assets, 'offline-manifest.json'))).digest('hex');
const packaged = new Set([...manifest.files.map(file => file.path), 'offline-manifest.json']);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.json': 'application/json' };
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const checks = [], errors = [], missingAssets = [], remote = [];
const check = (label) => { checks.push(label); console.log(label); };
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1050 }, offline: true, serviceWorkers: 'block' });
  await context.addInitScript(() => {
    Object.defineProperty(Object, 'hasOwn', { value: undefined, configurable: true, writable: true });
    Object.defineProperty(String.prototype, 'replaceAll', { value: undefined, configurable: true, writable: true });
    Object.defineProperty(Array.prototype, 'at', { value: undefined, configurable: true, writable: true });
    Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true });
  });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://appassets.androidplatform.net') {
      remote.push(url.hostname);
      return route.abort('internetdisconnected');
    }
    const file = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
    if (!packaged.has(file)) { missingAssets.push(file); return route.fulfill({ status: 404, body: 'Not packaged' }); }
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] ?? 'application/octet-stream', body: fs.readFileSync(path.join(assets, file)) });
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('https://appassets.androidplatform.net/index.html');
  await expect(page.locator('.welcome-gate__start')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-offline-state', 'bundled');
  check('First-ever launch works offline, without an account or an earlier cache.');
  await page.locator('.welcome-gate__start').click();
  await expect(page.locator('.opening-hall__repertoire')).toBeVisible();
  await page.getByRole('button', { name: 'Choose a variation', exact: true }).click();
  await page.getByRole('button', { name: 'Open lesson', exact: true }).click();
  await expect(page.locator('.training-page')).toBeVisible();
  const square = name => page.locator(`.training-page .chessboard [data-square="${name}"]`);
  await square('e2').click();
  await square('e4').click();
  await expect(square('e4')).toHaveAttribute('aria-label', /white pawn/i);
  await expect(square('e5')).toHaveAttribute('aria-label', /black pawn/i);
  check('White lesson accepts e4 and plays the black reply e5 automatically while offline.');
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('first-move.progress.v1') || '{}').resume?.ply)).toBe(2);
  await page.screenshot({ path: path.join(output, 'offline-white-lesson.png'), fullPage: true });
  await page.reload();
  await page.locator('.welcome-gate__start').click();
  await page.getByRole('button', { name: 'Continue learning', exact: true }).click();
  await expect(square('e4')).toHaveAttribute('aria-label', /white pawn/i);
  await expect(square('e5')).toHaveAttribute('aria-label', /black pawn/i);
  check('Offline progress survives an app reload and Continue learning restores the move.');
  for (const language of ['tr', 'de', 'es', 'fr']) {
    await page.evaluate(code => localStorage.setItem('chessmahal.language.v1', code), language);
    await page.reload();
    await expect(page.locator('.welcome-gate__start')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    await page.locator('.welcome-gate__start').click();
    await expect(page.locator('.opening-hall__repertoire')).toBeVisible();
    check(`${language}: translated interface and lazy-loaded lesson catalogue open offline.`);
  }
  await page.screenshot({ path: path.join(output, 'offline-hall-fr.png'), fullPage: true });
  await page.evaluate(() => localStorage.setItem('chessmahal.language.v1', 'en'));
  await page.reload();
  await page.getByRole('button', { name: 'Sign in with Google', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Connect to the internet to sign in. Your lessons work offline.');
  await page.locator('.welcome-gate__start').click();
  await page.getByRole('button', { name: 'Black', exact: true }).click();
  await page.getByRole('button', { name: 'Choose a variation', exact: true }).click();
  await page.getByRole('button', { name: 'Open lesson', exact: true }).click();
  await expect(square('e4')).toHaveAttribute('aria-label', /white pawn/i);
  await square('c7').click();
  await square('c5').click();
  await expect(square('c5')).toHaveAttribute('aria-label', /black pawn/i);
  await expect(square('f3')).toHaveAttribute('aria-label', /white knight/i);
  check('Black lesson starts with automatic e4 and answers c5 with Nf3 while offline.');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(output, 'offline-black-mobile.png'), fullPage: true });
  if (errors.length || missingAssets.length) throw new Error(JSON.stringify({ errors, missingAssets }));
  fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify({ passed: true, assetManifestSha256, checks, errors, missingAssets, blockedRemoteHosts: [...new Set(remote)] }, null, 2));
} catch (error) {
  fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify({ passed: false, assetManifestSha256, checks, errors, missingAssets, failure: error.message }, null, 2));
  throw error;
} finally { await browser.close(); }
