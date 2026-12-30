import { ArrowRight } from 'lucide-react';
import { useEffect } from 'react';
import { playLidSound } from '../ui/lidSounds';
import { Brand } from './Brand';
import { LanguagePicker, useLanguage } from '../ui/Language';
import { useAccount } from '../ui/Account';
import AccountPanel from './AccountPanel';
import { isAndroidApp } from '../ui/native-platform';

export type WelcomeGatePhase = 'closed' | 'opening' | 'closing';

export function WelcomeGate({
  phase,
  onStart,
  onFinished,
  progressReady = true,
  progressError = false,
}: {
  phase: WelcomeGatePhase;
  onStart: () => void;
  onFinished: () => void;
  progressReady?: boolean;
  progressError?: boolean;
}) {
  const { t } = useLanguage();
  const { user, ready, verified } = useAccount();
  useEffect(() => {
    if (phase === 'closed') return;
    // Finish even if the browser cancels the animation when motion preferences change.
    const timer = window.setTimeout(onFinished, 1400);
    return () => window.clearTimeout(timer);
  }, [phase, onFinished]);

  return (
    <div className="welcome-gate" onClick={phase === 'closed' ? onStart : undefined}>
      <div
        className="welcome-gate__leaf welcome-gate__leaf--left"
        aria-hidden="true"
        onAnimationEnd={(event) => {
          if (phase === 'closed' || event.animationName !== 'swing-welcome-gate') return;
          if (phase === 'closing') playLidSound('landing');
          onFinished();
        }}
      >
        <div className="welcome-gate__engraving">
          <Brand relief />
        </div>
      </div>
      <div className="welcome-gate__leaf welcome-gate__leaf--right" aria-hidden="true">
        <div className="welcome-gate__engraving">
          <Brand relief />
        </div>
      </div>
      <section
        className="welcome-gate__content"
        aria-labelledby="welcome-title"
        inert={phase !== 'closed'}
      >
        <h1 id="welcome-title">{t('Enter ChessMahal.')}</h1>
        <p>{t('Discover a new opening, practice its key positions, and build your repertoire.')}</p>
        {user && verified && ready && !progressReady ? (
          <p role={progressError ? 'alert' : 'status'}>
            {t(
              progressError
                ? 'Your saved progress could not be loaded. Retrying…'
                : 'Loading your progress…',
            )}
          </p>
        ) : ((user && verified) || (isAndroidApp && !user)) && ready ? (
          <>
            <button className="welcome-gate__start" type="button" disabled={phase !== 'closed'}>
              {t('Open the gate')} <ArrowRight size={18} aria-hidden="true" />
            </button>
            {isAndroidApp && !user && <div className="welcome-gate__account" onClick={event => event.stopPropagation()}>
              <p>{t('Lessons are ready offline. Sign in to sync your progress across devices.')}</p><AccountPanel/>
            </div>}
          </>
        ) : (
          <div className="welcome-gate__account" onClick={(event) => event.stopPropagation()}>
            <AccountPanel />
          </div>
        )}
        <LanguagePicker />
      </section>
    </div>
  );
}
