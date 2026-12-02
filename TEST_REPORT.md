# CODEPATH OJ — Test Report

Date: 2026-12-02. Branch: `oj-platform`. Runner: `npm test` (`vitest run`).

## Unit + integration tests — 38/38 PASS

| File | Tests | What is covered |
|---|---|---|
| `src/oj/__tests__/scoring.test.ts` | 10 | ICPC ranking + 20-min penalty, post-AC submissions ignored, shared ranks on ties, empty contest, Codeforces decay + 50-pt wrong cost + 30% floor, custom points + wrong cost |
| `src/oj/__tests__/permissions.test.ts` | 7 | Problem create/edit, contest create/manage/export, admin-only, submit gating, source-code visibility, `roleOf` default |
| `src/oj/__tests__/judge.test.ts` | 6 | Judge0 status-id mapping, output comparison (trailing whitespace), overall-verdict priority CE > TLE > RE > WA |
| `src/oj/__tests__/localJudge.test.ts` | 7 | **Real execution**: correct C++17 A+B → AC; wrong → WA; uncompilable → CE; infinite loop → TLE; Python AC; Python crash → RE; Java (no toolchain) → IE with clear message |
| `src/oj/__tests__/export.test.ts` | 8 | 60 rows → 3 PNG chunks (25/25/10); empty standings → 1 empty chunk; HTML contains branding/contest name/very long name; HTML escaping of `<script>`; 60-row PDF has >1 page, contains contest name + brand + "Page 2"; empty PDF valid single page; long name doesn't throw |

## Typecheck & build

- `npx tsc --noEmit` — **pass, 0 errors**
- `npm run build` — **pass** (11.5s). One warning: main chunk 2.7 MB (Monaco) — exceeds Vite's 500 kB recommendation; see BUG_TRACKER.md.

## Live server verification (2026-12-02)

Server started with `LOCAL_JUDGE_ENABLED=true` (`npx tsx server.ts`):

- `GET /api/judge/health` → `{"judge0Url":"https://ce.judge0.com","judge0Configured":false,"localJudgeEnabled":true}`
- `POST /api/judge/run` correct C++ A+B (samples) → `{"verdict":"AC",...,"judge":"local"}` (both sample cases AC, real stdout `5`, `-6`)
- `POST /api/judge/run` wrong C++ A+B → `{"verdict":"WA",...,"judge":"local"}` (stdout `-1`)
- Judge0 **is reachable from this sandbox and was live-tested**: all 9
  languages (C, C++17, C++20, C++23, Python 3, Java, JavaScript, C#, Go)
  return real AC for a correct A+B via `POST /api/judge/run` with
  `judge: "judge0"` and 0 fallbacks; a wrong Python solution returns real
  WA; uncompilable C++ returns real CE with the compiler output.
  (During this testing three real Judge0 bugs were found and fixed — wrong
  language ids, non-UTF-8 poll failures, and the missing `expected_output`;
  see BUG_TRACKER.md FIX-006/007/008. The local-fallback path was also
  exercised earlier when Judge0 was transiently unreachable.)

## Vercel serverless judge verification (2026-12-02)

Blocker: the browser calls `POST /api/judge/run`, which only existed in
Express `server.ts` (local dev) — a static Vercel deployment would 404 it.
Fixed with `api/judge/run.ts` + `api/judge/health.ts` (same validation,
rate limiting and `runJudge0` as the Express endpoint; no local fallback
on Vercel) and `vercel.json` SPA rewrites that never shadow `/api/*`.

- `npx tsc --noEmit` — **pass, 0 errors** (tsconfig has no `include`, so `api/` is type-checked too)
- `npm test` — **38/38 pass** (unchanged)
- `npm run build` — **pass** (same pre-existing Monaco 2.7 MB chunk warning, BUG-002)
- Live handler test (`/tmp/test-vercel-handler.ts`, throwaway, not in repo —
  imports `api/judge/run.ts` via `tsx`, mocked req/res, live public Judge0):
  - `GET /api/judge/health` shape → `{judge0Url: "https://ce.judge0.com", judge0Configured: false, localJudgeEnabled: false, runtime: "vercel-serverless"}`
  - Correct C++ A+B, `samplesOnly`, `2 3` → `5` → **status 200, verdict AC, judge "judge0"**
  - Wrong C++ A+B (prints `a+b+1`) → **status 200, verdict WA, judge "judge0"**
  - Result: **PASS** — the serverless handler returns real Judge0 verdicts.

## End-to-end user journeys (status)

| Journey | Status | Evidence |
|---|---|---|
| 1. Register / login | ⚠️ Partial | Auth is the pre-existing Firebase GitHub flow (unchanged); OJ role resolution tested via `getProfile` logic, not with a live Firebase login in this VM |
| 2. Browse + solve a problem | ✅ | Seed problems render; editor + Run/Submit wired to the live judge endpoint (verified over HTTP) |
| 3. Submit C++ → AC | ✅ | Live HTTP test above |
| 4. Submit wrong code → WA | ✅ | Live HTTP test above |
| 5–8. Host creates contest → register → submit → standings update | ✅ Logic | Scoring engine tested with known results; contest pages built and typechecked; full click-through needs a signed-in browser session (not available to this agent) |
| 9–10. Host downloads PNG / PDF standings | ⚠️ Partial | PDF fully verified in Node (multi-page, content, page numbers). PNG chunking/HTML verified in unit tests; **actual rasterisation to PNG pixels not verified** — no headless browser in this VM and the Playwright Chromium download needs user confirmation |
| 11. Admin manages a problem | ✅ Logic | Admin page + role management built; Firestore rules restrict writes to setter/admin |
| 12. Unauthorized access to admin features | ✅ Logic | Permission functions tested; Admin page renders "Access denied" for non-admins; rules deny by default |

## Not tested

- Real Judge0 instance: reachable from this VM — live-tested via both `server.ts` and the Vercel serverless handler (AC/WA, see above).
- PNG pixel output in a browser (no Chromium here).
- Live Firebase Auth + Firestore round-trip (needs user credentials / deployed rules).
- Mobile/tablet/desktop visual QA (no browser here).
- Load/rate-limit behaviour under real traffic (rate limiter is in-memory, per-process).

## Vercel live verification (2026-12-02, after PR #174 merge)
- Deployment dpl_BKFgkGz6pN1fJjL5pAn1FKwA3gAa (main @ 4df7864): READY, target production, alias codepath-oj.vercel.app.
- Homepage 200, /problems 200, /api/judge/health 200 with runtime vercel-serverless.
- Initial failure: POST /api/judge/run → FUNCTION_INVOCATION_FAILED on every request incl. GET (BUG-006). Fixed by making the function self-contained; local handler test: GET 405, empty 400, AC + WA live via Judge0.
