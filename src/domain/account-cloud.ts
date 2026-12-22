import { doc, runTransaction, serverTimestamp, type Firestore } from 'firebase/firestore';
import {
  decodeAccountProgress,
  emptyAccountRecord,
  mergeProgress,
  type ProgressChange,
} from './cloud-progress';

export function commitAccountChanges(db: Firestore, uid: string, changes: ProgressChange[]) {
  const reference = doc(db, 'players', uid);
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(reference);
    const current = snapshot.exists()
      ? decodeAccountProgress(snapshot.data())
      : emptyAccountRecord().remote;
    const pending = changes.filter(
      (change) => (current.writers[change.writer] ?? 0) < change.sequence,
    );
    if (!pending.length) return current;
    let progress = current.progress;
    const writers = { ...current.writers };
    for (const change of pending) {
      progress = mergeProgress(change, progress);
      writers[change.writer] = Math.max(writers[change.writer] ?? 0, change.sequence);
    }
    const next = { revision: current.revision + 1, progress, writers };
    transaction.set(reference, {
      schemaVersion: 1,
      revision: next.revision,
      progressJson: JSON.stringify(progress),
      writers,
      updatedAt: serverTimestamp(),
    });
    return next;
  });
}
