# CodePath — Learn + CODEPATH OJ

CodePath is a competitive-programming learning platform (topics, roadmaps,
lessons, certificates) with a full online judge built in: **CODEPATH OJ**.

## CODEPATH OJ — what it does

- **Problems** (`/problems`) — searchable library with difficulty/tag filters,
  acceptance stats and bookmarks. 8 real seeded problems (A+B, Two Sum,
  Palindrome, Max Subarray, FizzBuzz, Binary Search, Valid Parentheses, LIS).
- **Online judge** (`/problems/:id`) — Monaco editor (textarea fallback),
  8 languages (C, C++17/20/23, Python 3, Java, JavaScript, Go), Run samples
  and Submit against hidden tests. Real verdicts: AC / WA / TLE / MLE / CE / RE.
- **Contests** (`/contests`) — hosts create contests (ICPC, Codeforces or
  custom scoring), participants register, live standings recompute from real
  submissions. **Standings export: PNG (chunked, ~25 rows/image) and PDF
  (multi-page, repeated headers, page numbers)** — host/admin only.
- **Submissions** (`/submissions`) — global list with verdict/language
  filters and pagination; detail pages with per-case results. Source code is
  visible only to its author or an admin.
- **Admin** (`/admin`) — real counts (users, problems, submissions, contests),
  judge health, recent activity, user role management.
- **Roles** — guest, user, host, setter, admin (see `src/oj/permissions.ts`
  and `firestore.rules`).

## Tech stack

Vite 6 + React 18 + Tailwind 4 · Express (`server.ts`) · Firebase Auth +
Firestore · Judge0 (with a server-side local fallback judge) ·
Vitest · jsPDF + html-to-image for standings export.

## Run it

```bash
npm install
cp .env.example .env   # fill in values; see below
npm run dev            # http://localhost:3000
```

## Test it

```bash
npm test          # vitest — 38 tests (scoring, permissions, judge, exports)
npx tsc --noEmit  # typecheck
npm run build     # production build -> dist/
```

## Environment variables

| Variable | Notes |
|---|---|
| `JUDGE0_URL` | Judge0 base URL (default `https://ce.judge0.com`) |
| `JUDGE0_API_KEY` | Only for self-hosted / RapidAPI Judge0 |
| `LOCAL_JUDGE_ENABLED` | `true` = run submissions locally (g++/python3/node) when Judge0 is unreachable |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub OAuth (pre-existing) |
| `RESEND_API_KEY` | Email notifications (pre-existing) |
| `GEMINI_API_KEY` | AI features (pre-existing) |

⚠️ `.env.example` in the repo history contains real GitHub/Resend secrets
from before the OJ work — rotate them before deploying (see `BUG_TRACKER.md`).

## Docs

- `PROJECT_STATUS.md` — current state, verification results, limitations
- `DEVELOPMENT_ROADMAP.md` — phases + future work
- `IMPLEMENTATION_LOG.md` — what was built, commit by commit
- `TEST_REPORT.md` — test results and untested areas
- `BUG_TRACKER.md` — open bugs (incl. the leaked-secrets issue)
- `ARCHITECTURE.md` — stack, module map, security model, scoring rules
- `DEPLOYMENT_GUIDE.md` — env vars, Firestore rules, roles, checklist

## Project layout

- `src/` — learning platform (existing)
- `src/oj/` — the online judge: `types`, `scoring`, `permissions`, `seed`,
  `languages`, `judge`/`judge0Server`/`localJudge`, `store`, `ojContext`,
  `exportStandings`, `pages/`, `__tests__/`
- `server.ts` — Express server + `/api/judge/*` endpoints
- `firestore.rules` — deny-by-default rules incl. `oj_*` collections
