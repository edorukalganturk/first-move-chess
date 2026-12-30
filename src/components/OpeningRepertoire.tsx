import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, LockKeyhole } from 'lucide-react';
import { createPosition } from '../domain/chess';
import { translatedLesson } from '../domain/lesson-copy';
import { openings } from '../domain/openings';
import { getVariationProgress, type ProgressState } from '../domain/progress';
import type { Opening } from '../domain/types';
import { useLanguage } from '../ui/Language';
import { ChessBoard } from './ChessBoard';
import { ChessPiece } from './ChessPiece';
import { SharedLineNote } from './OpeningConnections';
import './opening-repertoire.css';
import { useJourney } from '../ui/Journey';
import { canAccessVariation, RULES } from '../domain/journey';
import { useJourneyCopy } from '../ui/journey-copy';
import { useBackLayer } from '../ui/android-back';
import { isAndroidApp } from '../ui/native-platform';

const motifs = ['n', 'r', 'b', 'p', 'k'] as const;

function wrap(index: number, count: number) {
  return (index + count) % count;
}

export function OpeningRepertoire({
  recent,
  progress,
  onVariation,
  returnTo,
}: {
  recent?: Opening;
  progress: ProgressState;
  onVariation: (id: string) => void;
  /** Open on this variation's ring instead of the opening cards. */
  returnTo?: string;
}) {
  const { language, t } = useLanguage();
  const journey = useJourney(),
    j = useJourneyCopy();
  const returnOpening = returnTo
    ? openings.find(
        (opening) => opening.available && opening.variations.some(({ id }) => id === returnTo),
      )
    : undefined;
  const start = returnOpening ?? recent;
  const [side, setSide] = useState<Opening['side']>(start?.side ?? 'White');
  const catalog = openings.filter((opening) => opening.available && opening.side === side);
  const [openingIndex, setOpeningIndex] = useState(() =>
    Math.max(
      0,
      catalog.findIndex(({ id }) => id === start?.id),
    ),
  );
  const [variationIndex, setVariationIndex] = useState(() =>
    Math.max(0, returnOpening?.variations.findIndex(({ id }) => id === returnTo) ?? 0),
  );
  const [showVariations, setShowVariations] = useState(Boolean(returnOpening));
  const opening = catalog[openingIndex];
  const variation = opening.variations[variationIndex];
  const unlocked = canAccessVariation(journey?.state, variation.id);
  const heading = useRef<HTMLHeadingElement>(null);
  const openCard = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const gesture = useRef<{ id: number; x: number; y: number } | null>(null);
  const swiped = useRef(false);

  useBackLayer('hall', showVariations, () => {
    restoreFocus.current = true;
    setShowVariations(false);
    return true;
  });

  useEffect(() => {
    if (showVariations) heading.current?.focus({ preventScroll: true });
    else if (restoreFocus.current) {
      openCard.current?.focus({ preventScroll: true });
      restoreFocus.current = false;
    }
  }, [showVariations]);

  function step(direction: number) {
    if (showVariations) {
      setVariationIndex((index) => wrap(index + direction, opening.variations.length));
    } else {
      setOpeningIndex((index) => wrap(index + direction, catalog.length));
      setVariationIndex(0);
    }
  }

  function showOpening(index: number) {
    setOpeningIndex(index);
    setVariationIndex(0);
    setShowVariations(true);
  }

  const preview = useMemo(() => {
    const position = createPosition(variation.moves, variation.moves.length);
    const move = position.history({ verbose: true }).at(-1);
    return {
      fen: position.fen(),
      lastMove: move ? { from: move.from, to: move.to } : null,
    };
  }, [variation]);

  const position = showVariations ? variationIndex + 1 : openingIndex + 1;
  const total = showVariations ? opening.variations.length : catalog.length;

  return (
    <div
      className="repertoire-carousel"
      data-view={showVariations ? 'variations' : 'openings'}
      role="group"
      aria-label={t(showVariations ? 'Choose a variation' : 'Choose an opening')}
      onKeyDown={(event) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          step(event.key === 'ArrowLeft' ? -1 : 1);
          if (
            !showVariations &&
            event.target instanceof HTMLElement &&
            event.target.closest('.repertoire-card')
          ) {
            event.currentTarget.querySelector<HTMLButtonElement>('.repertoire-next')?.focus();
          }
        }
      }}
    >
      <div
        className="repertoire-stage"
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          swiped.current = false;
          gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }}
        onPointerCancel={() => {
          gesture.current = null;
        }}
        onPointerUp={(event) => {
          const start = gesture.current;
          gesture.current = null;
          if (!start || start.id !== event.pointerId) return;
          const x = event.clientX - start.x;
          const y = event.clientY - start.y;
          if (Math.abs(x) < 32 || Math.abs(x) < Math.abs(y) * 1.3) return;
          swiped.current = true;
          step(x < 0 ? 1 : -1);
        }}
        onClickCapture={(event) => {
          if (!swiped.current || event.detail === 0) return;
          swiped.current = false;
          event.stopPropagation();
        }}
      >
        <div className="repertoire-wheel" inert={!showVariations}>
          {opening.variations.map((entry, index) => {
            const angle = ((index - variationIndex) / opening.variations.length) * Math.PI * 2;
            return (
              <button
                type="button"
                key={entry.id}
                className="repertoire-wheel__position"
                aria-current={index === variationIndex ? 'true' : undefined}
                aria-label={t(entry.name)}
                title={
                  t(entry.name) +
                  (canAccessVariation(journey?.state, entry.id)
                    ? ''
                    : ' · ' + j('Unlock · {cost} seals', { cost: RULES.variationCost }))
                }
                data-locked={!canAccessVariation(journey?.state, entry.id)}
                style={
                  { '--wheel-x': Math.sin(angle), '--wheel-y': -Math.cos(angle) } as CSSProperties
                }
                onClick={() => setVariationIndex(index)}
              >
                {index + 1}
                {!canAccessVariation(journey?.state, entry.id) && (
                  <LockKeyhole className="variation-lock" size={12} aria-hidden="true" />
                )}
              </button>
            );
          })}
          {isAndroidApp && unlocked && (
            // Android: tapping the preview board in the middle of the ring opens the lesson.
            // Locked variations are left out so a stray tap never spends seals.
            <button
              type="button"
              className="repertoire-wheel__open"
              aria-label={t('Open lesson')}
              onClick={() => onVariation(variation.id)}
            />
          )}
        </div>
        <div className="repertoire-deck" inert={showVariations}>
          {catalog.map((entry, index) => {
            const half = Math.floor(catalog.length / 2);
            const offset = wrap(index - openingIndex + half, catalog.length) - half;
            const visible = Math.abs(offset) <= 1;
            const art = motifs[openings.indexOf(entry) % motifs.length];
            return (
              <div
                key={entry.id}
                className="repertoire-tile"
                data-offset={Math.max(-2, Math.min(2, offset))}
                inert={!visible}
              >
                <button
                  type="button"
                  ref={offset === 0 ? openCard : undefined}
                  className="repertoire-card"
                  aria-current={offset === 0 ? 'true' : undefined}
                  onClick={() => showOpening(index)}
                >
                  <span className="repertoire-card__art">
                    <ChessPiece type={art} color={side === 'White' ? 'w' : 'b'} />
                  </span>
                  <strong>{t(entry.name)}</strong>
                </button>
                {offset === 0 && (
                  <div className="repertoire-wheel__board" aria-hidden="true" inert>
                    <ChessBoard
                      compact
                      fen={preview.fen}
                      lastMove={preview.lastMove}
                      flipped={side === 'Black'}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="repertoire-controls">
        <button
          type="button"
          className="repertoire-prev"
          aria-label={t(showVariations ? 'Previous variation' : 'Previous opening')}
          onClick={() => step(-1)}
        >
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <span aria-live="polite" aria-atomic="true">
          {position} / {total}
        </span>
        <button
          type="button"
          className="repertoire-next"
          aria-label={t(showVariations ? 'Next variation' : 'Next opening')}
          onClick={() => step(1)}
        >
          <ChevronRight size={22} aria-hidden="true" />
        </button>
      </div>
      {showVariations ? (
        <div className="repertoire-selection">
          <div className="repertoire-selection__copy" aria-live="polite" aria-atomic="true">
            <p className="repertoire-selection__opening">{t(opening.name)}</p>
            <h3 ref={heading} tabIndex={-1}>
              {t(variation.name)}
            </h3>
            <p>
              {translatedLesson(language, variation.id)?.description ?? t(variation.description)}
            </p>
            <SharedLineNote id={variation.id} />
            <small className="variation-access" role="status">
              {unlocked
                ? j(variationIndex === 0 ? 'First variation free' : 'Unlocked permanently')
                : j('Unlock this variation once for {cost} seals. Learning costs no focus.', {
                    cost: RULES.variationCost,
                  })}
            </small>
            {!unlocked && journey?.state && journey.state.seals < RULES.variationCost && (
              <small>{j('Not enough seals. Complete a free Master to earn 20 seals.')}</small>
            )}
            {journey?.error && (
              <small role="alert">
                {j(
                  journey.error === 'NOT_ENOUGH_SEALS'
                    ? 'Not enough seals.'
                    : 'Could not reach the server. Learning and daily reviews remain available.',
                )}
              </small>
            )}
            <small>
              {t('{count} lesson moves · {mastery}', {
                count: variation.moves.length,
                mastery: t(getVariationProgress(progress, variation.id).mastery),
              })}
            </small>
          </div>
          <div className="repertoire-selection__actions">
            <button
              type="button"
              className="repertoire-back"
              onClick={() => {
                restoreFocus.current = true;
                setShowVariations(false);
              }}
            >
              <ArrowLeft size={17} aria-hidden="true" /> {t('All openings')}
            </button>
            <button
              type="button"
              className="button primary"
              disabled={
                !!journey &&
                (journey.busy ||
                  (!unlocked && (!journey.state || journey.state.seals < RULES.variationCost)))
              }
              onClick={() => {
                if (!unlocked && journey) void journey.action('variation', { id: variation.id });
                else onVariation(variation.id);
              }}
            >
              {unlocked
                ? t('Open lesson')
                : j('Unlock · {cost} seals', { cost: RULES.variationCost })}{' '}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <div className="repertoire-selection">
          <div className="repertoire-selection__copy" aria-live="polite" aria-atomic="true">
            <span className="repertoire-announcement">{t(opening.name)}.</span>
            <p>{t(opening.subtitle)}</p>
            <small>
              {j('All openings open. First variation free; others {cost} seals each.', {
                cost: RULES.variationCost,
              })}
            </small>
            <small>
              {t(opening.difficulty)} ·{' '}
              {t('{count} variations', { count: opening.variations.length })}
            </small>
          </div>
          <div className="repertoire-selection__actions">
            <div className="opening-hall__sides" role="group" aria-label={t('Repertoire side')}>
              {(['White', 'Black'] as const).map((color) => (
                <button
                  type="button"
                  key={color}
                  className="button secondary"
                  aria-pressed={side === color}
                  onClick={() => {
                    if (side === color) return;
                    setSide(color);
                    setOpeningIndex(0);
                    setVariationIndex(0);
                  }}
                >
                  <ChessPiece type="k" color={color === 'White' ? 'w' : 'b'} /> {t(color)}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="button primary"
              onClick={() => {
                if (journey) void journey.action('opening', { id: opening.id });
                showOpening(openingIndex);
              }}
            >
              {t('Choose a variation')} <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
