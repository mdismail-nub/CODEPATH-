# CODEPATH OJ — Implementation Log

All work on branch `oj-platform` (base `main` @ `9072a29`). No pushes, no deploys.

## 2026-12-02 — Discovery

- Inspected repo: Vite 6 + React 18 + Tailwind 4 + Firebase (project `hip-rain-446216-d2`, GitHub Auth, Firestore `users` collection) + Express `server.ts` (GitHub OAuth star-gate + Resend).
- Confirmed: no OJ existed — no problems CRUD, editor, submissions, contests, standings, or RBAC beyond an `isAdmin` flag.
- `package.json` already had `jspdf`, `html-to-image`, `html2canvas`. No test runner.
- Created branch `oj-platform`; set local git identity (`oj-dev@codepath.local`) because the VM had none.

## Phase 1 — commit `8614351`

- Added `src/oj/types.ts`, `scoring.ts`, `permissions.ts`, `seed.ts` (8 real problems).
- Installed `vitest` (dev). Wrote `scoring.test.ts` (10 tests) + `permissions.test.ts` (7 tests).
- One test failure found and fixed: my own expectation had Bob ahead of Carol in ICPC order; the engine was right (Carol penalty 15 < Bob 20). Corrected the test.
- Also fixed a wrong seed expectation in CP-1002 (`-3 + 2 = -1` → indices `1 3`, not `1 5`).
- Result: 16/16 tests pass.

## Phase 2 — commit `3597fe8`

- Added `src/oj/languages.ts` (Judge0 ids: C 50, C++17 54, C++20 71, C++23 82, Java 62, Python 68, JS 63, Go 76), `judge.ts`, `judge0Server.ts`, `localJudge.ts`.
- Local toolchain check: g++ 13, python3 3.12, node 24 present; java/go absent → local judge reports a clear IE message for those languages; Judge0 covers them when configured.
- Added `POST /api/judge/run` (validation, 10/min rate limit, server-side limits from the problem, Judge0 → local fallback) and `GET /api/judge/health` in `server.ts`.
- Fixed a TLE-classification bug in `localJudge.ts` (spawn failure was misreported as TLE; now RE).
- Added `.env.example` OJ vars (placeholders only). Noted the pre-existing real secrets already in `.env.example` from the base commit — flagged, not added to.
- Tests: `judge.test.ts` (6) + `localJudge.test.ts` (7, real compile/run incl. AC/WA/CE/TLE/RE).
- Live verification: started the server with `LOCAL_JUDGE_ENABLED=true`; `POST /api/judge/run` returned real AC (correct C++ A+B) and real WA (wrong solution). Judge0 was unreachable from the sandbox, so the fallback path was exercised.
- Result: 29/29 tests pass at this point.

## Phase 3 + 4 — commit `28049b8`

- Built the data layer: `src/oj/store.ts` (Firestore-first, localStorage mirror fallback) and `src/oj/ojContext.tsx` (role from `users/{uid}` / custom claim).
- Built the export engine `src/oj/exportStandings.ts` (chunked PNG via html-to-image; manual-table PDF via jsPDF with repeated headers, page numbers, timestamp) + `export.test.ts` (8 tests: 60-row multi-page PDF, long names, HTML escaping, chunking).
- Three parallel builders produced the 7 pages under `src/oj/pages/` (Problems, Problem editor, Contests list/create, Contest standings, Submissions list/detail, Admin). Each reported a clean `tsc --noEmit`.
- Wired `App.tsx` (OJProvider + 8 routes: `/oj`, `/problems`, `/problems/:id`, `/contests`, `/contests/:id`, `/submissions`, `/submissions/:id`, `/admin`) and `Navbar.tsx` (OJ Problems / Contests / Submissions links; Admin link only for admins).
- Fixed an import mistake in `App.tsx` (pages use default exports).
- Added `npm test` script (`vitest run`).
- Installed `@monaco-editor/react` and `playwright` (dev). Playwright's Chromium download needs user confirmation for system deps — killed; pixel-level PNG verification remains pending (see TEST_REPORT.md).
- Verification: `tsc` clean, `vitest` 37/37 at the time (38/38 after the Judge0 fixes), `npm run build` passes (2.7 MB chunk warning from Monaco).

## 2026-12-02 — Judge0 live-verification fixes (same branch, before final commit)

- Live-tested the Judge0 path for the first time (it had only been
  exercised via the local fallback before). Found and fixed three real
  bugs, all in `src/oj/judge0Server.ts` / `src/oj/languages.ts`:
  1. Wrong language ids: Python was 68 (PHP — it echoed the source as
     "output" with AC). Corrected against the live `/languages` endpoint:
     Python 3 = 71, JS = 63, Go = 60, C# = 51; C++20/23 moved to id 105
     (GCC 14) with `-std=c++20`/`-std=c++23`.
  2. Plain-text Judge0 polling 400s on non-UTF-8 compile output — all
     traffic switched to base64.
  3. `expected_output` was never sent, so Judge0 AC'd any program that
     exited 0 (wrong Python got AC). Now sent per test case, plus a
     server-side AC→WA safety net via `outputsMatch`.
- `ProblemPage` converted from numeric `languageId` state to `languageKey`
  state (C++17/20/23 share id 54); `SubmissionsPage` language filter
  deduped by id.
- Added a local-judge test proving C++20-only code (`std::format`) compiles
  under the cpp20 key but not cpp17.
- Re-verified live: 9/9 languages AC via Judge0 with 0 fallbacks; WA and
  CE correct via Judge0. Full suite now 38/38.

## Phase 5 — (this commit)

- Extended `firestore.rules` with `oj_problems`, `oj_submissions`, `oj_contests`, `oj_contest_participants`, `oj_bookmarks` (deny-by-default preserved; role via custom claim with `users/{uid}.role` fallback).
- Wrote the seven project docs and updated the README.
- Final verification: full test suite + build + server smoke test re-run (see TEST_REPORT.md).
