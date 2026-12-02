# CODEPATH OJ — Architecture

## Stack

- **Frontend:** Vite 6 + React 18 + Tailwind CSS 4 + react-router-dom 7. Monaco Editor via `@monaco-editor/react` (textarea fallback).
- **Backend:** Express 4 in `server.ts` (also serves Vite in dev, `dist/` in production). No separate backend repo.
- **Database:** Cloud Firestore (project `hip-rain-446216-d2`). LocalStorage mirror as offline fallback in the data layer.
- **Auth:** Firebase Auth (GitHub provider, pre-existing) + `users/{uid}` profile carrying the OJ `role`.
- **Judge:** Judge0 (HTTP API, base64 traffic, `expected_output` per test
  case so WA is real) with a server-side local fallback judge
  (`g++`/`python3`/`node`, timeouts, temp-dir isolation). Language ids
  were verified against the live Judge0 `/languages` endpoint — Python 3
  is 71 (68 is PHP), JS 63, Go 60, C# 51; C++20/23 use id 105 (GCC 14).
- **Exports:** `html-to-image` (PNG) + `jspdf` (PDF, manual tables).
- **Tests:** Vitest (`npm test`).

## Module map (`src/oj/`)

| Module | Responsibility |
|---|---|
| `types.ts` | Domain types: roles, problems, submissions, contests, standings |
| `languages.ts` | Supported languages + Judge0 ids (only these are ever offered) |
| `scoring.ts` | Pure scoring: ICPC / Codeforces / custom, deterministic tie-breaks |
| `permissions.ts` | Pure RBAC helpers (client UX guard; rules + server enforce) |
| `seed.ts` | 8 real seeded problems with real test cases |
| `judge.ts` | Judge0 status mapping, output comparison, browser-safe `runJudge` client |
| `judge0Server.ts` | Server-only Judge0 create + poll (backoff, 30s cap) |
| `localJudge.ts` | Server-only fallback executor (child_process, hard timeouts) |
| `store.ts` | Firestore-first data layer, localStorage mirror fallback |
| `ojContext.tsx` | OJ identity (uid, displayName, role) from Firebase Auth + profile |
| `exportStandings.ts` | PNG (chunked) + PDF (multi-page) standings export |
| `pages/` | ProblemsPage, ProblemPage, ContestsPage, ContestPage, SubmissionsPage, SubmissionDetailPage, AdminPage |
| `__tests__/` | scoring, permissions, judge, localJudge, export suites |

## Request flow — submission

```
ProblemPage --POST /api/judge/run--> server.ts
  ├─ validate (source ≤ 64 KB, ≤ 20 cases, known language, 10/min rate limit)
  ├─ resolve limits from the problem (client never sets them)
  ├─ try Judge0 (judge0Server.ts) ──unreachable──> localJudge.ts
  └─ return { verdict, caseResults, judge: 'judge0' | 'local' }
ProblemPage --saveSubmission()--> Firestore oj_submissions (+ local mirror)
Standings recompute client-side from oj_submissions via computeStandings()
```

## Security model

- **Never execute user code in the browser** or in the main request thread without a timeout. Judge0 is the production path; the local fallback runs in a temp dir with a hard kill timeout and capped output.
- **Deny-by-default Firestore rules.** Clients can only write their own submissions (immutable after creation), their own bookmarks/registrations; problem/contest writes require setter/host/admin roles.
- **Roles:** `guest < user < host/setter < admin`. Client checks in `permissions.ts` are UX guards only; Firestore rules enforce the same policy, and role is resolved from a custom claim first, then the `users/{uid}.role` field.
- **Secrets:** Judge0 key, GitHub secrets, Resend key live only in environment variables. (Note: `.env.example` in the base commit already leaks real GitHub/Resend secrets — see BUG_TRACKER.md BUG-001; rotate them.)
- **Source code visibility:** only the author or an admin (`canViewSource` + rules).

## Scoring (documented algorithms)

- **ICPC:** rank by solved desc, then penalty asc. Penalty per solved problem = solve minute + 20 × wrong attempts before first AC. Submissions after AC ignored. Equal (solved, penalty) share a rank.
- **Codeforces:** points per problem decay by `cfDecayPerMinute` per minute before first AC (floor 30% of base), minus 50 points per wrong attempt. Rank by points desc, then penalty asc.
- **Custom:** configured points, optional decay and per-wrong cost. Same tie-breaks.
- Final tie-breaks are deterministic: penalty → userName → userId.

## Data model (Firestore)

- `oj_problems/{id}` — OJProblem (statement, specs, samples, testCases, limits, stats)
- `oj_submissions/{id}` — Submission (verdict, caseVerdicts, time/memory, judge origin)
- `oj_contests/{id}` — Contest (times, scoringMode, problems with letters + points)
- `oj_contest_participants/{contestId}_{userId}` — registration
- `oj_bookmarks/{userId}_{problemId}` — bookmark
- `users/{uid}` — pre-existing profile + `role` field
