CREATE TABLE journey_wallets (uid TEXT PRIMARY KEY NOT NULL, revision INTEGER NOT NULL DEFAULT 1, state_json TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE journey_scores (uid TEXT NOT NULL, week TEXT NOT NULL, league INTEGER NOT NULL, cohort INTEGER NOT NULL, nickname TEXT NOT NULL, points INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(uid, week));
--> statement-breakpoint
CREATE INDEX journey_scores_rank ON journey_scores(week, league, cohort, points);
