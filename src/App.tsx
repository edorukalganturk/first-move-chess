import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Square } from 'chess.js';
import {
  ArrowDownUp,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock3,
  Flame,
  GraduationCap,
  Leaf,
  Lightbulb,
  LockKeyhole,
  MoreHorizontal,
  Moon,
  Sun,
  Monitor,
  Puzzle,
  Search,
  Settings2,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  UserRound,
  Undo2,
  BadgeCheck,
  WifiOff,
  X,
} from 'lucide-react';
import { ChessBoard } from './components/ChessBoard';
import { OpeningHall } from './components/OpeningHall';
import { JourneyHub, JourneyWallet, type JourneyTab } from './components/JourneyHub';
import { useJourney } from './ui/Journey';
import { isAndroidApp } from './ui/native-platform';
import { closeOpenOverlay, installBackHandler, runBackLayer, useBackLayer } from './ui/android-back';
import { canAccessVariation } from './domain/journey';
import { WelcomeGate, type WelcomeGatePhase } from './components/WelcomeGate';
import AccountPanel from './components/AccountPanel';
import { playLidSound } from './ui/lidSounds';
import { trackScreen } from './ui/analytics';
import { ChessPiece } from './components/ChessPiece';
import { PieceSetPicker } from './components/PieceSetPicker';
import { ProgressBackup } from './components/ProgressBackup';
import {
  TajBackdrop,
  TajAtlas,
  TajPieceShelf,
  HintLantern,
  StageCrest,
  CourtSeal,
  CourtPageTurn,
} from './components/TajCourtyard';
import { Brand } from './components/Brand';
import { OpeningConnections, SharedLineNote } from './components/OpeningConnections';
import { MoveNotes } from './components/MoveNotes';
import { lessonRevision, progressId } from './domain/catalog-identity';
import { PalaceIcon } from './components/PalaceArt';
import { MixedPractice, MixedPracticeCard } from './components/MixedPractice';
import { getUnlockedMixedPuzzlePool, createMixedPracticeSession } from './domain/mixed-practice';
import type { MixedPracticeQuestion } from './domain/mixed-practice';
import { openings, getVariation } from './domain/openings';
import { createPosition, getPracticePositions, getLastMove, validateMove } from './domain/chess';
import type { Opening } from './domain/types';
import {
  getStats,
  getVariationProgress,
  getReviewQueue,
  markLearned,
  recordAttempt,
  completeReview,
  setDailyGoal,
  MASTER_PASS_ACCURACY,
} from './domain/progress';
import type { ProgressState } from './domain/progress';
import { saveProgress } from './domain/storage';
import {
  availableTrainingStage,
  completedStageCount,
  completeTrainingStage,
  trainingStages,
} from './domain/training';
import { useTheme } from './ui/useTheme';
import { LanguagePicker, useLanguage } from './ui/Language';
import { useAccount } from './ui/Account';
import { useAccountProgress } from './ui/useAccountProgress';
import { translatedLesson, translatedMove } from './domain/lesson-copy';
import { InterfaceScale, useInterfaceScale } from './ui/InterfaceScale';
import {
  completeStudy,
  creditStudyDay,
  dueStudyQuestions,
  emptyStudy,
  nextStudyStage,
  resumeStudyStage,
  noteStudyAssistance,
  recordStudyAnswer,
  selectStudyVariation,
  studyCompletedOn,
  studyPositionAssisted,
  studyReminder,
  studyStageLabels,
  studyStreak,
  studyVariation,
} from './domain/study';

type Page = 'hall' | 'learn' | 'puzzles' | 'review' | 'progress';
type Mode = 'learn' | 'understand' | 'recall' | 'puzzle' | 'review';
type VariationSession = {
  variationId: string;
  mode: Mode;
  runId: number;
  initialPly?: number;
  standalonePuzzle?: number;
};
type PuzzleSelection = { openingFilter: string; variationId: string; index: number };
type Session =
  | VariationSession
  | { mode: 'mixed'; questions: MixedPracticeQuestion[]; runId: number }
  | { mode: 'daily'; variationId: string; questions: MixedPracticeQuestion[]; runId: number };
const navigation: { id: Exclude<Page, 'hall'>; label: string }[] = [
  { id: 'learn', label: 'Learn' },
  { id: 'puzzles', label: 'Puzzles' },
  { id: 'review', label: 'Review' },
  { id: 'progress', label: 'My progress' },
];
const stages = ['Learn', 'Understand', 'Recall', 'Practice', 'Master'];
function distinctLessonEntries<T extends { v: { id: string } }>(entries: T[]): T[] {
  const seen = new Set<string>();
  return entries.filter(({ v }) => {
    const key = progressId(v.id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function learnedPuzzleEntries(openingFilter: string, progress: ProgressState) {
  return distinctLessonEntries(
    openings.flatMap((o) =>
      o.available && (o.id === openingFilter || openingFilter === 'learned')
        ? o.variations
            .slice(2)
            .filter((v) => getVariationProgress(progress, v.id).learned)
            .map((v) => ({ o, v }))
        : [],
    ),
  );
}
function readLastOpeningId() {
  try {
    const id = localStorage.getItem('chessmahal.last-opening.v1');
    if (id && getVariation(id)) return id;
  } catch {
    /* The last opening is optional when storage is unavailable. */
  }
}

function lastOpeningId() {
  return readLastOpeningId() ?? 'giuoco-piano';
}

function Button({
  children,
  onClick,
  secondary = false,
  disabled = false,
  className = '',
}: {
  children: ReactNode;
  onClick?: () => void;
  secondary?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      className={`button ${secondary ? 'secondary' : 'primary'} ${className}`}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
function ProgressBar({ value, className = '' }: { value: number; className?: string }) {
  return (
    <div className={`progress-track ${className}`}>
      <span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}
function MiniMotif({ opening, index }: { opening: Opening; index: number }) {
  const piece =
    opening.id === 'sicilian-defense' ? 'r' : (['n', 'r', 'b', 'p', 'k'] as const)[index % 5];
  return (
    <div className={`opening-motif ${opening.side === 'Black' ? 'opening-motif--dark' : ''}`}>
      <div className="palace-arch">
        <svg
          className="palace-arch-background"
          viewBox="0 0 200 160"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0 160V79C0 47 57 24 100 0c43 24 100 47 100 79v81Z" />
        </svg>
        <ChessPiece type={piece} color={opening.side === 'Black' ? 'b' : 'w'} />
      </div>
    </div>
  );
}

export default function App({
  showWelcome = false,
  woodCourtyard = false,
}: {
  showWelcome?: boolean;
  woodCourtyard?: boolean;
}) {
  const { language, t } = useLanguage();
  const account = useAccount();
  const journey = useJourney();
  const [journeyTab, setJourneyTab] = useState<JourneyTab>('sefer');
  const { preference, theme, chooseTheme } = useTheme();
  const { scale, setScale } = useInterfaceScale();
  const hasOpeningHall = showWelcome && woodCourtyard;
  const [recentOpening, setRecentOpening] = useState(readLastOpeningId);
  const [page, setPage] = useState<Page>(hasOpeningHall ? 'hall' : 'learn');
  const {
    progress,
    updateProgress: setProgress,
    syncStatus,
    progressReady,
  } = useAccountProgress(hasOpeningHall);
  const [studyNow, setStudyNow] = useState(() => new Date());
  const [session, setSession] = useState<Session | null>(() =>
    hasOpeningHall ? null : { variationId: lastOpeningId(), mode: 'learn', runId: 0 },
  );
  const [puzzleSelection, setPuzzleSelection] = useState<PuzzleSelection>();
  const [welcomePhase, setWelcomePhase] = useState<WelcomeGatePhase | 'lesson'>(
    showWelcome ? 'closed' : 'lesson',
  );
  const welcomeActive = welcomePhase !== 'lesson';
  useEffect(() => {
    if (!hasOpeningHall) return;
    trackScreen({
      section: welcomeActive ? 'welcome' : page,
      stage: welcomeActive ? undefined : session?.mode,
      variationId:
        !welcomeActive && session && 'variationId' in session ? session.variationId : undefined,
    });
  }, [
    hasOpeningHall,
    welcomeActive,
    page,
    session?.mode,
    session && 'variationId' in session ? session.variationId : undefined,
  ]);
  const appRef = useRef<HTMLDivElement>(null);
  const previousWelcomePhase = useRef(welcomePhase);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [detail, setDetail] = useState<Opening | null>(null);
  const [detailGroup, setDetailGroup] = useState('');
  // Android back from a lesson reopens the variation ring of the lesson just left.
  const [hallReturn, setHallReturn] = useState<string>();
  const [settingsPanel, setSettingsPanel] = useState<'practice' | 'pieces' | 'account' | null>(
    null,
  );
  const [filter, setFilter] = useState('All openings');
  const [openingQuery, setOpeningQuery] = useState('');
  const [saved, setSaved] = useState(true);
  const [online, setOnline] = useState(navigator.onLine);
  const [toast, setToast] = useState('');
  const [courtMotion, setCourtMotion] = useState(() => {
    try {
      return localStorage.getItem('chessmahal.court-motion.v1') !== 'off';
    } catch {
      return true;
    }
  });
  // Android: the bottom tab bar can be folded away with its arrow; the choice is remembered.
  const [tabBarHidden, setTabBarHidden] = useState(() => {
    try {
      return isAndroidApp && localStorage.getItem('chessmahal.android-tabbar.v1') === 'hidden';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!isAndroidApp) return;
    document.documentElement.classList.toggle('tabbar-hidden', tabBarHidden);
    try {
      localStorage.setItem('chessmahal.android-tabbar.v1', tabBarHidden ? 'hidden' : 'shown');
    } catch {
      // The bar still folds; it just opens again on the next launch.
    }
  }, [tabBarHidden]);
  const stats = getStats(progress);
  const study = progress.study ?? emptyStudy;
  const focusId = studyVariation(study.activeId)?.variation.id;
  const focusCompleted = focusId ? Boolean(studyCompletedOn(progress, focusId)) : false;
  const focusDue = useMemo(
    () => (focusId && !focusCompleted ? dueStudyQuestions(progress, focusId, studyNow) : []),
    [focusId, focusCompleted, progress, studyNow],
  );
  const streak = studyStreak(study, studyNow);
  const reminder = studyReminder(progress, focusDue.length, studyNow);
  useEffect(() => {
    if (!showWelcome || !account.ready || account.user) return;
    setWelcomePhase('closed');
    setSession(null);
    setPage(hasOpeningHall ? 'hall' : 'learn');
    setSettingsPanel(null);
    setLibraryOpen(false);
    setDetail(null);
  }, [showWelcome, hasOpeningHall, account.ready, account.user]);
  useEffect(() => {
    if (!hasOpeningHall) return;
    setSession(null);
    setPage('hall');
    setWelcomePhase('closed');
    setSettingsPanel(null);
    setLibraryOpen(false);
    setDetail(null);
  }, [hasOpeningHall, account.user?.uid]);
  useEffect(() => {
    if (!hasOpeningHall) return;
    const updateClock = () => setStudyNow(new Date());
    const timer = window.setInterval(updateClock, 15_000);
    document.addEventListener('visibilitychange', updateClock);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', updateClock);
    };
  }, [hasOpeningHall]);
  useEffect(() => {
    if (!showWelcome) return;
    if (welcomePhase === 'lesson') {
      const heading = appRef.current?.querySelector<HTMLElement>(
        '.opening-hall__repertoire, .training-heading h1',
      );
      heading?.setAttribute('tabindex', '-1');
      heading?.focus({ preventScroll: true });
    } else if (welcomePhase === 'closed' && previousWelcomePhase.current !== 'closed') {
      appRef.current
        ?.querySelector<HTMLButtonElement>('.welcome-gate__start')
        ?.focus({ preventScroll: true });
    }
    previousWelcomePhase.current = welcomePhase;
  }, [showWelcome, welcomePhase]);
  const visibleOpenings = useMemo(() => {
    const normalize = (value: string) =>
      value
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .replace(/[’']/g, '')
        .toLowerCase();
    const query = normalize(openingQuery.trim());
    return openings.filter((opening) => {
      const matchesFilter =
        filter === 'All openings' ||
        (filter === 'Available now' && opening.available) ||
        (filter === 'White repertoire' && opening.side === 'White') ||
        (filter === 'Black repertoire' && opening.side === 'Black') ||
        opening.difficulty === filter;
      const labels = [
        opening.name,
        opening.subtitle,
        ...opening.variations.map((variation) => variation.name),
      ];
      const searchable = [...labels, ...labels.map((label) => t(label))].join(' ');
      return matchesFilter && normalize(searchable).includes(query);
    });
  }, [filter, openingQuery, t]);
  useEffect(() => {
    if (!hasOpeningHall) setSaved(saveProgress(progress));
  }, [progress, hasOpeningHall]);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (!progressReady || !account.user) return;
    const timer = setTimeout(() => {
      void journey?.refresh();
    }, 2500);
    return () => clearTimeout(timer);
  }, [progress, progressReady, account.user?.uid, journey?.refresh]);
  const openJourney = (tab: JourneyTab) => {
    setJourneyTab(tab);
    setSession(null);
    setPage('puzzles');
  };
  const startSession = (variationId: string, mode: Mode, initialPly?: number) => {
    if (hasOpeningHall && !canAccessVariation(journey?.state, variationId)) {
      setJourneyTab('treasure');
      setPage('puzzles');
      setSession(null);
      return;
    }

    setDetail(null);
    setLibraryOpen(false);
    setPage('learn');
    if (mode !== 'review') setRecentOpening(variationId);
    try {
      if (mode !== 'review') localStorage.setItem('chessmahal.last-opening.v1', variationId);
    } catch {
      /* The board also works without storage. */
    }
    const available = availableTrainingStage(progress, variationId, mode);
    if (available !== mode)
      setToast(
        t('Complete {previous} before {stage}.', {
          previous: t(stages[trainingStages.indexOf(available)]),
          stage: t(stages[trainingStages.indexOf(mode)]),
        }),
      );
    setSession({
      variationId,
      mode: available,
      runId: Date.now(),
      initialPly:
        available === mode
          ? (initialPly ??
            (progress.resume?.variationId === variationId && progress.resume.mode === mode
              ? progress.resume.ply
              : undefined))
          : undefined,
    });
    // Enter a new board immediately so route scrolling cannot compete with a touch gesture.
    window.scrollTo({ top: 0, behavior: 'auto' });
  };
  const chooseStudy = (id: string) => {
    if (hasOpeningHall && canAccessVariation(journey?.state, id))
      setProgress((previous) => selectStudyVariation(previous, id));
    startSession(id, hasOpeningHall ? nextStudyStage(progress, id) : 'learn');
  };
  const animateWelcome = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finishReturnHome = () => {
    setPage(hasOpeningHall ? 'hall' : 'learn');
    setSession(
      hasOpeningHall
        ? null
        : { variationId: recentOpening ?? 'giuoco-piano', mode: 'learn', runId: Date.now() },
    );
    setWelcomePhase('closed');
  };
  const finishEntering = () => {
    if ((!account.user && !isAndroidApp) || (account.user && !account.verified) || !account.ready || !progressReady) return;
    if (hasOpeningHall) {
      setSession(null);
      setPage('hall');
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    setWelcomePhase('lesson');
  };
  const goHome = !showWelcome
    ? undefined
    : isAndroidApp
      ? () => {
          // Android: the logo goes straight to the opening hall; the gate only greets app launch.
          const alreadyHome = !session && page === 'hall';
          setToast('');
          changePage('learn');
          if (alreadyHome) runBackLayer('hall');
        }
      : () => {
          setToast('');
          setLibraryOpen(false);
          setDetail(null);
          setSettingsPanel(null);
          window.scrollTo({ top: 0, behavior: 'instant' });
          if (!animateWelcome()) {
            finishReturnHome();
            return;
          }
          playLidSound('closing');
          setWelcomePhase('closing');
        };
  const welcomeGate = welcomeActive && (
    <WelcomeGate
      phase={welcomePhase}
      progressReady={progressReady}
      progressError={syncStatus === 'error'}
      onStart={() => {
        if ((!account.user && !isAndroidApp) || (account.user && !account.verified) || !account.ready || !progressReady) return;
        if (animateWelcome()) {
          playLidSound('opening');
          setWelcomePhase('opening');
        } else {
          finishEntering();
        }
      }}
      onFinished={welcomePhase === 'closing' ? finishReturnHome : finishEntering}
    />
  );
  const openOpening = (opening: Opening, group = '') => {
    setLibraryOpen(false);
    setDetailGroup(group);
    setDetail(opening);
  };
  const changePage = (next: Page) => {
    const openingSession =
      session &&
      session.mode !== 'mixed' &&
      session.mode !== 'daily' &&
      session.standalonePuzzle === undefined;
    if (next === 'learn' && !hasOpeningHall) {
      if (!openingSession) {
        startSession(lastOpeningId(), 'learn');
      }
      setPage('learn');
      window.scrollTo(0, 0);
      return;
    }
    setSession(null);
    setDetail(null);
    setLibraryOpen(false);
    setSettingsPanel(null);
    setHallReturn(undefined);
    setPage(next === 'learn' ? 'hall' : next);
    setFilter('All openings');
    setOpeningQuery('');
    window.scrollTo(0, 0);
  };
  // Android back button: close what is open, then step out one screen; false closes the app.
  const handleBack = useRef<() => boolean>(() => false);
  handleBack.current = () => {
    if (welcomeActive) return false;
    if (settingsPanel) {
      setSettingsPanel(null);
      return true;
    }
    if (detail) {
      setDetail(null);
      return true;
    }
    if (libraryOpen) {
      setLibraryOpen(false);
      return true;
    }
    if (closeOpenOverlay() || runBackLayer('lesson')) return true;
    if (session) {
      if (session.mode === 'mixed' || session.mode === 'daily') {
        changePage(session.mode === 'daily' ? 'review' : 'puzzles');
      } else if (session.standalonePuzzle !== undefined) {
        changePage('puzzles');
      } else if (hasOpeningHall) {
        const variationId = session.variationId;
        changePage('hall');
        setHallReturn(variationId);
      } else return false;
      return true;
    }
    if (hasOpeningHall && page !== 'hall') {
      changePage('learn');
      return true;
    }
    return runBackLayer('hall');
  };
  useEffect(() => installBackHandler(() => handleBack.current()), []);
  const startOpeningPuzzle = (openingFilter: string) => {
    const entries = learnedPuzzleEntries(openingFilter, progress).flatMap(({ o, v }) => {
      const positions = getPracticePositions(v, o.side === 'White' ? 'w' : 'b');
      return positions.length ? [{ variationId: v.id, positions }] : [];
    });
    const otherVariations = entries.filter(
      ({ variationId }) => variationId !== puzzleSelection?.variationId,
    );
    const pool = otherVariations.length ? otherVariations : entries;
    const choice = pool[Math.floor(Math.random() * pool.length)];
    if (!choice) {
      changePage('puzzles');
      return;
    }
    const { variationId, positions } = choice;
    const indexes = positions.map((_, index) => index);
    const candidates =
      variationId === puzzleSelection?.variationId && indexes.length > 1
        ? indexes.filter((index) => index !== puzzleSelection.index)
        : indexes;
    const index = candidates[Math.floor(Math.random() * candidates.length)];
    setDetail(null);
    setLibraryOpen(false);
    setPuzzleSelection({ openingFilter, variationId, index });
    setPage('puzzles');
    setSession({ variationId, mode: 'puzzle', runId: Date.now(), standalonePuzzle: index });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };
  const startMixedPractice = () => {
    const questions = createMixedPracticeSession(getUnlockedMixedPuzzlePool(openings, progress));
    if (!questions.length) {
      changePage('learn');
      return;
    }
    setDetail(null);
    setPage('puzzles');
    setSession({ mode: 'mixed', questions, runId: Date.now() });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };
  const startDailyReview = (id: string) => {
    const questions = dueStudyQuestions(progress, id);
    if (!questions.length) return;
    setPage('review');
    setSession({ mode: 'daily', variationId: id, questions, runId: Date.now() });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const updateReminder = (changes: Partial<typeof study.reminder>) => {
    setProgress((previous) => {
      const current = previous.study ?? emptyStudy;
      return { ...previous, study: { ...current, reminder: { ...current.reminder, ...changes } } };
    });
  };
  const nav = (
    <>
      {navigation.map(({ id, label }) => {
        const active = page === id || (id === 'learn' && page === 'hall');
        return (
          <button
            key={id}
            className={`nav-item ${active ? 'active' : ''}`}
            aria-current={active ? 'page' : undefined}
            onClick={() => changePage(id)}
          >
            <PalaceIcon name={id} size={28} />
            <span>{t(label)}</span>
            {id === 'review' && stats.dueCount > 0 && (
              <span className="nav-count">{stats.dueCount}</span>
            )}
          </button>
        );
      })}
    </>
  );
  const showHeaderBrand = woodCourtyard || !session || session.mode === 'mixed';

  return (
    <div
      ref={appRef}
      data-welcome-phase={showWelcome ? welcomePhase : undefined}
      className={`app-shell taj-site${session ? ' in-session' : ''}${courtMotion ? '' : ' motion-paused'}`}
    >
      <TajBackdrop sceneKey={session ? `${session.mode}-${session.runId}` : page} theme={theme} />
      {welcomeGate}
      <header className="sidebar court-navigation">
        {showHeaderBrand && <Brand compact onHome={goHome} />}
        <div className="court-menu">
          {!woodCourtyard && <div className="court-header-hint-slot" />}
          <nav aria-label={t('Main navigation')} inert={tabBarHidden}>
            {nav}
          </nav>
          {isAndroidApp && (
            <button
              type="button"
              className="tabbar-toggle"
              aria-expanded={!tabBarHidden}
              aria-label={t(tabBarHidden ? 'Show menu' : 'Hide menu')}
              onClick={() => setTabBarHidden((hidden) => !hidden)}
            >
              {tabBarHidden ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </button>
          )}
        </div>
        <div className="topbar-actions">
          {hasOpeningHall && <LanguagePicker />}
          <button
            className="theme-toggle"
            onClick={() => chooseTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={t(theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode')}
            title={t(theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode')}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          {!online && (
            <span className="offline-label">
              <WifiOff size={14} />
              {t('Offline')}
            </span>
          )}
          <button
            className="streak-pill"
            onClick={() => changePage('progress')}
            aria-label={t('{count} day streak — view progress', { count: stats.streak })}
          >
            <Flame size={17} />
            <strong>{stats.streak}</strong>
            <span>{t('day streak')}</span>
          </button>
          <span className="topbar-divider" />
          {hasOpeningHall && (
            <button
              type="button"
              className="top-avatar"
              onClick={() => setSettingsPanel('account')}
              aria-label={t('ChessMahal account')}
              title={t('ChessMahal account')}
            >
              {account.verified ? <BadgeCheck size={20} aria-hidden="true" /> : <UserRound size={18} aria-hidden="true" />}
            </button>
          )}
          <button
            className="top-avatar"
            onClick={() => setSettingsPanel('practice')}
            aria-label={t('Open practice settings')}
          >
            <Settings2 size={18} />
          </button>
        </div>
      </header>
      {!welcomeActive && (
        <div className="journey-global-wallet">
          <JourneyWallet onOpen={openJourney} />
        </div>
      )}
      <div className="main-shell">
        <main className="main-content">
          {!welcomeActive && !saved && (
            <div className="storage-warning">
              {t(
                'Your browser couldn’t save progress. Keep this tab open to preserve your current session.',
              )}
            </div>
          )}
          {welcomeActive ? null : session ? (
            session.mode === 'mixed' || session.mode === 'daily' ? (
              <MixedPractice
                key={`${session.mode}-${session.runId}`}
                questions={session.questions}
                boardHint={woodCourtyard}
                updateProgress={setProgress}
                onExit={() => changePage(session.mode === 'daily' ? 'review' : 'puzzles')}
                onRestart={session.mode === 'mixed' ? startMixedPractice : undefined}
                daily={
                  session.mode === 'daily'
                    ? {
                        label: session.questions[0].focus.variationName,
                        streak: streak.current,
                        wasAssisted: (ply) =>
                          studyPositionAssisted(progress, session.variationId, ply),
                        onAssistance: (ply) =>
                          setProgress((previous) =>
                            noteStudyAssistance(previous, session.variationId, ply),
                          ),
                        onAnswer: (ply, firstTry) =>
                          setProgress((previous) =>
                            recordStudyAnswer(previous, session.variationId, ply, firstTry),
                          ),
                      }
                    : undefined
                }
              />
            ) : (
              <Training
                key={`${session.variationId}-${session.mode}-${session.runId}-${session.standalonePuzzle ?? ''}`}
                session={session}
                woodCourtyard={woodCourtyard}
                onHome={goHome}
                progress={progress}
                updateProgress={setProgress}
                onStart={startSession}
                onAnotherPuzzle={() =>
                  startOpeningPuzzle(puzzleSelection?.openingFilter ?? 'learned')
                }
                onOpening={openOpening}
                onSettings={() => setSettingsPanel('practice')}
                onChoosePieces={() => setSettingsPanel('pieces')}
                onExit={() => {
                  if (session.standalonePuzzle !== undefined) changePage('puzzles');
                  else if (hasOpeningHall) changePage('hall');
                  else setLibraryOpen(true);
                }}
              />
            )
          ) : (
            <>
              {page === 'hall' && (
                <OpeningHall
                  studyId={focusId}
                  completed={focusCompleted}
                  stage={focusId ? studyStageLabels[nextStudyStage(progress, focusId)] : undefined}
                  dueCount={focusDue.length}
                  streak={streak}
                  today={studyNow}
                  reminder={reminder}
                  onContinue={(id) => startSession(id, resumeStudyStage(progress, id))}
                  onReview={() =>
                    focusId && !focusCompleted ? startDailyReview(focusId) : changePage('review')
                  }
                  onReminderSettings={() => setSettingsPanel('practice')}
                  onDismissReminder={(key) => updateReminder({ dismissed: key })}
                  progress={progress}
                  onVariation={chooseStudy}
                  returnTo={hallReturn}
                />
              )}
              {page === 'puzzles' && (
                <JourneyHub
                  progress={progress}
                  initialTab={journeyTab}
                  onLearn={(id) => (id ? chooseStudy(id) : changePage('hall'))}
                  onDaily={() =>
                    focusId && !focusCompleted ? startDailyReview(focusId) : changePage('review')
                  }
                />
              )}
              {(page === 'review' || page === 'progress') && (
                <div className="court-summary-page">
                  {page === 'review' ? (
                    <ReviewPage
                      progress={progress}
                      onStart={startSession}
                      onChooseOpening={hasOpeningHall ? () => changePage('hall') : undefined}
                      onDailyReview={hasOpeningHall ? startDailyReview : undefined}
                      now={studyNow}
                    />
                  ) : (
                    <ProgressPage
                      progress={progress}
                      stats={stats}
                      onSettings={() => setSettingsPanel('practice')}
                      onStart={startSession}
                    />
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>
      {libraryOpen && (
        <Dialog title={t('Your opening atlas')} onClose={() => setLibraryOpen(false)}>
          <p>{t('Choose your next opening. Your current board stays here while you explore.')}</p>
          <div className="court-library-tools">
            <label className="opening-search">
              <Search size={18} />
              <input
                aria-label={t('Find an opening or variation')}
                placeholder={t('Find an opening or variation')}
                value={openingQuery}
                onChange={(event) => setOpeningQuery(event.target.value)}
              />
            </label>
            <label className="filter-control">
              <select
                aria-label={t('Filter openings')}
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              >
                {[
                  'All openings',
                  'Available now',
                  'White repertoire',
                  'Black repertoire',
                  'Beginner',
                  'Intermediate',
                  'Advanced',
                ].map((item) => (
                  <option key={item} value={item}>
                    {t(item)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="opening-grid">
            {visibleOpenings.map((o) => (
              <OpeningCard
                key={o.id}
                opening={o}
                index={openings.indexOf(o)}
                progress={progress}
                onClick={() => openOpening(o)}
              />
            ))}
          </div>
          {visibleOpenings.length === 0 && <p>{t('No openings match this search.')}</p>}
        </Dialog>
      )}
      {detail && (
        <Dialog
          title={detailGroup ? `${t(detail.name)} · ${t(detailGroup)}` : t(detail.name)}
          onClose={() => setDetail(null)}
        >
          <div className="detail-motif">
            <MiniMotif opening={detail} index={openings.indexOf(detail)} />
          </div>
          <div className="detail-meta">
            <span className="badge">{t(detail.difficulty)}</span>
            <span>{t('{side} repertoire', { side: t(detail.side) })}</span>
          </div>
          <p>
            {detail.variations
              .map(({ id }) => translatedLesson(language, id)?.openingDescription)
              .find(Boolean) ?? t(detail.description)}
          </p>
          <h3>{t('Choose a variation')}</h3>
          <div className="variation-list">
            {detail.variations
              .filter((v) => !detailGroup || v.name.split(' · ')[0] === detailGroup)
              .map((v) => (
                <button key={v.id} disabled={!detail.available} onClick={() => chooseStudy(v.id)}>
                  <span>
                    <strong>{t(v.name)}</strong>
                    <small>
                      {translatedLesson(language, v.id)?.description ?? t(v.description)}
                    </small>
                    <SharedLineNote id={v.id} />
                    <small className="variation-status">
                      {t('{count} lesson moves · {mastery}', {
                        count: v.moves.length,
                        mastery: t(getVariationProgress(progress, v.id).mastery),
                      })}
                    </small>
                  </span>
                  {detail.available ? <ChevronRight size={18} /> : <LockKeyhole size={16} />}
                </button>
              ))}
          </div>
          {!detail.available && (
            <div className="coming-note">
              <Sparkles size={17} />
              <span>
                {t('This opening is on the way. Choose an available opening from the repertoire.')}
              </span>
            </div>
          )}
        </Dialog>
      )}
      {settingsPanel === 'account' && (
        <Dialog title={t('ChessMahal account')} onClose={() => setSettingsPanel(null)}>
          <AccountPanel syncStatus={syncStatus} />
        </Dialog>
      )}
      {settingsPanel === 'pieces' && (
        <Dialog title={t('The Piece Cabinet')} onClose={() => setSettingsPanel(null)}>
          <PieceSetPicker
            standalone
            onTreasury={() => {
              setSettingsPanel(null);
              openJourney('treasure');
            }}
          />
          <Button onClick={() => setSettingsPanel(null)}>
            {t('Done')} <Check size={17} />
          </Button>
        </Dialog>
      )}
      {settingsPanel === 'practice' && (
        <Dialog title={t('Make practice a habit')} onClose={() => setSettingsPanel(null)}>
          {hasOpeningHall && <LanguagePicker />}
          <p>
            {t(
              'A small goal, consistently met, makes a big difference. Choose your daily number of practice moves.',
            )}
          </p>
          <div className="goal-options">
            {[5, 8, 20].map((goal) => (
              <button
                key={goal}
                className={progress.dailyGoal === goal ? 'chosen' : ''}
                onClick={() => {
                  setProgress((p) => setDailyGoal(p, goal));
                  setToast(t('Daily goal set to {count} moves', { count: goal }));
                }}
              >
                <span>{t(goal === 5 ? 'Gentle' : goal === 8 ? 'Steady' : 'Focused')}</span>
                <strong>{t('{count} moves', { count: goal })}</strong>
                {progress.dailyGoal === goal && <Check size={16} />}
              </button>
            ))}
          </div>
          <p className="settings-note">
            <WifiOff size={15} />{' '}
            {t('Your lessons and progress work offline after your first visit.')}
          </p>
          {hasOpeningHall && (
            <section className="study-reminder-settings" aria-labelledby="study-reminder-title">
              <h3 id="study-reminder-title">{t('Study reminders')}</h3>
              <p>{t('See a reminder in the Opening hall at your chosen time.')}</p>
              <label>
                <input
                  type="checkbox"
                  checked={study.reminder.enabled}
                  onChange={(event) => updateReminder({ enabled: event.target.checked })}
                />
                {t('Remind me to study')}
              </label>
              <label>
                {t('Reminder time')}
                <input
                  type="time"
                  value={study.reminder.time}
                  disabled={!study.reminder.enabled}
                  onChange={(event) => {
                    if (event.target.value) updateReminder({ time: event.target.value });
                  }}
                />
              </label>
            </section>
          )}
          <div className="appearance-settings">
            <h3>{t('Appearance')}</h3>
            <p>{t('A calmer board, in any light.')}</p>
            <div className="theme-options" role="group" aria-label={t('Appearance')}>
              {(
                [
                  { id: 'light', label: 'Light', icon: Sun },
                  { id: 'dark', label: 'Dark', icon: Moon },
                  { id: 'system', label: 'System', icon: Monitor },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button key={id} aria-pressed={preference === id} onClick={() => chooseTheme(id)}>
                  <Icon size={18} />
                  <span>{t(label)}</span>
                </button>
              ))}
            </div>
          </div>
          <InterfaceScale scale={scale} onChange={setScale} />
          <ProgressBackup progress={progress} onRestore={setProgress} />
          <PieceSetPicker
            onTreasury={() => {
              setSettingsPanel(null);
              openJourney('treasure');
            }}
          />
          <div className="court-motion-setting">
            <h3>{t('Ambient motion')}</h3>
            <button
              className="button secondary"
              aria-pressed={courtMotion}
              onClick={() => {
                setCourtMotion((value) => !value);
                try {
                  localStorage.setItem('chessmahal.court-motion.v1', courtMotion ? 'off' : 'on');
                } catch {
                  /* Motion remains available for this visit. */
                }
              }}
            >
              {t(courtMotion ? 'Pause ambient motion' : 'Resume ambient motion')}
            </button>
          </div>
          <Button onClick={() => setSettingsPanel(null)}>
            {t('Done')} <Check size={17} />
          </Button>
        </Dialog>
      )}
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={17} />
          {toast}
        </div>
      )}
    </div>
  );
}

function OpeningCard({
  opening: o,
  index,
  progress,
  onClick,
}: {
  opening: Opening;
  index: number;
  progress: ProgressState;
  onClick: () => void;
}) {
  const { t } = useLanguage();
  const learned = o.variations.filter((v) => getVariationProgress(progress, v.id).learned).length;
  const percent = o.variations.length ? Math.round((learned / o.variations.length) * 100) : 0;
  return (
    <button className="opening-card" onClick={onClick}>
      <MiniMotif opening={o} index={index} />
      <div className="opening-card-body">
        <div className="opening-card-top">
          <span className={`difficulty ${o.difficulty.toLowerCase()}`}>
            <span />
            {t(o.difficulty)}
          </span>
          {!o.available && <LockKeyhole size={13} />}
        </div>
        <h3>{t(o.name)}</h3>
        <div className="card-progress">
          <span>
            {o.available
              ? t('{current} / {total} lessons', { current: learned, total: o.variations.length })
              : t('Coming soon')}
          </span>
          <ProgressBar value={percent} />
        </div>
      </div>
    </button>
  );
}
function CourtMilestones({ stats }: { stats: ReturnType<typeof getStats> }) {
  const { t } = useLanguage();
  return (
    <section className="milestone-card court-milestones" aria-label={t('Milestones')}>
      <span className="court-chapter">{t('Marks of understanding')}</span>
      <h3>{t('Milestones')}</h3>
      <div className="milestone-list">
        {[
          { name: 'First lesson', earned: stats.learnedCount > 0, icon: 'crown' as const },
          { name: '10 lessons', earned: stats.learnedCount >= 10, icon: 'learn' as const },
          { name: '7-day streak', earned: stats.streak >= 7, icon: 'review' as const },
        ].map((badge) => (
          <div
            key={badge.name}
            className={`milestone ${badge.earned ? 'earned' : ''}`}
            aria-label={`${t(badge.name)}: ${t(badge.earned ? 'earned' : 'not earned yet')}`}
          >
            <span className="milestone-medal">
              <PalaceIcon name={badge.icon} size={25} />
            </span>
            <span>{t(badge.name)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
function DailyGoal({
  progress,
  stats,
  onSettings,
}: {
  progress: ProgressState;
  stats: ReturnType<typeof getStats>;
  onSettings: () => void;
}) {
  const { language, t } = useLanguage();
  const percentage = Math.min(stats.todayCount / progress.dailyGoal, 1);
  return (
    <section className="daily-card">
      <div className="daily-heading">
        <h3>{t('Daily goal')}</h3>
        <button className="icon-button" onClick={onSettings} aria-label={t('Change daily goal')}>
          <MoreHorizontal size={20} />
        </button>
      </div>
      <div className="goal-ring">
        <svg viewBox="0 0 140 140">
          <circle cx="70" cy="70" r="60" className="ring-track" />
          <circle
            cx="70"
            cy="70"
            r="60"
            className="ring-value"
            strokeDasharray={`${percentage * 377} 377`}
          />
        </svg>
        <div>
          <PalaceIcon name="crown" size={25} />
          <strong>
            {stats.todayCount}
            <small> / {progress.dailyGoal}</small>
          </strong>
          <span>{t('moves today')}</span>
        </div>
      </div>
      <div className="daily-divider" />
      <div className="daily-stat">
        <span>
          <Flame size={18} className="orange-icon" /> {t('Practice streak')}
        </span>
        <strong>
          {stats.streak} {t(stats.streak === 1 ? 'day' : 'days')}
        </strong>
      </div>
      <div className="week-row">
        {weekDays(progress, language).map((day) => (
          <div key={day.date} className={day.active ? 'done' : day.today ? 'today' : ''}>
            <span>{day.label}</span>
            <i>{day.active ? <Check size={11} /> : day.today ? <span /> : '·'}</i>
          </div>
        ))}
      </div>
    </section>
  );
}
function weekDays(progress: ProgressState, language = 'en') {
  const today = new Date();
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    return {
      date,
      label: new Intl.DateTimeFormat(language, { weekday: 'narrow' }).format(day),
      today: day.toDateString() === today.toDateString(),
      active: (progress.activity[date] || 0) > 0,
    };
  });
}
function Dialog({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement;
    ref.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const handle = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
      if (e.key === 'Tab') {
        const elements = ref.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), select, [href], [tabindex="0"]',
        );
        if (!elements?.length) return;
        const first = elements[0],
          last = elements[elements.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handle);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handle);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog" ref={ref} role="dialog" aria-modal="true" aria-label={title}>
        <div className="dialog-heading">
          <h2>{title}</h2>
          <button className="icon-button" onClick={onClose} aria-label={t('Close dialog')}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function TrainingStages({
  completed,
  active,
  onSelect,
}: {
  completed: number;
  active?: number;
  onSelect: (index: number) => void;
}) {
  const { t } = useLanguage();
  return (
    <nav className="training-stages" aria-label={t('Training stages')}>
      {stages.map((stage, i) => {
        const locked = i > completed;
        return (
          <button
            key={stage}
            type="button"
            className={active === i ? 'active' : i < completed ? 'complete' : ''}
            disabled={locked}
            title={
              locked && i > 0
                ? t('Complete {previous} to unlock {stage}', {
                    previous: t(stages[i - 1]),
                    stage: t(stage),
                  })
                : t('Open {stage}', { stage: t(stage) })
            }
            aria-current={active === i ? 'step' : undefined}
            onClick={() => onSelect(i)}
          >
            <StageCrest index={i} />
            <span className="court-stage-name">{t(stage)}</span>
            <span className="court-stage-state" aria-hidden="true">
              {locked ? (
                <LockKeyhole size={14} />
              ) : i < completed ? (
                <Check size={14} />
              ) : (
                <i>{i + 1}</i>
              )}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

function PuzzlePicker({ onAction, playing = false }: { onAction: () => void; playing?: boolean }) {
  const { t } = useLanguage();
  return (
    <div className="training-stages puzzle-picker" role="group" aria-label={t('Opening puzzles')}>
      <div className="puzzle-picker-actions">
        <Button onClick={onAction} secondary={playing}>
          {t(playing ? 'Back to puzzles' : 'Random puzzle')}
          {!playing && <ArrowRight size={17} aria-hidden="true" />}
        </Button>
      </div>
    </div>
  );
}

function Training({
  session,
  woodCourtyard,
  onHome,
  progress,
  updateProgress,
  onExit,
  onStart,
  onAnotherPuzzle,
  onOpening,
  onSettings,
  onChoosePieces,
}: {
  session: VariationSession;
  woodCourtyard: boolean;
  onHome?: () => void;
  progress: ProgressState;
  updateProgress: React.Dispatch<React.SetStateAction<ProgressState>>;
  onExit: () => void;
  onStart: (id: string, mode: Mode, initialPly?: number) => void;
  onAnotherPuzzle: () => void;
  onOpening: (opening: Opening, group?: string) => void;
  onSettings: () => void;
  onChoosePieces: () => void;
}) {
  const { language, t } = useLanguage();
  const variation = getVariation(session.variationId)!;
  const lesson = translatedLesson(language, variation.id);
  const variationName = t(variation.name);
  const opening = openings.find((o) => o.variations.some((v) => v.id === variation.id))!;
  const learnerColor = opening.side === 'White' ? 'w' : 'b';
  const learnerSide = opening.side;
  const opponentSide = learnerSide === 'White' ? 'Black' : 'White';
  const startingPly = learnerColor === 'w' ? 0 : 1;
  const [activePly, setPly] = useState(
    session.mode === 'learn' || session.mode === 'understand'
      ? Math.max(
          session.mode === 'understand' ? 1 : 0,
          Math.min(session.initialPly ?? 0, variation.moves.length),
        )
      : startingPly,
  );
  const [inspectionPly, setInspectionPly] = useState<number | null>(null);
  const ply = inspectionPly ?? activePly;
  const [whyOpen, setWhyOpen] = useState(session.mode === 'understand');
  // Android: the lesson text can be raised over the board to read it comfortably.
  const [lessonRaised, setLessonRaised] = useState(false);
  useEffect(() => setLessonRaised(false), [ply]);
  useBackLayer('lesson', lessonRaised, () => {
    setLessonRaised(false);
    return true;
  });
  const [feedback, setFeedback] = useState<{
    kind: 'correct' | 'incorrect' | 'hint';
    title: string;
    body: string;
  } | null>(null);
  const [hinted, setHinted] = useState(false);
  const [solved, setSolved] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [masterAlreadyPassed] = useState(() => Boolean(studyCompletedOn(progress, variation.id)));
  const [compactCourt, setCompactCourt] = useState(
    () => matchMedia('(max-width: 900px), (orientation: portrait)').matches,
  );
  useEffect(() => {
    const media = matchMedia('(max-width: 900px), (orientation: portrait)');
    const update = () => setCompactCourt(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const [cleanCorrect, setCleanCorrect] = useState(0);
  const [mistake, setMistake] = useState(false);
  const [puzzleIndex, setPuzzleIndex] = useState(session.standalonePuzzle ?? 0);
  const [positionAfter, setPositionAfter] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(learnerColor === 'b');
  const isLearn = session.mode === 'learn' || session.mode === 'understand';
  const autoLearn = woodCourtyard && session.mode === 'learn';
  const isPuzzle = session.mode === 'puzzle';
  const standalonePuzzle = session.standalonePuzzle !== undefined;
  const [visitedMoves, setVisitedMoves] = useState<Set<number>>(
    () =>
      new Set(
        progress.resume?.variationId === variation.id &&
          progress.resume.mode === session.mode &&
          progress.resume.ply === activePly
          ? progress.resume.visited.filter((move) => move > 0 && move <= variation.moves.length)
          : activePly > 0
            ? [activePly]
            : [],
      ),
  );
  useEffect(() => {
    if (
      completed ||
      standalonePuzzle ||
      (session.mode !== 'learn' && session.mode !== 'understand')
    )
      return;
    const resume = {
      variationId: variation.id,
      mode: session.mode,
      ply: activePly,
      visited: [...visitedMoves].sort((left, right) => left - right),
    };
    updateProgress((previous) => ({ ...previous, resume }));
  }, [
    activePly,
    visitedMoves,
    completed,
    standalonePuzzle,
    session.mode,
    variation.id,
    updateProgress,
  ]);
  useEffect(() => {
    if (isLearn && activePly > 0)
      setVisitedMoves((previous) =>
        previous.has(activePly) ? previous : new Set([...previous, activePly]),
      );
  }, [isLearn, activePly]);
  const allMovesVisited = visitedMoves.size >= variation.moves.length;
  const puzzles = useMemo(
    () => getPracticePositions(variation, learnerColor),
    [variation, learnerColor],
  );
  const currentPly = isPuzzle ? puzzles[puzzleIndex].ply : ply;
  const chess = createPosition(variation.moves, currentPly);
  const inspecting = inspectionPly !== null;
  const awaitingReply =
    autoLearn && !inspecting && ply < variation.moves.length && chess.turn() !== learnerColor;
  const learnInputLocked = autoLearn && (inspecting || awaitingReply);
  useEffect(() => {
    if (!awaitingReply) return;
    const pause = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 480;
    const timer = window.setTimeout(() => {
      setPly((current) => (current === activePly ? current + 1 : current));
      setWhyOpen(false);
      setHinted(false);
      setFeedback(null);
    }, pause);
    return () => window.clearTimeout(timer);
  }, [awaitingReply, activePly]);
  const fen = positionAfter || chess.fen();
  const currentMove = translatedMove(
    language,
    variation,
    Math.min(currentPly, variation.moves.length - 1),
    t,
  );
  const total = isPuzzle ? puzzles.length : Math.ceil((variation.moves.length - startingPly) / 2);
  const stageIndex = isLearn
    ? session.mode === 'understand'
      ? 1
      : 0
    : session.mode === 'recall'
      ? 2
      : session.mode === 'puzzle'
        ? 3
        : 4;
  const count = isLearn ? ply : isPuzzle ? puzzleIndex : Math.floor((ply - startingPly) / 2);
  const masterPractice = woodCourtyard && session.mode === 'review';
  const masterPassed = masterPractice && cleanCorrect / total >= MASTER_PASS_ACCURACY;
  const focusedMaster =
    masterPassed && !masterAlreadyPassed && progress.study?.activeId === variation.id;
  const resetQuestion = () => {
    setFeedback(null);
    setHinted(false);
    setSolved(false);
    setMistake(false);
    setPositionAfter(null);
    setWhyOpen(session.mode === 'understand');
  };
  const finish = () => {
    updateProgress((p) => {
      // Record the stage before marking Learn; legacy inference must not skip its successor.
      let updated =
        masterPractice && !masterPassed ? p : completeTrainingStage(p, variation.id, session.mode);
      if (session.mode === 'learn') {
        updated = markLearned(updated, variation.id);
        if (p.study?.activeId === variation.id && completedStageCount(p, variation.id) === 0)
          updated = creditStudyDay(updated);
      } else if (!isLearn) {
        updated = completeReview(updated, variation.id, cleanCorrect / total);
      }
      if (masterPassed) updated = completeStudy(updated, variation.id);
      return updated;
    });
    setCompleted(true);
  };
  const next = () => {
    if (autoLearn && inspecting) {
      setInspectionPly(null);
      setWhyOpen(false);
      return;
    }
    if (learnInputLocked) return;
    if (standalonePuzzle) {
      onAnotherPuzzle();
      return;
    }
    if (isLearn) {
      if (ply >= variation.moves.length) {
        if (allMovesVisited) finish();
        else
          setPly(
            Array.from({ length: variation.moves.length }, (_, i) => i + 1).find(
              (move) => !visitedMoves.has(move),
            )!,
          );
      } else {
        setPly((p) => p + 1);
        setWhyOpen(session.mode === 'understand');
        setFeedback(null);
        setHinted(false);
      }
    } else if (isPuzzle) {
      if (puzzleIndex + 1 >= puzzles.length) finish();
      else {
        setPuzzleIndex((p) => p + 1);
        resetQuestion();
      }
    } else {
      if (ply + 2 >= variation.moves.length) finish();
      else {
        setPly((p) => p + 2);
        resetQuestion();
      }
    }
  };
  const onMove = (from: Square, to: Square) => {
    if (solved || completed || learnInputLocked || (isLearn && ply >= variation.moves.length))
      return;
    const attempted = validateMove(fen, from, to);
    if (!attempted.legal) {
      setFeedback({
        kind: 'hint',
        title: 'That piece can’t move there.',
        body: 'Drag a piece to a highlighted square, or tap the piece and its destination.',
      });
      return;
    }
    const correct = attempted.san === currentMove.san;
    if (isLearn) {
      if (correct) {
        setPly((p) => p + 1);
        setWhyOpen(session.mode === 'understand');
        setHinted(false);
        setFeedback(null);
      } else {
        setHinted(true);
        setFeedback({
          kind: 'hint',
          title: 'Think about this opening’s next idea.',
          body: 'hint',
        });
      }
      return;
    }
    if (!standalonePuzzle) {
      updateProgress((p) => recordAttempt(p, variation.id, correct, hinted || mistake));
    }
    if (correct) {
      setSolved(true);
      setPositionAfter(attempted.fen!);
      if (!standalonePuzzle && !hinted && !mistake) setCleanCorrect((n) => n + 1);
      setFeedback({ kind: 'correct', title: 'That’s the idea!', body: 'explanation' });
    } else {
      setMistake(true);
      setHinted(true);
      setFeedback({
        kind: 'incorrect',
        title: 'A legal move. Try a different idea.',
        body: 'hint',
      });
    }
  };
  const showHint = () => {
    if (learnInputLocked || (isLearn && ply >= variation.moves.length)) return;
    setHinted(true);
    setFeedback({ kind: 'hint', title: 'A little nudge', body: 'hint' });
  };
  const expected = createPosition(
    variation.moves,
    Math.min(currentPly, variation.moves.length - 1),
  );
  const expectedMove = expected.move(currentMove.san);
  const displayMove = translatedMove(language, variation, Math.max(0, ply - 1), t);
  const lessonExplanation =
    ply === 0
      ? `${lesson?.description ?? t(variation.description)} ${t('You’ll explore {count} moves, then recall the {side} moves on the board.', { count: variation.moves.length, side: language === 'en' ? learnerSide.toLowerCase() : t(learnerSide) })}`
      : displayMove.explanation;
  const showMoveNotes = woodCourtyard && isLearn;
  const feedbackBody =
    feedback?.body === 'hint'
      ? currentMove.hint
      : feedback?.body === 'explanation'
        ? currentMove.explanation
        : t(feedback?.body ?? '');
  const replyStatus = t('{side} is replying…', { side: t(opponentSide) });
  const opponentReplied = autoLearn && !inspecting && ply > 0 && chess.turn() === learnerColor;
  const exploreMove = (move: number) => {
    if (autoLearn) {
      setInspectionPly(move === activePly ? null : move);
      setHinted(false);
      setFeedback(null);
    } else {
      setPly(move);
    }
    setWhyOpen(session.mode === 'understand');
  };
  // Learn: take back my last move (and the reply it drew), back to my previous turn.
  const learnerParity = learnerColor === 'w' ? 0 : 1;
  let undoPly: number | null = null;
  for (let p = activePly - 1; p >= startingPly; p--) {
    if (p % 2 === learnerParity) {
      undoPly = p;
      break;
    }
  }
  const undoMove = () => {
    if (undoPly === null) return;
    setInspectionPly(null);
    setPly(undoPly);
    setWhyOpen(false);
    setHinted(false);
    setFeedback(null);
  };
  const learned = getVariationProgress(progress, variation.id);
  const stageControls = (
    <TrainingStages
      completed={completedStageCount(progress, variation.id)}
      active={stageIndex}
      onSelect={(i) => {
        if (i === stageIndex) {
          if (i === 1) setWhyOpen(true);
          return;
        }
        const mode = trainingStages[i];
        onStart(variation.id, mode, mode === session.mode ? ply : undefined);
      }}
    />
  );
  const lessonControls = (
    <div className="lesson-controls">
      <button
        className="button secondary"
        disabled={ply === 0 || awaitingReply}
        onClick={() => exploreMove(ply - 1)}
        aria-label={t('Previous move')}
      >
        <ChevronLeft size={18} />
      </button>
      <Button onClick={next} disabled={awaitingReply}>
        {t(
          autoLearn
            ? inspecting
              ? 'Resume lesson'
              : awaitingReply
                ? replyStatus
                : ply >= variation.moves.length
                  ? 'Complete Learn'
                  : 'Show my move'
            : ply === 0
              ? 'Show the first move'
              : ply >= variation.moves.length
                ? !allMovesVisited
                  ? 'Continue lesson'
                  : session.mode === 'learn'
                    ? 'Complete Learn'
                    : 'Complete Understand'
                : 'Next move',
        )}
        <ArrowRight size={17} />
      </Button>
    </div>
  );
  const moveSequence = (
    <div className="move-sequence">
      {Array.from({ length: Math.ceil(variation.moves.length / 2) }, (_, i) => (
        <div key={i}>
          <span>{i + 1}.</span>
          {[i * 2, i * 2 + 1]
            .filter((idx) => idx < variation.moves.length)
            .map((idx) => (
              <button
                key={idx}
                className={idx + 1 === ply ? 'current' : idx < ply ? 'played' : ''}
                disabled={awaitingReply || (autoLearn && idx >= activePly)}
                onClick={() => exploreMove(idx + 1)}
                aria-label={t('Explore move {number}: {san}', {
                  number: idx + 1,
                  san: variation.moves[idx].san,
                })}
              >
                {variation.moves[idx].san}
              </button>
            ))}
        </div>
      ))}
    </div>
  );

  if (completed)
    return (
      <section className="completion">
        <CourtSeal />
        <div className="completion-art">
          <PalaceIcon name="crown" size={48} />
          <span>✦</span>
        </div>
        <div className="eyebrow">{t('One step stronger')}</div>
        <h1>
          {t(
            masterPractice
              ? masterPassed
                ? focusedMaster
                  ? 'Opening complete.'
                  : 'Master review passed.'
                : 'Ready for another try?'
              : session.mode === 'learn'
                ? 'The moves are familiar.'
                : isLearn
                  ? 'The ideas are yours.'
                  : 'Good moves. Real progress.',
          )}
        </h1>
        <p>
          {t(
            masterPractice
              ? masterPassed
                ? t('You passed Master in {variation}. You can revisit it any time in Review.', {
                    variation: variationName,
                  })
                : 'Find at least 80% of the moves on your first try without hints to pass Master.'
              : isLearn
                ? session.mode === 'learn'
                  ? t(
                      'You’ve explored the {variation}. Next, understand the idea behind every move.',
                      { variation: variationName },
                    )
                  : `You’ve explored every explanation. Now recall the moves yourself.`
                : 'Every thoughtful attempt helps the opening stick. Your next review is scheduled around how you did.',
          )}
        </p>
        <div className="completion-stats">
          <div>
            <span>{isLearn ? variation.moves.length : total}</span>
            <small>{t(isLearn ? 'moves explored' : 'positions practiced')}</small>
          </div>
          <div>
            <span>{isLearn ? t('Learning') : `${Math.round((cleanCorrect / total) * 100)}%`}</span>
            <small>{t(isLearn ? 'mastery stage' : 'first-try recall')}</small>
          </div>
          <div>
            <span>{t(learned.mastery)}</span>
            <small>{t('current mastery')}</small>
          </div>
        </div>
        <Button
          onClick={() => {
            if (focusedMaster) {
              onExit();
              return;
            }
            onStart(
              variation.id,
              session.mode === 'learn'
                ? 'understand'
                : isLearn
                  ? 'recall'
                  : session.mode === 'recall'
                    ? 'puzzle'
                    : 'review',
            );
          }}
        >
          {t(
            masterPractice
              ? focusedMaster
                ? 'Choose your next opening'
                : masterPassed
                  ? 'Review again'
                  : 'Try Master again'
              : isLearn
                ? session.mode === 'learn'
                  ? 'Understand the ideas'
                  : 'Try active recall'
                : session.mode === 'recall'
                  ? 'Put it into practice'
                  : 'Review the opening',
          )}
          <ArrowRight size={17} />
        </Button>
        <button className="text-link" onClick={onExit}>
          {t('Back to my journey')} <ArrowRight size={14} />
        </button>
      </section>
    );
  return (
    <div
      className={`training-page${woodCourtyard ? ' aligned-court' : ''}${standalonePuzzle ? ' opening-puzzles-court' : ''}${lessonRaised ? ' lesson-raised' : ''}`}
    >
      <div className="training-heading">
        <div>
          {standalonePuzzle ? (
            <div className="eyebrow training-breadcrumb">{t('Opening puzzles')}</div>
          ) : (
            <nav className="eyebrow training-breadcrumb" aria-label={t('Opening path')}>
              <button onClick={() => onOpening(opening)}>{t(opening.name)}</button>
              {variation.name.split(' · ').map((part, index, parts) => (
                <span key={`${index}-${part}`}>
                  <span aria-hidden="true">·</span>
                  <button
                    aria-label={
                      index === parts.length - 1
                        ? t('Learn {variation}', { variation: variationName })
                        : t('Browse {part}', { part: t(part) })
                    }
                    onClick={() =>
                      index === parts.length - 1
                        ? onStart(variation.id, 'learn')
                        : onOpening(opening, parts[0])
                    }
                  >
                    {t(part)}
                  </button>
                </span>
              ))}
            </nav>
          )}
          <h1>{t(opening.name)}</h1>
          <p>{variationName}</p>
        </div>
        <span className="badge">
          <Clock3 size={14} />{' '}
          {isLearn
            ? t('{current} / {total} moves', {
                current: Math.min(ply, variation.moves.length),
                total: variation.moves.length,
              })
            : t('{current} / {total} positions', { current: Math.min(count + 1, total), total })}
        </span>
      </div>
      {standalonePuzzle ? (
        <>
          <PuzzlePicker onAction={onExit} playing />
          <div className="progress-track puzzle-preview-track" aria-hidden="true" />
        </>
      ) : (
        <>
          {(woodCourtyard || compactCourt) && stageControls}
          <ProgressBar
            value={isLearn ? (ply / variation.moves.length) * 100 : (count / total) * 100}
          />
        </>
      )}
      <div className="training-grid">
        <TajAtlas
          opening={opening}
          onOpening={onOpening}
          onBrowse={standalonePuzzle ? undefined : onExit}
        >
          {!woodCourtyard && (
            <div className="court-brand">
              <Brand compact onHome={onHome} />
            </div>
          )}
          <CourtMilestones stats={getStats(progress)} />
          <TajPieceShelf onClick={onChoosePieces} />
          <HintLantern
            onClick={
              // Android: a second tap on the lantern folds the hint card away again.
              isAndroidApp && feedback?.kind === 'hint' ? () => setFeedback(null) : showHint
            }
            lit={isAndroidApp ? feedback?.kind === 'hint' : hinted}
            disabled={
              learnInputLocked || (!isLearn && solved) || (isLearn && ply >= variation.moves.length)
            }
          />
        </TajAtlas>
        <div className="training-board-panel">
          <div className="board-player">
            <span className="player-piece">
              <ChessPiece type="k" color={learnerColor === 'w' ? 'b' : 'w'} />
            </span>
            <div>
              <strong>{t(isLearn ? 'The other side' : 'Your opponent')}</strong>
              <span>{t(opponentSide === 'White' ? 'White pieces' : 'Black pieces')}</span>
            </div>
            <span className="player-tag">
              {t(isLearn && !autoLearn ? 'Follow along' : 'Automatic replies')}
            </span>
          </div>
          <ChessBoard
            fen={fen}
            interactive={isLearn ? !learnInputLocked && ply < variation.moves.length : !solved}
            onMove={onMove}
            lastMove={
              positionAfter
                ? { from: expectedMove.from, to: expectedMove.to }
                : getLastMove(variation.moves, currentPly)
            }
            hintSquare={hinted && feedback?.kind === 'hint' ? expectedMove.from : null}
            flipped={flipped}
          />
          <div className="board-player">
            {showMoveNotes && (
              <MoveNotes
                title={ply === 0 ? t('The starting position') : displayMove.title}
                explanation={lessonExplanation}
                why={ply > 0 ? displayMove.why : undefined}
              />
            )}
            <span className="player-piece white">
              <ChessPiece type="k" color={learnerColor} />
            </span>
            <div>
              <strong>{t('You')}</strong>
              <span>{t(learnerSide === 'White' ? 'White pieces' : 'Black pieces')}</span>
            </div>
            {autoLearn && (
              <button
                type="button"
                className="icon-button board-undo"
                onClick={undoMove}
                disabled={undoPly === null}
                aria-label={t('Take back my move')}
                title={t('Take back my move')}
              >
                <Undo2 size={17} />
              </button>
            )}
            <button
              className="icon-button"
              onClick={() => setFlipped((f) => !f)}
              aria-label={t('Flip chessboard')}
              title={t('Flip chessboard')}
            >
              <ArrowDownUp size={17} />
            </button>
            {woodCourtyard && <div className="court-board-hint-slot" />}
          </div>
          <div className="board-help" aria-live={autoLearn ? 'polite' : undefined}>
            <span>
              <span className="white-player-dot" />
              {autoLearn
                ? inspecting
                  ? t('Exploring a previous move')
                  : awaitingReply
                    ? replyStatus
                    : ply >= variation.moves.length
                      ? t('Line complete')
                      : t('Your turn · {side}', { side: t(learnerSide) })
                : isLearn
                  ? t('{side} to move', { side: t(chess.turn() === 'w' ? 'White' : 'Black') })
                  : solved
                    ? t('Well played')
                    : t('{side} to move', { side: t(learnerSide) })}
            </span>
            <span>
              {t(
                isLearn && !autoLearn
                  ? 'Try the move, or follow along below'
                  : 'Drag a piece, or tap → tap',
              )}
            </span>
          </div>
          {feedback && (
            <div className={`board-feedback ${feedback.kind}`} role="status">
              <span>
                {feedback.kind === 'correct' ? (
                  <PalaceIcon name="success" size={22} />
                ) : (
                  <PalaceIcon name="hint" size={22} />
                )}
              </span>
              <div>
                <strong>{t(feedback.title)}</strong>
                <p>{feedbackBody}</p>
              </div>
              {isAndroidApp && (
                // On phones the card floats over the board, so it must be dismissable.
                <button
                  type="button"
                  className="board-feedback__close"
                  aria-label={t('Close')}
                  onClick={() => setFeedback(null)}
                >
                  <X size={18} />
                </button>
              )}
            </div>
          )}
          {!woodCourtyard && !compactCourt && stageControls}
        </div>
        <div className="court-scholar">
          {isAndroidApp && (
            <button
              type="button"
              className="lesson-raise-toggle"
              aria-expanded={lessonRaised}
              onClick={() => setLessonRaised((raised) => !raised)}
            >
              {lessonRaised ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
              {t(lessonRaised ? 'Back to the board' : 'Read the full lesson')}
            </button>
          )}
          <div className="court-goal-dock">
            <DailyGoal progress={progress} stats={getStats(progress)} onSettings={onSettings} />
          </div>
          <div
            className={`lesson-panel${isLearn ? ' learn-layout' : ''}${standalonePuzzle ? ' puzzle-solve-panel' : ''}`}
          >
            <CourtPageTurn page={`${ply}-${puzzleIndex}-${solved}-${whyOpen}`} />
            {isLearn ? (
              <>
                {woodCourtyard && (
                  <div className="lesson-footer lesson-top-controls">{lessonControls}</div>
                )}
                <div className="lesson-content">
                  <div className="lesson-kicker">
                    <BookOpen size={17} />{' '}
                    {ply === 0
                      ? t('The starting position').toLocaleUpperCase(language)
                      : opponentReplied
                        ? t('{side} replied', { side: t(opponentSide) }).toLocaleUpperCase(language)
                        : t('Move {number} · {side}', {
                            number: Math.ceil(ply / 2),
                            side: t(ply % 2 === 1 ? 'White' : 'Black'),
                          }).toLocaleUpperCase(language)}
                  </div>
                  <h2>
                    {ply === 0
                      ? t('Meet the {variation}.', { variation: variationName })
                      : displayMove.title}
                  </h2>
                  {ply > 0 && (
                    <span className="move-badge">
                      {Math.ceil(ply / 2)}
                      {ply % 2 === 1 ? '.' : '...'} {displayMove.san}
                    </span>
                  )}
                  {woodCourtyard && moveSequence}
                  {!showMoveNotes && <p>{lessonExplanation}</p>}
                  <OpeningConnections
                    variation={variation}
                    ply={ply}
                    updated={
                      learned.learned &&
                      (learned.contentRevision ?? 1) < lessonRevision(variation.id)
                    }
                  />
                  {!showMoveNotes && ply > 0 && (
                    <button
                      className={`why-button ${whyOpen ? 'open' : ''}`}
                      onClick={() => setWhyOpen((w) => !w)}
                    >
                      <Lightbulb size={17} /> {t('Why this move?')}
                      <ChevronDown size={16} />
                    </button>
                  )}
                  {!showMoveNotes && whyOpen && (
                    <div className="why-explanation">
                      <span>{t('The idea behind the move').toLocaleUpperCase(language)}</span>
                      <p>{displayMove.why}</p>
                    </div>
                  )}
                  {!woodCourtyard && moveSequence}
                </div>
                <div className="lesson-footer">
                  {!woodCourtyard && lessonControls}
                  <div className="lesson-bottom-note">
                    <Lightbulb size={14} /> {t('Don’t rush. Understanding comes first.')}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="lesson-kicker">
                  {isPuzzle ? <Puzzle size={17} /> : <Target size={17} />}{' '}
                  {standalonePuzzle
                    ? t('Puzzle {current} of {total}', {
                        current: puzzleIndex + 1,
                        total,
                      }).toLocaleUpperCase(language)
                    : isPuzzle
                      ? t('Opening practice').toLocaleUpperCase(language)
                      : t('Active recall').toLocaleUpperCase(language)}
                </div>
                <h2>
                  {solved
                    ? standalonePuzzle
                      ? t('Puzzle solved.')
                      : t('A move with meaning.')
                    : isPuzzle
                      ? t('{side} to move. Which move continues your {variation} line?', {
                          side: t(learnerSide),
                          variation: variationName,
                        })
                      : t('What would you play?')}
                </h2>
                {!standalonePuzzle && (
                  <p>
                    {solved
                      ? t('You remembered the move. Take a moment to connect it with the idea.')
                      : isPuzzle
                        ? t(
                            'Use what you learned in the {opening}. Find the move that continues your {variation} line.',
                            { opening: t(opening.name), variation: variationName },
                          )
                        : t(
                            'The sequence is hidden. Recall the idea, then play the next move from the line.',
                          )}
                  </p>
                )}
                {!standalonePuzzle && (
                  <div className="recall-hidden">
                    <LockKeyhole size={17} />
                    <span>{t('The moves are in your memory now.')}</span>
                  </div>
                )}
                <div className="feedback-space" aria-live="polite">
                  {feedback ? (
                    <div className={`feedback ${feedback.kind}`}>
                      <span>
                        {feedback.kind === 'correct' ? (
                          <CheckCircle2 size={22} />
                        ) : (
                          <Lightbulb size={22} />
                        )}
                      </span>
                      <div>
                        <h3>{t(feedback.title)}</h3>
                        <p>{feedbackBody}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="quiet-prompt">
                      <span className="prompt-dot" />
                      <p>
                        {t('Take your time. Think about the center, development, and your king.')}
                      </p>
                    </div>
                  )}
                </div>
                {solved ? (
                  <>
                    <button className="why-button" onClick={() => setWhyOpen((w) => !w)}>
                      <Lightbulb size={17} /> {t('Why this move?')}
                      <ChevronDown size={16} />
                    </button>
                    {whyOpen && (
                      <div className="why-explanation">
                        <p>{currentMove.why}</p>
                      </div>
                    )}
                    <Button onClick={next}>
                      {t(
                        standalonePuzzle
                          ? 'Next puzzle'
                          : count + 1 >= total
                            ? 'Finish practice'
                            : isPuzzle
                              ? 'Next puzzle'
                              : 'See the reply & continue',
                      )}
                      <ArrowRight size={17} />
                    </Button>
                  </>
                ) : (
                  <button className="button secondary hint-button" onClick={showHint}>
                    <Lightbulb size={17} /> {t('I’d like a hint')}
                  </button>
                )}
                <div className="lesson-bottom-note">
                  <Leaf size={14} /> {t('A thoughtful attempt is a step forward.')}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function PageHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{children}</p>
      </div>
    </div>
  );
}
function PracticePage({
  progress,
  woodCourtyard,
  onSettings,
  onStart,
  puzzleSelection,
  onPuzzleStart,
  onMixedStart,
  onChoosePieces,
}: {
  progress: ProgressState;
  woodCourtyard: boolean;
  onSettings: () => void;
  onStart: (id: string, mode: Mode) => void;
  puzzleSelection?: PuzzleSelection;
  onPuzzleStart: (openingFilter: string) => void;
  onMixedStart: () => void;
  onChoosePieces: () => void;
}) {
  const [selectedId, setSelectedId] = useState(() =>
    woodCourtyard ? (puzzleSelection?.variationId ?? lastOpeningId()) : null,
  );
  const [openingFilter, setOpeningFilter] = useState(
    () =>
      puzzleSelection?.openingFilter ??
      openings.find((o) => o.available && o.variations.some((v) => v.id === selectedId))?.id ??
      openings[0].id,
  );
  const mixedPool = useMemo(() => getUnlockedMixedPuzzlePool(openings, progress), [progress]);
  const mixedSources = mixedPool.flatMap((puzzle) => puzzle.sources);
  const available = woodCourtyard
    ? learnedPuzzleEntries(openingFilter, progress)
    : distinctLessonEntries(
        openings.flatMap((o) =>
          o.available && (o.id === openingFilter || openingFilter === 'learned')
            ? o.variations
                .filter(
                  (v) =>
                    openingFilter !== 'learned' || getVariationProgress(progress, v.id).learned,
                )
                .map((v) => ({ o, v }))
            : [],
        ),
      );
  const selected = available.find(({ v }) => v.id === selectedId) ?? available[0];
  const openingName =
    openings.find(({ id }) => id === openingFilter)?.name ?? 'My learned variations';
  const side = selected?.o.side ?? 'White';
  const positions = selected ? getPracticePositions(selected.v, side === 'Black' ? 'b' : 'w') : [];
  const previousIndex =
    puzzleSelection?.variationId === selected?.v.id ? (puzzleSelection?.index ?? 0) : 0;
  const currentIndex = previousIndex < positions.length ? previousIndex : 0;
  const position = positions[currentIndex];
  const targetId = selected?.v.id ?? lastOpeningId();
  const mode = availableTrainingStage(progress, targetId, 'puzzle');
  const action =
    mode === 'puzzle'
      ? 'Start practice'
      : mode === 'understand'
        ? 'Understand this line'
        : mode === 'recall'
          ? 'Recall this line'
          : 'Learn this line first';
  const { language, t } = useLanguage();
  const stats = woodCourtyard ? getStats(progress) : null;

  return (
    <div
      className={`training-page puzzle-court${woodCourtyard ? ' aligned-court opening-puzzles-court' : ''}`}
    >
      <div className="training-heading">
        {woodCourtyard && <div className="eyebrow training-breadcrumb">{t('Opening puzzles')}</div>}
        <h1>{t(woodCourtyard ? openingName : 'Opening practice')}</h1>
        {selected &&
          (woodCourtyard ? (
            <p>{t(selected.v.name)}</p>
          ) : (
            <p>
              {t(selected.o.name)} · {t(selected.v.name)}
            </p>
          ))}
      </div>
      {woodCourtyard && (
        <>
          {position && <PuzzlePicker onAction={() => onPuzzleStart(openingFilter)} />}
          <div className="progress-track puzzle-preview-track" aria-hidden="true" />
        </>
      )}
      <div className="training-grid">
        <aside className="court-atlas-column">
          {stats && <CourtMilestones stats={stats} />}
          <section className="court-book court-atlas" aria-labelledby="puzzle-lines-title">
            <h2 id="puzzle-lines-title">
              {t(woodCourtyard ? 'Choose an opening' : 'Choose a line')}
            </h2>
            <label className="filter-control">
              <select
                aria-label={t('Filter puzzle openings')}
                value={openingFilter}
                onChange={(event) => {
                  setOpeningFilter(event.target.value);
                  setSelectedId(null);
                }}
              >
                {openings
                  .filter((o) => o.available)
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {t(o.name)}
                    </option>
                  ))}
                <option value="learned">{t('My learned variations')}</option>
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </label>
            {available.length > 0 && (
              <>
                <nav className="court-atlas-options" aria-label={t('Puzzle variations')}>
                  {available.map(({ v }) => (
                    <button
                      key={v.id}
                      type="button"
                      data-variation-id={v.id}
                      aria-pressed={selected?.v.id === v.id}
                      onClick={() => setSelectedId(v.id)}
                    >
                      {t(v.name)}
                    </button>
                  ))}
                </nav>
                <label className="filter-control puzzle-mobile-variation">
                  <select
                    aria-label={t('Choose puzzle variation')}
                    value={selected?.v.id}
                    onChange={(event) => setSelectedId(event.target.value)}
                  >
                    {available.map(({ v }) => (
                      <option key={v.id} value={v.id}>
                        {t(v.name)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={16} aria-hidden="true" />
                </label>
              </>
            )}
          </section>
          <TajPieceShelf onClick={onChoosePieces} />
        </aside>
        <div className="training-board-panel">
          {position ? (
            <>
              <div className="board-player">
                <span className="player-piece">
                  <ChessPiece type="k" color={side === 'White' ? 'w' : 'b'} />
                </span>
                <div>
                  <strong>{t('{side} to move', { side: t(side) })}</strong>
                  <span>
                    {t(
                      woodCourtyard
                        ? 'Puzzle preview'
                        : mode === 'puzzle'
                          ? 'First practice position'
                          : 'Practice preview',
                    )}
                  </span>
                </div>
              </div>
              <ChessBoard fen={position.fen} flipped={side === 'Black'} />
            </>
          ) : (
            <section className="lesson-panel">
              <h2>{t(woodCourtyard ? 'No eligible puzzles yet' : 'No learned variations yet')}</h2>
              <p>
                {t(
                  woodCourtyard
                    ? 'Learn a variation from the third onward to unlock puzzles for this opening.'
                    : 'Choose an opening from the list to see its practice positions.',
                )}
              </p>
            </section>
          )}
        </div>
        <div className="court-scholar">
          {stats && (
            <div className="court-goal-dock">
              <DailyGoal progress={progress} stats={stats} onSettings={onSettings} />
            </div>
          )}
          {selected && position && (
            <section className="lesson-panel puzzle-lesson">
              <div className="lesson-kicker">
                <Puzzle size={17} aria-hidden="true" />
                {woodCourtyard
                  ? t('Puzzle {current} of {total}', {
                      current: currentIndex + 1,
                      total: positions.length,
                    }).toLocaleUpperCase(language)
                  : t(mode === 'puzzle' ? 'Practice' : 'Next step').toLocaleUpperCase(language)}
              </div>
              <h2>{t(woodCourtyard ? 'Find the next move' : selected.v.name)}</h2>
              <p>
                {woodCourtyard
                  ? t('{side} to move. Which move continues your {variation} line?', {
                      side: t(side),
                      variation: t(selected.v.name),
                    })
                  : t(selected.v.description)}
              </p>
              {!woodCourtyard && (
                <p className="practice-meta">
                  {t('{count} positions · Play as {side}', {
                    count: positions.length,
                    side: t(side),
                  })}
                </p>
              )}
              {!woodCourtyard && (
                <div className="lesson-footer">
                  {mode !== 'puzzle' && (
                    <p>{t('Complete Learn, Understand and Recall to unlock Practice.')}</p>
                  )}
                  <Button onClick={() => onStart(targetId, mode)}>
                    {t(action)} <ArrowRight size={17} aria-hidden="true" />
                  </Button>
                </div>
              )}
            </section>
          )}
          <MixedPracticeCard
            puzzleLabels={woodCourtyard}
            positionCount={mixedPool.length}
            openingCount={new Set(mixedSources.map((source) => source.openingId)).size}
            variationCount={
              new Set(mixedSources.map((source) => progressId(source.variationId))).size
            }
            onStart={onMixedStart}
          />
        </div>
      </div>
    </div>
  );
}
function ReviewPage({
  progress,
  onStart,
  onChooseOpening,
  onDailyReview,
  now,
}: {
  progress: ProgressState;
  onStart: (id: string, mode: Mode) => void;
  onChooseOpening?: () => void;
  onDailyReview?: (id: string) => void;
  now: Date;
}) {
  const { t } = useLanguage();
  const queue = getReviewQueue(progress);
  const learned = Object.values(progress.variations).filter((v) => v.learned);
  const italian = openings.find((o) => o.available)!;
  const studyIds = new Map<string, string>();
  if (onDailyReview && progress.study) {
    for (const [key, line] of Object.entries(progress.study.lines)) {
      const id = line.variationId ?? key;
      if (studyCompletedOn(progress, id)) studyIds.set(key, id);
    }
    const activeId = progress.study.activeId;
    if (activeId) studyIds.set(progressId(activeId), activeId);
  }
  const dailyReviews = [...studyIds.values()].flatMap((id) => {
    const selected = studyVariation(id);
    const count = dueStudyQuestions(progress, id, now).length;
    return selected && count ? [{ ...selected, count }] : [];
  });
  return (
    <>
      <PageHeading eyebrow={t('A little repetition. Lasting confidence.')} title={t('Review')}>
        {t('Your practice adapts to you. The trickier lines come back sooner.')}
      </PageHeading>
      {dailyReviews.length > 0 && (
        <div className="review-list daily-study-list" aria-label={t('Position reviews')}>
          {dailyReviews.map(({ opening, variation, count }) => (
            <section key={variation.id} className="review-card">
              <div>
                <span className="eyebrow">{t(opening.name)}</span>
                <h2>{t(variation.name)}</h2>
                <p>
                  {t(count === 1 ? '{count} position to review' : '{count} positions to review', {
                    count,
                  })}
                </p>
              </div>
              <Button onClick={() => onDailyReview?.(variation.id)}>
                {t('Review positions')} <ArrowRight size={16} />
              </Button>
            </section>
          ))}
        </div>
      )}
      {queue.length === 0 && dailyReviews.length === 0 ? (
        <section className="empty-state">
          <span className="empty-icon">
            <PalaceIcon name="review" size={40} />
          </span>
          <h2>{t(learned.length ? 'All caught up.' : 'Your review journey starts here.')}</h2>
          <p>
            {t(
              learned.length
                ? 'Your next reviews are scheduled. You can revisit an opening whenever you like.'
                : 'Learn your first variation, then come back to make it second nature.',
            )}
          </p>
          <Button
            onClick={
              learned.length === 0 && onChooseOpening
                ? onChooseOpening
                : () =>
                    onStart(
                      learned[0]?.variationId || italian.variations[0].id,
                      learned.length ? 'review' : 'learn',
                    )
            }
          >
            {learned.length
              ? t('Practice anyway')
              : onChooseOpening
                ? t('Choose an opening')
                : t('Learn the Italian Game')}
            <ArrowRight size={17} />
          </Button>
        </section>
      ) : (
        <div className="review-list">
          {queue.map((p, i) => {
            const v = getVariation(p.variationId);
            if (!v) return null;
            return (
              <section key={p.variationId} className="review-card">
                <span className="review-number">0{i + 1}</span>
                <div>
                  <span className="eyebrow">
                    {t(
                      openings.find((o) => o.variations.some((line) => line.id === v.id))?.name ??
                        '',
                    )}
                  </span>
                  <h2>{t(v.name)}</h2>
                  <p>
                    {p.correct === 0
                      ? t('Your first recall is ready.')
                      : t('{percent}% move accuracy · Let’s strengthen this line.', {
                          percent: Math.round((p.correct / p.attempts) * 100),
                        })}
                  </p>
                </div>
                <span className="badge">{t(p.mastery)}</span>
                <Button onClick={() => onStart(v.id, 'review')}>
                  {t('Review')} <ArrowRight size={16} />
                </Button>
              </section>
            );
          })}
        </div>
      )}
      <section className="review-explainer">
        <Lightbulb size={21} />
        <div>
          <h3>{t('Just before you forget.')}</h3>
          <p>
            {t(
              'New and challenging variations return sooner. Consistent, unassisted recall gradually extends the time between reviews.',
            )}
          </p>
        </div>
      </section>
    </>
  );
}
function ProgressPage({
  progress,
  stats,
  onSettings,
  onStart,
}: {
  progress: ProgressState;
  stats: ReturnType<typeof getStats>;
  onSettings: () => void;
  onStart: (id: string, mode: Mode) => void;
}) {
  const { t } = useLanguage();
  const [openingFilter, setOpeningFilter] = useState(openings[0].id);
  const entries = openings
    .filter((o) => o.available)
    .flatMap((o) => o.variations.map((v) => ({ o, v, p: getVariationProgress(progress, v.id) })));
  const weakest = distinctLessonEntries(
    entries
      .filter(({ p }) => p.attempts > 0)
      .sort((a, b) => a.p.correct / a.p.attempts - b.p.correct / b.p.attempts),
  );
  const visibleEntries =
    openingFilter === 'all'
      ? distinctLessonEntries(entries)
      : entries.filter(({ o }) => o.id === openingFilter);
  const learnedInSelection = visibleEntries.filter(({ p }) => p.learned).length;
  return (
    <>
      <PageHeading eyebrow={t('Small steps add up')} title={t('Your progress')}>
        {t('Every idea understood and every move recalled is progress.')}
      </PageHeading>
      <div className="stats-grid">
        {[
          {
            icon: Trophy,
            value: `${stats.overallMastery}%`,
            label: 'Overall mastery',
            detail: 'Across started variations',
          },
          {
            icon: Target,
            value: stats.attempts ? `${stats.accuracy}%` : '—',
            label: 'Move accuracy',
            detail: t('{count} practice attempts', { count: stats.attempts }),
          },
          {
            icon: BookOpen,
            value: String(stats.learnedCount),
            label: 'Variations learned',
            detail: 'Ideas explored move by move',
          },
          {
            icon: Flame,
            value: String(stats.streak),
            label: 'Day streak',
            detail: 'A habit worth keeping',
          },
        ].map(({ icon: Icon, value, label, detail }) => (
          <section className="stat-card" key={label}>
            <Icon size={21} />
            <strong>{value}</strong>
            <h3>{t(label)}</h3>
            <p>{t(detail)}</p>
          </section>
        ))}
      </div>
      <div className="progress-grid">
        <section className="mastery-card">
          <div className="section-heading">
            <div>
              <h2>{t('Your repertoire, growing')}</h2>
              <p>
                {t('{learned} / {total} variations learned. Mastery follows.', {
                  learned: learnedInSelection,
                  total: visibleEntries.length,
                })}
              </p>
            </div>
            <label className="filter-control">
              <select
                aria-label={t('Filter progress openings')}
                value={openingFilter}
                onChange={(e) => setOpeningFilter(e.target.value)}
              >
                {openings
                  .filter((o) => o.available)
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {t(o.name)}
                    </option>
                  ))}
                <option value="all">{t('All openings')}</option>
              </select>
              <ChevronDown size={16} />
            </label>
          </div>
          {visibleEntries.map(({ o, v, p }) => (
            <div className="mastery-row" key={v.id}>
              <div>
                <h3>{t(v.name)}</h3>
                <span>{t(o.name)}</span>
              </div>
              <div className="mastery-steps">
                {['New', 'Learning', 'Familiar', 'Good', 'Mastered'].map((m, i) => (
                  <span
                    key={m}
                    className={
                      i <= ['New', 'Learning', 'Familiar', 'Good', 'Mastered'].indexOf(p.mastery)
                        ? 'filled'
                        : ''
                    }
                    title={t(m)}
                  />
                ))}
                <small>{t(p.mastery)}</small>
              </div>
              <button
                className="icon-button"
                onClick={() => onStart(v.id, p.learned ? 'review' : 'learn')}
                aria-label={t('Practice {opening}: {variation}', {
                  opening: t(o.name),
                  variation: t(v.name),
                })}
              >
                <ArrowRight size={17} />
              </button>
            </div>
          ))}
          <div className="mastery-legend">
            <span>{t('New')}</span>
            <span>{t('Learning')}</span>
            <span>{t('Familiar')}</span>
            <span>{t('Good')}</span>
            <span>{t('Mastered')}</span>
          </div>
        </section>
        <DailyGoal progress={progress} stats={stats} onSettings={onSettings} />
      </div>
      <section className="weakest-card">
        <h2>{t('A little extra attention')}</h2>
        <p>
          {t(
            weakest.length
              ? 'These variations could use another thoughtful visit.'
              : 'Your trickiest variations will appear here as you practice.',
          )}
        </p>
        {weakest.slice(0, 3).map(({ o, v, p }) => (
          <button key={v.id} onClick={() => onStart(v.id, 'review')}>
            <span>
              <strong>{t(v.name)}</strong>
              <small>
                {t(o.name)} ·{' '}
                {t('{percent}% accuracy', { percent: Math.round((p.correct / p.attempts) * 100) })}
              </small>
            </span>
            <span>
              {t('Practice')} <ArrowRight size={15} />
            </span>
          </button>
        ))}
      </section>
    </>
  );
}
