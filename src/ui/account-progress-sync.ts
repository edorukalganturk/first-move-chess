import { connectFirestoreEmulator, doc, getFirestore, onSnapshot } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type { SetStateAction } from 'react';
import {
  accountProgress,
  decodeAccountProgress,
  emptyAccountRecord,
  pendingChanges,
  type AccountProgress,
  type AccountRecord,
  type ProgressChange,
} from '../domain/cloud-progress';
import { updateAccountRecord } from '../domain/account-storage';
import { createInitialProgress, type ProgressState } from '../domain/progress';
import { loadProgress } from '../domain/storage';
import { accountAuth } from './Account';
import { commitAccountChanges } from '../domain/account-cloud';

export type SyncStatus = 'loading' | 'saved' | 'saving' | 'offline' | 'error';
export interface ProgressView {
  progress: ProgressState;
  status: SyncStatus;
  ready: boolean;
}

const writer = crypto.randomUUID();
let sequence = 0;
let firestore: ReturnType<typeof getFirestore> | undefined;

function accountDatabase() {
  if (!accountAuth) throw new Error('Account unavailable');
  if (firestore) return firestore;
  firestore = getFirestore(accountAuth.app);
  if (import.meta.env.DEV && import.meta.env.VITE_FIRESTORE_EMULATOR_URL) {
    const address = new URL(import.meta.env.VITE_FIRESTORE_EMULATOR_URL);
    connectFirestoreEmulator(firestore, address.hostname, Number(address.port));
  }
  return firestore;
}

/** Persist local changes before sending them; server watermarks make retries idempotent. */
export class AccountProgressSync {
  private record: AccountRecord = emptyAccountRecord();
  private unsaved: ProgressChange[] = [];
  private localWrites = Promise.resolve();
  private timer?: ReturnType<typeof setTimeout>;
  private unsubscribe?: () => void;
  private channel?: BroadcastChannel;
  private stopped = false;
  private flushing = false;
  private status: SyncStatus = 'loading';
  private ready = false;
  private localReady = false;
  private reference: ReturnType<typeof doc>;

  constructor(
    private user: User,
    private onChange: (view: ProgressView) => void,
  ) {
    this.reference = doc(accountDatabase(), 'players', user.uid);
  }

  private publish() {
    if (this.stopped) return;
    this.onChange({
      progress: accountProgress({
        ...this.record,
        pending: [...this.record.pending, ...this.unsaved],
      }),
      status: this.status,
      ready: this.ready,
    });
  }

  async start() {
    if (this.stopped) return;
    const legacy: ProgressChange = {
      id: crypto.randomUUID(),
      writer,
      sequence: ++sequence,
      before: createInitialProgress(),
      after: loadProgress(),
      imported: true,
    };
    try {
      this.record = await updateAccountRecord(this.user.uid, (record) => record, legacy);
      if (this.stopped) return;
      this.localReady = true;
      if (!navigator.onLine) {
        this.ready = true;
        this.status = 'offline';
      }
      this.publish();
      this.channel = new BroadcastChannel('chessmahal-progress');
      this.channel.onmessage = (event) => {
        if (event.data === this.user.uid) void this.reload();
      };
      this.listen();
      window.addEventListener('online', this.wake);
      window.addEventListener('offline', this.wake);
      document.addEventListener('visibilitychange', this.wake);
      // A new device can still work locally if its first server response cannot arrive.
      this.timer = setTimeout(() => {
        if (!this.ready) this.fail();
      }, 8000);
    } catch {
      this.fail();
    }
  }

  private listen() {
    this.unsubscribe = onSnapshot(
      this.reference,
      { includeMetadataChanges: true },
      (snapshot) => {
        try {
          if (snapshot.metadata.hasPendingWrites || snapshot.metadata.fromCache) return;
          const remote = snapshot.exists()
            ? decodeAccountProgress(snapshot.data())
            : emptyAccountRecord().remote;
          void this.receive(remote);
        } catch {
          this.fail();
        }
      },
      () => {
        this.unsubscribe = undefined;
        this.fail();
      },
    );
  }

  update(action: SetStateAction<ProgressState>) {
    if (!this.localReady || this.stopped || accountAuth?.currentUser?.uid !== this.user.uid) return;
    const before = accountProgress({
      ...this.record,
      pending: [...this.record.pending, ...this.unsaved],
    });
    const after = typeof action === 'function' ? action(before) : action;
    if (JSON.stringify(before) === JSON.stringify(after)) return;
    const change: ProgressChange = {
      id: crypto.randomUUID(),
      writer,
      sequence: ++sequence,
      before,
      after,
      ...(typeof action === 'function' ? {} : { replace: true }),
    };
    this.unsaved.push(change);
    this.status = navigator.onLine ? 'saving' : 'offline';
    this.publish();
    this.localWrites = this.localWrites
      .then(async () => {
        await this.persist();
        this.channel?.postMessage(this.user.uid);
        this.publish();
        this.schedule();
      })
      .catch(() => this.fail());
  }

  private async persist() {
    const changes = [...this.unsaved];
    if (!changes.length) return;
    this.record = await updateAccountRecord(this.user.uid, (record) => {
      const stored = new Set(record.pending.map((change) => change.id));
      return {
        ...record,
        pending: [
          ...record.pending,
          ...changes.filter(
            (change) =>
              !stored.has(change.id) &&
              (record.remote.writers[change.writer] ?? 0) < change.sequence,
          ),
        ],
      };
    });
    const stored = new Set(changes.map((change) => change.id));
    this.unsaved = this.unsaved.filter((change) => !stored.has(change.id));
  }

  private async reload() {
    try {
      this.record = await updateAccountRecord(this.user.uid, (record) => record);
      this.publish();
      this.schedule();
    } catch {
      this.fail();
    }
  }

  private async receive(remote: AccountProgress) {
    try {
      this.record = await updateAccountRecord(this.user.uid, (record) => {
        if (record.remote.revision > remote.revision) return record;
        return {
          remote,
          pending: record.pending.filter(
            (change) => (remote.writers[change.writer] ?? 0) < change.sequence,
          ),
        };
      });
      this.ready = true;
      this.status = pendingChanges(this.record).length || this.unsaved.length ? 'saving' : 'saved';
      this.publish();
      this.schedule();
    } catch {
      this.fail();
    }
  }

  private schedule(delay = 800) {
    if (this.stopped || !this.ready) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), delay);
  }

  private async flush() {
    if (this.stopped || this.flushing || accountAuth?.currentUser?.uid !== this.user.uid) return;
    if (!navigator.onLine) {
      this.status = 'offline';
      this.publish();
      return;
    }
    this.flushing = true;
    try {
      if (!this.unsubscribe) this.listen();
      await this.localWrites;
      await this.persist();
      this.record = await updateAccountRecord(this.user.uid, (record) => record);
      const changes = pendingChanges(this.record);
      if (!changes.length) return;
      const remote = await commitAccountChanges(accountDatabase(), this.user.uid, changes);
      await this.receive(remote);
      this.channel?.postMessage(this.user.uid);
    } catch {
      this.fail();
    } finally {
      this.flushing = false;
    }
  }

  private fail() {
    this.ready = this.localReady;
    this.status = navigator.onLine ? 'error' : 'offline';
    this.publish();
    if (this.localReady) this.schedule(30000);
    else if (!this.stopped) {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => void this.start(), 30000);
    }
  }

  private wake = () => {
    if (this.stopped || document.visibilityState === 'hidden') return;
    if (!navigator.onLine) {
      this.status = 'offline';
      this.publish();
      return;
    }
    this.schedule(0);
  };

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.unsubscribe?.();
    this.channel?.close();
    this.channel = undefined;
    window.removeEventListener('online', this.wake);
    window.removeEventListener('offline', this.wake);
    document.removeEventListener('visibilitychange', this.wake);
  }
}
