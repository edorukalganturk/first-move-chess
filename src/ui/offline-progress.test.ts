import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { User } from 'firebase/auth';
import { AccountProgressSync, type ProgressView } from './account-progress-sync';
import { updateAccountRecord } from '../domain/account-storage';
import { markLearned } from '../domain/progress';

const backend = vi.hoisted(() => ({
  user: { uid: 'packaged-offline-player' } as User,
  commit: vi.fn(),
}));
vi.mock('./Account', () => ({ accountAuth: { app: {}, get currentUser() { return backend.user; } } }));
vi.mock('../domain/account-cloud', () => ({ commitAccountChanges: backend.commit }));
vi.mock('firebase/firestore', () => ({
  getFirestore: () => ({}), doc: () => ({}), connectFirestoreEmulator: () => {},
  onSnapshot: () => () => {},
}));

let online = false;
let sync: AccountProgressSync | undefined;
beforeEach(() => {
  vi.stubGlobal('navigator', { get onLine() { return online; } });
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
});
afterEach(() => { sync?.stop(); vi.unstubAllGlobals(); });

it('opens cached account progress immediately offline, persists moves and flushes only after reconnection', async () => {
  let view: ProgressView | undefined;
  sync = new AccountProgressSync(backend.user, next => { view = next; });
  await sync.start();
  expect(view?.ready).toBe(true);
  expect(view?.status).toBe('offline');
  sync.update(progress => markLearned(progress, 'giuoco-piano'));
  await vi.waitFor(async () => {
    const record = await updateAccountRecord(backend.user.uid, record => record);
    expect(record.pending.at(-1)?.after.variations['giuoco-piano'].learned).toBe(true);
  });
  await new Promise(resolve => setTimeout(resolve, 1000));
  expect(backend.commit).not.toHaveBeenCalled();
  sync.stop();
  sync = new AccountProgressSync(backend.user, next => { view = next; });
  await sync.start();
  expect(view?.ready).toBe(true);
  expect(view?.progress.variations['giuoco-piano'].learned).toBe(true);
  const expected = view!.progress;
  backend.commit.mockImplementation(async (_db, _uid, changes) => ({
    revision: 1, progress: expected,
    writers: Object.fromEntries(changes.map((change: { writer: string; sequence: number }) => [change.writer, change.sequence])),
  }));
  online = true;
  window.dispatchEvent(new Event('online'));
  await vi.waitFor(() => expect(view?.status).toBe('saved'));
  expect(backend.commit).toHaveBeenCalledOnce();
  const record = await updateAccountRecord(backend.user.uid, record => record);
  expect(record.pending).toHaveLength(0);
  expect(record.remote.progress.variations['giuoco-piano'].learned).toBe(true);
});
