# CODEPATH OJ — Development Roadmap

## Vision

Turn the existing CodePath learning platform into a full online judge for
university programming clubs and competitive programmers: problems, real
judging, contests, standings, exports, admin.

## Phases

### Phase 1 — Core domain + tests ✅
- `src/oj/types.ts` — roles, problems, submissions, contests, standings
- `src/oj/scoring.ts` — ICPC / Codeforces / custom scoring, deterministic tie-breaks
- `src/oj/permissions.ts` — RBAC helpers
- `src/oj/seed.ts` — 8 real problems with real test cases
- Vitest suites: scoring, permissions

### Phase 2 — Judge ✅
- `src/oj/judge.ts` — verdict mapping, output comparison, `runJudge` client
- `src/oj/judge0Server.ts` — Judge0 create + poll with backoff
- `src/oj/localJudge.ts` — server-side fallback (g++/python3/node, timeouts, temp-dir isolation)
- `POST /api/judge/run`, `GET /api/judge/health` in `server.ts`; 10/min per-user rate limit; 64 KB source cap; 20 test-case cap
- Tests: judge mapping, local judge end-to-end (AC/WA/CE/TLE/RE)

### Phase 3 — Frontend ✅
- Problems list (search, filters, bookmarks, acceptance stats)
- Problem detail + Monaco editor (textarea fallback), Run/Submit, submission history
- Submissions list (filters, pagination) + detail (source gated by ownership/admin)
- Contests list + creation (host/admin), contest page (countdown, registration, live standings)
- Admin dashboard (real counts, role management, judge health)

### Phase 4 — Standings export ✅
- `src/oj/exportStandings.ts` — chunked PNG via html-to-image, multi-page PDF via jsPDF
- Export buttons on the standings page (host/admin only), empty-state + error handling
- Export tests (chunking, HTML content/escaping, multi-page PDF)

### Phase 5 — Firestore + docs ✅
- `firestore.rules` extended for `oj_*` collections (deny-by-default preserved)
- Docs: PROJECT_STATUS, DEVELOPMENT_ROADMAP, IMPLEMENTATION_LOG, TEST_REPORT, BUG_TRACKER, ARCHITECTURE, DEPLOYMENT_GUIDE
- README updated

## Future (not in this delivery)

1. Setter problem-creation UI (API + rules ready).
2. Rating system + rating history graphs (types exist; algorithm + UI pending).
3. Editorials UI for setters; discussion threads.
4. Monaco code-splitting (lazy load) to shrink the main bundle.
5. Judge0 self-hosted deployment for production isolation; containerised runner replacing the local fallback.
6. CI workflow (GitHub Actions: `npm test` + `npm run build` on PRs).
7. Email verification / password reset (Firebase Auth supports it; UI not built).
