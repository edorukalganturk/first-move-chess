import { useId } from 'react';
import type { Color, PieceSymbol } from 'chess.js';

const plinth = 'M24 87h48l4 6 7 5v8H13v-8l7-5Z';

const profiles = {
  k: {
    body: 'M29 88c7-8 9-18 7-31l-8-5-7-17c-3-9 5-15 13-11l9 7V20h-7v-7h8V5h8v8h8v7h-7v11l9-7c8-4 16 2 13 11l-7 17-8 5c-2 13 0 23 7 31Z',
    cuts: 'M31 48q17 6 34 0M35 55q13 4 26 0M40 83V71q0-8 8-13 8 5 8 13v12M44 81v-9q0-5 4-8 4 3 4 8v9M33 32l7 7m23-7-7 7',
    rim: 'M25 36q-4-12 8-10M46 7h4m-4 22v9m-8 20q2 18-5 27',
  },
  q: {
    body: 'M25 88c8-10 10-22 9-35l-8-5-9-26 18 12 1-19 12 15 12-15 1 19 18-12-9 26-8 5c-1 13 1 25 9 35Z',
    cuts: 'M28 41q20 7 40 0M29 49q19 6 38 0M36 55q12 4 24 0M35 83q5-10 13-16 8 6 13 16M42 81q2-5 6-8 4 3 6 8M43 41l5-6 5 6',
    rim: 'm21 27 15 11 2-17M36 56q0 18-7 28m33-48 12-9',
  },
  b: {
    body: 'M27 88c7-9 11-18 11-28h-6v-7h6c-8-4-12-10-11-17 1-10 12-21 21-29 5 5 10 9 14 14L47 39l5 4 15-15c5 6 5 12 3 17-2 4-5 6-11 8h5v7h-6c0 10 4 19 11 28Z',
    cuts: 'M32 45q16 10 33 0M35 56h26M41 64q1 13-6 20M55 64q-1 13 6 20M48 69l4 7-4 6-4-6Z',
    rim: 'M31 35q2-10 17-23m2 29 13-15M40 63q0 10-4 18',
  },
  n: {
    body: 'M24 88c1-12 6-24 15-34l-9 3-13-5-2-7 10-14 14-8 4-15 10 11 10 3c11 7 15 19 14 35l-4 31Z',
    cuts: 'M26 33l8 4 9-5M18 47l9 3 9-3M39 55q12-8 14-22M31 85q4-15 17-26M56 24q18 11 16 40m-8-34q8 10 6 23',
    rim: 'M18 45l10-13 13-8 3-11M26 86q3-15 12-26',
  },
  r: {
    body: 'M22 88l6-10 4-24-7-6-4-24h11v10h10V24h12v10h10V24h11l-4 24-7 6 4 24 6 10Z',
    cuts: 'M26 44h44M33 53h30M31 76h34M38 75V64q0-8 10-11 10 3 10 11v11M44 73v-9q0-4 4-6 4 2 4 6v9M28 81h40',
    rim: 'M24 27h5m14 0h8m15 0h6M28 46l7 6-4 23',
  },
  p: {
    body: 'M28 88c8-9 12-17 12-29h-7v-7h5a13 13 0 1 1 20 0h5v7h-7c0 12 4 20 12 29Z',
    cuts: 'M36 56h24M35 84q13-9 26 0M48 68l5 6-5 6-5-6Z',
    rim: 'M37 44a11 11 0 0 1 10-13M42 61q-1 13-9 23',
  },
} satisfies Record<PieceSymbol, { body: string; cuts: string; rim: string }>;

const grain =
  'M20 4Q9 53 27 108M24 0Q21 35 28 48T31 108M33-3Q19 25 34 58T35 110M44-4Q31 29 41 56T40 109M48-5Q42 18 48 51T45 110M53-5Q61 21 52 48T54 109M61-4Q72 21 59 53T60 110M70-3Q83 26 69 59T71 111M78 0Q69 25 78 56T77 111';

export function CarvedPiece({ type, color }: { type: PieceSymbol; color: Color }) {
  const id = useId();
  const shape = profiles[type];
  const maple = color === 'w';
  const edge = maple ? '#4b2a15' : '#190e0a';
  const groove = maple ? '#87512c' : '#140d0a';
  const shine = maple ? '#fff6df' : '#d7b98d';
  return (
    <svg
      className="chess-piece carved-piece"
      data-piece-set="carved-wood"
      data-carved-piece={`${color}${type}`}
      viewBox="0 0 96 112"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={`${id}-wood`} x1="0" x2="1" y1="0" y2="0.65">
          <stop stopColor={maple ? '#fff7de' : '#81654e'} />
          <stop offset=".28" stopColor={maple ? '#fae3b6' : '#534034'} />
          <stop offset=".64" stopColor={maple ? '#e0b77e' : '#2b201b'} />
          <stop offset="1" stopColor={maple ? '#a97544' : '#170e0b'} />
        </linearGradient>
        <linearGradient id={`${id}-base`} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor={maple ? '#ffe2ae' : '#756052'} />
          <stop offset=".52" stopColor={maple ? '#d4a46b' : '#49372e'} />
          <stop offset="1" stopColor={maple ? '#b27d48' : '#291d19'} />
        </linearGradient>
        <clipPath id={`${id}-shape`}>
          <path d={shape.body} />
          <path d={plinth} />
        </clipPath>
      </defs>
      <g strokeLinejoin="round" strokeLinecap="round">
        {!maple && (
          <path d={`${shape.body} ${plinth}`} fill="none" stroke="#aa825c" strokeWidth="4.6" />
        )}
        <path
          d={shape.body}
          fill={`url(#${id}-wood)`}
          stroke={edge}
          strokeWidth={maple ? 3.4 : 2.7}
        />
        <path d={plinth} fill={`url(#${id}-base)`} stroke={edge} strokeWidth={maple ? 3.4 : 2.7} />
        <g clipPath={`url(#${id}-shape)`} fill="none" strokeWidth="1.35">
          <path d={grain} stroke={shine} opacity={maple ? '.29' : '.22'} />
          <path d={grain} stroke={groove} opacity=".23" transform="translate(2 0)" />
        </g>
        <g fill="none" strokeWidth="1.8">
          <path d={shape.rim} stroke={shine} opacity=".84" />
          <path d={shape.cuts} stroke={shine} opacity=".56" transform="translate(0 1.4)" />
          <path d={shape.cuts} stroke={groove} />
          <path d="M25 91h46M18 99h60" stroke={shine} opacity=".74" />
          <path d="M23 94h50M16 102h64" stroke={groove} />
        </g>
        {type === 'n' && (
          <circle cx="38" cy="31" r="2.4" fill={groove} stroke={shine} strokeWidth=".9" />
        )}
      </g>
    </svg>
  );
}
