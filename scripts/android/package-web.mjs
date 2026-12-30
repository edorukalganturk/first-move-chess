import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const root = path.resolve(import.meta.dirname, '../..');
process.chdir(root);
const file = path.join(root, 'android/private/firebase-web-config.json');
if (!fs.existsSync(file)) throw new Error('Run configure-firebase.mjs or supply the existing Firebase web client configuration.');
const config = JSON.parse(fs.readFileSync(file, 'utf8'));
for (const [key, value] of Object.entries(config)) {
  const env = { apiKey: 'API_KEY', authDomain: 'AUTH_DOMAIN', projectId: 'PROJECT_ID', appId: 'APP_ID', measurementId: 'MEASUREMENT_ID' }[key];
  if (env && value) process.env[`VITE_FIREBASE_${env}`] = value;
}
process.env.VITE_ANDROID_APP = 'true';
const { build } = await import('vite');
const out = path.join(root, 'android/app/build/generated/offline-assets/www');
await build({ mode: 'android', build: { target: 'chrome80', outDir: out, emptyOutDir: true } });
function list(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? list(file) : [file];
  });
}
// AAPT excludes dot directories; website-only .well-known association is not app content.
const files = list(out).filter(file => !path.relative(out, file).split(path.sep).some(part => part.startsWith('.'))).map(file => ({
  path: path.relative(out, file).replaceAll('\\', '/'), bytes: fs.statSync(file).size,
  sha256: createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
}));
const manifest = { version: 1, source: 'packaged-assets', languages: ['en', 'tr', 'de', 'es', 'fr'], variations: 200, files };
fs.writeFileSync(path.join(out, 'offline-manifest.json'), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify({ packagedFiles: files.length, bytes: files.reduce((sum, file) => sum + file.bytes, 0), source: 'APK assets', firebaseProject: config.projectId }));
