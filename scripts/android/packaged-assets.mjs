import fs from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const hash = data => createHash('sha256').update(data).digest('hex');

/** Read the signed APK ZIP without unpacking or executing its content. */
export function verifyPackagedAssets(apkPath) {
  const zip = fs.readFileSync(apkPath);
  let end = zip.length - 22;
  while (end >= Math.max(0, zip.length - 65557) && zip.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0 || zip.readUInt32LE(end) !== 0x06054b50) throw new Error('APK ZIP directory missing.');
  const count = zip.readUInt16LE(end + 10);
  let offset = zip.readUInt32LE(end + 16);
  const entries = new Map();
  for (let index = 0; index < count; index++) {
    if (zip.readUInt32LE(offset) !== 0x02014b50) throw new Error('Invalid APK ZIP directory.');
    const nameLength = zip.readUInt16LE(offset + 28);
    const extraLength = zip.readUInt16LE(offset + 30);
    const commentLength = zip.readUInt16LE(offset + 32);
    const name = zip.toString('utf8', offset + 46, offset + 46 + nameLength);
    if (entries.has(name)) throw new Error(`Duplicate APK entry: ${name}`);
    entries.set(name, {
      flags: zip.readUInt16LE(offset + 8), method: zip.readUInt16LE(offset + 10),
      compressed: zip.readUInt32LE(offset + 20), bytes: zip.readUInt32LE(offset + 24),
      local: zip.readUInt32LE(offset + 42),
    });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  function read(name) {
    const entry = entries.get(name);
    if (!entry || (entry.flags & 1)) throw new Error(`Missing or encrypted APK asset: ${name}`);
    if (zip.readUInt32LE(entry.local) !== 0x04034b50) throw new Error('Invalid APK asset header.');
    const start = entry.local + 30 + zip.readUInt16LE(entry.local + 26) + zip.readUInt16LE(entry.local + 28);
    const compressed = zip.subarray(start, start + entry.compressed);
    const bytes = entry.method === 0 ? compressed : entry.method === 8 ? inflateRawSync(compressed) : null;
    if (!bytes || bytes.length !== entry.bytes) throw new Error(`Truncated APK asset: ${name}`);
    return bytes;
  }
  const manifestBytes = read('assets/www/offline-manifest.json');
  const manifest = JSON.parse(manifestBytes.toString('utf8'));
  if (manifest.source !== 'packaged-assets' || manifest.variations !== 200 || manifest.languages.join(',') !== 'en,tr,de,es,fr') {
    throw new Error('Invalid offline catalogue manifest.');
  }
  for (const file of manifest.files) {
    const bytes = read('assets/www/' + file.path);
    if (bytes.length !== file.bytes || hash(bytes) !== file.sha256) throw new Error(`APK asset integrity failed: ${file.path}`);
  }
  return { passed: true, filesVerified: manifest.files.length, languages: manifest.languages,
    variations: manifest.variations, manifestSha256: hash(manifestBytes) };
}
