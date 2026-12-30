import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import { ArrowUpRight, BookOpen, Check, Lightbulb, RotateCcw, Target, Trophy } from 'lucide-react';
import { useLanguage } from '../ui/Language';
import { ChessPiece } from './ChessPiece';
import { openings } from '../domain/openings';
import type { Opening } from '../domain/types';
import garden from '../assets/courtyard/taj-garden.webp';
import gardenNight from '../assets/courtyard/taj-garden-night.webp';

export function TajBackdrop({ sceneKey, theme }: { sceneKey: string; theme: 'light' | 'dark' }) {
  const background = theme === 'dark' ? gardenNight : garden;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const image = new Image();
    const align = () => {
      if (!ref.current || !image.naturalWidth) return;
      const uiScale =
        Number(getComputedStyle(document.documentElement).getPropertyValue('--ui-scale')) || 1;
      const board = document
        .querySelector('.training-board-panel > .board-wrap')
        ?.getBoundingClientRect();
      const axis = (board ? board.left + board.width / 2 : innerWidth / 2) / uiScale;
      const scale =
        Math.max(innerWidth / image.naturalWidth, innerHeight / image.naturalHeight) / uiScale;
      const width = image.naturalWidth * scale,
        height = image.naturalHeight * scale;
      ref.current.style.setProperty('--taj-scene-size', `${width}px ${height}px`);
      ref.current.style.setProperty('--taj-scene-position', `${axis - width * (851 / 1672)}px 0px`);
      ref.current.dataset.axis = String(axis);
      const navigation = document.querySelector<HTMLElement>('.court-navigation');
      if (navigation)
        navigation.style.setProperty(
          '--court-nav-axis',
          `${axis - navigation.getBoundingClientRect().left / uiScale}px`,
        );
      const training = document.querySelector<HTMLElement>(
        '.training-page:not(.mixed-training-page)',
      );
      if (training && matchMedia('(min-width: 901px) and (orientation: landscape)').matches) {
        const gameGrid = training.querySelector('.training-grid');
        // The aligned courtyard uses display: contents, which gives the grid no box to measure.
        if (gameGrid?.getClientRects().length) {
          const stages = training.querySelector('.training-stages')?.getBoundingClientRect();
          const game = gameGrid.getBoundingClientRect();
          if (stages)
            training.style.setProperty('--court-stage-space', `${stages.height / uiScale + 18}px`);
          training.style.setProperty(
            '--court-side-lift',
            `${Math.max(0, (game.top - training.getBoundingClientRect().top) / uiScale - parseFloat(getComputedStyle(training).paddingTop))}px`,
          );
        }
        const shelf = training.querySelector('.court-piece-shelf')?.getBoundingClientRect();
        const lesson = training
          .querySelector('.lesson-panel.learn-layout')
          ?.getBoundingClientRect();
        if (shelf && lesson)
          training.style.setProperty(
            '--court-lesson-height',
            `${Math.max(360, (shelf.bottom - lesson.top) / uiScale)}px`,
          );
      }
    };
    image.addEventListener('load', align);
    image.src = background;
    const observer = new ResizeObserver(align);
    observer.observe(document.querySelector('.main-content') || document.body);
    window.addEventListener('resize', align);
    align();
    return () => {
      observer.disconnect();
      image.removeEventListener('load', align);
      window.removeEventListener('resize', align);
    };
  }, [background, sceneKey]);
  return (
    <div
      ref={ref}
      className="taj-backdrop"
      aria-hidden="true"
      style={{ backgroundImage: `url(${background})` }}
    />
  );
}

export function TajAtlas({
  opening,
  onOpening,
  onBrowse,
  children,
}: {
  opening: Opening;
  onOpening: (opening: Opening) => void;
  onBrowse?: () => void;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <aside className="court-atlas-column">
      <section className="court-atlas court-book" aria-labelledby="court-atlas-title">
        <span className="court-chapter">{t('The opening atlas')}</span>
        <h2 id="court-atlas-title">{t('Your journey')}</h2>
        <div className="court-flourish" aria-hidden="true">
          ✦ ─── ✦ ─── ✦
        </div>
        <nav className="court-atlas-options" aria-label={t('Opening atlas')}>
          {openings
            .filter((o) => o.available)
            .map((o) => (
              <button key={o.id} aria-pressed={o.id === opening.id} onClick={() => onOpening(o)}>
                <span>{t(o.name)}</span>
                <ArrowUpRight size={12} aria-hidden="true" />
              </button>
            ))}
        </nav>
        <p className="court-atlas-note">
          <BookOpen size={25} aria-hidden="true" />
          {t('Every great game begins with an idea.')}
        </p>
        {onBrowse && (
          <button className="court-atlas-browse" onClick={onBrowse}>
            {t('All openings')} <ArrowUpRight size={13} aria-hidden="true" />
          </button>
        )}
      </section>
      {children}
    </aside>
  );
}

export function TajPieceShelf({ onClick }: { onClick: () => void }) {
  const { t } = useLanguage();
  return (
    <button className="court-piece-shelf" onClick={onClick} aria-label={t('Choose chess pieces')}>
      <span>{t('The Piece Cabinet')}</span>
      <span className="court-shelf-pieces" aria-hidden="true">
        {(['p', 'n', 'b', 'r', 'q', 'k'] as const).map((type) => (
          <ChessPiece key={type} type={type} color="w" />
        ))}
      </span>
      <small>{t('Change your pieces')} ↗</small>
    </button>
  );
}

export function HintLantern({
  onClick,
  lit,
  disabled = false,
}: {
  onClick: () => void;
  lit: boolean;
  disabled?: boolean;
}) {
  const { t } = useLanguage();
  const id = useId().replace(/:/g, '');
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setSlot(document.querySelector<HTMLElement>('.court-header-hint-slot, .court-board-hint-slot'));
  }, []);
  const lantern = (
    <div className="court-hint-row">
      <button
        type="button"
        className={`court-lantern${lit ? ' lit' : ''}`}
        aria-label={t('Light the hint lantern')}
        aria-pressed={lit}
        onClick={onClick}
        disabled={disabled}
      >
        <svg viewBox="0 0 100 140" aria-hidden="true">
          <defs>
            <linearGradient id={`${id}-brass`} x2="1" y2="1">
              <stop stopColor="#ffe3a0" />
              <stop offset=".45" stopColor="#b17b2c" />
              <stop offset=".7" stopColor="#f3ce75" />
              <stop offset="1" stopColor="#805320" />
            </linearGradient>
            <radialGradient id={`${id}-fire`}>
              <stop stopColor="#fffbd7" />
              <stop offset=".5" stopColor="#ffd974" />
              <stop offset="1" stopColor="#df8e24" />
            </radialGradient>
          </defs>
          <g stroke={`url(#${id}-brass)`} strokeWidth="4">
            <path d="M50 5c-13 0-13 18 0 18s13-18 0-18M50 23v9" fill="none" />
            <path d="M18 53 50 29 82 53 73 61H27Z" fill={`url(#${id}-brass)`} />
            <path
              className="court-lantern-glass"
              d="M27 60H73L78 112Q50 128 22 112Z"
              fill={`url(#${id}-fire)`}
            />
            <path
              d="M27 59 22 113M73 59 78 113M50 60v58M22 113Q50 130 78 113L75 125H25Z"
              fill={`url(#${id}-brass)`}
            />
            <path
              d="m33 76 17-14 17 14-17 14Zm0 24 17-13 17 13-17 14Z"
              fill="none"
              strokeWidth="2"
            />
          </g>
        </svg>
        <span>{t('Hint')}</span>
      </button>
      <p>{t(lit ? 'A little light for your next idea.' : 'A little light when you need it.')}</p>
    </div>
  );
  return slot ? createPortal(lantern, slot) : lantern;
}

export function StageCrest({ index }: { index: number }) {
  const Icon = [BookOpen, Lightbulb, RotateCcw, Target, Trophy][index];
  return <Icon className="court-stage-crest" size={23} aria-hidden="true" />;
}

export function CourtSeal() {
  return (
    <div className="court-seal" aria-hidden="true">
      <Trophy size={34} />
      <Check size={18} />
    </div>
  );
}

export function CourtPageTurn({ page }: { page: string }) {
  return <div key={page} className="court-page-turn" aria-hidden="true" />;
}
