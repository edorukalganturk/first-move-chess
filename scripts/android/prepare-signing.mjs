import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, X509Certificate } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const privateDir = path.join(root, 'android/private');
const properties = path.join(privateDir, 'signing.properties');
const keystore = path.join(privateDir, 'chessmahal-upload.jks');
const keytool = path.join(process.env.JAVA_HOME ?? '', 'bin/keytool.exe');
if (!fs.existsSync(keytool)) throw new Error('Set JAVA_HOME to an installed JDK.');
fs.mkdirSync(privateDir, { recursive: true });
if (fs.existsSync(properties) !== fs.existsSync(keystore)) {
  throw new Error('Signing files are incomplete. Restore the existing key and properties; do not replace the release key.');
}
let password;
if (!fs.existsSync(keystore)) {
  password = randomBytes(32).toString('hex');
  const generated = spawnSync(keytool, ['-genkeypair', '-keystore', keystore,
    '-storetype', 'JKS', '-storepass:env', 'CHESSMAHAL_SIGNING_PASSWORD',
    '-keypass:env', 'CHESSMAHAL_SIGNING_PASSWORD', '-alias', 'chessmahal-upload',
    '-keyalg', 'RSA', '-keysize', '4096', '-validity', '10000',
    '-dname', 'CN=ChessMahal, OU=Mobile, O=ChessMahal', '-noprompt'], {
    env: { ...process.env, CHESSMAHAL_SIGNING_PASSWORD: password }, encoding: 'utf8',
  });
  if (generated.status !== 0) throw new Error('Release key generation failed: ' + generated.stderr);
  fs.writeFileSync(properties,
    `keyAlias=chessmahal-upload\nstorePassword=${password}\nkeyPassword=${password}\n`, { mode: 0o600 });
} else {
  password = fs.readFileSync(properties, 'utf8').match(/^storePassword=(.+)$/m)?.[1];
}
if (!password) throw new Error('Missing existing signing password.');
const exported = spawnSync(keytool, ['-exportcert', '-keystore', keystore,
  '-storepass:env', 'CHESSMAHAL_SIGNING_PASSWORD', '-alias', 'chessmahal-upload'], {
  env: { ...process.env, CHESSMAHAL_SIGNING_PASSWORD: password },
});
if (exported.status !== 0) throw new Error('Could not read the release certificate.');
const certificate = new X509Certificate(exported.stdout);
const fingerprint = certificate.fingerprint256;
fs.writeFileSync(path.join(root, 'android/upload-certificate.pem'), certificate.toString() + '\n');
const assetlinks = [{ relation: ['delegate_permission/common.handle_all_urls'], target: {
  namespace: 'android_app', package_name: 'com.chessmahal.app', sha256_cert_fingerprints: [fingerprint],
} }];
fs.writeFileSync(path.join(root, 'android/assetlinks.json'), JSON.stringify(assetlinks, null, 2) + '\n');
console.log(JSON.stringify({ packageName: 'com.chessmahal.app', sha256: fingerprint,
  keyDirectory: 'android/private', createdOrReused: true }));
