import { FirebaseError } from 'firebase/app';
import { GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut, sendEmailVerification } from 'firebase/auth';
import { BadgeCheck } from 'lucide-react';
import { useJourneyCopy } from '../ui/journey-copy';
import { useState } from 'react';
import googleIcon from '../assets/google-signin-icon.png';
import { useLanguage } from '../ui/Language';
import { accountAuth as auth, useAccount } from '../ui/Account';
import type { SyncStatus } from '../ui/account-progress-sync';
import { clearNativeSignIn, isAndroidApp, NativeAccountError, requestNativeGoogleSignIn } from '../ui/native-platform';
import './account-panel.css';

export default function AccountPanel({ syncStatus }: { syncStatus?: SyncStatus }) {
  const { t, language } = useLanguage();
  const j = useJourneyCopy();
  const { user, ready, verified, refreshAccount } = useAccount();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);

  async function changeSignIn() {
    if (!auth || busy) return;
    setBusy(true);
    setError('');
    try {
      if (user) {
        await signOut(auth);
        if (isAndroidApp) void clearNativeSignIn().catch(() => {});
      } else if (isAndroidApp) {
        if (!navigator.onLine) throw new NativeAccountError('native/offline');
        const token = await requestNativeGoogleSignIn();
        await signInWithCredential(auth, GoogleAuthProvider.credential(token));
      } else {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        await signInWithPopup(auth, provider);
      }
    } catch (failure) {
      const code = failure instanceof FirebaseError || failure instanceof NativeAccountError ? failure.code : '';
      if (code === 'native/offline') setError('Connect to the internet to sign in. Your lessons work offline.');
      else if (code === 'native/no-account') setError('Add a Google account to this phone in Settings → Accounts, then try again.');
      else if (code === 'native/configuration') setError('Google sign-in needs the Android app registration in Firebase.');
      else if (code === 'native/update-webview') setError('Update Android System WebView to use Google sign-in.');
      else if (code === 'native/cancelled') {}
      else if (code === 'auth/popup-blocked') setError('Allow pop-ups to sign in with Google.');
      else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setError(
          user ? 'Could not sign out. Please try again.' : 'Could not sign in. Please try again.',
        );
      }
    } finally {
      setBusy(false);
    }
  }

  if (!auth) return <p>{t('Google sign-in is not configured yet.')}</p>;
  if (!ready) return <p role="status">{t('Loading account…')}</p>;

  return (
    <div className="account-panel">
      {auth.emulatorConfig && (
        <p className="account-panel__demo">{t('Local demo with test accounts.')}</p>
      )}
      {user ? (
        <div>
          <strong>{user.displayName ?? t('ChessMahal account')}</strong>
          {user.email && <p>{user.email}</p>}
        </div>
      ) : (
        <p>{t('Your ChessMahal account is created the first time you sign in.')}</p>
      )}
      {user &&
        (verified ? (
          <div className="account-panel__verified" role="status">
            <BadgeCheck size={20} aria-hidden="true" />
            <span>
              {j('Verified ChessMahal account')}
              <small>{j('Email verified by Google.')}</small>
            </span>
          </div>
        ) : (
          <div className="account-panel__verification">
            <p>{j('Verify your email before opening the gate.')}</p>
            <button
              className="button"
              disabled={busy || verificationSent}
              onClick={async () => {
                if (!auth) return;
                setBusy(true);
                setError('');
                try {
                  auth.languageCode = language;
                  await sendEmailVerification(user, {
                    url: location.origin,
                    handleCodeInApp: false,
                  });
                  setVerificationSent(true);
                } catch {
                  setError('Could not send the verification email. Please try again later.');
                } finally {
                  setBusy(false);
                }
              }}
            >
              {j('Send verification email')}
            </button>
            {verificationSent && (
              <p role="status">{j('Check your inbox and spam folder, then confirm below.')}</p>
            )}
            <button
              className="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError('');
                try {
                  await refreshAccount();
                } catch {
                  setError('Could not verify your account. Please try again.');
                } finally {
                  setBusy(false);
                }
              }}
            >
              {j('I have verified my email')}
            </button>
          </div>
        ))}
      {user && verified && syncStatus && (
        <p role="status">
          {t(
            {
              loading: 'Loading your progress…',
              saved: 'Progress saved to your account.',
              saving: 'Saving your progress…',
              offline: 'Offline. Your progress will sync when you reconnect.',
              error: 'Account sync is unavailable. Your changes are waiting to sync.',
            }[syncStatus],
          )}
        </p>
      )}
      <button
        type="button"
        className={user ? 'button secondary' : 'google-sign-in'}
        onClick={changeSignIn}
        disabled={busy}
      >
        {!user && (
          <span className="google-sign-in__icon" aria-hidden="true">
            <img src={googleIcon} alt="" />
          </span>
        )}
        {t(user ? 'Sign out' : 'Sign in with Google')}
      </button>
      {error && <p role="alert">{j(error)}</p>}
    </div>
  );
}
