import { useId, useRef, useState, type PointerEvent } from 'react';
import { ArrowUpRight, ChevronDown, ChevronUp, Newspaper } from 'lucide-react';
import { useLanguage } from '../ui/Language';
import './fide-news.css';

const fideNewsUrl = 'https://www.fide.com/category/fide-news/';
const fideNews = [
  {
    date: '2026-11-09',
    title: 'FIDE president visits the World Senior Chess Championship',
    url: 'https://www.fide.com/fide-president-timur-turlov-visits-world-senior-chess-championship/',
  },
  {
    date: '2026-11-05',
    title: 'Emil Sutovsky named CEO of FIDE Enterprises',
    url: 'https://www.fide.com/fide-appoints-emil-sutovsky-ceo-of-fide-enterprises/',
  },
  {
    date: '2026-11-05',
    title: 'FIDE expands its presidential and advisory team',
    url: 'https://www.fide.com/fide-strengthens-its-presidential-representation-and-advisory-team/',
  },
];

export function FideNews() {
  const { language, t } = useLanguage();
  const headingId = useId();
  const [{ index, direction }, setSlide] = useState({ index: 0, direction: 0 });
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const newsDate = new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : language, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  });

  function step(direction: -1 | 1) {
    setSlide(({ index }) => ({
      index: (index + direction + fideNews.length) % fideNews.length,
      direction,
    }));
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function finishDrag(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    drag.current = null;
    if (!start || start.id !== event.pointerId) return;
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    if (Math.abs(y) >= 34 && Math.abs(y) > Math.abs(x) * 1.25) step(y < 0 ? 1 : -1);
  }

  return (
    <section
      className="opening-hall__news"
      aria-labelledby={headingId}
      data-direction={direction}
      onKeyDown={(event) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        if (event.target instanceof HTMLElement && event.target.closest('.fide-news__story')) {
          event.currentTarget.querySelector<HTMLButtonElement>('.fide-news__next')?.focus();
        }
        step(event.key === 'ArrowDown' ? 1 : -1);
      }}
    >
      <button
        type="button"
        className="fide-news__arrow fide-news__previous"
        aria-label={t('Previous news item')}
        onClick={() => step(-1)}
      >
        <ChevronUp size={18} aria-hidden="true" />
      </button>

      <div className="fide-news__roll">
        <div className="fide-news__paper">
          <header className="fide-news__heading">
            <h2 id={headingId}>
              <Newspaper size={19} aria-hidden="true" /> {t('FIDE News')}
            </h2>
            <a href={fideNewsUrl} target="_blank" rel="noreferrer" aria-label={t('More from FIDE')}>
              {t('All news')} <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          </header>
          <div className="fide-news__stories" aria-live="polite" aria-atomic="true">
            {fideNews.map(({ date, title, url }, position) => (
              <article key={url} className="fide-news__story" inert={position !== index}>
                <time dateTime={date}>{newsDate.format(new Date(date))}</time>
                <h3>
                  <a href={url} target="_blank" rel="noreferrer">
                    {t(title)}
                  </a>
                </h3>
                <a className="fide-news__read" href={url} target="_blank" rel="noreferrer">
                  {t('Read on FIDE')} <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              </article>
            ))}
          </div>
        </div>
        {(['top', 'bottom'] as const).map((edge) => (
          <div
            key={edge}
            className={`fide-news__rod fide-news__rod--${edge}`}
            aria-hidden="true"
            title={t('Drag up or down')}
            onPointerDown={startDrag}
            onPointerUp={finishDrag}
            onLostPointerCapture={() => {
              drag.current = null;
            }}
          />
        ))}
      </div>

      <button
        type="button"
        className="fide-news__arrow fide-news__next"
        aria-label={t('Next news item')}
        onClick={() => step(1)}
      >
        <ChevronDown size={18} aria-hidden="true" />
      </button>

    </section>
  );
}
