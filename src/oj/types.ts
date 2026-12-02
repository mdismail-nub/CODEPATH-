// CODEPATH OJ — core domain types.
// Pure TypeScript types shared by the frontend, the judge client and the
// scoring engine. No framework imports here so the scoring logic stays
// unit-testable in isolation.

export type UserRole = 'guest' | 'user' | 'host' | 'setter' | 'admin';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type Verdict =
  | 'AC' // Accepted
  | 'WA' // Wrong Answer
  | 'TLE' // Time Limit Exceeded
  | 'MLE' // Memory Limit Exceeded
  | 'CE' // Compilation Error
  | 'RE' // Runtime Error
  | 'PENDING'
  | 'RUNNING'
  | 'IE'; // Internal Error

export const VERDICT_LABELS: Record<Verdict, string> = {
  AC: 'Accepted',
  WA: 'Wrong Answer',
  TLE: 'Time Limit Exceeded',
  MLE: 'Memory Limit Exceeded',
  CE: 'Compilation Error',
  RE: 'Runtime Error',
  PENDING: 'Pending',
  RUNNING: 'Running',
  IE: 'Internal Error',
};

export interface TestCase {
  input: string;
  output: string;
  /** Hidden test cases are never shown to the solver. */
  hidden?: boolean;
}

export interface SampleCase {
  input: string;
  output: string;
  explanation?: string;
}

export interface OJProblem {
  id: string; // e.g. "CP-1001" — stable public id, also used in URLs
  title: string;
  difficulty: Difficulty;
  tags: string[];
  statement: string; // Markdown
  inputSpec: string;
  outputSpec: string;
  constraints: string;
  samples: SampleCase[];
  testCases: TestCase[];
  timeLimitMs: number;
  memoryLimitMb: number;
  /** Language ids (Judge0) the problem allows; empty = all supported. */
  allowedLanguages?: number[];
  editorial?: string;
  authorId?: string;
  isPublic: boolean;
  createdAt: number;
  updatedAt: number;
  // Denormalised stats, maintained by the submission pipeline.
  submissionCount: number;
  acceptedCount: number;
}

export interface Submission {
  id: string;
  problemId: string;
  contestId?: string | null;
  userId: string;
  userName: string;
  languageId: number;
  languageName: string;
  source: string;
  verdict: Verdict;
  /** Per-test-case verdicts, in test-case order. */
  caseVerdicts?: Verdict[];
  timeMs?: number | null;
  memoryKb?: number | null;
  compileOutput?: string;
  stderr?: string;
  /** Where the verdict came from: 'judge0' | 'local' */
  judge: 'judge0' | 'local';
  createdAt: number;
}

export type ScoringMode = 'icpc' | 'codeforces' | 'custom';

export interface ContestProblem {
  /** Letter shown in the contest, e.g. "A". */
  letter: string;
  problemId: string;
  /** Points awarded for a solve (Codeforces / custom modes). */
  points: number;
}

export interface Contest {
  id: string;
  title: string;
  description: string;
  startAt: number; // epoch ms
  endAt: number; // epoch ms
  scoringMode: ScoringMode;
  /** ICPC wrong-submission penalty in minutes (default 20). */
  wrongPenaltyMinutes: number;
  /** Codeforces-style decay: points lost per minute before first AC. */
  cfDecayPerMinute?: number;
  isPublic: boolean;
  /** If false, standings are hidden until the contest ends. */
  standingsVisible: boolean;
  hostId: string;
  hostName: string;
  problems: ContestProblem[];
  createdAt: number;
  updatedAt: number;
}

export interface ContestParticipant {
  contestId: string;
  userId: string;
  userName: string;
  registeredAt: number;
}

export interface StandingRow {
  rank: number;
  userId: string;
  userName: string;
  solved: number;
  /** ICPC: total penalty minutes. Codeforces/custom: total points. */
  score: number;
  /** ICPC penalty minutes (also shown in Codeforces mode as tie-break info). */
  penaltyMinutes: number;
  /** Per contest-problem letter: 'AC' | number of wrong attempts | '-' */
  perProblem: Record<string, { solved: boolean; attempts: number; solveMinute?: number; points?: number }>;
}

export interface OJUserProfile {
  uid: string;
  displayName: string;
  email?: string;
  role: UserRole;
  rating: number;
  solvedCount: number;
  createdAt: number;
}
