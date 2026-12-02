# CODEPATH OJ — Bug Tracker

## Open

### BUG-001 — `.env.example` contains real secrets (pre-existing, base commit)
- **Severity:** High. **Introduced by:** base commit `9072a29`, not by the OJ work.
- `.env.example` ships a real GitHub OAuth client secret and a real Resend API key.
- **Fix:** rotate both secrets in GitHub and Resend, then replace the values in `.env.example` with placeholders. Do not just delete the lines — the keys must be rotated, otherwise anyone with the repo history can use them.
- **Status:** File sanitized on branch `oj-platform` (values replaced with `YOUR_<KEY>_HERE` placeholders, verified by key-name/length check only — no secret value was printed or committed in the fix). **Rotation still required: the old values remain in git history.** Needs the user (owner of the GitHub OAuth app / Resend account).

### BUG-005 — Vercel static hosting had no judge endpoint (deployment blocker)
- **Severity:** High (Run/Submit would 404 on the live link).
- The browser calls `POST /api/judge/run`, implemented only in `server.ts` (Express, local dev). A static Vercel deployment serves no Express server, so the endpoint would not exist.
- **Fix:** `api/judge/run.ts` + `api/judge/health.ts` Vercel serverless functions replicating the Express validation/rate limiting and calling the same `runJudge0`; `vercel.json` SPA rewrites that never shadow `/api/*`. No local fallback on Vercel (no compilers) — Judge0 failure returns 502 with a clear message. Handler logic live-tested against Judge0 via `tsx` (see TEST_REPORT.md).
- **Status:** Fixed on branch `oj-platform`; not yet deployed — Vercel deploy needs user approval.

### BUG-002 — Production bundle chunk is 2.7 MB (Monaco)
- **Severity:** Low (performance).
- `npm run build` warns the main chunk exceeds 500 kB; Monaco Editor accounts for most of it.
- **Fix:** lazy-load the editor (`React.lazy` / dynamic `import()` of `@monaco-editor/react`) so Monaco only downloads on the problem page.
- **Status:** Open, follow-up.

### BUG-003 — PNG standings export not pixel-verified
- **Severity:** Medium (feature confidence).
- `buildStandingsPNG` is unit-tested at the chunking/HTML layer, but no PNG was rasterised in this VM: no headless browser, and `npx playwright install chromium` requires user confirmation for system dependencies.
- **Fix:** in a real browser, open a contest with 60 participants, download the PNGs, and inspect them (readability, no clipped columns, branding present).
- **Status:** Open, needs a browser session.

### BUG-004 — Rate limiter is in-memory and per-process
- **Severity:** Low.
- `server.ts` keeps submission rate limits in a `Map`; restarting the server or running multiple instances resets/allows bypass.
- **Fix:** move to Redis or a shared store when deploying multi-instance.
- **Status:** Open, deployment follow-up.

## Fixed during this build

### FIX-001 — Wrong ICPC test expectation (test bug, not engine bug)
- Initial `scoring.test.ts` expected Bob (penalty 20) ahead of Carol (penalty 15). The engine was correct; the test was fixed.

### FIX-002 — Wrong seed expectation in CP-1002
- Hidden test case `-3 1 2 0 5 -4`, target `-1`: the pair is indices `1 3` (`-3 + 2`), not `1 5`. Fixed in `seed.ts`.

### FIX-003 — Local judge misreported spawn failures as TLE
- A missing interpreter (exitCode `null`, not a timeout) was classified TLE. Now classified RE; TLE only on actual timeout kill.

### FIX-004 — `App.tsx` imported OJ pages as named exports
- Pages use default exports; imports corrected; `tsc` clean.

### FIX-006 — Wrong Judge0 language ids (Python was PHP!)
- Discovered live: submitting Python to id 68 returned the source code as
  "output" with verdict AC — because Judge0 id 68 is **PHP**, which echoes
  non-PHP text verbatim. Correct ids verified against
  `https://ce.judge0.com/languages`: Python 3 = 71, JavaScript = 63,
  Go = 60, C# = 51. Fixed in `languages.ts`; all 9 languages re-verified
  live (AC matrix).
- C++20/23: Judge0 has no GCC-9 entries for them; they now use id 105
  (GCC 14) with `-std=c++20` / `-std=c++23`. Older instances fall back to
  the local judge.

### FIX-007 — Judge0 traffic switched to base64
- Plain-text polling returned HTTP 400 ("cannot be converted to UTF-8")
  whenever a compile error contained non-UTF-8 bytes (e.g. GCC's curly
  quotes). All create/poll traffic now uses `base64_encoded=true` with
  explicit encode/decode. CE output verified live.

### FIX-008 — Judge0 never compared output (WA was impossible)
- The create body omitted `expected_output`, so Judge0 returned Accepted
  for any program that exited 0 — a wrong Python solution got AC.
  Fixed by sending `expected_output` per test case, plus a server-side
  safety net: a Judge0 AC whose stdout does not match the expected
  output (per `outputsMatch`) is downgraded to WA. WA verified live.

### FIX-005 — `firestore.rules` draft contained a dead/confusing `isAdmin()` helper
- Removed; role checks now use `isOJAdmin()` / `isSetterOrAdmin()` / `isHostOrAdmin()` only.

## BUG-006 — Vercel /api/judge/run crashed with FUNCTION_INVOCATION_FAILED (High, fixed 2026-12-02)
- Symptom: after merging PR #174 and deploying to Vercel (codepath-oj.vercel.app, deployment dpl_BKFgkGz6pN1fJjL5pAn1FKwA3gAa, READY), homepage and /problems returned 200 and /api/judge/health worked, but every POST /api/judge/run — and even a GET, which should return 405 — failed with FUNCTION_INVOCATION_FAILED. The handler never ran: the module failed to load.
- Cause: api/judge/run.ts imported the shared Judge0 client from ../../src/oj/*; Vercel's serverless bundling failed on those cross-directory imports. The same handler passed live Judge0 tests under tsx locally, so it was a bundling/load failure, not a Judge0 failure. (Runtime logs showed no error; build logs were clean.)
- Fix: rewrote api/judge/run.ts as fully self-contained (inlined language table, verdict mapping, Judge0 client, seed limits; zero imports outside api/) and wrapped the whole handler in try/catch so failures return JSON 502 instead of crashing. Verified locally: GET 405, empty POST 400, correct C++ A+B → AC, wrong → WA, all via live Judge0. Canonical copies in src/oj/* remain the source of truth; keep the api/ copy in sync (noted in the file header).
