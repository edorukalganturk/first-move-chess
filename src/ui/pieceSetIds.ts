// Shared identifiers only: the Worker must not import Vite's asset glob.
export const pieceSets = [
  'carved-wood',
  'classic',
  'chaturanga',
  'salerno',
  'samarkand',
  'ager',
  'turquoise',
  'kashan',
  'rajasthan',
].map((id) => ({ id }));
export const isPieceSetId = (id: unknown): id is import('./pieceSets').PieceSetId =>
  pieceSets.some((set) => set.id === id);
