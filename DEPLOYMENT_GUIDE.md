# CODEPATH OJ — Deployment Guide

> Do not deploy to a live environment without the user's explicit approval.
> Nothing in this repo has been pushed or deployed by the OJ build.

## Prerequisites

- Node.js 20+ and npm.
- Firebase project `hip-rain-446216-d2` (already exists; see `firebase-applet-config.json`).
- Judge0: either the public instance `https://ce.judge0.com` (no key needed) or a self-hosted instance.
- (Optional) A host with `g++`, `python3`, `node` if you want the local fallback judge.

## Environment variables

Copy `.env.example` to `.env` and fill in:

| Variable | Required | Notes |
|---|---|---|
| `JUDGE0_URL` | No (defaults to `https://ce.judge0.com`) | Self-hosted Judge0 base URL |
| `JUDGE0_API_KEY` | Only for self-hosted / RapidAPI Judge0 | Never commit |
| `LOCAL_JUDGE_ENABLED` | No (default `false` in production) | `true` enables the local fallback executor |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Yes (pre-existing) | GitHub OAuth app |
| `RESEND_API_KEY` | No | Email notifications |
| `GEMINI_API_KEY` | No | AI features (pre-existing) |

⚠️ **Rotate the leaked secrets first:** `.env.example` in the base commit contains real GitHub/Resend secrets (BUG-001). Rotate them in GitHub and Resend before any deployment. The file's values were replaced with fake placeholders on branch `oj-platform`, but the old values are still in git history, so rotation is still required — the file fix alone does not un-leak them.

## Build & run

```bash
npm install
npm test          # vitest — must be 38/38 green
npx tsc --noEmit  # must be clean
npm run build     # production frontend -> dist/
npm run dev       # dev server on http://localhost:3000 (tsx server.ts)
```

Production: `NODE_ENV=production npm run dev` serves `dist/` statically from the same Express server (see `server.ts` `startServer()`).

## Vercel deployment

The app is a static Vite SPA on Vercel, so the Express server in `server.ts` is **not** deployed — that would have made `POST /api/judge/run` 404 on the live link and broken Run/Submit. Instead:

- **Framework preset:** Vite. **Build command:** `npm run build`. **Output directory:** `dist` (all set explicitly in `vercel.json`).
- **Serverless functions:** `api/judge/run.ts` and `api/judge/health.ts` replicate the Express judge endpoints (same validation: 64 KB source cap, max 20 test cases, language resolved by `languageKey` first, server-side time/memory limits from the seed problem, 10/min in-memory rate limit). They call the same `runJudge0` client — no new dependencies, global `fetch` + `Buffer` only. `maxDuration: 60` is set on the run function.
- **No local fallback on Vercel:** there are no compilers in a serverless function, so if Judge0 is unreachable the function returns **502** with a clear error instead of a fake verdict. `LOCAL_JUDGE_ENABLED` has no effect on Vercel. `GET /api/judge/health` reports `localJudgeEnabled: false` and `runtime: "vercel-serverless"`.
- **SPA routing:** `vercel.json` rewrites `((?!api/).*)` → `/index.html`, so client routes (`/problems`, `/contests`, …) work while `/api/*` is never shadowed.
- **Env vars:** none required. Judge0 defaults to the public `https://ce.judge0.com` (no key). Optional: `JUDGE0_URL` / `JUDGE0_API_KEY` for a self-hosted instance, set in the Vercel project settings. The GitHub OAuth / Resend vars are only needed for the pre-existing auth/email features, which still run through `server.ts` locally — they are not used by the Vercel deployment.
- **Verify after deploy:** open the live link, go to a problem, Run a correct A+B solution (expect AC), then a wrong one (expect WA). Check `/api/judge/health` returns `runtime: "vercel-serverless"`.

## Firestore rules

Deploy the rules in this repo (they include the OJ collections):

```bash
npx firebase-tools deploy --only firestore:rules --project hip-rain-446216-d2
# or publish manually in the Firebase console: Firestore > Rules, paste firestore.rules
```

Rules are deny-by-default. OJ roles resolve from the Firebase Auth custom claim `role` first, falling back to the `role` field on `users/{uid}`.

## Setting roles (manual step — custom claims)

Client-side role changes (Admin page) write `users/{uid}.role`, which the rules honour. For production, also set the Auth custom claim with the Admin SDK (one-off script, run with a service account — never from the browser):

```js
// Node, with firebase-admin initialised
await admin.auth().setCustomUserClaims(uid, { role: 'admin' }); // or 'host' | 'setter'
```

Valid roles: `user`, `host` (create/manage own contests), `setter` (create/edit own problems), `admin` (everything).

## Health checks

- `GET /api/judge/health` → `{ judge0Url, judge0Configured, localJudgeEnabled }`
- Admin dashboard (`/admin`) shows the same judge health + real platform counts.

## Backups & rollback

- **Firestore:** enable scheduled backups in the Firebase console (Blaze plan) or export on demand: `gcloud firestore export gs://<bucket>`.
- **Rollback:** the OJ work lives on branch `oj-platform`; `git checkout main` returns to the pre-OJ app. Each phase is its own commit (`8614351`, `3597fe8`, `28049b8`).
- **Local judge:** keep `LOCAL_JUDGE_ENABLED=false` in production unless the host is trusted and single-tenant; prefer Judge0 (isolated execution).

## Security checklist before going live

- [ ] Rotate leaked GitHub/Resend secrets (BUG-001).
- [ ] Deploy `firestore.rules`; verify a guest cannot write `oj_submissions` for another user.
- [ ] Set custom claims for at least one admin; verify the Admin page denies non-admins.
- [ ] Confirm Judge0 is reachable from the server (or disable the local fallback).
- [ ] Set `LOCAL_JUDGE_ENABLED=false` in production (or accept the documented risk).
- [ ] Visual-check PNG/PDF standings export in a real browser (BUG-003).
- [ ] Enable Firestore backups.
