// Judge mapping / comparison tests (pure functions).
import { describe, it, expect } from 'vitest';
import {
  judge0StatusToVerdict,
  outputsMatch,
  overallVerdict,
  type JudgeCaseResult,
} from '../judge';

function caseResult(verdict: JudgeCaseResult['verdict']): JudgeCaseResult {
  return { verdict, timeMs: 10, memoryKb: 1024, stdout: '', stderr: '', compileOutput: '' };
}

describe('judge0StatusToVerdict', () => {
  it('maps the documented Judge0 status ids', () => {
    expect(judge0StatusToVerdict(3)).toBe('AC');
    expect(judge0StatusToVerdict(4)).toBe('WA');
    expect(judge0StatusToVerdict(5)).toBe('TLE');
    expect(judge0StatusToVerdict(6)).toBe('CE');
    expect(judge0StatusToVerdict(7)).toBe('RE');
    expect(judge0StatusToVerdict(11)).toBe('RE');
    expect(judge0StatusToVerdict(13)).toBe('IE');
    expect(judge0StatusToVerdict(999)).toBe('IE');
  });
});

describe('outputsMatch', () => {
  it('ignores trailing whitespace and trailing newlines', () => {
    expect(outputsMatch('5\n', '5')).toBe(true);
    expect(outputsMatch('1 2  \n', '1 2')).toBe(true);
    expect(outputsMatch('a\nb\n', 'a\nb')).toBe(true);
  });
  it('is strict about content', () => {
    expect(outputsMatch('5', '6')).toBe(false);
    expect(outputsMatch('1 2', '1  2')).toBe(false);
    expect(outputsMatch('YES', 'yes')).toBe(false);
  });
});

describe('overallVerdict', () => {
  it('returns AC only when every case is AC', () => {
    expect(overallVerdict([caseResult('AC'), caseResult('AC')])).toBe('AC');
  });
  it('reports the first non-AC by priority CE > TLE > RE > WA', () => {
    expect(overallVerdict([caseResult('AC'), caseResult('WA')])).toBe('WA');
    expect(overallVerdict([caseResult('WA'), caseResult('TLE')])).toBe('TLE');
    expect(overallVerdict([caseResult('RE'), caseResult('CE')])).toBe('CE');
  });
  it('returns IE for an empty case list', () => {
    expect(overallVerdict([])).toBe('IE');
  });
});
