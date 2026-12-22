export type PalacePieceType = 'n' | 'r' | 'b' | 'p' | 'k';
export type PalaceIconName =
  'learn' | 'puzzles' | 'review' | 'progress' | 'crown' | 'hint' | 'success';

const green = 'var(--palace-ink, #02593f)';
const gold = 'var(--palace-gold, #dca852)';
const cream = '#fffaf0';

function Crown() {
  return (
    <g fill={gold}>
      <path d="m27 20 10 8L48 11l11 17 10-8-7 23H34Z" />
      <circle cx="27" cy="20" r="3.5" />
      <circle cx="48" cy="11" r="3.5" />
      <circle cx="69" cy="20" r="3.5" />
      <rect x="34" y="45" width="28" height="5" rx="2" />
    </g>
  );
}

function PieceGlyph({ type, ink }: { type: PalacePieceType; ink: string }) {
  return (
    <g fill={ink}>
      {type === 'n' && (
        <>
          <path d="M24 73c-8-18-7-36 6-49L45 13l8 8 8-9 2 15 16 18c4 5 2 11-3 14-4 2-8 1-12-3l-9-8c-3 9-1 17 5 25Z" />
          <path fill={gold} d="M25 72h35c4 0 6 2 6 5v3H19v-3c0-3 2-5 6-5Z" />
          <path d="M24 80h36c6 0 10 4 11 10H13c1-6 5-10 11-10Z" />
        </>
      )}
      {type === 'r' && (
        <>
          <path d="M24 13h10v10h9V13h10v10h9V13h10v25l-8 9-3 23 9 12H26l9-12-3-23-8-9Z" />
          <rect fill={gold} x="31" y="41" width="34" height="7" rx="3.5" />
          <path d="M28 80h40c5 0 8 4 8 10H20c0-6 3-10 8-10Z" />
        </>
      )}
      {type === 'b' && (
        <>
          <circle fill={gold} cx="48" cy="11" r="4" />
          <path
            fillRule="evenodd"
            d="M48 18c-8 9-21 20-21 33 0 10 8 15 21 15s21-5 21-15c0-13-13-24-21-33Zm4 12 4 4-16 20-4-4Z"
          />
          <rect fill={gold} x="31" y="64" width="34" height="6" rx="3" />
          <path d="M36 70h24l-1 8 12 12H25l12-12Z" />
        </>
      )}
      {type === 'p' && (
        <>
          <circle cx="48" cy="24" r="14" />
          <path d="M37 38h22c-3 15-1 26 9 38H28c10-12 12-23 9-38Z" />
          <rect fill={gold} x="32" y="39" width="32" height="7" rx="3.5" />
          <path d="M29 77h38c5 0 9 6 9 13H20c0-7 4-13 9-13Z" />
        </>
      )}
      {type === 'k' && (
        <>
          <g transform="translate(15 -2) scale(.68)">
            <Crown />
          </g>
          <path
            fillRule="evenodd"
            d="M48 39C36 22 16 28 16 45c0 16 17 24 20 32h24c3-8 20-16 20-32 0-17-20-23-32-6Zm-9 24C30 54 26 47 30 43c4-4 10-1 11 4Zm18 0-2-16c1-5 7-8 11-4 4 4 0 11-9 20Z"
          />
          <rect fill={gold} x="32" y="75" width="32" height="6" rx="3" />
          <path d="M30 82h36c6 0 10 3 10 8H20c0-5 4-8 10-8Z" />
        </>
      )}
    </g>
  );
}

/** Decorative brand illustrations; deliberately separate from the playable board pieces. */
export function PalacePiece({
  type,
  inverse = false,
  className = '',
}: {
  type: PalacePieceType;
  inverse?: boolean;
  className?: string;
}) {
  return (
    <svg
      className={`palace-piece ${className}`.trim()}
      viewBox="0 0 96 96"
      width="96"
      height="96"
      aria-hidden="true"
      focusable="false"
    >
      <PieceGlyph type={type} ink={inverse ? cream : green} />
    </svg>
  );
}

/** Solid, two-color UI marks sharing the approved chess-palace logo's rounded drawing language. */
export function PalaceIcon({
  name,
  size = 24,
  className = '',
}: {
  name: PalaceIconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={`palace-icon ${className}`.trim()}
      viewBox="0 0 96 96"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      {name === 'learn' && (
        <>
          <path
            fill={green}
            d="M8 20c14-5 27-4 40 3 13-7 26-8 40-3v60c-14-5-27-4-40 3-13-7-26-8-40-3Z"
          />
          <path
            fill={cream}
            d="M16 27c10-2 19-1 29 4v42c-10-4-19-5-29-3Zm64 0c-10-2-19-1-29 4v42c10-4 19-5 29-3Z"
          />
          <path
            d="M48 30v46M15 76c11-2 21-1 33 4 12-5 22-6 33-4"
            fill="none"
            stroke={gold}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <g transform="translate(28 28) scale(.43)">
            <PieceGlyph type="n" ink={green} />
          </g>
        </>
      )}
      {name === 'puzzles' && (
        <>
          <path
            fill={green}
            d="M14 28h22v-7a12 12 0 1 1 24 0v7h22v22h-7a12 12 0 1 0 0 24h7v12H60v-7a12 12 0 1 0-24 0v7H14V64h7a12 12 0 1 0 0-24h-7Z"
          />
          <g transform="translate(20 29) scale(.58)">
            <Crown />
          </g>
        </>
      )}
      {name === 'review' && (
        <>
          <path
            d="M77 31A35 35 0 1 0 82 62"
            fill="none"
            stroke={green}
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path fill={green} d="m65 28 20 7 1-22Z" />
          <g transform="translate(25 22) scale(.49)">
            <PieceGlyph type="p" ink={green} />
          </g>
        </>
      )}
      {name === 'progress' && (
        <>
          <g transform="translate(0 45) scale(.36 .46)">
            <PieceGlyph type="r" ink={green} />
          </g>
          <g transform="translate(29 28) scale(.36 .65)">
            <PieceGlyph type="r" ink={green} />
          </g>
          <g transform="translate(58 10) scale(.36 .85)">
            <PieceGlyph type="r" ink={green} />
          </g>
        </>
      )}
      {name === 'crown' && (
        <g transform="translate(-12 10) scale(1.25)">
          <Crown />
        </g>
      )}
      {name === 'hint' && (
        <>
          <path
            d="M48 8v8M15 25l7 5M81 25l-7 5M8 48h9M88 48h-9"
            stroke={gold}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path fill={green} d="M48 17 27 33h42Z" />
          <path fill={gold} d="M25 38h46L61 77H35Z" />
          <path d="m35 41 7 31M61 41l-7 31" stroke={cream} strokeWidth="4" strokeLinecap="round" />
          <rect fill={green} x="33" y="78" width="30" height="7" rx="3.5" />
          <circle fill={green} cx="48" cy="15" r="4" />
        </>
      )}
      {name === 'success' && (
        <>
          <circle fill={green} cx="48" cy="48" r="38" />
          <path
            d="m29 49 12 12 26-28"
            fill="none"
            stroke={cream}
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}
