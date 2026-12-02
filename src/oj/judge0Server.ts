// CODEPATH OJ — Judge0 server client (SERVER ONLY).
// Talks to a Judge0 instance; never imported from browser code.
// If Judge0 is unreachable and the local fallback is enabled, the
// caller (server.ts) falls back to runLocalJudge and labels the
// verdict origin as 'local' so the UI can show it honestly.
//
// All Judge0 traffic uses base64: the public instance returns HTTP 400
// ("some attributes cannot be converted to UTF-8") for plain-text
// responses whenever a compile error / program output contains
// non-UTF-8 bytes, so base64 is the only reliable encoding.

import type { TestCase } from './types';
import type { OJLanguage } from './languages';
import {
  judge0StatusToVerdict,
  outputsMatch,
  overallVerdict,
  type JudgeCaseResult,
  type JudgeRunResult,
} from './judge';

export function judge0Config(): { url: string; apiKey?: string } {
  const url = (process.env.JUDGE0_URL ?? 'https://ce.judge0.com').replace(/\/$/, '');
  return { url, apiKey: process.env.JUDGE0_API_KEY || undefined };
}

interface Judge0Submission {
  token: string;
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  status?: { id: number; description: string };
  time?: string | null;
  memory?: number | null;
}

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

async function judge0Fetch(
  url: string,
  apiKey: string | undefined,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { 'X-Auth-Token': apiKey } : {}),
        ...(init.headers ?? {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function runOneCaseJudge0(
  cfg: { url: string; apiKey?: string },
  source: string,
  language: OJLanguage,
  tc: TestCase,
  timeLimitMs: number,
  memoryLimitMb: number,
): Promise<JudgeCaseResult> {
  const create = await judge0Fetch(
    `${cfg.url}/submissions?base64_encoded=true&wait=false`,
    cfg.apiKey,
    {
      method: 'POST',
      body: JSON.stringify({
        source_code: b64encode(source),
        language_id: language.id,
        ...(language.compilerOptions ? { compiler_options: language.compilerOptions } : {}),
        stdin: b64encode(tc.input),
        // expected_output is what makes Judge0 compare the program's
        // output and return WA on a mismatch. Without it Judge0 returns
        // Accepted for any program that exits 0.
        expected_output: b64encode(tc.output),
        cpu_time_limit: Math.max(0.1, timeLimitMs / 1000),
        memory_limit: memoryLimitMb * 1024,
      }),
    },
    8000,
  );
  if (!create.ok) {
    throw new Error(`Judge0 submission failed (${create.status})`);
  }
  const { token } = (await create.json()) as { token: string };

  // Poll with backoff until the run finishes (status id > 2).
  let delay = 400;
  const deadline = Date.now() + 30000;
  for (;;) {
    const res = await judge0Fetch(
      `${cfg.url}/submissions/${token}?base64_encoded=true&fields=stdout,stderr,compile_output,status,time,memory`,
      cfg.apiKey,
      { method: 'GET' },
      8000,
    );
    if (!res.ok) throw new Error(`Judge0 poll failed (${res.status})`);
    const data = (await res.json()) as Judge0Submission;
    const statusId = data.status?.id ?? 0;
    if (statusId > 2) {
      let verdict = judge0StatusToVerdict(statusId);
      const stdout = b64decode(data.stdout);
      // Safety net: Judge0's comparison can be bypassed if a future
      // call ever omits expected_output; never report AC when the
      // output does not match the expected output.
      if (verdict === 'AC' && !outputsMatch(stdout, tc.output)) {
        verdict = 'WA';
      }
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

export async function runJudge0(
  source: string,
  language: OJLanguage,
  testCases: TestCase[],
  timeLimitMs: number,
  memoryLimitMb: number,
): Promise<JudgeRunResult> {
  const cfg = judge0Config();
  const caseResults: JudgeCaseResult[] = [];
  for (const tc of testCases) {
    caseResults.push(await runOneCaseJudge0(cfg, source, language, tc, timeLimitMs, memoryLimitMb));
  }
  return { verdict: overallVerdict(caseResults), caseResults, judge: 'judge0' };
}
