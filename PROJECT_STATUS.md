# CODEPATH OJ — Project Status

> Branch: `oj-platform` (base `main` @ `9072a29`). No push, no live deploy.

## Current state: OJ platform implemented, verified locally

| Phase | Status | Evidence |
|---|---|---|
| 1 — Core domain + tests | ✅ Done | `src/oj/types.ts`, `scoring.ts`, `permissions.ts`, `seed.ts`; 16 tests |
| 2 — Judge (Judge0 + local fallback) | ✅ Done | `src/oj/judge.ts`, `judge0Server.ts`, `localJudge.ts`, `/api/judge/*`; live AC/WA verified over HTTP |
| 3 — Frontend (problems, editor, contests, standings, submissions, admin) | ✅ Done | 7 pages under `src/oj/pages/`; routes + Navbar wired in `src/App.tsx` |
| 4 — Standings export PNG/PDF | ✅ Done (unit-tested) | `src/oj/exportStandings.ts`; 8 export tests; PDF multi-page verified. PNG pixel render needs a browser (see Known limitations) |
| 5 — Firestore rules + docs | ✅ Done | `firestore.rules` extended; this doc set |

## Verification (latest run, 2026-12-02)

- `npx tsc --noEmit` — **pass, 0 errors**
- `npm test` (`vitest run`) — **38/38 pass** (scoring 10, permissions 7, judge 6, localJudge 7, export 8)
- `npm run build` — **pass** (Vite, 11.5s; one chunk-size warning — Monaco makes the bundle 2.7 MB, see BUG_TRACKER.md)
- Live server smoke test — `POST /api/judge/run` returned real `AC` for a correct C++ A+B and real `WA` for a wrong one (local judge; Judge0 unreachable from this sandbox)

## What works end-to-end (local, unauthenticated guest flow + signed-in flow)

1. Browse `/problems` — 8 seeded problems, search, difficulty/tag filters, acceptance stats.
2. Open a problem, edit code in Monaco (textarea fallback), Run samples, Submit.
3. Submission judged for real (Judge0 when reachable, otherwise local fallback labelled "Local judge"); verdicts AC/WA/CE/TLE/RE/MLE; submission saved and visible at `/submissions` and `/submissions/:id`.
4. Host/admin creates a contest at `/contests` (ICPC / Codeforces / custom scoring).
5. Participant registers, submits during the contest; standings recompute live at `/contests/:id`.
6. Host/admin exports standings as PNG (chunked, ~25 rows/image) and PDF (multi-page, repeated headers, page numbers).
7. Admin dashboard at `/admin` shows real counts + role management.

## Known limitations / not done

- **No live deployment, no GitHub push** — needs the user (explicit approval required).
- **Judge0**: no API key exists; public `https://ce.judge0.com` is the default and is tried first. Live-verified from this sandbox: all 9 languages AC, WA and CE all correct via Judge0 (see BUG_TRACKER.md FIX-006/007/008 for three real bugs found and fixed during live testing). Java/Go/C# have no local toolchain on this host — they need Judge0.
- **Firebase custom claims** for roles are not set (requires Admin SDK / manual step — see DEPLOYMENT_GUIDE.md). Rules fall back to the `role` field on `users/{uid}`.
- **Firestore rules not yet published** to project `hip-rain-446216-d2` — deploy with `firebase deploy --only firestore:rules` (needs the user / Firebase CLI login).
- **PNG export pixel verification** not done in this VM (no headless browser; Playwright browser download needs user confirmation). Unit tests cover chunking/HTML/PDF; do a visual check in a real browser before announcing the feature.
- **Pre-existing issue (not introduced here): `.env.example` in the base commit contains real GitHub/Resend secrets.** Rotate them; see BUG_TRACKER.md.
- Monaco bundle is large (2.7 MB chunk) — code-splitting is a recommended follow-up, not a blocker.

## Remaining work (for a future session)

- Publish Firestore rules; set custom claims for host/setter/admin users.
- Visual PNG export check in a real browser (60-row contest).
- Deploy (Vercel/Render/Firebase Hosting) after user approval.
- Optional: problem creation UI for setters (currently problems are seeded; creation API + rules exist, UI is a small form away), email verification, rating history graphs.
