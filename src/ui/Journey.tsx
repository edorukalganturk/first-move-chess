import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAccount } from './Account';
import { usePieceSet } from './PieceSetContext';
import { migrateVariationAccess, type JourneyState } from '../domain/journey';
import type { Square } from 'chess.js';

export type LeagueRow = { name: string; points: number; self: boolean; rank: number };
type View = { state: JourneyState | null; rows: LeagueRow[]; serverNow: number };
type Controller = View & {
  busy: boolean;
  error: string;
  action: (action: string, body?: Record<string, unknown>) => Promise<boolean>;
  refresh: () => Promise<boolean>;
  message: string;
};
export const JourneyContext = createContext<Controller | null>(null);
export const useJourney = () => useContext(JourneyContext);
export function JourneyProvider({ children }: { children: ReactNode }) {
  const { user, verified } = useAccount(),
    { pieceSet, choosePieceSet } = usePieceSet();
  const [view, setView] = useState<View>({ state: null, rows: [], serverNow: Date.now() });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  const current = useRef(user);
  current.current = verified ? user : null;
  const generation = useRef(0),
    pending = useRef(false);
  const action = useCallback(async (name: string, body: Record<string, unknown> = {}) => {
    const account = current.current;
    if (!account || pending.current) return false;
    const scope = generation.current;
    pending.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    const requestId = crypto.randomUUID();
    try {
      const token = await account.getIdToken();
      const response = await fetch('/api/journey', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: name, requestId, ...body }),
      });
      const data = await response.json();
      if (scope !== generation.current) return false;
      if (!response.ok) throw new Error(data.error || 'SERVICE_UNAVAILABLE');
      setView({ state: data.state, rows: data.rows, serverNow: data.serverNow });
      setMessage(data.message || '');
      try {
        localStorage.setItem(
          'chessmahal.journey-cache.' + account.uid,
          JSON.stringify({ state: data.state, rows: data.rows, serverNow: data.serverNow }),
        );
      } catch {}
      return true;
    } catch (e) {
      if (scope === generation.current)
        setError(e instanceof Error ? e.message : 'SERVICE_UNAVAILABLE');
      return false;
    } finally {
      if (scope === generation.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  }, []);
  const refresh = useCallback(() => action('sync'), [action]);
  useEffect(() => {
    generation.current++;
    pending.current = false;
    setBusy(false);
    setError('');
    setView({ state: null, rows: [], serverNow: Date.now() });
    if (!user || !verified) return;
    try {
      const cache = JSON.parse(
        localStorage.getItem('chessmahal.journey-cache.' + user.uid) || 'null',
      );
      if (cache?.state?.version === 1)
        setView({ ...cache, state: migrateVariationAccess(cache.state) });
    } catch {}
    void action('sync', { currentSet: pieceSet });
    const timer = setInterval(() => {
      if (navigator.onLine) void refresh();
    }, 60000);
    const online = () => void refresh();
    window.addEventListener('online', online);
    return () => {
      generation.current++;
      clearInterval(timer);
      window.removeEventListener('online', online);
    };
  }, [user?.uid, verified, action, refresh]);
  useEffect(() => {
    const s = view.state;
    if (s && s.sets.includes(s.selectedSet) && pieceSet !== s.selectedSet)
      choosePieceSet(s.selectedSet);
  }, [view.state?.selectedSet, view.state?.sets]);
  return (
    <JourneyContext.Provider value={{ ...view, busy, error, action, refresh, message }}>
      {children}
    </JourneyContext.Provider>
  );
}
