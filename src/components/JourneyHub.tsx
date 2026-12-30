import { useEffect, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  BookOpen,
  Check,
  Crown,
  Flame,
  Gem,
  Lightbulb,
  Map,
  Shield,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { useJourney } from '../ui/Journey';
import { useJourneyCopy } from '../ui/journey-copy';
import { useLanguage } from '../ui/Language';
import { usePieceSet } from '../ui/PieceSetContext';
import { pieceSets } from '../ui/pieceSets';
import { puzzlePool, canAccessVariation, RULES } from '../domain/journey';
import { openings } from '../domain/openings';
import { ChessBoard } from './ChessBoard';
import { ChessPiece } from './ChessPiece';
import { JourneyRequirements } from './JourneyRequirements';
import type { ProgressState } from '../domain/progress';
import './journey.css';
import { isAndroidApp } from '../ui/native-platform';
import { useAccount } from '../ui/Account';
import AccountPanel from './AccountPanel';

export type JourneyTab = 'sefer' | 'treasure' | 'league';
const leagueNames = ['Bronze', 'Silver', 'Gold', 'Emerald', 'Crown'];
export function JourneyWallet({ onOpen }: { onOpen: (tab: JourneyTab) => void }) {
  const journey = useJourney(),
    j = useJourneyCopy();
  if (!journey?.state) return null;
  return (
    <div className="journey-wallet">
      <button onClick={() => onOpen('sefer')} title={j('Focus')} aria-label={j('Focus')}>
        <Zap size={15} />
        <b>{journey.state.energy}</b>
        <small>/25</small>
      </button>
      <button
        onClick={() => onOpen('treasure')}
        title={j('Mahal Seals')}
        aria-label={j('Mahal Seals')}
      >
        <Gem size={15} />
        <b>{journey.state.seals}</b>
      </button>
      <button
        onClick={() => onOpen('league')}
        title={j('Weekly league')}
        aria-label={j('Weekly league')}
      >
        <Trophy size={15} />
        <b>{journey.state.points}</b>
      </button>
    </div>
  );
}
export function JourneyHub({
  initialTab = 'sefer',
  onLearn,
  onDaily,
  progress,
}: {
  progress?: ProgressState;
  initialTab?: JourneyTab;
  onLearn: (id?: string) => void;
  onDaily: () => void;
}) {
  const journey = useJourney()!,
    j = useJourneyCopy(),
    { t, language } = useLanguage(),
    { choosePieceSet } = usePieceSet();
  const [tab, setTab] = useState<JourneyTab>(initialTab),
    [nickname, setNickname] = useState(''),
    [rules, setRules] = useState(false);
  useEffect(() => setTab(initialTab), [initialTab]);
  useEffect(() => {
    if (journey?.state) setNickname(journey.state.nickname);
  }, [journey?.state?.nickname]);
  const state = journey?.state;
  const { user } = useAccount();
  if (isAndroidApp && !user) return <div className="journey-hub">
    <section className="parchment">
      <h2>{j('Sign in for expeditions and your collection')}</h2>
      <p>{j('Free lessons work offline. Sign in with Google to use Focus, Mahal Seals, expeditions and leagues.')}</p>
      <AccountPanel/>
      <button className="button" onClick={() => onLearn()}>{j('Learn a free variation')}</button>
    </section>
  </div>;
  if (!state)
    return (
      <div className="journey-hub">
        <section className="parchment">
          <h2>{j('Waiting for account sync…')}</h2>
          {journey?.error && (
            <p role="alert">
              {j('Could not reach the server. Learning and daily reviews remain available.')}
            </p>
          )}
          <button
            className="button"
            disabled={journey?.busy}
            onClick={() => void journey?.refresh()}
          >
            {j('Try again')}
          </button>
          <button className="button" onClick={() => onLearn()}>
            {j('Learn an opening')}
          </button>
        </section>
      </div>
    );
  const { busy, error, action } = journey,
    run = state.run,
    q = run?.questions[run.index];
  const active = run?.phase === 'playing' || run?.phase === 'upgrade';
  const pool = puzzlePool(state);
  const minutes = Math.max(
    1,
    Math.ceil((RULES.rechargeMs - (journey.serverNow - state.rechargeAt)) / 60000),
  );
  const rows = journey.rows,
    rank = rows.find((r) => r.self)?.rank ?? 1;
  const message = {
    correct: 'Correct!',
    wrong: 'Wrong answer · 3 focus.',
    shielded: 'Protected! Focus was saved.',
    illegal: 'Illegal move. No focus used.',
    blocked: 'Focus has run out. Your expedition will wait here.',
  }[journey.message];
  const perform = (name: string, data?: Record<string, unknown>) => void action(name, data);
  return (
    <div className="journey-hub">
      <nav className="journey-tabs" aria-label={j('Expeditions')}>
        {(
          [
            ['sefer', 'Expeditions', Map],
            ['treasure', 'Treasury', Gem],
            ['league', 'Weekly league', Trophy],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            className={'button ' + (tab === id ? 'primary' : '')}
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => setTab(id)}
          >
            <Icon size={17} />
            {j(label)}
          </button>
        ))}
      </nav>
      {error && (
        <p className="warning" role="alert">
          {j(
            error === 'NOT_ENOUGH_SEALS'
              ? 'Not enough seals.'
              : error === 'NO_ENERGY'
                ? 'Focus has run out. Your expedition will wait here.'
                : error === 'NOT_ENOUGH_POSITIONS'
                  ? 'At least eight eligible positions are needed. Complete Recall in variations 3 and above.'
                  : 'Could not reach the server. Learning and daily reviews remain available.',
          )}{' '}
          <button className="text-button" onClick={() => void journey.refresh()}>
            {j('Try again')}
          </button>
        </p>
      )}
      {tab === 'sefer' && (
        <>
          <div className="page-heading">
            <div>
              <span className="eyebrow">{j('Expeditions')}</span>
              <h1>{j('Choose a path. Leave your mark.')}</h1>
              <p>{j('Your learned openings become a new journey each time.')}</p>
            </div>
            <button className="text-button" onClick={() => setRules(!rules)}>
              {j('Reward rules')}
            </button>
          </div>
          {rules && (
            <section className="parchment journey-rules">
              <p>
                {j(
                  'First eligible solution each day: 2 seals. First Master: 20. Three daily review positions: 5. First expedition win each day: 10.',
                )}
              </p>
              <p>{j('Five different first-try, unassisted solutions earn 3 focus.')}</p>
            </section>
          )}
          {!active ? (
            <div className="lobby-grid">
              <section className="parchment expedition-intro">
                <span className="eyebrow">
                  <Map size={17} />
                  {j('Expeditions')}
                </span>
                <h2>{j('Eight positions. Two gifts. One journey.')}</h2>
                <p>
                  {j(
                    'Solve eight random positions from learned variations 3 and above. Choose an upgrade after positions 3 and 6. Three mistakes end the expedition; earned rewards stay yours.',
                  )}
                </p>
                <div className="route">
                  {Array.from({ length: 8 }, (_, i) => (
                    <div key={i} className={i === 2 || i === 5 ? 'gift' : ''}>
                      {i === 7 ? (
                        <Crown size={22} />
                      ) : i === 2 || i === 5 ? (
                        <Sparkles size={20} />
                      ) : (
                        i + 1
                      )}
                    </div>
                  ))}
                </div>
                {run && (
                  <div className={'run-result ' + run.phase}>
                    <strong>
                      {j(
                        run.phase === 'won'
                          ? 'Expedition complete!'
                          : 'This expedition has ended. Your rewards are safe.',
                      )}
                    </strong>
                    <span>
                      +{run.earnedSeals} {j('Mahal Seals')} · +{run.earnedPoints}{' '}
                      {j('League points')}
                    </span>
                  </div>
                )}
                {(pool.length < 8 || state.energy <= 0) && (
                  <JourneyRequirements
                    state={state}
                    progress={progress}
                    minutes={minutes}
                    onLearn={onLearn}
                    onTreasury={() => setTab('treasure')}
                  />
                )}
                {pool.length >= 8 ? (
                  <button
                    className="button primary"
                    disabled={busy || state.energy <= 0}
                    onClick={() => perform('start')}
                  >
                    {j('Start an expedition')}
                  </button>
                ) : (
                  <>
                    <button className="button primary" onClick={() => onLearn()}>
                      {j('Learn an opening')}
                    </button>
                  </>
                )}
                {state.legacy && (
                  <p className="small muted">
                    {j('Your previous openings and piece sets have been preserved.')}
                  </p>
                )}
              </section>
              <aside className="side-stack">
                <section className="parchment energy-card">
                  <span className="eyebrow">{j('Focus')}</span>
                  <h3>
                    <Zap />
                    {state.energy}
                    <small>/25</small>
                  </h3>
                  <div className="energy-meter">
                    <span style={{ width: state.energy * 4 + '%' }} />
                  </div>
                  <p>
                    {j(state.energy === 25 ? 'Focus is full.' : 'Next focus in {minutes} min.', {
                      minutes,
                    })}
                  </p>
                  <p>{j('A legal wrong answer costs 3 focus. Illegal moves cost nothing.')}</p>
                  <p>{j('Restore 1 focus every 15 minutes, up to 25. Offline time counts too.')}</p>
                  <span className="streak">
                    <Flame size={19} />
                    {state.streak} / 5
                  </span>
                  <p>{j('Five different first-try, unassisted solutions earn 3 focus.')}</p>
                  <p className="small muted">{j('Rewarded ads are not connected yet.')}</p>
                  <button className="button" onClick={onDaily}>
                    {j('Free daily review')}
                  </button>
                </section>
                <section className="parchment league-mini">
                  <span className="eyebrow">{j('Your weekly position')}</span>
                  <h3>
                    <Trophy /> {j(leagueNames[state.league])}
                  </h3>
                  <div>
                    <b>#{rank}</b>
                    <span>
                      {state.points} {j('League points')}
                    </span>
                  </div>
                  <button className="text-button" onClick={() => setTab('league')}>
                    {j('Weekly league')}
                  </button>
                </section>
              </aside>
            </div>
          ) : (
            run &&
            q && (
              <div className="play-grid">
                <aside className="parchment journey-card">
                  <span className="eyebrow">{j('Expeditions')}</span>
                  <h2>{j('Stop {number} of 8', { number: run.index + 1 })}</h2>
                  <div className="vertical-route">
                    {run.questions.map((_, i) => (
                      <div
                        key={i}
                        className={
                          i < run.index || (i === run.index && run.solved)
                            ? 'done'
                            : i === run.index
                              ? 'current'
                              : ''
                        }
                      >
                        <b>{i < run.index ? <Check size={17} /> : i + 1}</b>
                        <span>
                          {i === 2 || i === 5 ? (
                            <Sparkles size={16} />
                          ) : i === 7 ? (
                            <Crown size={16} />
                          ) : null}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p>
                    <Gem />+{run.earnedSeals}
                  </p>
                  <p>
                    <Trophy />+{run.earnedPoints}
                  </p>
                  <button className="text-button" disabled={busy} onClick={() => perform('leave')}>
                    {j('Leave expedition')}
                  </button>
                </aside>
                <section className="board-column">
                  <div className="board-caption">
                    <span>{t(q.focus.openingName)}</span>
                    <strong>{t(q.focus.variationName)}</strong>
                    <small>{t(q.focus.side)}</small>
                  </div>
                  <div className="board-frame">
                    <ChessBoard
                      fen={
                        run.solved
                          ? (() => {
                              const game = new Chess(q.puzzle.fen);
                              game.move(run.answerSan || q.focus.move.san);
                              return game.fen();
                            })()
                          : q.puzzle.fen
                      }
                      interactive={
                        !busy && !run.solved && run.phase === 'playing' && state.energy > 0
                      }
                      flipped={q.focus.side === 'Black'}
                      onMove={(from: Square, to: Square) => perform('move', { from, to })}
                      hintSquare={
                        run.assisted ? new Chess(q.puzzle.fen).move(q.focus.move.san).from : null
                      }
                    />
                  </div>
                  <div className="board-foot">
                    <span>
                      <Flame size={16} />
                      {state.streak}
                    </span>
                    <span>
                      {j('Protection')}: {run.shields} · {j('Bounty')} +{run.bounty}
                    </span>
                  </div>
                </section>
                <aside className="side-stack">
                  <section className="parchment move-card">
                    <span className="eyebrow">
                      {j('Stop {number} of 8', { number: run.index + 1 })}
                    </span>
                    <h2>{j(run.solved ? 'The path is open.' : 'What is your next move?')}</h2>
                    <div className="mistakes" aria-label={j('Mistakes')}>
                      {[0, 1, 2].map((i) => (
                        <span key={i} className={i < run.errors ? 'used' : ''}>
                          ×
                        </span>
                      ))}
                      <small>{run.errors}/3</small>
                    </div>
                    {message && (
                      <p role="status" className="journey-feedback">
                        {j(message)}
                      </p>
                    )}
                    {run.assisted && (
                      <div className="hint">
                        <Lightbulb />
                        <span>
                          {t(q.focus.move.hint)}
                          <b>{q.focus.move.san}</b>
                        </span>
                      </div>
                    )}
                    {run.solved ? (
                      <button
                        className="button primary"
                        disabled={busy}
                        onClick={() => perform('next')}
                      >
                        {j(run.index === 7 ? 'Finish expedition' : 'Next stop')}
                      </button>
                    ) : (
                      <button
                        className="button"
                        disabled={busy || run.assisted || state.energy <= 0}
                        onClick={() => perform('hint')}
                      >
                        <Lightbulb size={17} />
                        {j('Show hint')}
                      </button>
                    )}
                  </section>
                  <section className="parchment energy-card">
                    <h3>
                      <Zap />
                      {state.energy}
                      <small>/25</small>
                    </h3>
                    <div className="energy-meter">
                      <span style={{ width: state.energy * 4 + '%' }} />
                    </div>
                    <p>
                      {j(state.energy === 25 ? 'Focus is full.' : 'Next focus in {minutes} min.', {
                        minutes,
                      })}
                    </p>
                    {state.energy <= 0 && (
                      <p role="status">{j('Focus has run out. Your expedition will wait here.')}</p>
                    )}
                    <p className="small">{j('Rewarded ads are not connected yet.')}</p>
                    <button className="button" onClick={onDaily}>
                      {j('Free daily review')}
                    </button>
                  </section>
                </aside>
              </div>
            )
          )}
        </>
      )}
      {tab === 'treasure' && (
        <>
          <div className="page-heading">
            <div>
              <span className="eyebrow">{j('Treasury')}</span>
              <h1>{j('Your rewards stay with you.')}</h1>
              <p>{j('New variations and piece sets, earned through play.')}</p>
            </div>
            <span className="balance">
              <Gem />
              {state.seals}
              <small>{j('Mahal Seals')}</small>
            </span>
          </div>
          <div className="section-heading">
            <h2>{j('Piece collection')}</h2>
          </div>
          <div className="set-grid">
            {pieceSets.map((set) => (
              <section
                key={set.id}
                className={'parchment set-card ' + (state.selectedSet === set.id ? 'equipped' : '')}
              >
                <div className="piece-preview">
                  {(['k', 'q', 'b', 'n', 'r', 'p'] as const).map((type, i) => (
                    <ChessPiece key={type} type={type} color={i % 2 ? 'b' : 'w'} setId={set.id} />
                  ))}
                </div>
                <h3>{t(set.name)}</h3>
                <p>{t(set.material)}</p>
                <button
                  className={'button ' + (state.selectedSet === set.id ? 'primary' : '')}
                  disabled={
                    busy ||
                    state.selectedSet === set.id ||
                    (!state.sets.includes(set.id) && state.seals < 40)
                  }
                  onClick={() =>
                    void action('set', { id: set.id }).then((ok) => {
                      if (ok) choosePieceSet(set.id);
                    })
                  }
                >
                  {j(
                    state.selectedSet === set.id
                      ? 'Using'
                      : state.sets.includes(set.id)
                        ? 'Use'
                        : 'Unlock · {cost} seals',
                    { cost: 40 },
                  )}
                </button>
              </section>
            ))}
          </div>
          <div className="section-heading">
            <h2>{j('Learn an opening')}</h2>
            <span>
              {j('All openings open. First variation free; others {cost} seals each.', {
                cost: RULES.variationCost,
              })}
            </span>
          </div>
          <div className="opening-grid">
            {openings
              .filter((o) => o.available)
              .map((o, i) => (
                <section key={o.id} className="parchment opening-tile">
                  <ChessPiece
                    type={(['n', 'r', 'b', 'q', 'p'] as const)[i % 5]}
                    color={o.side === 'Black' ? 'b' : 'w'}
                  />
                  <h3>{t(o.name)}</h3>
                  <small>
                    {t(o.side)} · {o.variations.length}
                  </small>
                  <button className="button" onClick={() => onLearn(o.variations[0].id)}>
                    {j('First variation free')}
                  </button>
                  <details className="variation-shop">
                    <summary>{t('Choose a variation')}</summary>
                    <ul>
                      {o.variations.map((v, index) => {
                        const owned = canAccessVariation(state, v.id);
                        return (
                          <li key={v.id}>
                            <span>
                              {index + 1}. {t(v.name)}
                            </span>
                            <button
                              className="button"
                              disabled={busy || (!owned && state.seals < RULES.variationCost)}
                              onClick={() => {
                                if (owned) onLearn(v.id);
                                else void action('variation', { id: v.id });
                              }}
                            >
                              {owned
                                ? t('Open lesson')
                                : j('Unlock · {cost} seals', { cost: RULES.variationCost })}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                </section>
              ))}
          </div>
        </>
      )}
      {tab === 'league' && (
        <>
          <div className="page-heading">
            <div>
              <span className="eyebrow">{j('Weekly league')}</span>
              <h1>{j('Your weekly position')}</h1>
              <p>
                {j(
                  'Real players only. Top two players with points advance on Monday, Türkiye time.',
                )}
              </p>
            </div>
          </div>
          <div className="league-layout">
            <section className="parchment league-profile">
              <div className="league-emblem">
                <Trophy size={56} />
              </div>
              <span className="eyebrow">{j(leagueNames[state.league])}</span>
              <h2>{state.nickname}</h2>
              <label>
                {j('Display name')}
                <input
                  maxLength={24}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                />
              </label>
              <button
                className="button"
                disabled={busy || !nickname.trim() || nickname === state.nickname}
                onClick={() => perform('nickname', { name: nickname })}
              >
                {j('Save name')}
              </button>
              <div className="rank-number">
                #{rank}
                <small>
                  {state.points} {j('League points')}
                </small>
              </div>
              <div className="league-ladder">
                {leagueNames.map((n, i) => (
                  <span key={n} className={i === state.league ? 'active' : ''}>
                    {j(n)}
                  </span>
                ))}
              </div>
            </section>
            <section className="parchment leaderboard">
              <div className="section-heading">
                <h2>{j(leagueNames[state.league])}</h2>
                <span>{rows.length}/10</span>
              </div>
              <ol>
                {rows.map((r) => (
                  <li key={r.rank} className={r.self ? 'self' : ''}>
                    <span className="place">{r.rank <= 2 ? <Crown size={18} /> : r.rank}</span>
                    <span className="avatar">{r.name[0]}</span>
                    <span>
                      {r.name}
                      {r.self && <small>{j('You')}</small>}
                    </span>
                    <b>{r.points}</b>
                  </li>
                ))}
              </ol>
              {rows.length < 10 && (
                <p className="small muted">
                  {j('Players will appear here as they join your league.')}
                </p>
              )}
            </section>
          </div>
          {state.weeks.length > 0 && (
            <section className="parchment week-history">
              <h3>{j('Previous weeks')}</h3>
              {state.weeks.map((w) => (
                <p key={w.week}>
                  {w.week} · {j(leagueNames[w.league])} · #{w.rank} · {w.points}{' '}
                  {w.promoted && '· ' + j('Promoted')}
                </p>
              ))}
            </section>
          )}
        </>
      )}
      {run?.phase === 'upgrade' && tab === 'sefer' && (
        <div className="modal-shade">
          <section
            className="parchment upgrade-modal"
            role="dialog"
            aria-modal="true"
            aria-label={j('Choose a gift for your journey.')}
          >
            <span className="eyebrow">{j('Expeditions')}</span>
            <h2>{j('Choose a gift for your journey.')}</h2>
            <p>{j('Your rewards stay with you.')}</p>
            <div className="upgrade-options">
              {(
                [
                  [
                    'shield',
                    'Protection',
                    'Protects focus from one wrong answer. The mistake still counts.',
                    Shield,
                  ],
                  ['renew', 'Renewal', 'Restore 3 focus now, up to 25.', Zap],
                  [
                    'bounty',
                    'Bounty',
                    'Earn 1 extra seal for each later eligible solution in this expedition.',
                    Gem,
                  ],
                ] as const
              ).map(([id, name, text, Icon], i) => (
                <button
                  key={id}
                  autoFocus={i === 0}
                  disabled={busy}
                  onClick={() => perform('upgrade', { id })}
                >
                  <span>
                    <Icon size={34} />
                  </span>
                  <h3>{j(name)}</h3>
                  <p>{j(text)}</p>
                  <b>{j('Choose')}</b>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
