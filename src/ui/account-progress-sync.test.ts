import 'fake-indexeddb/auto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signOut,
  type Auth,
} from 'firebase/auth';
import { markLearned, recordAttempt } from '../domain/progress';
import { AccountProgressSync, type ProgressView } from './account-progress-sync';

const account = vi.hoisted(() => ({ auth: null as Auth | null }));
vi.mock('./Account', () => ({
  get accountAuth() {
    return account.auth;
  },
}));

describe.skipIf(import.meta.env.VITE_FIREBASE_SYNC_TEST !== '1')('account sync lifecycle', () => {
  let app: FirebaseApp;
  let first: AccountProgressSync;
  let second: AccountProgressSync;
  let firstView: ProgressView;
  let secondView: ProgressView;

  beforeAll(async () => {
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubEnv('VITE_FIRESTORE_EMULATOR_URL', 'http://127.0.0.1:8080');
    app = initializeApp(
      {
        apiKey: 'demo-chessmahal',
        projectId: 'demo-chessmahal',
        authDomain: 'demo-chessmahal.firebaseapp.com',
      },
      'lifecycle' + crypto.randomUUID(),
    );
    account.auth = getAuth(app);
    connectAuthEmulator(account.auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    const { user } = await createUserWithEmailAndPassword(
      account.auth,
      crypto.randomUUID() + '@chessmahal.test',
      'Emulator-only-password-42',
    );
    first = new AccountProgressSync(user, (view) => {
      firstView = view;
    });
    second = new AccountProgressSync(user, (view) => {
      secondView = view;
    });
    await Promise.all([first.start(), second.start()]);
    await vi.waitFor(
      () => {
        expect(firstView.ready && secondView.ready).toBe(true);
        expect(firstView.status).toBe('saved');
      },
      { timeout: 10000 },
    );
  }, 20000);

  afterAll(async () => {
    first?.stop();
    second?.stop();
    if (app) await deleteApp(app);
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('persists concurrent tab updates and delivers the merged result to both views', async () => {
    first.update((progress) =>
      recordAttempt(markLearned(progress, 'giuoco-piano'), 'giuoco-piano', true),
    );
    second.update((progress) =>
      recordAttempt(markLearned(progress, 'giuoco-pianissimo'), 'giuoco-pianissimo', true),
    );
    await vi.waitFor(
      () => {
        for (const view of [firstView, secondView]) {
          expect(view.status).toBe('saved');
          expect(view.progress.variations['giuoco-piano'].attempts).toBe(1);
          expect(view.progress.variations['giuoco-pianissimo'].attempts).toBe(1);
          expect(Object.values(view.progress.activity)).toEqual([2]);
        }
      },
      { timeout: 10000 },
    );
  }, 15000);

  it('rejects updates after sign-out and stops delivering updates after disposal', async () => {
    const previous = firstView.progress;
    await signOut(account.auth!);
    first.stop();
    first.update((progress) => markLearned(progress, 'italian-classical-center'));
    expect(firstView.progress).toEqual(previous);
    expect(firstView.progress.variations['italian-classical-center']).toBeUndefined();
  });
});
