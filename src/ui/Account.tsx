import { getApps, initializeApp } from 'firebase/app';
import { postGameApi } from './game-api';
import { isAndroidApp } from './native-platform';
import { connectAuthEmulator, getAuth, onIdTokenChanged, reload, type User } from 'firebase/auth';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

function createAccountClient() {
  const env = import.meta.env;
  const emulator = env.DEV && env.VITE_FIREBASE_AUTH_EMULATOR_URL;
  const config = emulator
    ? {
        apiKey: 'demo-chessmahal',
        authDomain: 'demo-chessmahal.firebaseapp.com',
        projectId: 'demo-chessmahal',
      }
    : {
        apiKey: env.VITE_FIREBASE_API_KEY,
        authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: env.VITE_FIREBASE_PROJECT_ID,
        appId: env.VITE_FIREBASE_APP_ID,
      };
  if (!Object.values(config).every((value) => typeof value === 'string' && value.trim()))
    return null;

  const app =
    getApps().find(({ name }) => name === 'chessmahal-account') ??
    initializeApp(
      { ...config, measurementId: env.VITE_FIREBASE_MEASUREMENT_ID },
      'chessmahal-account',
    );
  const auth = getAuth(app);
  if (emulator && !auth.emulatorConfig)
    connectAuthEmulator(auth, emulator, { disableWarnings: true });
  return auth;
}

export const accountAuth = createAccountClient();
const AccountContext = createContext<{
  user: User | null;
  ready: boolean;
  verified: boolean;
  refreshAccount: () => Promise<void>;
}>({
  user: null,
  ready: false,
  verified: false,
  refreshAccount: async () => {},
});

export function AccountProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!accountAuth);
  const [verified, setVerified] = useState(false);
  async function refreshAccount() {
    if (!accountAuth?.currentUser) return;
    await reload(accountAuth.currentUser);
    const token = await accountAuth.currentUser.getIdTokenResult(true);
    setVerified(token.claims.email_verified === true);
  }

  useEffect(() => {
    if (!accountAuth) return;
    let active = true;
    let previousUid: string | undefined;
    const unsubscribe = onIdTokenChanged(
      accountAuth,
      async (current) => {
        setUser(current);
        if (previousUid !== current?.uid) {
          setVerified(false);
          setReady(false);
        }
        previousUid = current?.uid;
        try {
          const token = await current?.getIdTokenResult();
          if (active && accountAuth.currentUser?.uid === current?.uid)
            setVerified(token?.claims.email_verified === true);
        } catch {
          if (active) setVerified(isAndroidApp && !navigator.onLine && current?.emailVerified === true);
        } finally {
          if (active) setReady(true);
        }
      },
      () => {
        setUser(null);
        setVerified(false);
        setReady(true);
      },
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user || !verified) return;
    // Pending setup never displays a false 'email sent' notice to the player.
    void user
      .getIdToken()
      .then((token) =>
        postGameApi('/api/account/welcome', token, {language:document.documentElement.lang || 'en'}),
      )
      .catch(() => {});
  }, [user?.uid, verified]);

  return (
    <AccountContext.Provider value={{ user, ready, verified, refreshAccount }}>
      {children}
    </AccountContext.Provider>
  );
}

export function useAccount() {
  return useContext(AccountContext);
}
