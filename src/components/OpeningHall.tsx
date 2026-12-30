import { useLayoutEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Trophy,
  X,
} from 'lucide-react';
import { openings } from '../domain/openings';
import { localDateKey, type ProgressState } from '../domain/progress';
import type { OpeningStudy, studyReminder, studyStreak } from '../domain/study';
import { useLanguage } from '../ui/Language';
import { FideNews } from './FideNews';
import { OpeningRepertoire } from './OpeningRepertoire';
import './opening-hall.css';

export function OpeningHall({
  studyId,
  completed,
  stage,
  dueCount,
  streak,
  today,
  reminder,
  onContinue,
  onReview,
  onReminderSettings,
  onDismissReminder,
  progress,
  onVariation,
  returnTo,
}: {
  studyId?: string;
  completed: boolean;
  stage?: string;
  dueCount: number;
  streak: ReturnType<typeof studyStreak>;
  today: Date;
  reminder: ReturnType<typeof studyReminder>;
  onContinue: (id: string) => void;
  onReview: () => void;
  onReminderSettings: () => void;
  onDismissReminder: (key: string) => void;
  progress: ProgressState;
  onVariation: (id: string) => void;
  /** Variation whose ring should open first (Android back from a lesson). */
  returnTo?: string;
}) {
  const { language, t } = useLanguage();
  const recent = openings.find((opening) => opening.variations.some(({ id }) => id === studyId));
  const variation = recent?.variations.find(({ id }) => id === studyId);
  const gridRef = useRef<HTMLDivElement>(null);
  const catalogRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const grid = gridRef.current;
    const catalog = catalogRef.current;
    const carousel = catalog?.querySelector<HTMLElement>('.repertoire-carousel');
    const sidebar = grid?.querySelector('.opening-hall__sidebar');
    const previousNews = grid?.querySelector<HTMLButtonElement>('.fide-news__previous');
    const nextNews = grid?.querySelector<HTMLButtonElement>('.fide-news__next');
    const controls = carousel?.querySelector('.repertoire-controls');
    if (!grid || !catalog || !carousel || !sidebar || !previousNews || !nextNews || !controls) return;

    const centerY = (element: Element) => {
      const { top, height } = element.getBoundingClientRect();
      return top + height / 2;
    };

    const alignCarousel = () => {
      if (previousNews.getBoundingClientRect().left <= catalog.getBoundingClientRect().right) {
        catalog.style.removeProperty('--repertoire-drop');
        catalog.style.removeProperty('--repertoire-selection-gap');
        return;
      }
      // Keep the board at the card's position during the transition to variations.
      if (carousel.dataset.view !== 'openings') return;

      const actions = carousel.querySelector('.repertoire-selection__actions');
      if (!actions || !grid.offsetWidth) return;
      const zoom = grid.getBoundingClientRect().width / grid.offsetWidth;
      const controlsDelta = (centerY(previousNews) - centerY(controls)) / zoom;
      const actionsDelta = (centerY(nextNews) - centerY(actions)) / zoom;
      const previous = Number.parseFloat(catalog.style.getPropertyValue('--repertoire-drop')) || 0;
      const previousGap =
        Number.parseFloat(catalog.style.getPropertyValue('--repertoire-selection-gap')) || 0;
      const drop = Math.max(0, Math.round(previous + controlsDelta));
      const gap = Math.max(0, Math.round(previousGap + actionsDelta - (drop - previous)));
      if (drop !== previous) catalog.style.setProperty('--repertoire-drop', `${drop}px`);
      if (gap !== previousGap) catalog.style.setProperty('--repertoire-selection-gap', `${gap}px`);
    };

    alignCarousel();
    const observer = new ResizeObserver(alignCarousel);
    observer.observe(grid);
    observer.observe(carousel);
    observer.observe(sidebar);
    observer.observe(previousNews);
    observer.observe(nextNews);
    window.addEventListener('resize', alignCarousel);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', alignCarousel);
    };
  }, []);

  const chooseOpening = () => {
    catalogRef.current?.focus({ preventScroll: true });
    catalogRef.current?.scrollIntoView({ block: 'nearest' });
  };
  const openReminder = () => {
    if (!reminder) return;
    onDismissReminder(reminder.key);
    if (reminder.kind === 'review') onReview();
    else if (reminder.kind === 'continue' && variation) onContinue(variation.id);
    else chooseOpening();
  };

  return (
    <div className="opening-hall">
      {reminder && (
        <aside
          className="opening-hall__panel opening-hall__reminder"
          aria-label={t('Study reminder')}
        >
          <Bell size={20} aria-hidden="true" />
          <p role="status">
            {language === 'en'
              ? reminder.text
              : t(
                  reminder.kind === 'review'
                    ? dueCount === 1
                      ? 'You have {count} position to review in {opening}.'
                      : 'You have {count} positions to review in {opening}.'
                    : reminder.kind === 'continue'
                      ? 'Ready for {stage} in {opening}?'
                      : 'Ready for a new opening after {opening}?',
                  { count: dueCount, stage: t(stage ?? ''), opening: t(recent?.name ?? '') },
                )}
          </p>
          <button className="button secondary" onClick={openReminder}>
            {t(
              reminder.kind === 'review'
                ? 'Review positions'
                : reminder.kind === 'continue'
                  ? 'Continue'
                  : 'Choose an opening',
            )}
          </button>
          <button
            className="icon-button"
            aria-label={t('Dismiss study reminder')}
            onClick={() => onDismissReminder(reminder.key)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </aside>
      )}
      <div className="opening-hall__grid" ref={gridRef}>
        <section
          className="opening-hall__panel opening-hall__repertoire"
          aria-label={t('Opening repertoire')}
          ref={catalogRef}
          tabIndex={-1}
        >
          <OpeningRepertoire
            recent={recent}
            progress={progress}
            onVariation={onVariation}
            returnTo={returnTo}
          />
          {variation && !completed && (
            <button
              className="text-link opening-hall__resume"
              onClick={() => onContinue(variation.id)}
            >
              <BookOpen size={17} aria-hidden="true" /> {t('Continue learning')}
            </button>
          )}
        </section>
        <div className="opening-hall__sidebar">
          <section
            className="opening-hall__panel opening-hall__study"
            aria-labelledby="opening-hall-study-title"
          >
            <h2 id="opening-hall-study-title">
              <Flame size={23} aria-hidden="true" /> {t('Daily study')}
            </h2>
            <StudyCalendar
              today={today}
              currentStreak={streak.current}
              studyDays={progress.study?.studyDays}
            />
            <div className="opening-hall__study-tools">
              <div className="opening-hall__medals">
                {[3, 7].map((days) => (
                  <span
                    key={days}
                    className={streak.best >= days ? 'earned' : ''}
                    aria-label={t('{days}-day medal: {status}', {
                      days,
                      status: t(streak.best >= days ? 'earned' : 'locked'),
                    })}
                  >
                    <Trophy size={16} aria-hidden="true" /> {days} {t('days')}
                  </span>
                ))}
              </div>
              <button className="text-link" onClick={onReminderSettings}>
                <Bell size={16} aria-hidden="true" /> {t('Study reminders')}
              </button>
            </div>
          </section>
          <FideNews />
        </div>
      </div>
    </div>
  );
}

function StudyCalendar({
  today,
  currentStreak,
  studyDays,
}: {
  today: Date;
  currentStreak: number;
  studyDays?: OpeningStudy['studyDays'];
}) {
  const { language, t } = useLanguage();
  const [selectedMonth, setSelectedMonth] = useState<Date | null>(null);
  const currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const month = selectedMonth ?? currentMonth;
  const todayKey = localDateKey(today);
  const firstStudyDay = Object.keys(studyDays ?? {}).sort()[0];
  const mondayOffset = (month.getDay() + 6) % 7;
  const days = Array.from({ length: 42 }, (_, index) =>
    new Date(month.getFullYear(), month.getMonth(), 1 - mondayOffset + index),
  );
  const monthLabel = new Intl.DateTimeFormat(language, {
    month: 'long',
    year: 'numeric',
  }).format(month);
  const weekday = new Intl.DateTimeFormat(language, { weekday: 'short' });
  const fullDate = new Intl.DateTimeFormat(language, { dateStyle: 'full' });

  function moveMonth(direction: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + direction, 1);
    setSelectedMonth(next < currentMonth ? next : null);
  }

  return (
    <div className="study-calendar">
      <p className="study-calendar__streak">{t('{days}-day study streak', { days: currentStreak })}</p>
      <div className="study-calendar__meta">
        <button type="button" aria-label={t('Previous month')} onClick={() => moveMonth(-1)}>
          <ChevronLeft size={17} aria-hidden="true" />
        </button>
        <p aria-live="polite">{monthLabel}</p>
        <button
          type="button"
          aria-label={t('Next month')}
          onClick={() => moveMonth(1)}
          disabled={month >= currentMonth}
        >
          <ChevronRight size={17} aria-hidden="true" />
        </button>
      </div>
      <div className="study-calendar__weekdays" aria-hidden="true">
        {days.slice(0, 7).map((date) => (
          <span key={date.getDay()}>{weekday.format(date)}</span>
        ))}
      </div>
      <ul className="study-calendar__days" aria-label={monthLabel}>
        {days.map((date) => {
          const key = localDateKey(date);
          const inMonth = date.getMonth() === month.getMonth();
          const isToday = inMonth && key === todayKey;
          const studied = inMonth && Boolean(studyDays?.[key]);
          const missed = inMonth && !studied && firstStudyDay && key > firstStudyDay && key < todayKey;
          const status = studied ? 'studied' : missed ? 'missed' : undefined;
          const muted = !inMonth || key > todayKey;
          const label = [
            fullDate.format(date),
            isToday && t('Today'),
            studied && t('Study completed'),
            missed && t('Missed study day'),
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <li key={key}>
              <time
                dateTime={key}
                title={label}
                aria-current={isToday ? 'date' : undefined}
                className="study-calendar__date"
                data-status={status}
                data-muted={muted || undefined}
              >
                <span aria-hidden="true">{date.getDate()}</span>
                {studied && <Check size={10} strokeWidth={3} aria-hidden="true" />}
                {missed && <X size={9} strokeWidth={2.5} aria-hidden="true" />}
                <span className="study-calendar__date-label">{label}</span>
              </time>
            </li>
          );
        })}
      </ul>
      <div className="study-calendar__legend">
        <span>
          <span className="study-calendar__key--today" aria-hidden="true" /> {t('Today')}
        </span>
        <span>
          <Check size={13} aria-hidden="true" /> {t('Studied')}
        </span>
        <span>
          <X size={13} aria-hidden="true" /> {t('Missed')}
        </span>
      </div>
    </div>
  );
}
