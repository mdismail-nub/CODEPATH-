// CODEPATH OJ — Vercel serverless function: POST /api/judge/run.
//
// SELF-CONTAINED BY DESIGN (do not add imports from ../../src):
// the first version of this function imported the shared Judge0 client
// from src/oj/* and crashed on Vercel with FUNCTION_INVOCATION_FAILED
// on every request — even a GET that should return 405 — i.e. the
// module never loaded. The shared code is pure and type-checks fine,
// and the same handler passed live Judge0 tests under tsx, so the
// failure was in Vercel's bundling of cross-directory imports out of
// api/. This file therefore inlines the small pieces it needs
// (language table, verdict mapping, Judge0 client, seed limits) and
// imports nothing outside api/. Keep it in sync with the canonical
// implementations in src/oj/languages.ts, src/oj/judge.ts and
// src/oj/judge0Server.ts when those change; the vitest suites in
// src/oj/__tests__/ cover the canonical copies.
// There is NO local fallback judge here — Vercel serverless has no
// compilers — so if Judge0 is unreachable this returns 502 with a
// clear message instead of a fake verdict.

export const config = { maxDuration: 60 };

const MAX_SOURCE_BYTES = 64 * 1024;
const MAX_TEST_CASES = 20;
const JUDGE_RATE_LIMIT = 10; // submissions per caller per minute
const JUDGE_RATE_WINDOW_MS = 60_000;

// --- Languages (mirror of src/oj/languages.ts; ids verified against
// the live public Judge0 instance 2026-12-02: Python 3 = 71, JS = 63,
// Go = 60, C# = 51; C++20/23 use id 105 / GCC 14 with -std flags). ---
interface OJLanguage {
  key: string;
  id: number;
  name: string;
  compilerOptions?: string;
}
const OJ_LANGUAGES: OJLanguage[] = [
  { key: 'c', id: 50, name: 'C (GCC 9)' },
  { key: 'cpp17', id: 54, name: 'C++17 (GCC 9)' },
  { key: 'cpp20', id: 105, name: 'C++20 (GCC 14)', compilerOptions: '-std=c++20' },
  { key: 'cpp23', id: 105, name: 'C++23 (GCC 14)', compilerOptions: '-std=c++23' },
  { key: 'python3', id: 71, name: 'Python 3' },
  { key: 'java', id: 62, name: 'Java (OpenJDK 13)' },
  { key: 'javascript', id: 63, name: 'JavaScript (Node.js 12)' },
  { key: 'csharp', id: 51, name: 'C# (Mono)' },
  { key: 'go', id: 60, name: 'Go (1.13)' },
];
function getLanguageByKey(key: string): OJLanguage | undefined {
  return OJ_LANGUAGES.find((l) => l.key === key);
}
function getLanguage(id: number): OJLanguage | undefined {
  return OJ_LANGUAGES.find((l) => l.id === id);
}

// --- Seed problem limits (mirror of src/oj/seed.ts) ---
const SEED_LIMITS: Record<string, { timeLimitMs: number; memoryLimitMb: number }> = {
  'CP-1001': { timeLimitMs: 1000, memoryLimitMb: 256 },
  'CP-1002': { timeLimitMs: 1000, memoryLimitMb: 256 },
  'CP-1003': { timeLimitMs: 1000, memoryLimitMb: 256 },
  'CP-1004': { timeLimitMs: 1000, memoryLimitMb: 256 },
  'CP-1005': { timeLimitMs: 1000, memoryLimitMb: 256 },
  'CP-1006': { timeLimitMs: 1000, memoryLimitMb: 256 },
  'CP-1007': { timeLimitMs: 1000, memoryLimitMb: 256 },
  'CP-1008': { timeLimitMs: 2000, memoryLimitMb: 256 },
};

// --- Verdicts (mirror of src/oj/judge.ts) ---
type Verdict = 'AC' | 'WA' | 'TLE' | 'MLE' | 'CE' | 'RE' | 'IE' | 'RUNNING';
function judge0StatusToVerdict(statusId: number): Verdict {
  switch (statusId) {
    case 1:
    case 2:
      return 'RUNNING';
    case 3:
      return 'AC';
    case 4:
      return 'WA';
    case 5:
      return 'TLE';
    case 6:
      return 'CE';
    case 7:
    case 8:
    case 9:
    case 10:
    case 11:
    case 12:
      return 'RE';
    case 13:
      return 'IE';
    default:
      return 'IE';
  }
}
function outputsMatch(actual: string, expected: string): boolean {
  const norm = (s: string) =>
    s
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => line.replace(/[ \t]+$/g, ''))
      .join('\n')
      .replace(/\n+$/g, '');
  return norm(actual) === norm(expected);
}

// --- Judge0 client (mirror of src/oj/judge0Server.ts; base64 only:
// plain-text polling 400s on non-UTF-8 compile output) ---
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const b64encode = (s: string) => Buffer.from(s, 'utf8').toString('base64');
const b64decode = (s: string | null | undefined): string => {
  if (!s) return '';
  try {
    return Buffer.from(s, 'base64').toString('utf8');
  } catch {
    return '';
  }
};
interface Judge0Submission {
  token: string;
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  status?: { id: number; description: string };
  time?: string | null;
  memory?: number | null;
}
interface JudgeCaseResult {
  verdict: Verdict;
  timeMs: number | null;
  memoryKb: number | null;
  stdout: string;
  stderr: string;
  compileOutput: string;
}
async function runOneCaseJudge0(
  baseUrl: string,
  apiKey: string | undefined,
  source: string,
  language: OJLanguage,
  tc: { input: string; output: string },
  timeLimitMs: number,
  memoryLimitMb: number,
): Promise<JudgeCaseResult> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey) headers['X-Auth-Token'] = apiKey;
  const create = await fetch(`${baseUrl}/submissions?base64_encoded=true&wait=false`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      source_code: b64encode(source),
      language_id: language.id,
      ...(language.compilerOptions ? { compiler_options: language.compilerOptions } : {}),
      stdin: b64encode(tc.input),
      expected_output: b64encode(tc.output),
      cpu_time_limit: Math.max(0.1, timeLimitMs / 1000),
      memory_limit: memoryLimitMb * 1024,
    }),
  });
  if (!create.ok) throw new Error(`Judge0 submission failed (${create.status})`);
  const { token } = (await create.json()) as { token: string };
  let delay = 400;
  const deadline = Date.now() + 30000;
  for (;;) {
    const res = await fetch(
      `${baseUrl}/submissions/${token}?base64_encoded=true&fields=stdout,stderr,compile_output,status,time,memory`,
      { headers },
    );
    if (!res.ok) throw new Error(`Judge0 poll failed (${res.status})`);
    const data = (await res.json()) as Judge0Submission;
    const statusId = data.status?.id ?? 0;
    if (statusId > 2) {
      let verdict = judge0StatusToVerdict(statusId);
      const stdout = b64decode(data.stdout);
      // Safety net: never report AC when the output does not match.
      if (verdict === 'AC' && !outputsMatch(stdout, tc.output)) verdict = 'WA';
      return {
        verdict,
        timeMs: data.time ? Math.round(parseFloat(data.time) * 1000) : null,
        memoryKb: data.memory ?? null,
        stdout,
        stderr: b64decode(data.stderr),
        compileOutput: b64decode(data.compile_output),
      };
    }
    if (Date.now() > deadline) {
      return {
        verdict: 'TLE',
        timeMs: null,
        memoryKb: null,
        stdout: '',
        stderr: 'Judge0 polling timed out after 30s.',
        compileOutput: '',
      };
    }
    await sleep(delay);
    delay = Math.min(delay * 1.5, 2000);
  }
}

// --- Rate limiting (in-memory, per instance) ---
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
  const headerId = typeof req?.headers?.['x-user-id'] === 'string' ? req.headers['x-user-id'] : '';
  const forwarded =
    typeof req?.headers?.['x-forwarded-for'] === 'string'
      ? req.headers['x-forwarded-for'].split(',')[0].trim()
      : '';
  return headerId || forwarded || req?.socket?.remoteAddress || 'anon';
}

export default async function handler(req: any, res: any): Promise<void> {
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      res.status(405).json({ error: 'Method not allowed. Use POST /api/judge/run.' });
      return;
    }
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
    const lang =
      (typeof languageKey === 'string' && languageKey
        ? getLanguageByKey(languageKey)
        : undefined) ?? getLanguage(Number(languageId));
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
    const limits = typeof problemId === 'string' ? SEED_LIMITS[problemId] : undefined;
    const timeLimitMs = limits?.timeLimitMs ?? 2000;
    const memoryLimitMb = limits?.memoryLimitMb ?? 256;
    const cases = samplesOnly ? testCases.filter((tc: any) => !tc.hidden) : testCases;

    const baseUrl = (process.env.JUDGE0_URL ?? 'https://ce.judge0.com').replace(/\/$/, '');
    const apiKey = process.env.JUDGE0_API_KEY || undefined;
    const caseResults: JudgeCaseResult[] = [];
    for (const tc of cases) {
      caseResults.push(
        await runOneCaseJudge0(baseUrl, apiKey, source, lang, tc, timeLimitMs, memoryLimitMb),
      );
    }
    const priority: Verdict[] = ['CE', 'TLE', 'MLE', 'RE', 'WA', 'AC'];
    let verdict: Verdict = 'AC';
    for (const v of priority) {
      if (caseResults.some((c) => c.verdict === v)) {
        verdict = v;
        break;
      }
    }
    if (caseResults.length === 0) verdict = 'IE';
    res.json({ verdict, caseResults, judge: 'judge0' });
  } catch (err) {
    // Never let the function crash with FUNCTION_INVOCATION_FAILED:
    // surface the failure as JSON so the UI (and we) can see it.
    const message = (err as Error)?.message || 'Judge0 request failed';
    res.status(502).json({
      error:
        `Judge0 is unreachable from the Vercel function (${message}). ` +
        'Check JUDGE0_URL / JUDGE0_API_KEY in the Vercel project settings and retry. ' +
        'The local fallback judge is not available on Vercel serverless.',
    });
  }
}
