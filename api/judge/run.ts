// CODEPATH OJ — Vercel serverless function: POST /api/judge/run.
//
// Why this exists: the Vite app is static on Vercel, so the Express
// /api/judge/run endpoint in server.ts (local dev only) would 404 on the
// live link and Run/Submit would fail. This function replicates that
// endpoint's validation and rate limiting and calls the same Judge0
// client (runJudge0). There is NO local fallback judge here — Vercel
// serverless has no compilers — so if Judge0 is unreachable this
// returns 502 with a clear message instead of a fake verdict.
//
// Untyped req/res on purpose: no @vercel/node dependency is added;
// Vercel's runtime objects are Express-compatible (status().json()).

import { runJudge0 } from '../../src/oj/judge0Server';
import { getLanguage, getLanguageByKey } from '../../src/oj/languages';
import { getSeedProblem } from '../../src/oj/seed';

export const config = { maxDuration: 60 };

const MAX_SOURCE_BYTES = 64 * 1024;
const MAX_TEST_CASES = 20;
const JUDGE_RATE_LIMIT = 10; // submissions per caller per minute
const JUDGE_RATE_WINDOW_MS = 60_000;

// In-memory, per-instance rate limiting (same caveat as server.ts:
// a cold start or a second instance resets the counters — see BUG-004).
const rateMap = new Map<string, number[]>();
function rateLimited(key: string): boolean {
  const now = Date.now();
  const hits = (rateMap.get(key) ?? []).filter((t) => now - t < JUDGE_RATE_WINDOW_MS);
  if (hits.length >= JUDGE_RATE_LIMIT) return true;
  hits.push(now);
  rateMap.set(key, hits);
  return false;
}

function callerOf(req: any): string {
  const headerId =
    typeof req?.headers?.['x-user-id'] === 'string' ? req.headers['x-user-id'] : '';
  const forwarded =
    typeof req?.headers?.['x-forwarded-for'] === 'string'
      ? req.headers['x-forwarded-for'].split(',')[0].trim()
      : '';
  return headerId || forwarded || req?.socket?.remoteAddress || 'anon';
}

export default async function handler(req: any, res: any): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed. Use POST /api/judge/run.' });
    return;
  }

  // Vercel parses JSON bodies automatically, but tolerate a raw string
  // body so the handler also works when invoked directly in tests.
  let body = req.body ?? {};
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      res.status(400).json({ error: 'Request body must be valid JSON.' });
      return;
    }
  }

  const { problemId, languageId, languageKey, source, samplesOnly, testCases } = body;

  if (rateLimited(`judge:${callerOf(req)}`)) {
    res.status(429).json({ error: 'Rate limit exceeded: max 10 submissions per minute.' });
    return;
  }
  if (typeof source !== 'string' || source.length === 0) {
    res.status(400).json({ error: 'Source code is required.' });
    return;
  }
  if (source.length > MAX_SOURCE_BYTES) {
    res.status(400).json({ error: 'Source code exceeds the 64 KB limit.' });
    return;
  }
  // Resolve by stable key first (C++17/20/23 share Judge0 id 54).
  const lang =
    (typeof languageKey === 'string' && languageKey ? getLanguageByKey(languageKey) : undefined) ??
    getLanguage(Number(languageId));
  if (!lang) {
    res.status(400).json({ error: `Unsupported language ${languageKey ?? languageId}.` });
    return;
  }
  if (!Array.isArray(testCases) || testCases.length === 0 || testCases.length > MAX_TEST_CASES) {
    res.status(400).json({ error: `Provide 1–${MAX_TEST_CASES} test cases.` });
    return;
  }
  for (const tc of testCases) {
    if (typeof tc?.input !== 'string' || typeof tc?.output !== 'string') {
      res.status(400).json({ error: 'Each test case needs string input and output.' });
      return;
    }
  }

  // Resolve limits from the known problem (seed or defaults) — the client
  // never dictates the time/memory limit.
  const problem = typeof problemId === 'string' ? getSeedProblem(problemId) : undefined;
  const timeLimitMs = problem?.timeLimitMs ?? 2000;
  const memoryLimitMb = problem?.memoryLimitMb ?? 256;
  const cases = samplesOnly ? testCases.filter((tc: any) => !tc.hidden) : testCases;

  try {
    const result = await runJudge0(source, lang, cases, timeLimitMs, memoryLimitMb);
    res.json(result);
  } catch (err) {
    // No local fallback on Vercel: no compilers in a serverless function.
    // Report honestly instead of faking a verdict.
    const message = (err as Error).message || 'Judge0 request failed';
    res.status(502).json({
      error:
        `Judge0 is unreachable from the Vercel function (${message}). ` +
        'Check JUDGE0_URL / JUDGE0_API_KEY in the Vercel project settings and retry. ' +
        'The local fallback judge is not available on Vercel serverless.',
    });
  }
}
