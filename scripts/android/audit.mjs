import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { verifyPackagedAssets } from './packaged-assets.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = path.join(root, 'builds/android');
const sdk = process.env.ANDROID_SDK_ROOT;
const java = path.join(process.env.JAVA_HOME ?? '', 'bin/java.exe');
const jarsigner = path.join(process.env.JAVA_HOME ?? '', 'bin/jarsigner.exe');
const tool = path.join(root, '.android-tools/bundletool-all-1.18.3.jar');
const buildFile = fs.readFileSync(path.join(root, 'android/app/build.gradle'), 'utf8');
const version = buildFile.match(/versionName '([0-9.]+)'/)?.[1];
const versionCode = Number(buildFile.match(/versionCode (\d+)/)?.[1]);
if (!version || !versionCode) throw new Error('Missing Android version.');
const apk = path.join(out, `ChessMahal-${version}-release.apk`);
const aab = path.join(out, `ChessMahal-${version}-release.aab`);
function run(name, executable, args) {
  const result = spawnSync(executable, args, { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
  fs.writeFileSync(path.join(out, `${name}.log`), (result.stdout ?? '') + (result.stderr ?? ''));
  if (result.status !== 0 || result.error) throw new Error(`${name} failed. See its log.`);
  return result.stdout;
}
run('aab-validation', java, ['-jar', tool, 'validate', `--bundle=${aab}`]);
const manifest = run('manifest-audit', java, ['-jar', tool, 'dump', 'manifest', `--bundle=${aab}`, '--module=base']);
fs.writeFileSync(path.join(out, 'manifest-audit.xml'), manifest);
const signature = run('aab-signature', jarsigner, ['-verify', aab]);
if (!signature.includes('jar verified.')) throw new Error('AAB signature did not verify.');
const apkSignature = run('apk-signature', java, ['-jar', path.join(sdk, 'build-tools/36.1.0/lib/apksigner.jar'), 'verify', '--verbose', '--print-certs', apk]);
run('apk-alignment', path.join(sdk, 'build-tools/36.1.0/zipalign.exe'), ['-c', '-P', '16', '4', apk]);
const required = [
  ['package', /package="com\.chessmahal\.app"/],
  ['version', new RegExp(`android:versionName="${version.replaceAll('.', '\\.')}"`)],
  ['version code', new RegExp(`android:versionCode="${versionCode}"`)],
  ['target API 36', /android:targetSdkVersion="36"/],
  ['minimum API 24', /android:minSdkVersion="24"/],
  ['local launcher', /com\.chessmahal\.app\.MainActivity/],
  ['no remote TWA launcher', /com\.google\.androidbrowserhelper\.trusted\.LauncherActivity/, true],
  ['no browser helper service', /TRUSTED_WEB_ACTIVITY_SERVICE/, true],
  ['release build', /android:debuggable="true"/, true],
  ['HTTP disabled', /android:usesCleartextTraffic="false"/],
  ['storage permission', /android\.permission\.(READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|MANAGE_EXTERNAL_STORAGE)/, true],
  ['notification permission', /android\.permission\.POST_NOTIFICATIONS/, true],
];
for (const [name, regex, forbidden] of required) {
  if (regex.test(manifest) === Boolean(forbidden)) throw new Error(`Manifest check failed: ${name}`);
}
const association = JSON.parse(fs.readFileSync(path.join(root, 'android/assetlinks.json'), 'utf8'));
const fingerprint = association[0].target.sha256_cert_fingerprints[0];
if (!apkSignature.toLowerCase().includes(fingerprint.replaceAll(':', '').toLowerCase())) {
  throw new Error('APK signature does not match the website association.');
}
const files = [apk, aab].map(file => ({ file: path.basename(file), bytes: fs.statSync(file).size,
  sha256: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') }));
const packagedAssets = verifyPackagedAssets(apk);
const testsFile = path.join(root, 'android/app/build/test-results/testReleaseUnitTest/TEST-com.chessmahal.app.StartupRegressionTest.xml');
const startupTests = fs.readFileSync(testsFile, 'utf8');
if (!/<testsuite[^>]*tests="12"[^>]*failures="0"[^>]*errors="0"/.test(startupTests)) throw new Error('Android startup regression tests did not pass.');
const offlineSmoke = JSON.parse(fs.readFileSync(path.join(out, 'offline-qa/report.json'), 'utf8'));
if (!offlineSmoke.passed) throw new Error('Offline game smoke tests did not pass.');
if (offlineSmoke.assetManifestSha256 !== packagedAssets.manifestSha256) throw new Error('Offline smoke tests belong to a different package. Rerun them.');
fs.writeFileSync(path.join(out, 'SHA256SUMS.txt'), files.map(f=>`${f.sha256}  ${f.file}`).join('\n')+'\n');
const report = { generatedAt: new Date().toISOString(), app: 'ChessMahal', package: 'com.chessmahal.app', version,
  versionCode, minSdk: 24, targetSdk: 36, bundletool: '1.18.3',
  runtime: 'Local APK assets in Android System WebView; no remote TWA',
  checks: { aabStructure: 'passed', aabSignature: 'passed', apkSignature: 'passed',
    apkAlignment: 'passed', manifest: required.length + ' passed', certificateMatchesAssociation: true,
    packagedAssets, androidStartupTests: '12 passed (Android 9, 11, 14; Robolectric)',
    offlineSmoke: offlineSmoke.checks },
  signingCertificateSha256: fingerprint, files,
  physicalPhoneTest: 'Not performed; no connected Android device',
  googleSignInTest: 'Pending Android Firebase registration and real-account sign-in on Android',
  playUpload: 'Not performed', playAppSigningCertificate: 'Register Play signing SHA-1 for Android Google sign-in before Play distribution',
};
fs.writeFileSync(path.join(out, 'build-report.json'), JSON.stringify(report, null, 2)+'\n');
console.log(JSON.stringify(report, null, 2));
