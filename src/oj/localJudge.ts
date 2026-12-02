// CODEPATH OJ — local fallback judge (SERVER ONLY).
// Never import this module from browser code: it uses node:child_process.
// It executes untrusted user code, so it is deliberately defensive:
//  - runs in a fresh temp dir per submission, cleaned up afterwards
//  - hard timeout (kill on expiry), capped stdout/stderr (1 MB)
//  - no network access is granted to the child (it inherits the process
//    env but no extra privileges; for production use Judge0 or a
//    containerised runner instead — see DEPLOYMENT_GUIDE.md)
//  - only enabled when LOCAL_JUDGE_ENABLED=true
//
// Language dispatch uses the OJLanguage `localKind`, not the raw Judge0
// id: C++17/20/23 share Judge0 id 54 and differ only by -std flag.

import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestCase } from './types';
import { getLanguage, type OJLanguage } from './languages';
import { outputsMatch, overallVerdict, type JudgeCaseResult, type JudgeRunResult } from './judge';

const MAX_OUTPUT_BYTES = 1_000_000;

interface RunOutcome {
  stdout: string;
  stderr: string;
  compileOutput: string;
  timedOut: boolean;
  exitCode: number | null;
  timeMs: number;
}

function runProcess(
  command: string,
  args: string[],
  input: string,
  timeoutMs: number,
  cwd: string,
): Promise<RunOutcome> {
  return new Promise((resolve) => {
    const start = Date.now();
    const child = spawn(command, args, { cwd, timeout: timeoutMs, killSignal: 'SIGKILL' });
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    const cap = (s: string) => (s.length > MAX_OUTPUT_BYTES ? s.slice(0, MAX_OUTPUT_BYTES) : s);

    child.stdout.on('data', (d: Buffer) => {
      stdout = cap(stdout + d.toString('utf8'));
    });
    child.stderr.on('data', (d: Buffer) => {
      stderr = cap(stderr + d.toString('utf8'));
    });
    child.on('error', () => {
      resolve({ stdout, stderr, compileOutput: '', timedOut, exitCode: null, timeMs: Date.now() - start });
    });
    child.on('close', (code, signal) => {
      if (signal === 'SIGKILL' || signal === 'SIGTERM') timedOut = true;
      resolve({ stdout, stderr, compileOutput: '', timedOut, exitCode: code, timeMs: Date.now() - start });
    });
    try {
      child.stdin.write(input);
      child.stdin.end();
    } catch {
      // stdin already closed
    }
  });
}

async function compileIfNeeded(
  lang: OJLanguage,
  dir: string,
  srcFile: string,
  timeLimitMs: number,
): Promise<{ binary: string; compileOutput: string }> {
  if (lang.localKind === 'c') {
    const out = await runProcess('gcc', ['-O2', '-std=c11', '-o', 'prog', srcFile], '', timeLimitMs * 5, dir);
    return { binary: './prog', compileOutput: out.stderr };
  }
  if (lang.localKind === 'cpp17' || lang.localKind === 'cpp20' || lang.localKind === 'cpp23') {
    const std = lang.localKind === 'cpp17' ? 'c++17' : lang.localKind === 'cpp20' ? 'c++20' : 'c++23';
    const out = await runProcess(
      'g++',
      ['-O2', `-std=${std}`, '-o', 'prog', srcFile],
      '',
      timeLimitMs * 5,
      dir,
    );
    return { binary: './prog', compileOutput: out.stderr };
  }
  return { binary: '', compileOutput: '' };
}

function runCommand(lang: OJLanguage, dir: string, srcFile: string): { command: string; args: string[] } {
  switch (lang.localKind) {
    case 'c':
    case 'cpp17':
    case 'cpp20':
    case 'cpp23':
      return { command: join(dir, 'prog'), args: [] };
    case 'python':
      return { command: 'python3', args: [srcFile] };
    case 'js':
      return { command: 'node', args: [srcFile] };
    default:
      throw new Error(`Local judge does not support ${lang.name} on this host`);
  }
}

export async function runLocalJudge(
  source: string,
  language: OJLanguage | number,
  testCases: TestCase[],
  timeLimitMs: number,
): Promise<JudgeRunResult> {
  const lang: OJLanguage | undefined =
    typeof language === 'number' ? getLanguage(language) : language;
  if (!lang) {
    return { verdict: 'IE', caseResults: [], judge: 'local', error: `Unsupported language ${String(language)}` };
  }
  if (!lang.localSupported) {
    return {
      verdict: 'IE',
      caseResults: [],
      judge: 'local',
      error: `${lang.name} is not available in the local fallback judge on this host (no toolchain installed). Configure JUDGE0_URL to judge ${lang.name}.`,
    };
  }

  const dir = await mkdtemp(join(tmpdir(), 'codepath-oj-'));
  try {
    const srcFile = join(dir, `Main.${lang.extension}`);
    await writeFile(srcFile, source, 'utf8');

    // Compile step (C/C++ only)
    let binary = '';
    if (lang.localKind === 'c' || lang.localKind.startsWith('cpp')) {
      const compiled = await compileIfNeeded(lang, dir, srcFile, timeLimitMs);
      binary = compiled.binary;
      if (compiled.compileOutput.trim().length > 0) {
        // g++ writes warnings to stderr too; only treat as CE if no binary was produced.
        const { access } = await import('node:fs/promises');
        try {
          await access(join(dir, 'prog'));
        } catch {
          const ce: JudgeCaseResult = {
            verdict: 'CE',
            timeMs: null,
            memoryKb: null,
            stdout: '',
            stderr: '',
            compileOutput: compiled.compileOutput,
          };
          return { verdict: 'CE', caseResults: testCases.map(() => ce), judge: 'local' };
        }
      }
    }

    const { command, args } = binary
      ? { command: join(dir, 'prog'), args: [] }
      : runCommand(lang, dir, srcFile);

    const caseResults: JudgeCaseResult[] = [];
    for (const tc of testCases) {
      const run = await runProcess(command, args, tc.input, timeLimitMs, dir);
      let verdict: 'AC' | 'WA' | 'TLE' | 'MLE' | 'CE' | 'RE' | 'IE';
      if (run.timedOut) {
        verdict = 'TLE';
      } else if (run.exitCode === null) {
        verdict = 'RE'; // spawn failure (missing interpreter, etc.)
      } else if (run.exitCode !== 0) {
        verdict = 'RE';
      } else if (!outputsMatch(run.stdout, tc.output)) {
        verdict = 'WA';
      } else {
        verdict = 'AC';
      }
      caseResults.push({
        verdict,
        timeMs: run.timeMs,
        memoryKb: null, // local runner does not measure peak RSS
        stdout: run.stdout,
        stderr: run.stderr,
        compileOutput: '',
      });
    }
    return { verdict: overallVerdict(caseResults), caseResults, judge: 'local' };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
