import { initializeAnalytics, isSupported, logEvent, type Analytics } from 'firebase/analytics';
import { accountAuth } from './Account';

export type AnalyticsSection = 'welcome' | 'hall' | 'learn' | 'puzzles' | 'review' | 'progress';
export interface AnalyticsScreen {
  section: AnalyticsSection;
  stage?: 'learn' | 'understand' | 'recall' | 'puzzle' | 'review' | 'mixed' | 'daily';
  variationId?: string;
}

const titles: Record<AnalyticsSection, string> = {
  welcome: 'Welcome', hall: 'Opening hall', learn: 'Learn',
  puzzles: 'Puzzles', review: 'Review', progress: 'My progress',
};

// Keep navigation counting independent of React renders, language changes and sync updates.
export function createScreenTracker(send: (params: Record<string, string>) => void) {
  let previous = '';
  return (screen: AnalyticsScreen) => {
    const key = JSON.stringify([screen.section, screen.stage, screen.variationId]);
    if (key === previous) return;
    previous = key;
    send({
      page_title: `ChessMahal | ${titles[screen.section]}`,
      page_location: `https://chessmahal.edorukalganturk.chatgpt.site/${screen.section}`,
      screen_name: screen.section,
      ...(screen.stage ? { training_stage: screen.stage } : {}),
      ...(screen.variationId ? { variation_id: screen.variationId } : {}),
    });
  };
}

let client: Promise<Analytics | null> | undefined;
function analyticsClient() {
  if (client) return client;
  client = (async () => {
    // Local demos and emulator sessions must never affect production reports.
    if (!import.meta.env.PROD || !accountAuth ||
      location.hostname !== 'chessmahal.edorukalganturk.chatgpt.site') return null;
    try {
      if (!(await isSupported())) return null;
      const analytics = initializeAnalytics(accountAuth.app, { config: {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      } });
      document.documentElement.dataset.analyticsState = 'ready';
      return analytics;
    } catch {
      // A blocked analytics request must never interrupt a lesson or account sync.
      document.documentElement.dataset.analyticsState = 'unavailable';
      return null;
    }
  })();
  return client;
}

export const trackScreen = createScreenTracker((params) => {
  void analyticsClient().then((analytics) => {
    if (!analytics) return;
    logEvent(analytics, 'page_view', params);
    document.documentElement.dataset.analyticsScreen = params.screen_name;
  }).catch(() => { /* Measurement is optional when offline or blocked. */ });
});
