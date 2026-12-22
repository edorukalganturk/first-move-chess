import { Check } from 'lucide-react';
import { ChessPiece } from './ChessPiece';
import { pieceSets } from '../ui/pieceSets';
import { usePieceSet } from '../ui/PieceSetContext';
import { useLanguage } from '../ui/Language';
import { useJourney } from '../ui/Journey';
import { useJourneyCopy } from '../ui/journey-copy';

export function PieceSetPicker({
  standalone = false,
  onTreasury,
}: {
  standalone?: boolean;
  onTreasury?: () => void;
}) {
  const { t } = useLanguage();
  const journey = useJourney(),
    j = useJourneyCopy();
  const { pieceSet, choosePieceSet } = usePieceSet();
  return (
    <fieldset
      className={`piece-set-picker${standalone ? ' piece-set-picker--standalone' : ''}`}
      aria-label={standalone ? t('Chess pieces') : undefined}
    >
      {!standalone && <legend>{t('Chess pieces')}</legend>}
      <p>{t('Choose your court. Applies to every board and saves on this device.')}</p>
      {journey && onTreasury && (
        <button className="button secondary" onClick={onTreasury}>
          {j('Treasury')}
        </button>
      )}
      <div className="piece-set-options">
        {pieceSets.map((set) => (
          <label key={set.id} className={`piece-set-choice${pieceSet === set.id ? ' chosen' : ''}`}>
            <input
              type="radio"
              name="piece-set"
              aria-label={t(set.name)}
              value={set.id}
              disabled={Boolean(journey && (!journey.state?.sets.includes(set.id) || journey.busy))}
              checked={pieceSet === set.id}
              onChange={() => {
                if (journey)
                  void journey.action('set', { id: set.id }).then((ok) => {
                    if (ok) choosePieceSet(set.id);
                  });
                else choosePieceSet(set.id);
              }}
            />
            <span className="piece-set-name">
              {t(set.name)}{' '}
              {journey && !journey.state?.sets.includes(set.id) && (
                <small>{j('Unlock � {cost} seals', { cost: 40 })}</small>
              )}
              {pieceSet === set.id && <Check size={16} aria-hidden="true" />}
            </span>
            <span className="piece-set-material">{t(set.material)}</span>
            <span className="piece-set-preview" aria-hidden="true">
              {(['w', 'b'] as const).flatMap((color) =>
                (['k', 'q', 'b', 'n', 'r', 'p'] as const).map((type) => (
                  <ChessPiece key={`${color}${type}`} type={type} color={color} setId={set.id} />
                )),
              )}
            </span>
          </label>
        ))}
      </div>
      <p className="piece-set-caption">
        {t('Heritage sets are modern interpretations. All pieces follow standard chess rules.')}
      </p>
    </fieldset>
  );
}
