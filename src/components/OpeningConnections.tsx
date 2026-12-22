import { useLanguage } from '../ui/Language';
import type { Variation } from '../domain/types';
import { sharedOpeningNames } from '../domain/openings';
import './opening-connections.css';

export function SharedLineNote({ id }: { id: string }) {
  const { language, t } = useLanguage();
  const names = sharedOpeningNames(id).map((name) => t(name));
  return names.length ? (
    <small className="shared-line-note">
      {t('Also in {openings} · progress is shared', {
        openings: new Intl.ListFormat(language).format(names),
      })}
    </small>
  ) : null;
}

export function OpeningConnections({
  variation,
  ply,
  updated,
}: {
  variation: Variation;
  ply: number;
  updated: boolean;
}) {
  const { t } = useLanguage();
  const connection = variation.transpositions?.filter((note) => note.afterPly <= ply).at(-1);
  return (
    <div className="opening-connections">
      {updated && (
        <p className="lesson-update-note">
          <strong>{t('New moves to explore.')}</strong>{' '}
          {t(
            'This lesson now continues to its reference position. Your past results are kept; complete Learn to add the new moves to practice.',
          )}
        </p>
      )}
      <SharedLineNote id={variation.id} />
      {connection && (
        <aside className="opening-connection" aria-label={t('Opening connection')}>
          <span>{t('Same position, another opening route')}</span>
          <h3>{t(connection.name)}</h3>
          <p>{t(connection.explanation)}</p>
        </aside>
      )}
      {variation.reference && (
        <details className="opening-source">
          <summary>{t('Opening name & source')}</summary>
          {variation.titleKind === 'lesson' && (
            <p>{t('This lesson title describes a plan or setup. Its reference opening is:')}</p>
          )}
          <p>
            {variation.reference.eco} · {t(variation.reference.name)}
          </p>
          <a href={variation.reference.url} target="_blank" rel="noreferrer">
            {t('View opening reference ↗')}
          </a>
          <p className="source-footnote">
            {t('Lessons and explanations work offline. The source link needs a connection.')}
          </p>
        </details>
      )}
    </div>
  );
}
