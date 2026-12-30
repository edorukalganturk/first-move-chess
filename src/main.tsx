import './ui/android-compat';
import React from 'react';
import { isAndroidApp } from './ui/native-platform';
import ReactDOM from 'react-dom/client';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/dm-serif-display/400.css';
import App from './App';
import { JourneyProvider } from './ui/Journey';
import { PieceSetProvider } from './ui/PieceSetContext';
import { LanguageProvider } from './ui/Language';
import { AccountProvider } from './ui/Account';
import './ui/wood-courtyard.css';
import './styles.css';
import './ui/palace.css';
import './ui/taj-courtyard.css';
import './ui/court-shell.css';
import './ui/welcome.css';
import './ui/android-app.css';

// Phone-only layout rules in android-app.css apply only inside the packaged Android app.
if (isAndroidApp) document.documentElement.classList.add('android-app');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <PieceSetProvider>
      <LanguageProvider>
        <AccountProvider>
          <JourneyProvider>
            <App showWelcome woodCourtyard />
          </JourneyProvider>
        </AccountProvider>
      </LanguageProvider>
    </PieceSetProvider>
  </React.StrictMode>,
);
if (isAndroidApp) {
  document.documentElement.dataset.offlineState = 'bundled';
} else if (import.meta.env.PROD) {
  document.documentElement.dataset.offlineState =
    'serviceWorker' in navigator ? 'loading' : 'unsupported';
  if ('serviceWorker' in navigator) {
    const prepareOffline = () =>
      navigator.serviceWorker
        .register('/sw.js')
        .then(() => {
          navigator.serviceWorker.ready.then(() => {
            document.documentElement.dataset.offlineState = 'ready';
          });
        })
        .catch((error) => {
          document.documentElement.dataset.offlineState = 'error';
          console.warn('Offline cache registration failed', error);
        });
    if (document.readyState === 'complete') prepareOffline();
    else window.addEventListener('load', prepareOffline, { once: true });
  }
}
