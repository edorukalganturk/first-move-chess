import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react';
import { createInitialProgress, type ProgressState } from '../domain/progress';
import { loadProgress } from '../domain/storage';
import { useAccount } from './Account';
import { AccountProgressSync, type ProgressView } from './account-progress-sync';

export function useAccountProgress(enabled: boolean) {
  const { user, ready, verified } = useAccount();
  const uid = verified ? (user?.uid ?? '') : '';
  const controller = useRef<AccountProgressSync | null>(null);
  const [view, setView] = useState<ProgressView & { uid: string }>(() => ({
    uid: '',
    progress: enabled ? createInitialProgress() : loadProgress(),
    status: enabled ? 'loading' : 'saved',
    ready: !enabled,
  }));
  const blank = useRef(createInitialProgress());

  useEffect(() => {
    if (!enabled || !user || !verified) return;
    const sync = new AccountProgressSync(user, (next) => setView({ ...next, uid: user.uid }));
    controller.current = sync;
    void sync.start();
    return () => {
      sync.stop();
      if (controller.current === sync) controller.current = null;
    };
  }, [enabled, uid, verified]);

  const updateProgress = useCallback(
    (action: SetStateAction<ProgressState>) => {
      if (enabled) controller.current?.update(action);
      else
        setView((previous) => ({
          ...previous,
          progress: typeof action === 'function' ? action(previous.progress) : action,
        }));
    },
    [enabled],
  );

  const current =
    enabled && view.uid !== uid
      ? { progress: blank.current, status: 'loading' as const, ready: ready && !uid }
      : view;
  return {
    progress: current.progress,
    updateProgress,
    syncStatus: current.status,
    progressReady: current.ready,
  };
}
