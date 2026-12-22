import {
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { Chess, type Square } from 'chess.js';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Lightbulb,
  Shuffle,
  Target,
  Trophy,
} from 'lucide-react';
import { validateMove } from '../domain/chess';
import { translatedMove } from '../domain/lesson-copy';
import { getVariation } from '../domain/openings';
import { useLanguage } from '../ui/Language';
import {
  resolveMixedPuzzleAnswer,
  type MixedPracticeQuestion,
  type MixedPuzzleSource,
} from '../domain/mixed-practice';
import { recordAttempt, type ProgressState } from '../domain/progress';
import { ChessBoard } from './ChessBoard';
import { ChessPiece } from './ChessPiece';
import { HintLantern, CourtPageTurn, CourtSeal } from './TajCourtyard';
import '../ui/mixed-practice.css';

export interface MixedPracticeCardProps {
  puzzleLabels?: boolean;
  positionCount: number;
  openingCount: number;
  variationCount: number;
  onStart: () => void;
}

export function MixedPracticeCard({
  puzzleLabels = false,
  positionCount,
  openingCount,
  variationCount,
  onStart,
}: MixedPracticeCardProps) {
  const { language, t } = useLanguage();
  const available = positionCount > 0;
  const roundSize = Math.min(10, positionCount);

  return (
    <section className="lesson-panel puzzle-mix" aria-labelledby="mixed-practice-card-title">
      <div className="lesson-kicker">
        <Shuffle size={17} aria-hidden="true" />
        {t(puzzleLabels ? 'Mixed puzzles' : 'Mixed practice').toLocaleUpperCase(language)}
      </div>
      <h2 id="mixed-practice-card-title">{t('Shuffle your openings')}</h2>
      {available ? (
        <>
          <p>
            {t('{positions} positions from {variations} in {openings}. {size} per round.', {
              positions: positionCount,
              variations: t(variationCount === 1 ? '{count} line' : '{count} lines', {
                count: variationCount,
              }),
              openings: t(openingCount === 1 ? '{count} opening' : '{count} openings', {
                count: openingCount,
              }),
              size: roundSize,
            })}
          </p>
          <div className="lesson-footer">
            <button type="button" className="button primary" onClick={onStart}>
              {t(puzzleLabels ? 'Start mixed puzzles' : 'Start mixed practice')}{' '}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </>
      ) : (
        <p>
          {t(
            puzzleLabels
              ? 'Complete Recall in any opening to unlock mixed puzzles.'
              : 'Complete Recall in any opening to unlock mixed practice.',
          )}
        </p>
      )}
    </section>
  );
}

export interface MixedPracticeProps {
  questions: MixedPracticeQuestion[];
  boardHint?: boolean;
  updateProgress: Dispatch<SetStateAction<ProgressState>>;
  onExit: () => void;
  onRestart?: () => void;
  daily?: {
    label: string;
    streak: number;
    wasAssisted: (ply: number) => boolean;
    onAssistance: (ply: number) => void;
    onAnswer: (ply: number, firstTry: boolean) => void;
  };
}

interface SolvedPosition {
  puzzleId: string;
  firstTry: boolean;
}

export function MixedPractice({
  questions,
  boardHint = false,
  updateProgress,
  onExit,
  onRestart,
  daily,
}: MixedPracticeProps) {
  const { language, t } = useLanguage();
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<SolvedPosition[]>([]);
  const [practicedVariations, setPracticedVariations] = useState<string[]>([]);
  const solvedIds = useRef(new Set<string>());
  const practicedIds = useRef(new Set<string>());
  const question = questions[index];
  const total = questions.length;
  const firstTryCount = results.filter((result) => result.firstTry).length;
  const accuracy = results.length ? Math.round((firstTryCount / results.length) * 100) : 0;

  function rememberAttempt(variationId: string) {
    if (practicedIds.current.has(variationId)) return;
    practicedIds.current.add(variationId);
    setPracticedVariations((previous) => [...previous, variationId]);
  }

  function rememberSolved(result: SolvedPosition) {
    if (solvedIds.current.has(result.puzzleId)) return;
    solvedIds.current.add(result.puzzleId);
    setResults((previous) => [...previous, result]);
  }

  function restart() {
    solvedIds.current.clear();
    practicedIds.current.clear();
    setResults([]);
    setPracticedVariations([]);
    setIndex(0);
    onRestart?.();
  }

  if (total === 0) {
    return (
      <section className="mixed-practice mixed-empty empty-state">
        <div className="empty-icon">
          <BookOpen size={32} aria-hidden="true" />
        </div>
        <h1>{t('Your next idea starts with a lesson.')}</h1>
        <p>
          {t(
            'Learn an opening variation to fill your mixed practice with positions you understand.',
          )}
        </p>
        <button type="button" className="button primary" onClick={onExit}>
          {t('Back to puzzles')} <ArrowRight size={18} aria-hidden="true" />
        </button>
      </section>
    );
  }

  if (!question) {
    return (
      <section className="mixed-practice mixed-summary completion">
        <CourtSeal />
        <div className="completion-art">
          <Trophy size={42} strokeWidth={1.5} aria-hidden="true" />
        </div>
        <div className="mixed-kicker">
          {daily
            ? t(daily.label)
            : t('A little practice, lasting ideas').toLocaleUpperCase(language)}
        </div>
        <h1>{t(daily ? 'Daily review complete.' : 'Round complete.')}</h1>
        <p>
          {daily
            ? t('We scheduled your next review for each position.')
            : t('You recognized positions from your repertoire and put the ideas into play.')}
        </p>
        <dl className="mixed-summary-stats">
          <div>
            <dd>
              {results.length}
              <span> / {total}</span>
            </dd>
            <dt>{t('Positions solved')}</dt>
          </div>
          <div>
            <dd>{accuracy}%</dd>
            <dt>{t('First-try accuracy')}</dt>
          </div>
          <div>
            <dd>{daily ? daily.streak : practicedVariations.length}</dd>
            <dt>{t(daily ? 'Day streak' : 'Variations practiced')}</dt>
          </div>
        </dl>
        <p className="mixed-summary-note">
          {t(
            'First-try accuracy counts moves played correctly without a hint or an earlier mistake.',
          )}
        </p>
        <div className="mixed-summary-actions">
          {onRestart && (
            <button type="button" className="button primary" onClick={restart}>
              <Shuffle size={18} aria-hidden="true" /> {t('Practice another mix')}
            </button>
          )}
          <button
            type="button"
            className={`button ${daily ? 'primary' : 'secondary'}`}
            onClick={onExit}
          >
            {t(daily ? 'Back to review' : 'Back to puzzles')}{' '}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className={`mixed-practice training-page${daily ? ' daily-review' : ''}`}>
      <button type="button" className="back-link" onClick={onExit}>
        <ArrowLeft size={17} aria-hidden="true" /> {t(daily ? 'Back to review' : 'Back to puzzles')}
      </button>
      <div className="training-heading">
        <div>
          <div className="mixed-kicker">
            {daily ? (
              <BookOpen size={16} aria-hidden="true" />
            ) : (
              <Shuffle size={16} aria-hidden="true" />
            )}
            {t(daily ? 'Daily review' : 'Mixed opening practice').toLocaleUpperCase(language)}
          </div>
          <h1>{t(daily ? question.focus.openingName : 'Play from memory.')}</h1>
          <p>
            {daily
              ? t(daily.label)
              : t('{side} to move. Play a move you’ve learned.', { side: t(question.focus.side) })}
          </p>
        </div>
        <span className="badge mixed-round-count">
          {t('Position {current} of {total}', { current: index + 1, total })}
        </span>
      </div>
      <div
        className="progress-track mixed-round-progress"
        role="progressbar"
        aria-label={t('Positions solved this round')}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={results.length}
      >
        <span style={{ width: `${(results.length / total) * 100}%` }} />
      </div>
      <MixedPracticePosition
        key={question.puzzle.id}
        question={question}
        boardHint={boardHint}
        updateProgress={updateProgress}
        lastPosition={index + 1 === total}
        daily={daily}
        onAttempt={rememberAttempt}
        onSolved={rememberSolved}
        onNext={() => setIndex((current) => current + 1)}
      />
    </div>
  );
}

interface PositionProps {
  question: MixedPracticeQuestion;
  boardHint: boolean;
  updateProgress: Dispatch<SetStateAction<ProgressState>>;
  lastPosition: boolean;
  daily?: MixedPracticeProps['daily'];
  onAttempt: (variationId: string) => void;
  onSolved: (result: SolvedPosition) => void;
  onNext: () => void;
}

interface PositionFeedback {
  kind: 'correct' | 'hint' | 'illegal';
  title: string;
  body: string;
}

function MixedPracticePosition({
  question,
  boardHint,
  updateProgress,
  lastPosition,
  daily,
  onAttempt,
  onSolved,
  onNext,
}: PositionProps) {
  const { language, t } = useLanguage();
  const { puzzle, focus } = question;
  const [fen, setFen] = useState(puzzle.fen);
  const [matchedSource, setMatchedSource] = useState<MixedPuzzleSource | null>(null);
  const focusVariation = getVariation(focus.variationId);
  const focusMove = focusVariation
    ? translatedMove(language, focusVariation, focus.ply, t)
    : focus.move;
  const matchedVariation = matchedSource && getVariation(matchedSource.variationId);
  const matchedMove =
    matchedSource &&
    (matchedVariation
      ? translatedMove(language, matchedVariation, matchedSource.ply, t)
      : matchedSource.move);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [feedback, setFeedback] = useState<PositionFeedback | null>(null);
  const [hintVisible, setHintVisible] = useState(false);
  const [whyOpen, setWhyOpen] = useState(false);
  const solvedLock = useRef(false);
  const nextLock = useRef(false);
  const legalAttempts = useRef(0);
  const assisted = useRef(daily?.wasAssisted(focus.ply) ?? false);
  const side = focus.side;
  const opponent = side === 'White' ? 'Black' : 'White';
  const hintSquare = useMemo(() => {
    try {
      return new Chess(puzzle.fen).move(focus.move.san, { strict: true }).from;
    } catch {
      return null;
    }
  }, [puzzle.fen, focus.move.san]);

  function showHint() {
    if (solvedLock.current) return;
    assisted.current = true;
    daily?.onAssistance(focus.ply);
    setHintVisible(true);
    setFeedback({ kind: 'hint', title: 'Look for the idea.', body: 'hint' });
  }

  function submitMove(from: Square, to: Square) {
    if (solvedLock.current) return;
    const validation = validateMove(puzzle.fen, from, to);
    if (!validation.legal || !validation.san || !validation.fen) {
      setFeedback({
        kind: 'illegal',
        title: 'That move isn’t legal here.',
        body: 'Drag a piece to a highlighted square, or select the piece and its destination.',
      });
      return;
    }

    const source = resolveMixedPuzzleAnswer(question, validation.san);
    const firstTry = legalAttempts.current === 0 && !assisted.current;
    legalAttempts.current += 1;
    const attemptTime = new Date();

    if (!source) {
      assisted.current = true;
      daily?.onAssistance(focus.ply);
      onAttempt(focus.variationId);
      updateProgress((previous) =>
        recordAttempt(previous, focus.variationId, false, true, attemptTime, !daily),
      );
      setHintVisible(true);
      setFeedback({ kind: 'hint', title: 'Try the idea again.', body: 'hint' });
      return;
    }

    solvedLock.current = true;
    const wasAssisted = assisted.current;
    onAttempt(source.variationId);
    updateProgress((previous) =>
      recordAttempt(previous, source.variationId, true, wasAssisted, attemptTime, !daily),
    );
    setFen(validation.fen);
    setLastMove({ from, to });
    setMatchedSource(source);
    setFeedback({
      kind: 'correct',
      title: 'Well played!',
      body: 'You remembered a move from your learned repertoire.',
    });
    onSolved({ puzzleId: puzzle.id, firstTry });
    daily?.onAnswer(focus.ply, firstTry);
  }

  function nextPosition() {
    if (!solvedLock.current || nextLock.current) return;
    nextLock.current = true;
    onNext();
  }

  return (
    <div className="training-grid mixed-position-grid">
      <div className="training-board-panel">
        <div className="board-player">
          <span className="player-piece">
            <ChessPiece type="k" color={side === 'White' ? 'b' : 'w'} />
          </span>
          <div>
            <strong>{t('The other side')}</strong>
            <span>{t(opponent === 'White' ? 'White pieces' : 'Black pieces')}</span>
          </div>
        </div>
        <ChessBoard
          fen={fen}
          onMove={submitMove}
          interactive={!matchedSource}
          flipped={side === 'Black'}
          lastMove={lastMove}
          hintSquare={hintVisible && !matchedSource ? hintSquare : null}
        />
        <div className="board-player">
          <span className="player-piece">
            <ChessPiece type="k" color={side === 'White' ? 'w' : 'b'} />
          </span>
          <div>
            <strong>{t('You')}</strong>
            <span>{t(side === 'White' ? 'White pieces' : 'Black pieces')}</span>
          </div>
          <span className="player-tag">{t(matchedSource ? 'Well played' : 'Your move')}</span>
          {boardHint && <div className="court-board-hint-slot" />}
        </div>
        <div className="board-help">
          <span>
            {matchedSource ? t('Position solved') : t('{side} to move', { side: t(side) })}
          </span>
          <span>{t('Drag a piece, or tap → tap')}</span>
        </div>
        {feedback && (
          <div
            className={`board-feedback ${feedback.kind === 'correct' ? 'correct' : 'hint'}`}
            role="status"
            aria-live="polite"
          >
            {feedback.kind === 'correct' ? (
              <CheckCircle2 size={20} aria-hidden="true" />
            ) : (
              <Lightbulb size={20} aria-hidden="true" />
            )}
            <div>
              <strong>{t(feedback.title)}</strong>
              <p>{feedback.body === 'hint' ? focusMove.hint : t(feedback.body)}</p>
            </div>
          </div>
        )}
      </div>
      <div className="court-scholar">
        <section className="lesson-panel mixed-lesson-panel" aria-labelledby="mixed-position-title">
          <CourtPageTurn page={`${Boolean(matchedSource)}-${whyOpen}`} />
          <div className="lesson-kicker">
            <Target size={17} aria-hidden="true" />{' '}
            {t(matchedSource ? 'The idea you remembered' : 'Read the position').toLocaleUpperCase(
              language,
            )}
          </div>
          <h2 id="mixed-position-title">
            {matchedMove
              ? matchedMove.title
              : t('{side} to move. What would you play?', { side: t(side) })}
          </h2>
          {matchedSource && matchedMove ? (
            <>
              <div className="mixed-source" aria-label={t('Opening revealed')}>
                <span>{t(matchedSource.openingName)}</span>
                <strong>{t(matchedSource.variationName)}</strong>
              </div>
              <span className="move-badge">{matchedMove.san}</span>
              <p>{matchedMove.explanation}</p>
              <button
                type="button"
                className={`why-button ${whyOpen ? 'open' : ''}`}
                aria-expanded={whyOpen}
                aria-controls="mixed-move-why"
                onClick={() => setWhyOpen((open) => !open)}
              >
                <Lightbulb size={18} aria-hidden="true" /> {t('Why this move?')}{' '}
                <ChevronDown size={17} aria-hidden="true" />
              </button>
              {whyOpen && (
                <div className="why-explanation" id="mixed-move-why">
                  <span>{t('The idea behind the move').toLocaleUpperCase(language)}</span>
                  <p>{matchedMove.why}</p>
                </div>
              )}
              <button type="button" className="button primary" onClick={nextPosition}>
                {t(
                  lastPosition ? (daily ? 'Finish daily review' : 'Finish round') : 'Next position',
                )}{' '}
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            </>
          ) : (
            <>
              <p>
                {t(
                  'Look for a move you’ve learned. Think about what it develops, protects, or prepares.',
                )}
              </p>
              {!daily && (
                <div className="mixed-position-note">
                  <Shuffle size={20} aria-hidden="true" />
                  <span>
                    {t('The opening is revealed after you play a move from your repertoire.')}
                  </span>
                </div>
              )}
              <button type="button" className="button secondary hint-button" onClick={showHint}>
                <Lightbulb size={18} aria-hidden="true" />{' '}
                {t(hintVisible ? 'Read the hint again' : 'Show a hint')}
              </button>
            </>
          )}
        </section>
        <HintLantern onClick={showHint} lit={hintVisible} disabled={Boolean(matchedSource)} />
      </div>
    </div>
  );
}
