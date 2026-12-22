import { Chess, type Square } from 'chess.js';
import { sendWelcome, type MailEnv } from './welcome-email';
import { openings, getVariation } from '../src/domain/openings';
import { parseProgress } from '../src/domain/storage';
import {
  createInitialProgress,
  getVariationProgress,
  type ProgressState,
} from '../src/domain/progress';
import { completedStageCount } from '../src/domain/training';
import { progressId } from '../src/domain/catalog-identity';
import { isPieceSetId, pieceSets } from '../src/ui/pieceSetIds';
import {
  initialJourney,
  tick,
  weekKey,
  chooseOpening,
  canAccessVariation,
  unlockVariation,
  buySet,
  puzzlePool,
  startRun,
  playRunMove,
  nextQuestion,
  chooseUpgrade,
  useHint,
  claimDaily,
  type JourneyState,
} from '../src/domain/journey';

type Statement = {
  bind: (...args: unknown[]) => Statement;
  first: <T = Record<string, unknown>>() => Promise<T | null>;
  all: <T = Record<string, unknown>>() => Promise<{ results: T[] }>;
  run: () => Promise<{ meta: { changes: number } }>;
};
export type Database = {
  prepare: (sql: string) => Statement;
  batch: (statements: Statement[]) => Promise<{ meta: { changes: number } }[]>;
};
type Env = MailEnv & { DB: Database; ASSETS: { fetch: (request: Request) => Promise<Response> } };
type Identity = { uid: string; email?: string };
type Stored = { uid: string; revision: number; state_json: string };
type Score = { uid: string; nickname: string; points: number; cohort: number; league: number };
export type Dependencies = {
  identify: (token: string) => Promise<Identity>;
  progress: (uid: string, token: string) => Promise<ProgressState>;
  now: () => number;
};
class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const PROJECT = 'chessmahal-ff8ba';
let keys: { expires: number; keys: (JsonWebKey & { kid: string })[] } | undefined;
const decode = (part: string) =>
  Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export async function identify(token: string): Promise<Identity> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || token.length > 12000) throw new Error();
    const head = JSON.parse(new TextDecoder().decode(decode(parts[0])));
    const body = JSON.parse(new TextDecoder().decode(decode(parts[1])));
    const time = Date.now() / 1000;
    if (
      head.alg !== 'RS256' ||
      typeof head.kid !== 'string' ||
      body.aud !== PROJECT ||
      body.iss !== 'https://securetoken.google.com/' + PROJECT ||
      typeof body.sub !== 'string' ||
      !body.sub ||
      body.sub.length > 128 ||
      !Number.isFinite(body.exp) ||
      body.exp <= time ||
      !Number.isFinite(body.iat) ||
      body.iat > time + 30 ||
      !Number.isFinite(body.auth_time) ||
      body.auth_time > time + 30 ||
      body.firebase?.sign_in_provider !== 'google.com'
    )
      throw new Error();
    if (!keys || keys.expires < Date.now() || !keys.keys.some((k) => k.kid === head.kid)) {
      const response = await fetch(
        'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
      );
      if (!response.ok) throw new ApiError(503, 'AUTH_UNAVAILABLE');
      const data = (await response.json()) as { keys: (JsonWebKey & { kid: string })[] };
      keys = {
        keys: data.keys,
        expires:
          Date.now() +
          Math.min(
            3600,
            Number(response.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1]) || 300,
          ) *
            1000,
      };
    }
    const jwk = keys.keys.find((k) => k.kid === head.kid);
    if (!jwk) throw new Error();
    const key = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    if (
      !(await crypto.subtle.verify(
        'RSASSA-PKCS1-v1_5',
        key,
        decode(parts[2]),
        new TextEncoder().encode(parts[0] + '.' + parts[1]),
      ))
    )
      throw new Error();
    if (body.email_verified !== true || typeof body.email !== 'string' || !body.email.includes('@'))
      throw new ApiError(403, 'EMAIL_NOT_VERIFIED');
    return { uid: body.sub, email: body.email };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(401, 'SIGN_IN_REQUIRED');
  }
}
async function readProgress(uid: string, token: string) {
  const response = await fetch(
    'https://firestore.googleapis.com/v1/projects/' +
      PROJECT +
      '/databases/(default)/documents/players/' +
      encodeURIComponent(uid),
    { headers: { Authorization: 'Bearer ' + token } },
  );
  if (response.status === 404) return createInitialProgress();
  if (!response.ok) throw new ApiError(503, 'PROGRESS_UNAVAILABLE');
  const data = (await response.json()) as { fields?: { progressJson?: { stringValue?: string } } };
  const progress = parseProgress(data.fields?.progressJson?.stringValue ?? '');
  if (!progress) throw new ApiError(503, 'PROGRESS_UNAVAILABLE');
  return progress;
}
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
const dayKey = (now: number) => new Date(now + 3 * 3600000).toISOString().slice(0, 10);
function progressFacts(progress: ProgressState, state: JourneyState) {
  const allowed = openings
    .filter((o) => o.available)
    .map((o) => ({
      ...o,
      variations: o.variations.filter((v) => canAccessVariation(state, v.id)),
    }));
  return {
    learned: allowed.flatMap((o) =>
      o.variations.filter((v) => completedStageCount(progress, v.id) >= 3).map((v) => v.id),
    ),
    masters: allowed.flatMap((o) =>
      o.variations
        .filter((v) => completedStageCount(progress, v.id) >= 5)
        .map((v) => progressId(v.id)),
    ),
  };
}
async function rollWeek(db: Database, uid: string, state: JourneyState, now: number) {
  const week = weekKey(now);
  if (week <= state.week) return state;
  const old = await db
    .prepare('SELECT uid,nickname,points,cohort,league FROM journey_scores WHERE uid=? AND week=?')
    .bind(uid, state.week)
    .first<Score>();
  let rank = 0;
  if (old) {
    const higher = await db
      .prepare(
        'SELECT COUNT(*) AS total FROM journey_scores WHERE week=? AND league=? AND cohort=? AND (points>? OR (points=? AND uid<?))',
      )
      .bind(state.week, old.league, old.cohort, old.points, old.points, uid)
      .first<{ total: number }>();
    rank = (higher?.total ?? 0) + 1;
  }
  const promoted = !!old && old.points > 0 && rank <= 2 && state.league < 4;
  return {
    ...state,
    week,
    points: 0,
    weekRewards: {},
    streak: 0,
    league: state.league + Number(promoted),
    weeks: old
      ? [
          { week: state.week, points: old.points, rank, league: state.league, promoted },
          ...state.weeks,
        ].slice(0, 12)
      : state.weeks,
  };
}
export async function ranking(db: Database, uid: string, state: JourneyState) {
  const own = await db
    .prepare('SELECT uid,nickname,points,cohort,league FROM journey_scores WHERE uid=? AND week=?')
    .bind(uid, state.week)
    .first<Score>();
  if (!own) return [];
  const result = await db
    .prepare(
      'SELECT uid,nickname,points,cohort,league FROM journey_scores WHERE week=? AND league=? AND cohort=? ORDER BY points DESC,uid ASC LIMIT 10',
    )
    .bind(state.week, own.league, own.cohort)
    .all<Score>();
  return result.results.map((row, index) => ({
    name: row.nickname,
    points: row.points,
    self: row.uid === uid,
    rank: index + 1,
  }));
}
async function save(db: Database, uid: string, revision: number, state: JourneyState, now: number) {
  // D1 batch is transactional. The score is read from the canonical wallet, never the request.
  const result = await db.batch([
    db
      .prepare(
        'UPDATE journey_wallets SET state_json=?,revision=revision+1,updated_at=? WHERE uid=? AND revision=?',
      )
      .bind(JSON.stringify(state), now, uid, revision),
    db
      .prepare(
        `INSERT INTO journey_scores(uid,week,league,cohort,nickname,points)
      SELECT uid,json_extract(state_json,'$.week'),json_extract(state_json,'$.league'),
      (SELECT COUNT(*)/10 FROM journey_scores WHERE week=json_extract(w.state_json,'$.week') AND league=json_extract(w.state_json,'$.league')),
      json_extract(state_json,'$.nickname'),json_extract(state_json,'$.points') FROM journey_wallets w WHERE uid=?
      ON CONFLICT(uid,week) DO UPDATE SET nickname=excluded.nickname,points=excluded.points`,
      )
      .bind(uid),
  ]);
  return result[0].meta.changes === 1;
}
const defaults: Dependencies = { identify, progress: readProgress, now: Date.now };
export function createWorker(deps: Dependencies = defaults) {
  return {
    async fetch(request: Request, env: Env): Promise<Response> {
      const url = new URL(request.url);
      if (!url.pathname.startsWith('/api/journey') && url.pathname !== '/api/account/welcome')
        return env.ASSETS.fetch(request);
      if (url.pathname === '/api/journey/health') {
        try {
          if (!env.DB) throw Error();
          await env.DB.prepare('SELECT uid FROM journey_wallets LIMIT 1').first();
          await env.DB.prepare('SELECT uid FROM account_welcome LIMIT 1').first();
          return json({
            ok: true,
            version: 3,
            storage: 'ready',
            rewardedAds: false,
            access: 'variations',
            focusRechargeMinutes: 15,
            verifiedEmailRequired: true,
            welcomeEmailConfigured: !!env.RESEND_API_KEY && !!env.WELCOME_EMAIL_FROM,
          });
        } catch {
          return json({ ok: false, storage: 'unavailable' }, 503);
        }
      }
      try {
        if (url.pathname !== '/api/journey' && url.pathname !== '/api/account/welcome')
          return json({ error: 'NOT_FOUND' }, 404);
        if (request.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);
        const origin = request.headers.get('Origin');
        if (origin && origin !== url.origin) throw new ApiError(403, 'ORIGIN_NOT_ALLOWED');
        const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
        if (!token) throw new ApiError(401, 'SIGN_IN_REQUIRED');
        const identity = await deps.identify(token),
          uid = identity.uid;
        const raw = await request.text();
        if (raw.length > 12000) throw new ApiError(413, 'REQUEST_TOO_LARGE');
        const body = JSON.parse(raw) as Record<string, unknown>;
        if (url.pathname === '/api/account/welcome') {
          if (!env.DB) throw new ApiError(503, 'STORAGE_UNAVAILABLE');
          const result = await sendWelcome(
            env.DB,
            identity,
            typeof body.language === 'string' ? body.language : 'en',
            env,
            deps.now(),
          );
          return json(result);
        }
        if (
          typeof body.action !== 'string' ||
          typeof body.requestId !== 'string' ||
          body.requestId.length > 100 ||
          body.requestId.length < 8
        )
          throw new ApiError(400, 'INVALID_REQUEST');
        if (!env.DB) throw new ApiError(503, 'STORAGE_UNAVAILABLE');
        const now = deps.now();
        let progress: ProgressState | undefined;
        const needsProgress = ['sync', 'start'].includes(body.action);
        if (needsProgress) progress = await deps.progress(uid, token);
        for (let retry = 0; retry < 5; retry++) {
          let stored = await env.DB.prepare(
            'SELECT uid,revision,state_json FROM journey_wallets WHERE uid=?',
          )
            .bind(uid)
            .first<Stored>();
          if (!stored) {
            progress ??= await deps.progress(uid, token);
            const legacy = Object.values(progress.variations).some(
              (v) => v.learned || v.attempts > 0 || v.successfulReviews > 0,
            );
            let first = initialJourney(now);
            if (legacy) {
              const owned = openings.filter((o) => o.available).map((o) => o.id);
              first = {
                ...first,
                variationIds: [
                  ...new Set(
                    openings
                      .filter((o) => o.available)
                      .flatMap((o) => o.variations.map((v) => progressId(v.id))),
                  ),
                ],
              };
              const facts = progressFacts(progress, first);
              first = {
                ...first,
                legacy: true,
                openingIds: owned,
                sets: pieceSets.map((s) => s.id) as JourneyState['sets'],
                selectedSet: isPieceSetId(body.currentSet) ? body.currentSet : 'carved-wood',
                selectedOpening:
                  openings.find((o) =>
                    o.variations.some(
                      (v) => v.id === (progress!.study?.activeId ?? progress!.resume?.variationId),
                    ),
                  )?.id ?? owned[0],
                learned: facts.learned,
                mastered: [...new Set(facts.masters)],
              };
            }
            await env.DB.prepare(
              'INSERT OR IGNORE INTO journey_wallets(uid,revision,state_json,created_at,updated_at) VALUES(?,1,?,?,?)',
            )
              .bind(uid, JSON.stringify(first), now, now)
              .run();
            stored = await env.DB.prepare(
              'SELECT uid,revision,state_json FROM journey_wallets WHERE uid=?',
            )
              .bind(uid)
              .first<Stored>();
          }
          if (!stored) throw new ApiError(503, 'STORAGE_UNAVAILABLE');
          let state = await rollWeek(env.DB, uid, tick(JSON.parse(stored.state_json), now), now);
          if (state.requests?.includes(body.requestId))
            return json({ state, rows: await ranking(env.DB, uid, state), serverNow: now });
          let message = '';
          if (progress) {
            const facts = progressFacts(progress, state);
            const fresh = [...new Set(facts.masters)].filter((id) => !state.mastered.includes(id));
            const today = dayKey(now);
            const reviews = Object.values(progress.study?.lines ?? {})
              .filter((l) => canAccessVariation(state, l.variationId ?? ''))
              .flatMap((l) =>
                Object.entries(l.positions)
                  .filter(([, p]) => p.reviewedOn === today)
                  .map(([ply]) => progressId(l.variationId ?? '') + ':' + ply),
              );
            state = {
              ...state,
              learned: facts.learned,
              mastered: [...new Set([...state.mastered, ...facts.masters])],
              seals: state.seals + fresh.length * 20,
            };
            if (new Set(reviews).size >= 3) state = claimDaily(state, now);
          }
          switch (body.action) {
            case 'sync':
              break;
            case 'opening': {
              if (typeof body.id !== 'string') throw new ApiError(400, 'INVALID_REQUEST');
              const next = chooseOpening(state, body.id);
              if (next === state) throw new ApiError(409, 'NOT_ENOUGH_SEALS');
              state = next;
              break;
            }
            case 'variation': {
              if (
                typeof body.id !== 'string' ||
                !openings.some((o) => o.available && o.variations.some((v) => v.id === body.id))
              )
                throw new ApiError(400, 'INVALID_REQUEST');
              const next = unlockVariation(state, body.id);
              if (next === state) throw new ApiError(409, 'NOT_ENOUGH_SEALS');
              state = next;
              break;
            }
            case 'set': {
              if (!isPieceSetId(body.id)) throw new ApiError(400, 'INVALID_REQUEST');
              const next = buySet(state, body.id);
              if (next === state) throw new ApiError(409, 'NOT_ENOUGH_SEALS');
              state = next;
              break;
            }
            case 'start': {
              if (state.energy <= 0) throw new ApiError(409, 'NO_ENERGY');
              if (puzzlePool(state).length < 8) throw new ApiError(409, 'NOT_ENOUGH_POSITIONS');
              state = startRun(state, now);
              break;
            }
            case 'move': {
              if (
                typeof body.from !== 'string' ||
                typeof body.to !== 'string' ||
                !/^[a-h][1-8]$/.test(body.from) ||
                !/^[a-h][1-8]$/.test(body.to)
              )
                throw new ApiError(400, 'INVALID_REQUEST');
              const result = playRunMove(state, body.from as Square, body.to as Square, now);
              state = result.state;
              message = result.kind;
              break;
            }
            case 'next':
              state = nextQuestion(state, now);
              break;
            case 'hint':
              state = useHint(state);
              break;
            case 'upgrade': {
              if (body.id !== 'shield' && body.id !== 'renew' && body.id !== 'bounty')
                throw new ApiError(400, 'INVALID_REQUEST');
              state = chooseUpgrade(state, body.id, now);
              break;
            }
            case 'leave':
              state = { ...state, run: null };
              break;
            case 'nickname': {
              if (typeof body.name !== 'string') throw new ApiError(400, 'INVALID_REQUEST');
              const name = body.name
                .replace(/[<>\u0000-\u001f]/g, '')
                .trim()
                .slice(0, 24);
              if (!name) throw new ApiError(400, 'INVALID_REQUEST');
              state = { ...state, nickname: name };
              break;
            }
            default:
              throw new ApiError(400, 'INVALID_ACTION');
          }
          state = {
            ...state,
            clockOffset: 0,
            requests: [...(state.requests ?? []).slice(-127), body.requestId],
          };
          // No clients can submit a wallet, timestamp, reward amount, learned status or scores.
          if (await save(env.DB, uid, stored.revision, state, now))
            return json({
              state,
              rows: await ranking(env.DB, uid, state),
              serverNow: now,
              message,
            });
        }
        throw new ApiError(409, 'PLEASE_RETRY');
      } catch (error) {
        if (error instanceof ApiError) return json({ error: error.message }, error.status);
        if (error instanceof SyntaxError) return json({ error: 'INVALID_REQUEST' }, 400);
        console.error('journey request failed', error instanceof Error ? error.message : 'unknown');
        return json({ error: 'SERVICE_UNAVAILABLE' }, 503);
      }
    },
  };
}
export default createWorker();
