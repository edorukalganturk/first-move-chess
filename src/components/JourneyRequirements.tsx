import { Check, Circle } from 'lucide-react';
import { expeditionReadiness } from '../domain/expedition-readiness';
import { RULES, type JourneyState } from '../domain/journey';
import type { ProgressState } from '../domain/progress';
import { useLanguage } from '../ui/Language';
import { useJourneyCopy } from '../ui/journey-copy';

export function JourneyRequirements({
  state,
  progress,
  minutes,
  onLearn,
  onTreasury,
}: {
  state: JourneyState;
  progress?: ProgressState;
  minutes: number;
  onLearn: (id?: string) => void;
  onTreasury: () => void;
}) {
  const readiness = expeditionReadiness(state, progress),
    j = useJourneyCopy(),
    { t } = useLanguage();
  const requirements = [
    [readiness.unlocked > 0, j('Unlock a variation numbered 3 or above'), `${readiness.unlocked}`],
    [readiness.recalled > 0, j('Complete Learn, Understand and Recall'), `${readiness.recalled}`],
    [
      readiness.positions >= 8,
      j('Prepare 8 different learned positions'),
      `${Math.min(8, readiness.positions)} / 8`,
    ],
    [state.energy >= 1, j('Have at least 1 focus'), `${state.energy} / ${RULES.maxEnergy}`],
  ] as const;
  return (
    <section className="expedition-requirements" aria-label={j('Before you start')}>
      <h3>{j('Before you start')}</h3>
      <ul className="readiness-checklist">
        {requirements.map(([complete, label, count]) => (
          <li key={label} data-complete={complete}>
            {complete ? (
              <Check size={18} aria-hidden="true" />
            ) : (
              <Circle size={18} aria-hidden="true" />
            )}
            <span>
              {label} <small>{j(complete ? 'Complete' : 'Missing')}</small>
            </span>
            <b>{count}</b>
          </li>
        ))}
      </ul>
      {state.energy < 1 && (
        <p role="status">
          {j('Your next focus arrives in {minutes} minutes. Learning remains free.', { minutes })}
        </p>
      )}
      {readiness.positions < 8 && (
        <>
          <p>
            {j(
              'You need {count} more different positions. The first two variations do not enter expeditions.',
              { count: Math.max(0, 8 - readiness.positions) },
            )}
          </p>
          {readiness.remaining.map(({ opening, variation, completed }) => (
            <div className="readiness-lesson" key={variation.id}>
              <strong>
                {t(opening.name)} · {t(variation.name)}
              </strong>
              <div className="readiness-stages">
                {['Learn', 'Understand', 'Recall'].map((stage, index) => (
                  <span key={stage} data-complete={completed > index}>
                    {completed > index ? (
                      <Check size={14} aria-hidden="true" />
                    ) : (
                      <Circle size={14} aria-hidden="true" />
                    )}
                    {t(stage)}
                  </span>
                ))}
              </div>
              <button className="button" onClick={() => onLearn(variation.id)}>
                {j('Continue this variation')}
              </button>
            </div>
          ))}
          {!readiness.remaining.length && readiness.nextLocked && (
            <div className="readiness-lesson">
              <strong>
                {t(readiness.nextLocked.opening.name)} · {t(readiness.nextLocked.variation.name)}
              </strong>
              <p>
                {j('Unlock an eligible variation for {cost} seals, then complete Recall.', {
                  cost: RULES.variationCost,
                })}
              </p>
              <button className="button" onClick={onTreasury}>
                {j('Open Treasury')}
              </button>
              {state.seals < RULES.variationCost && readiness.freeMaster && (
                <>
                  <p>{j('Complete a free Master to earn 20 seals.')}</p>
                  <button
                    className="button"
                    onClick={() => onLearn(readiness.freeMaster!.variation.id)}
                  >
                    {j('Learn a free variation')}
                  </button>
                </>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
