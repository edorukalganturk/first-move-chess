import 'fake-indexeddb/auto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import {
  collection,
  connectFirestoreEmulator,
  disableNetwork,
  doc,
  enableNetwork,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import { commitAccountChanges } from './account-cloud';
import { accountProgress, decodeAccountProgress, type ProgressChange } from './cloud-progress';
import { updateAccountRecord } from './account-storage';
import {
  createInitialProgress,
  getVariationProgress,
  markLearned,
  recordAttempt,
} from './progress';
import { selectStudyVariation } from './study';

describe.skipIf(import.meta.env.VITE_FIREBASE_SYNC_TEST !== '1')(
  'real Firebase emulator account sync',
  () => {
    const apps: FirebaseApp[] = [];
    let phone: Firestore;
    let desktop: Firestore;
    let other: Firestore;
    let anonymous: Firestore;
    let uid: string;
    let otherUid: string;

    function device(name: string) {
      const app = initializeApp(
        {
          apiKey: 'demo-chessmahal',
          projectId: 'demo-chessmahal',
          authDomain: 'demo-chessmahal.firebaseapp.com',
        },
        name + crypto.randomUUID(),
      );
      apps.push(app);
      const auth = getAuth(app);
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      const db = getFirestore(app);
      connectFirestoreEmulator(db, '127.0.0.1', 8080);
      return { auth, db };
    }

    beforeAll(async () => {
      const email = crypto.randomUUID() + '@chessmahal.test';
      const password = 'Emulator-only-password-42';
      const first = device('phone');
      uid = (await createUserWithEmailAndPassword(first.auth, email, password)).user.uid;
      phone = first.db;
      const second = device('desktop');
      expect((await signInWithEmailAndPassword(second.auth, email, password)).user.uid).toBe(uid);
      desktop = second.db;
      const third = device('different-account');
      otherUid = (
        await createUserWithEmailAndPassword(
          third.auth,
          crypto.randomUUID() + '@chessmahal.test',
          password,
        )
      ).user.uid;
      other = third.db;
      anonymous = device('anonymous').db;
    }, 30000);

    afterAll(async () => {
      await Promise.all(apps.map((app) => deleteApp(app)));
    });

    it('restores an opening and exact Learn move in a second independently signed-in client', async () => {
      const before = createInitialProgress();
      const after = {
        ...selectStudyVariation(markLearned(before, 'giuoco-piano'), 'giuoco-piano'),
        resume: {
          variationId: 'giuoco-piano',
          mode: 'learn' as const,
          ply: 4,
          visited: [1, 2, 3, 4],
        },
      };
      const change: ProgressChange = { id: 'initial', writer: 'phone', sequence: 1, before, after };
      await commitAccountChanges(phone, uid, [change]);
      const restored = decodeAccountProgress((await getDoc(doc(desktop, 'players', uid))).data()!);
      expect(restored.progress.study?.activeId).toBe('giuoco-piano');
      expect(restored.progress.resume).toEqual(after.resume);
      expect(restored.progress.variations['giuoco-piano'].learned).toBe(true);
    }, 20000);

    it('keeps simultaneous changes from both clients and does not count a retried write twice', async () => {
      const base = decodeAccountProgress(
        (await getDoc(doc(phone, 'players', uid))).data()!,
      ).progress;
      const first: ProgressChange = {
        id: 'phone-answer',
        writer: 'phone',
        sequence: 2,
        before: base,
        after: recordAttempt(base, 'giuoco-piano', true),
      };
      const second: ProgressChange = {
        id: 'desktop-answer',
        writer: 'desktop',
        sequence: 1,
        before: base,
        after: recordAttempt(markLearned(base, 'giuoco-pianissimo'), 'giuoco-pianissimo', false),
      };
      await Promise.all([
        commitAccountChanges(phone, uid, [first]),
        commitAccountChanges(desktop, uid, [second]),
      ]);
      const result = await commitAccountChanges(phone, uid, [first]);
      expect(getVariationProgress(result.progress, 'giuoco-piano').attempts).toBe(1);
      expect(getVariationProgress(result.progress, 'giuoco-pianissimo').attempts).toBe(1);
      expect(Object.values(result.progress.activity)).toEqual([2]);
      expect(result.revision).toBe(3);
    }, 20000);

    it('delivers account updates live to the second client', async () => {
      const current = decodeAccountProgress((await getDoc(doc(phone, 'players', uid))).data()!);
      let stop: (() => void) | undefined;
      const observed = new Promise<number>((resolve, reject) => {
        stop = onSnapshot(
          doc(desktop, 'players', uid),
          (snapshot) => {
            if (snapshot.exists() && snapshot.data().revision > current.revision)
              resolve(snapshot.data().revision);
          },
          reject,
        );
      });
      try {
        await commitAccountChanges(phone, uid, [
          {
            id: 'live',
            writer: 'phone',
            sequence: 3,
            before: current.progress,
            after: recordAttempt(current.progress, 'giuoco-piano', true),
          },
        ]);
        expect(await observed).toBe(4);
      } finally {
        stop?.();
      }
    }, 20000);

    it('preserves an offline queue and merges it with newer progress from the other client', async () => {
      const base = decodeAccountProgress((await getDoc(doc(phone, 'players', uid))).data()!);
      await disableNetwork(phone);
      const pending: ProgressChange = {
        id: 'offline',
        writer: 'phone',
        sequence: 4,
        before: base.progress,
        after: recordAttempt(base.progress, 'giuoco-piano', true),
      };
      await updateAccountRecord(uid, (record) => ({ ...record, remote: base, pending: [pending] }));
      await commitAccountChanges(desktop, uid, [
        {
          id: 'desktop-online',
          writer: 'desktop',
          sequence: 2,
          before: base.progress,
          after: recordAttempt(base.progress, 'giuoco-pianissimo', true),
        },
      ]);
      await enableNetwork(phone);
      const cached = await updateAccountRecord(uid, (record) => record);
      const saved = await commitAccountChanges(phone, uid, cached.pending);
      const record = await updateAccountRecord(uid, () => ({
        remote: saved,
        pending: cached.pending,
      }));
      expect(getVariationProgress(accountProgress(record), 'giuoco-piano').attempts).toBe(3);
      expect(getVariationProgress(accountProgress(record), 'giuoco-pianissimo').attempts).toBe(2);
      expect(Object.values(accountProgress(record).activity)).toEqual([5]);
    }, 20000);

    it('blocks other accounts and anonymous clients from reading or writing a player’s progress', async () => {
      await expect(getDoc(doc(other, 'players', uid))).rejects.toMatchObject({
        code: 'permission-denied',
      });
      await expect(getDoc(doc(anonymous, 'players', uid))).rejects.toMatchObject({
        code: 'permission-denied',
      });
      await expect(getDocs(collection(other, 'players'))).rejects.toMatchObject({
        code: 'permission-denied',
      });
      await expect(
        setDoc(doc(other, 'players', uid), {
          schemaVersion: 1,
          revision: 7,
          progressJson: JSON.stringify(createInitialProgress()),
          writers: {},
          updatedAt: serverTimestamp(),
        }),
      ).rejects.toMatchObject({ code: 'permission-denied' });
      expect((await getDoc(doc(other, 'players', otherUid))).exists()).toBe(false);
    }, 20000);

    it('rejects malformed owned records and writes without a server timestamp', async () => {
      await expect(
        setDoc(doc(other, 'players', otherUid), { progressJson: '{}' }),
      ).rejects.toMatchObject({ code: 'permission-denied' });
      await expect(
        setDoc(doc(other, 'players', otherUid), {
          schemaVersion: 1,
          revision: 1,
          progressJson: JSON.stringify(createInitialProgress()),
          writers: {},
          updatedAt: new Date(),
        }),
      ).rejects.toMatchObject({ code: 'permission-denied' });
    }, 20000);
  },
);
