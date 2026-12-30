import { isAndroidApp, requestNativeGameApi } from './native-platform';

/** The APK uses its origin-restricted native transport; the website remains same-origin. */
export function postGameApi(path: '/api/journey' | '/api/account/welcome', token: string, body: Record<string, unknown>) {
  if (isAndroidApp) return requestNativeGameApi(path, token, body);
  return fetch(path, {
    method: 'POST', headers: {Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body: JSON.stringify(body),
  });
}
