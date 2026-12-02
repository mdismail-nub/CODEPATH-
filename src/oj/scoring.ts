// CODEPATH OJ — contest scoring engine (pure functions, no I/O).
//
// Modes:
//  - ICPC: rank by solved desc, then penalty minutes asc. Penalty =
//    sum over solved problems of (solve minute + 20 * wrong attempts
//    before the first AC). Wrong attempts after a solve do not count.
//  - Codeforces: each problem is worth `points`; the score decays by
//    `cfDecayPerMinute` points per minute elapsed before the first AC
//    (floor 30% of base points). Wrong attempts before AC cost a flat
//    50 points each. Rank by total points desc, then penalty asc.
//  - Custom: same as Codeforces but no decay and no wrong-attempt cost
//    unless the contest configures them (handled via the options).
//
// Tie-breaks are fully deterministic: (primary key, penalty, userName,
// userId). Standings never depend on submission insertion order.

import type { Contest, StandingRow, Submission } from './types';

export interface ScoringOptions {
  wrongPenaltyMinutes?: number;
  cfDecayPerMinute?: number;
  /** Codeforces wrong-attempt cost in points (default 50). */
  cfWrongCost?: number;
  /** Custom mode: flat points deducted per wrong attempt (default 0). */
  customWrongCost?: number;
  /** Custom mode: apply Codeforces-style time decay (default false). */
  customDecay?: boolean;
}

const DEFAULTS: Required<ScoringOptions> = {
  wrongPenaltyMinutes: 20,
  cfDecayPerMinute: 0,
  cfWrongCost: 50,
  customWrongCost: 0,
  customDecay: false,
};

/** Minute index of a submission relative to contest start (clamped >= 0). */
export function minuteOf(contest: Contest, submittedAt: number): number {
  return Math.max(0, Math.floor((submittedAt - contest.startAt) / 60000));
}

interface PerProblemAgg {
  solved: boolean;
  attempts: number; // wrong attempts before first AC
  solveMinute?: number;
  points?: number;
}

function aggregate(
  contest: Contest,
  submissions: Submission[],
  opts: Required<ScoringOptions>,
): Map<string, Map<string, PerProblemAgg>> {
  // userId -> letter -> agg
  const byUser = new Map<string, Map<string, PerProblemAgg>>();
  const letterOf = new Map<string, string>();
  for (const cp of contest.problems) letterOf.set(cp.problemId, cp.letter);

  const sorted = [...submissions]
    .filter((s) => s.contestId === contest.id && letterOf.has(s.problemId))
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));

  for (const sub of sorted) {
    const letter = letterOf.get(sub.problemId)!;
    let userMap = byUser.get(sub.userId);
    if (!userMap) {
      userMap = new Map();
      byUser.set(sub.userId, userMap);
    }
    let agg = userMap.get(letter);
    if (!agg) {
      agg = { solved: false, attempts: 0 };
      userMap.set(letter, agg);
    }
    if (agg.solved) continue; // submissions after AC are ignored
    if (sub.verdict === 'AC') {
      agg.solved = true;
      agg.solveMinute = minuteOf(contest, sub.createdAt);
    } else if (sub.verdict !== 'PENDING' && sub.verdict !== 'RUNNING') {
      agg.attempts += 1;
    }
  }
  return byUser;
}

export function computeStandings(
  contest: Contest,
  submissions: Submission[],
  participants: { userId: string; userName: string }[],
  options: ScoringOptions = {},
): StandingRow[] {
  const opts = { ...DEFAULTS, ...options };
  const byUser = aggregate(contest, submissions, opts);
  const pointsOf = new Map<string, number>();
  for (const cp of contest.problems) pointsOf.set(cp.letter, cp.points);

  const rows: StandingRow[] = participants.map((p) => {
    const userMap = byUser.get(p.userId) ?? new Map<string, PerProblemAgg>();
    const perProblem: StandingRow['perProblem'] = {};
    let solved = 0;
    let penaltyMinutes = 0;
    let score = 0;

    for (const cp of contest.problems) {
      const agg = userMap.get(cp.letter) ?? { solved: false, attempts: 0 };
      const entry: StandingRow['perProblem'][string] = {
        solved: agg.solved,
        attempts: agg.attempts,
        solveMinute: agg.solveMinute,
      };
      if (agg.solved && agg.solveMinute !== undefined) {
        solved += 1;
        const base = pointsOf.get(cp.letter) ?? 0;
        if (contest.scoringMode === 'icpc') {
          penaltyMinutes += agg.solveMinute + opts.wrongPenaltyMinutes * agg.attempts;
          score = solved; // ICPC primary key is solved count
        } else if (contest.scoringMode === 'codeforces') {
          const decay = opts.cfDecayPerMinute * agg.solveMinute;
          const earned = Math.max(Math.floor(base * 0.3), base - decay) - opts.cfWrongCost * agg.attempts;
          entry.points = earned;
          score += earned;
          penaltyMinutes += agg.solveMinute + opts.wrongPenaltyMinutes * agg.attempts;
        } else {
          // custom
          let earned = base;
          if (opts.customDecay) {
            earned = Math.max(Math.floor(base * 0.3), base - opts.cfDecayPerMinute * agg.solveMinute);
          }
          earned -= opts.customWrongCost * agg.attempts;
          entry.points = earned;
          score += earned;
          penaltyMinutes += agg.solveMinute + opts.wrongPenaltyMinutes * agg.attempts;
        }
      }
      perProblem[cp.letter] = entry;
    }

    return {
      rank: 0,
      userId: p.userId,
      userName: p.userName,
      solved,
      score,
      penaltyMinutes,
      perProblem,
    };
  });

  // Deterministic sort + rank assignment (equal keys share a rank).
  rows.sort((a, b) => {
    if (contest.scoringMode === 'icpc') {
      if (b.solved !== a.solved) return b.solved - a.solved;
    } else if (b.score !== a.score) {
      return b.score - a.score;
    }
    if (a.penaltyMinutes !== b.penaltyMinutes) return a.penaltyMinutes - b.penaltyMinutes;
    const name = a.userName.localeCompare(b.userName);
    if (name !== 0) return name;
    return a.userId.localeCompare(b.userId);
  });

  let rank = 0;
  let prev: StandingRow | null = null;
  rows.forEach((row, i) => {
    const sameAsPrev =
      prev !== null &&
      (contest.scoringMode === 'icpc'
        ? prev.solved === row.solved && prev.penaltyMinutes === row.penaltyMinutes
        : prev.score === row.score && prev.penaltyMinutes === row.penaltyMinutes);
    rank = sameAsPrev ? rank : i + 1;
    row.rank = rank;
    prev = row;
  });

  return rows;
}

/** Acceptance rate (0..1) from submission/accepted counts. */
export function acceptanceRate(accepted: number, total: number): number {
  if (total <= 0) return 0;
  return accepted / total;
}
