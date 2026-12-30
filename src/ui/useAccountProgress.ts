import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react';
import { createInitialProgress, type ProgressState } from '../domain/progress';
import { loadProgress, saveProgress } from '../domain/storage';
import { useAccount } from './Account';
import { AccountProgressSync, type ProgressView } from './account-progress-sync';
import { isAndroidApp } from './native-platform';

export function useAccountProgress(enabled: boolean) {
  const { user, ready, verified } = useAccount();
  const uid = verified ? user?.uid ?? '' : '';
  const localPlayer = isAndroidApp && !user;
  const [localProgress, setLocalProgress] = useState(loadProgress);
  useEffect(() => {
    if (localPlayer) saveProgress(localProgress);
  }, [localPlayer, localProgress]);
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
      if (localPlayer) setLocalProgress(action);
      else if (enabled) controller.current?.update(action);
      else
        setView((previous) => ({
          ...previous,
          progress: typeof action === 'function' ? action(previous.progress) : action,
        }));
    },
    [enabled, localPlayer],
  );

  const current =
    enabled && view.uid !== uid
      ? { progress: blank.current, status: 'loading' as const, ready: ready && !uid }
      : view;
  return {
    progress: localPlayer ? localProgress : current.progress,
    updateProgress,
    syncStatus: localPlayer ? 'offline' as const : current.status,
    progressReady: localPlayer ? ready : current.ready,
  };
}
