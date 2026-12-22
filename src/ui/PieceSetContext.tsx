import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { isPieceSetId } from './pieceSets';
import type { PieceSetId } from './pieceSets';

const storageKey = 'chessmahal.piece-set.v1';
const defaultPieceSet: PieceSetId = 'carved-wood';
function readSet(): PieceSetId {
  try {
    const stored = localStorage.getItem(storageKey);
    if (isPieceSetId(stored)) return stored;
  } catch {
    /* Continue in memory when storage is unavailable. */
  }
  return defaultPieceSet;
}
const PieceSetContext = createContext<{
  pieceSet: PieceSetId;
  choosePieceSet: (id: PieceSetId) => void;
}>({ pieceSet: defaultPieceSet, choosePieceSet: () => {} });
export const usePieceSet = () => useContext(PieceSetContext);
export function PieceSetProvider({ children }: { children: ReactNode }) {
  const [pieceSet, setPieceSet] = useState<PieceSetId>(readSet);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) setPieceSet(readSet());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  function choosePieceSet(id: PieceSetId) {
    if (!isPieceSetId(id)) return;
    setPieceSet(id);
    try {
      localStorage.setItem(storageKey, id);
    } catch {
      /* Selection still works for this visit. */
    }
  }
  return (
    <PieceSetContext.Provider value={{ pieceSet, choosePieceSet }}>
      {children}
    </PieceSetContext.Provider>
  );
}
