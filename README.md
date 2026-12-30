# ChessMahal

A chess opening trainer with a carved wood palace interface, five languages, cross-device progress and opening-based puzzle expeditions.

**Play:** [chessmahal.edorukalganturk.chatgpt.site](https://chessmahal.edorukalganturk.chatgpt.site/)

This repository contains the web source from live release **69**, published from source commit `ee3cd4899050b1a48d0033929e2b3b88198551a1`. GitHub updates do not automatically deploy the website or rebuild an Android APK.

## Current experience

- An animated wooden palace gate opens into the opening selection hall.
- Twenty openings, ten variations each, with English, Turkish, German, Spanish and French text.
- Google sign-in before entry. Firebase-verified email is required, and the account panel shows a verified account badge.
- Progress is saved to the player's Firebase account and restored across devices.
- Sequential Learn → Understand → Recall → Practice → Master stages. The opponent plays automatically during Learn.
- The top navigation's Learn button returns from a lesson to the opening and variation selection hall.
- All openings can be selected. Each opening's first variation is free; each additional variation costs **10 Mahal Seals once**, with existing unlocked content preserved.
- Earned seals, piece collections and weekly leagues persist on the server.
- Palace backgrounds, a day/night theme, carved maple and ebony pieces, an opening carousel, a study calendar and a FIDE news parchment.

## Focus, seals and expeditions

Focus starts at **25**, is capped at 25 and regenerates by **1 every 15 minutes**, including time spent away. A legal wrong expedition answer costs 3 focus; illegal moves are free. Learning stages and daily reviews do not spend focus.

Expeditions contain eight distinct positions from unlocked, learned variations numbered **3 and above**. Recall must be completed in those variations. The entry screen identifies missing unlocks, incomplete learning stages, the number of eligible positions and insufficient focus, with buttons to continue the relevant lessons.

Choose a temporary upgrade after positions 3 and 6. Three mistakes end the expedition; earned rewards remain. Five qualifying consecutive solutions restore 3 focus. Mahal Seals unlock further variations and piece sets; league points represent weekly performance.

Rewarded advertising is **not connected**. No test or simulated ad rewards are exposed in production.

## Run locally

Use Node.js 22.13 or newer and pnpm. The API integration scripts use Node's `node:sqlite` module.

```sh
pnpm install
cp .env.example .env.local
pnpm dev
```

Fill `.env.local` with the Firebase **web app** configuration from the existing Firebase project. Enable Google sign-in and authorize the development domain in Firebase Authentication. The example file contains variable names only. Never put server credentials in variables starting with `VITE_`.

`pnpm dev` starts the Vite frontend at `http://localhost:5173`. The wallet, expedition and league features also require the Worker API and its D1 database. For an isolated local integration demo with test identities and an in-memory database:

```sh
node scripts/qa/journey-server.mjs
```

Open `http://127.0.0.1:5206/scripts/qa/journey-harness.html`. This fixture is not imported by the production entry point. It uses no real player data and must not be exposed as a public authentication service.

## Check and build

```sh
pnpm test
node scripts/check-journey-api.mjs
node scripts/check-welcome-email.mjs
pnpm build
```

The build writes browser assets to `dist/client/` and the Cloudflare Worker to `dist/server/`. A static-only upload does not provide the economy API. The Worker requires a D1 binding named `DB`; apply the migrations in `drizzle/` in order. The existing Sites manifest is in `.openai/hosting.json`.

To preview only the built browser assets:

```sh
pnpm exec vite preview --outDir dist/client --host 127.0.0.1
```

For browser integration checks, start the local QA server first, then run the relevant scripts under `scripts/check-*-ui.mjs`. These scripts currently use Microsoft Edge on Windows.

## Account emails

Google remains the sole sign-in method. Its verified email claim controls access to the gate and economy API.

Welcome email templates exist in five languages, with per-account send records and duplicate-send protection. **Real sending is disabled** until an owned sending domain, a verified Resend sender and the server-only `RESEND_API_KEY` and `WELCOME_EMAIL_FROM` variables are configured. An API key alone does not establish delivery.

See [welcome email setup](docs/welcome-email-setup.md). No provider keys, signing keys, player exports or local environment files are included in this repository.

## Android phone test

The bundled Android edition includes the current palace interface, 200 variations and five languages. Free lessons open offline; Google sign-in, cloud sync and the authoritative Focus / Seal / expedition / league API require internet. APK updates use the existing signing key and retain local progress.

Build and audit instructions are in [android/README.md](android/README.md). Native Google sign-in still requires [Android registration in the existing Firebase project](docs/android-firebase-setup-tr.md). Download the signed test APK from [GitHub Releases](https://github.com/edorukalganturk/first-move-chess/releases/tag/android-v1.2.0).

## Source map

| Area | Location |
| --- | --- |
| App navigation and lesson screens | `src/App.tsx` |
| Opening catalog and 200 lesson routes | `src/domain/openings.ts`, `src/domain/opening-data/` |
| Training stages and review scheduling | `src/domain/training.ts`, `src/domain/study.ts` |
| Focus, entitlements and expeditions | `src/domain/journey.ts` |
| Expedition readiness | `src/domain/expedition-readiness.ts`, `src/components/JourneyRequirements.tsx` |
| Google account and Firebase progress | `src/ui/Account.tsx`, `src/ui/account-progress-sync.ts` |
| Authoritative wallet and weekly league API | `server/worker.ts` |
| Welcome email templates and sending | `server/welcome-email.ts` |
| D1 migrations | `drizzle/` |
| Palace, board and piece assets | `src/assets/`, `src/components/`, `src/ui/` |

The existing Shorts tools and their attribution/license notices are retained under `scripts/shorts/` and [shorts/README.md](shorts/README.md).
