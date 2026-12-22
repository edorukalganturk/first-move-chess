// Exact SVG exports from the approved heritage galleries.
export const pieceSets = [
  {
    id: 'carved-wood',
    name: 'Carved Maple & Ebony',
    material: 'Light maple & dark ebony',
    note: 'The carved ChessMahal set.',
    source: '',
  },
  {
    id: 'classic',
    name: 'Classic Staunton',
    material: 'Ivory & forest green',
    note: 'The familiar ChessMahal silhouettes.',
    source: '',
  },
  ...[
    {
      id: 'chaturanga',
      name: 'The Indian Court',
      material: 'Sandalwood & dark rosewood',
      note: 'The early Indian origin is documented; these silhouettes are an imaginative reconstruction, not a surviving sixth-century set.',
      source:
        'https://www.metmuseum.org/-/media/Files/Learn/Family%20Map%20and%20Guides/The%20Art%20of%20Chess.pdf',
    },
    {
      id: 'salerno',
      name: 'The Norman Court',
      material: 'Carved ivory tones & oxblood',
      note: 'Inspired by the so-called Charlemagne chessmen, made near Salerno long after Charlemagne. These are simplified game icons, not replicas.',
      source: 'https://www.loc.gov/item/2021670732/',
    },
    {
      id: 'samarkand',
      name: 'The Sogdian Court',
      material: 'Warm carved bone & walnut tones',
      note: 'The Met discusses early figural pieces found at Afrasiyab. This is a modern playable interpretation; the complete set, role cues and board are newly drawn.',
      source:
        'https://www.metmuseum.org/exhibitions/listings/2011/the-game-of-kings-medieval-ivory-chessmen-from-the-isle-of-lewis/exhibition-blog/game-of-kings/blog/shah-mat',
    },
    {
      id: 'ager',
      name: 'The Crystal Vault',
      material: 'Clear crystal & smoky crystal tones',
      note: 'Inspired by the rock-crystal pieces at Museu de Lleida. These silhouettes add modern role cues to make an abstract historical material readable during play.',
      source: 'https://museudelleida.cat/item-collection/escacs/',
    },
    {
      id: 'turquoise',
      name: 'The Turquoise Court',
      material: 'Turquoise & manganese glaze tones',
      note: 'The Met preserves a nearly complete 12th-century glazed stonepaste set. Original forms are abstract; this study deliberately strengthens familiar modern piece silhouettes.',
      source: 'https://www.metmuseum.org/art/collection/search/452204',
    },
    {
      id: 'kashan',
      name: 'The Painted Sultan',
      material: 'Ivory glaze, cobalt & ink details',
      note: 'Inspired by a late-13th-century seated-man chess piece from Kashan in the Khalili Collections. The other roles, opposing colours and board are modern designs.',
      source:
        'https://khalilicollections.org/collections/islamic-art/khalili-collection-islamic-art-chess-piece-in-the-form-of-a-seated-man-pot1310/',
    },
    {
      id: 'rajasthan',
      name: 'The Jewel Palace',
      material: 'Ivory tones & lacquer red with brass',
      note: 'Maryhill Museum records a late-18th-century Rajasthan figural set. This later palace direction is included as a visual alternative, not as an ancient set or a replica.',
      source:
        'https://www.maryhillmuseum.org/inside/exhibitions/permanent-exhibitions/international-chess-sets',
    },
  ],
] as const;
export type PieceSetId = (typeof pieceSets)[number]['id'];
export const isPieceSetId = (value: unknown): value is PieceSetId =>
  pieceSets.some((set) => set.id === value);
const assets = import.meta.glob('../assets/piece-sets/*/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
export const pieceAsset = (id: PieceSetId, color: string, type: string) =>
  assets[`../assets/piece-sets/${id}/${color}${type}.svg`];
