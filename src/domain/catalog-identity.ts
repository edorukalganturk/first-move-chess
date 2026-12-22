// Keep legacy routes and saved IDs while sharing only identical complete lines.
export const sharedLineAliases: Record<string, string> = {
  'four-knights-scotch': 'scotch-four-knights',
};

export function progressId(id: string): string {
  return Object.hasOwn(sharedLineAliases, id) ? sharedLineAliases[id] : id;
}

export const extendedLessons: Record<string, { revision: number; previousPlies: number }> = {
  'alekhine-karpov': { revision: 2, previousPlies: 16 },
  'alekhine-voronezh': { revision: 2, previousPlies: 16 },
  'alekhine-korchnoi': { revision: 2, previousPlies: 16 },
};

export function lessonRevision(id: string): number {
  return extendedLessons[id]?.revision ?? 1;
}
