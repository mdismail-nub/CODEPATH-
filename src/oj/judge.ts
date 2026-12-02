// CODEPATH OJ — Judge0 client + verdict mapping.
// This module is safe to import in the browser: it only wraps fetch
// calls to OUR server endpoints (/api/judge/*). The server talks to
// Judge0; the Judge0 URL / API key never reach the client.

import type { TestCase, Verdict } from './types';

export interface JudgeCaseResult {
  verdict: Verdict;
  timeMs: number | null;
  memoryKb: number | null;
  stdout: string;
  stderr: string;
  compileOutput: string;
}

export interface JudgeRunResult {
  verdict: Verdict; // overall verdict across all cases
  caseResults: JudgeCaseResult[];
  judge: 'judge0' | 'local';
  error?: string;
}

/** Map a Judge0 status id to a CODEPATH verdict. */
export function judge0StatusToVerdict(statusId: number): Verdict {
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

/** Compare program output with expected output the way judges do:
 *  trailing whitespace per line and a trailing newline are ignored. */
export function outputsMatch(actual: string, expected: string): boolean {
  const norm = (s: string) =>
    s
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => line.replace(/[ \t]+$/g, ''))
      .join('\n')
      .replace(/\n+$/g, '');
  return norm(actual) === norm(expected);
}

/** Overall verdict from per-case verdicts (first non-AC decides). */
export function overallVerdict(cases: JudgeCaseResult[]): Verdict {
  if (cases.length === 0) return 'IE';
  const priority: Verdict[] = ['CE', 'TLE', 'MLE', 'RE', 'WA', 'AC'];
  for (const v of priority) {
    if (cases.some((c) => c.verdict === v)) return v;
  }
  return 'AC';
}

export interface RunRequest {
  problemId: string;
  languageId: number;
  /** Stable language key (e.g. 'cpp20'); disambiguates ids shared by variants. */
  languageKey?: string;
  source: string;
  /** If true, run only the sample (public) test cases. */
  samplesOnly: boolean;
}

/** Run code through the server judge endpoint. Never executes code here. */
export async function runJudge(
  req: RunRequest,
  testCases: TestCase[],
): Promise<JudgeRunResult> {
  const res = await fetch('/api/judge/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...req, testCases }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Judge request failed (${res.status})`);
  }
  return (await res.json()) as JudgeRunResult;
}
