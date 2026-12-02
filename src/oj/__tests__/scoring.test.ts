// Scoring engine tests — known expected results, computed by hand.
import { describe, it, expect } from 'vitest';
import { computeStandings, minuteOf } from '../scoring';
import type { Contest, Submission } from '../types';

const T0 = 1_700_000_000_000; // contest start

function contest(mode: Contest['scoringMode'], points = [500, 1000]): Contest {
  return {
    id: 'C1',
    title: 'Test Contest',
    description: '',
    startAt: T0,
    endAt: T0 + 2 * 3600_000,
    scoringMode: mode,
    wrongPenaltyMinutes: 20,
    cfDecayPerMinute: 0,
    isPublic: true,
    standingsVisible: true,
    hostId: 'h1',
    hostName: 'Host',
    problems: points.map((p, i) => ({
      letter: String.fromCharCode(65 + i),
      problemId: `P${i + 1}`,
      points: p,
    })),
    createdAt: T0,
    updatedAt: T0,
  };
}

function sub(
  id: string,
  userId: string,
  problemId: string,
  verdict: Submission['verdict'],
  minute: number,
): Submission {
  return {
    id,
    problemId,
    contestId: 'C1',
    userId,
    userName: userId,
    languageId: 54,
    languageName: 'C++17',
    source: '',
    verdict,
    judge: 'local',
    createdAt: T0 + minute * 60000,
  };
}

const participants = [
  { userId: 'alice', userName: 'Alice' },
  { userId: 'bob', userName: 'Bob' },
  { userId: 'carol', userName: 'Carol' },
];

describe('minuteOf', () => {
  it('computes whole minutes since contest start, clamped at 0', () => {
    const c = contest('icpc');
    expect(minuteOf(c, T0 + 90_000)).toBe(1);
    expect(minuteOf(c, T0 - 1000)).toBe(0);
  });
});

describe('ICPC scoring', () => {
  it('ranks by solved desc then penalty asc, with 20-min wrong penalty', () => {
    const c = contest('icpc');
    const subs = [
      sub('s1', 'alice', 'P1', 'WA', 10),
      sub('s2', 'alice', 'P1', 'AC', 30), // penalty 30 + 20 = 50
      sub('s3', 'alice', 'P2', 'AC', 60), // penalty 60 -> total 110
      sub('s4', 'bob', 'P1', 'AC', 20), // penalty 20
      sub('s5', 'bob', 'P2', 'WA', 25),
      sub('s6', 'carol', 'P1', 'AC', 15), // penalty 15
    ];
    const rows = computeStandings(c, subs, participants);
    // Alice solved 2; Carol (penalty 15) beats Bob (penalty 20) on 1 solve.
    expect(rows.map((r) => r.userId)).toEqual(['alice', 'carol', 'bob']);
    expect(rows[0].solved).toBe(2);
    expect(rows[0].penaltyMinutes).toBe(110);
    expect(rows[1].solved).toBe(1);
    expect(rows[1].penaltyMinutes).toBe(15);
    expect(rows[2].penaltyMinutes).toBe(20);
    expect(rows[0].rank).toBe(1);
    expect(rows[0].perProblem.A.attempts).toBe(1);
    expect(rows[0].perProblem.A.solveMinute).toBe(30);
  });

  it('ignores submissions after the first AC and ties share a rank', () => {
    const c = contest('icpc');
    const subs = [
      sub('s1', 'alice', 'P1', 'AC', 10),
      sub('s2', 'alice', 'P1', 'WA', 20), // after AC: ignored
      sub('s3', 'bob', 'P1', 'AC', 10),
    ];
    const rows = computeStandings(c, subs, participants.slice(0, 2));
    expect(rows[0].rank).toBe(1);
    expect(rows[1].rank).toBe(1); // identical solved + penalty
    expect(rows[0].perProblem.A.attempts).toBe(0);
  });

  it('handles an empty contest (no submissions)', () => {
    const rows = computeStandings(contest('icpc'), [], participants);
    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.solved === 0 && r.score === 0)).toBe(true);
    expect(rows.every((r) => r.rank === 1)).toBe(true); // all tied
  });
});

describe('Codeforces scoring', () => {
  it('awards decaying points with a 50-point wrong-attempt cost', () => {
    const c = contest('codeforces');
    const subs = [
      sub('s1', 'alice', 'P1', 'WA', 5),
      sub('s2', 'alice', 'P1', 'AC', 10), // 500 - 0 decay - 50 = 450
      sub('s3', 'bob', 'P1', 'AC', 0), // 500
      sub('s4', 'bob', 'P2', 'AC', 100), // 1000
    ];
    const rows = computeStandings(
      c,
      subs,
      participants.slice(0, 2),
      { cfDecayPerMinute: 0 },
    );
    expect(rows[0].userId).toBe('bob');
    expect(rows[0].score).toBe(1500);
    expect(rows[1].score).toBe(450);
    expect(rows[1].perProblem.A.points).toBe(450);
  });

  it('applies per-minute decay with a 30% floor', () => {
    const c = contest('codeforces');
    const subs = [sub('s1', 'alice', 'P1', 'AC', 100)];
    const rows = computeStandings(c, subs, participants.slice(0, 1), {
      cfDecayPerMinute: 4, // 500 - 400 = 100 -> floored at 150
    });
    expect(rows[0].score).toBe(150);
  });
});

describe('Custom scoring', () => {
  it('sums configured points with no decay by default', () => {
    const c = contest('custom', [100, 250]);
    const subs = [
      sub('s1', 'alice', 'P1', 'AC', 5),
      sub('s2', 'alice', 'P2', 'AC', 90),
      sub('s3', 'bob', 'P2', 'AC', 1),
    ];
    const rows = computeStandings(c, subs, participants.slice(0, 2));
    expect(rows[0].userId).toBe('alice');
    expect(rows[0].score).toBe(350);
    expect(rows[1].score).toBe(250);
  });

  it('applies a configured wrong-attempt cost', () => {
    const c = contest('custom', [100]);
    const subs = [
      sub('s1', 'alice', 'P1', 'WA', 1),
      sub('s2', 'alice', 'P1', 'WA', 2),
      sub('s3', 'alice', 'P1', 'AC', 3),
    ];
    const rows = computeStandings(c, subs, participants.slice(0, 1), {
      customWrongCost: 10,
    });
    expect(rows[0].score).toBe(80);
  });
});
