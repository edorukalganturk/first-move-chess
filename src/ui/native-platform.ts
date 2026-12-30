/** Only the packaged Android build can use the origin-restricted native bridge. */
export const isAndroidApp = import.meta.env.VITE_ANDROID_APP === 'true';

interface NativeBridge {
  postMessage: (message: string) => void;
  onmessage: ((event: { data: string }) => void) | null;
}
declare global {
  interface Window { ChessMahalNative?: NativeBridge }
}

export class NativeAccountError extends Error {
  constructor(public code: string) { super(code); }
}

type NativeReply = { token?: string; status?: number; body?: string };
const pending = new Map<string, { resolve: (reply: NativeReply) => void; reject: (error: Error) => void }>();
let boundBridge: NativeBridge | undefined;

function request(action: 'google-sign-in' | 'sign-out' | 'game-api', payload: Record<string, unknown> = {}): Promise<NativeReply> {
  const bridge = window.ChessMahalNative;
  if (!isAndroidApp || !bridge) return Promise.reject(new NativeAccountError('native/update-webview'));
  if (boundBridge !== bridge) {
    boundBridge = bridge;
    bridge.onmessage = ({ data }) => {
      try {
        const response = JSON.parse(data);
        const operation = pending.get(response.id);
        if (!operation) return;
        pending.delete(response.id);
        if (response.error) operation.reject(new NativeAccountError(response.error));
        else operation.resolve(response);
      } catch { /* Ignore unrelated or malformed messages. */ }
    };
  }
  return new Promise((resolve, reject) => {
    const id = crypto.randomUUID();
    const timeout = setTimeout(() => {
      pending.delete(id);
      reject(new NativeAccountError('native/timeout'));
    }, 120_000);
    pending.set(id, {
      resolve: (value) => { clearTimeout(timeout); resolve(value); },
      reject: (error) => { clearTimeout(timeout); reject(error); },
    });
    try { bridge.postMessage(JSON.stringify({ id, action, ...payload })); }
    catch {
      pending.get(id)?.reject(new NativeAccountError('native/unavailable'));
      pending.delete(id);
    }
  });
}

export const requestNativeGoogleSignIn = async () => (await request('google-sign-in')).token ?? '';
export const clearNativeSignIn = async () => { await request('sign-out'); };
export async function requestNativeGameApi(path: string, token: string, body: Record<string, unknown>) {
  if (!['/api/journey', '/api/account/welcome'].includes(path)) throw new NativeAccountError('native/unsupported');
  const reply = await request('game-api', { path, token, body });
  if (!reply.status || reply.status < 100 || reply.status > 599) throw new NativeAccountError('native/unavailable');
  return new Response(reply.body ?? '{}', {status:reply.status,headers:{'Content-Type':'application/json'}});
}
