import fs from 'node:fs';
import path from 'node:path';
import { X509Certificate } from 'node:crypto';

const root = path.resolve(import.meta.dirname, '../..');
const privateDir = path.join(root, 'android/private');
fs.mkdirSync(privateDir, { recursive: true });
const origin = 'https://chessmahal.edorukalganturk.chatgpt.site';
const htmlResponse = await fetch(origin);
if (!htmlResponse.ok) throw new Error('Cannot read existing site configuration.');
const html = await htmlResponse.text();
const src = html.match(/<script[^>]+src="([^"]+\.js)"/)?.[1];
if (!src) throw new Error('Existing site entry not found.');
const response = await fetch(new URL(src, origin));
if (!response.ok) throw new Error('Cannot read existing site entry.');
const js = await response.text();
const apiKey = js.match(/AIza[\w-]{30,}/)?.[0];
const authDomain = js.match(/chessmahal-[\w-]+\.firebaseapp\.com/)?.[0];
const projectId = authDomain?.split('.')[0];
const appId = js.match(/1:\d+:web:[\da-f]+/)?.[0];
const measurementId = js.match(/G-[A-Z\d]{6,}/)?.[0];
if (!apiKey || !authDomain || !appId) throw new Error('Existing Firebase configuration is incomplete.');
const config = { apiKey, authDomain, projectId, appId, measurementId };
// Public Firebase client identifiers only; no private key or server credential.
fs.writeFileSync(path.join(privateDir, 'firebase-web-config.json'), JSON.stringify(config, null, 2) + '\n');
const authResponse = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:createAuthUri?key=${apiKey}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ providerId: 'google.com', continueUri: `https://${authDomain}/__/auth/handler` }),
});
const authConfig = await authResponse.json();
const clientId = authConfig.authUri ? new URL(authConfig.authUri).searchParams.get('client_id') : null;
if (clientId?.endsWith('.apps.googleusercontent.com')) {
  fs.writeFileSync(path.join(privateDir, 'google-client.properties'), `webClientId=${clientId}\n`);
}
const certificate = new X509Certificate(fs.readFileSync(path.join(root, 'android/upload-certificate.pem')));
console.log(JSON.stringify({ projectId, appId, webClientConfigured: !!clientId,
  androidPackage: 'com.chessmahal.app', sha1: certificate.fingerprint, sha256: certificate.fingerprint256 }, null, 2));
if (!clientId) throw new Error(`Could not read Google web client ID (${authResponse.status}).`);
