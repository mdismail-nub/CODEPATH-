// Local fallback judge — real end-to-end execution tests.
// These compile and run actual code with the host toolchain (g++, python3).
// Skipped automatically when the toolchain is unavailable.
import { describe, it, expect } from 'vitest';
import { execSync } from 'node:child_process';
import { runLocalJudge } from '../localJudge';
import { getLanguageByKey } from '../languages';
import { getSeedProblem } from '../seed';

function has(cmd: string): boolean {
  try {
    execSync(`command -v ${cmd}`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

const ab = getSeedProblem('CP-1001')!;

describe('local judge', () => {
  it('accepts a correct C++17 A+B solution', async () => {
    if (!has('g++')) return; // toolchain absent on this host
    const src = `#include <bits/stdc++.h>\nusing namespace std;\nint main(){ long long a,b; if(!(cin>>a>>b)) return 0; cout<<a+b; }`;
    const res = await runLocalJudge(src, 54, ab.testCases, ab.timeLimitMs);
    expect(res.judge).toBe('local');
    expect(res.verdict).toBe('AC');
    expect(res.caseResults).toHaveLength(ab.testCases.length);
    expect(res.caseResults.every((c) => c.verdict === 'AC')).toBe(true);
  }, 30000);

  it('rejects a wrong C++ solution with WA', async () => {
    if (!has('g++')) return;
    const src = `#include <bits/stdc++.h>\nusing namespace std;\nint main(){ long long a,b; cin>>a>>b; cout<<a-b; }`;
    const res = await runLocalJudge(src, 54, ab.testCases, ab.timeLimitMs);
    expect(res.verdict).toBe('WA');
  }, 30000);

  it('reports CE for code that does not compile', async () => {
    if (!has('g++')) return;
    const res = await runLocalJudge('int main( {', 54, ab.testCases, ab.timeLimitMs);
    expect(res.verdict).toBe('CE');
    expect(res.caseResults[0].compileOutput.length).toBeGreaterThan(0);
  }, 30000);

  it('reports TLE for an infinite loop', async () => {
    if (!has('g++')) return;
    const src = `#include <bits/stdc++.h>\nusing namespace std;\nint main(){ while(true){} }`;
    const res = await runLocalJudge(src, 54, ab.testCases.slice(0, 1), 500);
    expect(res.verdict).toBe('TLE');
  }, 30000);

  it('accepts a correct Python solution', async () => {
    if (!has('python3')) return;
    const src = `import sys\na, b = map(int, sys.stdin.read().split())\nprint(a + b)`;
    const res = await runLocalJudge(src, 71, ab.testCases, ab.timeLimitMs);
    expect(res.verdict).toBe('AC');
  }, 30000);

  it('reports RE for a crashing Python solution', async () => {
    if (!has('python3')) return;
    const src = `raise SystemExit(1)`;
    const res = await runLocalJudge(src, 71, ab.testCases.slice(0, 1), ab.timeLimitMs);
    expect(res.verdict).toBe('RE');
  }, 30000);

  it('compiles C++20-only code with the cpp20 key but not as cpp17', async () => {
    if (!has('g++')) return;
    // std::format requires C++20; GCC 13 rejects it under -std=c++17.
    const src = `#include <bits/stdc++.h>
#include <format>
using namespace std;
int main(){ long long a,b; if(!(cin>>a>>b)) return 0; cout<<format("{}", a+b); }`;
    const ok = await runLocalJudge(src, getLanguageByKey('cpp20')!, ab.testCases, ab.timeLimitMs);
    expect(ok.verdict).toBe('AC');
    const bad = await runLocalJudge(src, getLanguageByKey('cpp17')!, ab.testCases, ab.timeLimitMs);
    expect(bad.verdict).toBe('CE');
  }, 30000);

  it('refuses languages without a local toolchain', async () => {
    const res = await runLocalJudge('class Main{}', 62, ab.testCases.slice(0, 1), 1000);
    expect(res.verdict).toBe('IE');
    expect(res.error).toMatch(/not available in the local fallback judge/);
  });
});
