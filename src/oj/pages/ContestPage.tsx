// CODEPATH OJ — Contest page.
// Live countdown, registration, problem list, live standings (with
// PNG/PDF export for hosts/admins) and the contest submission feed.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useOJ } from '../ojContext';
import {
  getContest,
  listParticipants,
  listProblems,
  listSubmissions,
  registerParticipant,
} from '../store';
import { computeStandings } from '../scoring';
import { canExportStandings } from '../permissions';
import {
  buildStandingsPNG,
  downloadDataUrl,
  downloadStandingsPDF,
  formatPenalty,
} from '../exportStandings';
import type {
  Contest,
  ContestParticipant,
  OJProblem,
  StandingRow,
  Submission,
} from '../types';

type Phase = 'upcoming' | 'running' | 'ended';

function phaseOf(contest: Contest, now: number): Phase {
  if (now < contest.startAt) return 'upcoming';
  if (now <= contest.endAt) return 'running';
  return 'ended';
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  parts.push(`${hours}h`, `${minutes}m`, `${seconds}s`);
  return parts.join(' ');
}

function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function slugify(title: string): string {
  const slug = title.replace(/[^a-z0-9]+/gi, '-').toLowerCase().replace(/^-+|-+$/g, '');
  return slug || 'contest';
}

const VERDICT_STYLES: Record<string, string> = {
  AC: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  WA: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
  TLE: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  MLE: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  CE: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300',
  RE: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
  PENDING: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  RUNNING: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  IE: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
};

function verdictBadge(verdict: string): string {
  return `inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${VERDICT_STYLES[verdict] ?? VERDICT_STYLES.PENDING}`;
}

function standingsCell(row: StandingRow, letter: string) {
  const cell = row.perProblem[letter];
  if (!cell) return <span className="text-slate-400 dark:text-slate-500">–</span>;
  if (cell.solved) {
    return (
      <span className="inline-flex flex-col items-center font-bold text-emerald-700 dark:text-emerald-400">
        <span>✓{cell.attempts > 0 ? ` +${cell.attempts}` : ''}</span>
        {cell.points !== undefined && (
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {cell.points}
          </span>
        )}
      </span>
    );
  }
  if (cell.attempts > 0) {
    return <span className="font-bold text-red-600 dark:text-red-400">−{cell.attempts}</span>;
  }
  return <span className="text-slate-400 dark:text-slate-500">–</span>;
}

export default function ContestPage() {
  const { id } = useParams<{ id: string }>();
  const { uid, displayName, role } = useOJ();

  const [contest, setContest] = useState<Contest | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [participants, setParticipants] = useState<ContestParticipant[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [problemsById, setProblemsById] = useState<Record<string, OJProblem>>({});
  const [now, setNow] = useState(() => Date.now());
  const [registering, setRegistering] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<'png' | 'pdf' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const loadSubmissions = useCallback(async () => {
    if (!id) return;
    const all = await listSubmissions();
    setSubmissions(all.filter((s) => s.contestId === id));
  }, [id]);

  // Initial load: contest, participants, problems, submissions.
  useEffect(() => {
    if (!id) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    (async () => {
      try {
        const [found, parts, allProblems] = await Promise.all([
          getContest(id),
          listParticipants(id),
          listProblems(),
        ]);
        if (cancelled) return;
        if (!found) {
          setNotFound(true);
          setContest(null);
        } else {
          setContest(found);
          setParticipants(parts);
          const byId: Record<string, OJProblem> = {};
          for (const p of allProblems) byId[p.id] = p;
          setProblemsById(byId);
        }
        await loadSubmissions();
      } catch {
        if (!cancelled) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, loadSubmissions]);

  // Live countdown tick.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const phase: Phase | null = contest ? phaseOf(contest, now) : null;

  // Refresh standings every 30s while the contest is running.
  useEffect(() => {
    if (!contest || phase !== 'running') return;
    const timer = window.setInterval(() => {
      void loadSubmissions();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [contest, phase, loadSubmissions]);

  const sortedProblems = useMemo(
    () =>
      contest
        ? [...contest.problems].sort((a, b) => a.letter.localeCompare(b.letter))
        : [],
    [contest],
  );

  const rows: StandingRow[] = useMemo(() => {
    if (!contest) return [];
    return computeStandings(contest, submissions, participants, {
      wrongPenaltyMinutes: contest.wrongPenaltyMinutes,
      cfDecayPerMinute: contest.cfDecayPerMinute ?? 0,
    });
  }, [contest, submissions, participants]);

  const solvedByMe = useMemo(() => {
    const solved = new Set<string>();
    if (!uid) return solved;
    for (const s of submissions) {
      if (s.userId === uid && s.verdict === 'AC') solved.add(s.problemId);
    }
    return solved;
  }, [submissions, uid]);

  const isRegistered = !!uid && participants.some((p) => p.userId === uid);
  const isPrivilegedViewer = role === 'host' || role === 'admin';
  const standingsHidden =
    !!contest && !contest.standingsVisible && phase === 'running' && !isPrivilegedViewer;
  const canExport =
    !!contest && canExportStandings(role, contest, uid ?? undefined);
  const scoreLabel = contest?.scoringMode === 'icpc' ? 'Penalty' : 'Score';

  const countdownText = useMemo(() => {
    if (!contest) return '';
    if (phase === 'upcoming') return `Starts in ${formatCountdown(contest.startAt - now)}`;
    if (phase === 'running') return `Running — ends in ${formatCountdown(contest.endAt - now)}`;
    return 'Ended';
  }, [contest, phase, now]);

  async function handleRegister() {
    if (!id || !uid) return;
    setRegistering(true);
    setRegisterError(null);
    try {
      const participant: ContestParticipant = {
        contestId: id,
        userId: uid,
        userName: displayName,
        registeredAt: Date.now(),
      };
      await registerParticipant(participant);
      setParticipants((prev) =>
        prev.some((p) => p.userId === uid) ? prev : [...prev, participant],
      );
    } catch (e) {
      setRegisterError(e instanceof Error ? e.message : 'Registration failed.');
    } finally {
      setRegistering(false);
    }
  }

  async function handleExportPNG() {
    if (!contest) return;
    setExporting('png');
    setExportError(null);
    try {
      const urls = await buildStandingsPNG(contest, rows);
      const slug = slugify(contest.title);
      urls.forEach((url, i) => {
        downloadDataUrl(url, `${slug}-standings-page-${i + 1}.png`);
      });
    } catch (e) {
      setExportError(e instanceof Error ? e.message : 'PNG export failed.');
    } finally {
      setExporting(null);
    }
  }

  function handleExportPDF() {
    if (!contest) return;
    setExporting('pdf');
    setExportError(null);
    try {
      downloadStandingsPDF(contest, rows);
    } catch (e) {
      setExportError(e instanceof Error ? e.message : 'PDF export failed.');
    } finally {
      setExporting(null);
    }
  }

  const shell = 'mx-auto max-w-screen-2xl px-4 sm:px-6 lg:px-8 pt-24 pb-32';

  if (loading) {
    return (
      <div className={shell}>
        <p className="text-slate-500 dark:text-slate-400">Loading contest…</p>
      </div>
    );
  }

  if (notFound || !contest) {
    return (
      <div className={shell}>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Contest not found</h1>
        <p className="mt-2 text-slate-500 dark:text-slate-400">
          No contest exists with id “{id}”.
        </p>
        <Link to="/problems" className="mt-6 inline-block text-sm font-semibold text-sky-600 dark:text-sky-400 hover:underline">
          Browse problems →
        </Link>
      </div>
    );
  }

  const letterOf = (problemId: string): string =>
    contest.problems.find((p) => p.problemId === problemId)?.letter ?? '–';

  return (
    <div className={shell}>
      {/* Header */}
      <header className="mb-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex rounded-full bg-sky-50 dark:bg-sky-900/20 px-3 py-1 text-xs font-semibold text-sky-600 dark:text-sky-400 ring-1 ring-inset ring-sky-600/20 dark:ring-sky-400/20">
              {contest.scoringMode === 'icpc'
                ? 'ICPC'
                : contest.scoringMode === 'codeforces'
                  ? 'Codeforces'
                  : 'Custom'}{' '}
              scoring
            </span>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              {contest.title}
            </h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {formatDateTime(contest.startAt)} — {formatDateTime(contest.endAt)}
              {' · '}Hosted by {contest.hostName}
              {' · '}{participants.length} participant{participants.length === 1 ? '' : 's'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-right shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
              Status
            </p>
            <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{countdownText}</p>
          </div>
        </div>

        {/* Registration */}
        <div className="mt-6">
          {!uid ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Sign in to register for this contest.
            </p>
          ) : isRegistered ? (
            <span className="inline-flex items-center rounded-lg bg-emerald-100 dark:bg-emerald-900/40 px-4 py-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
              Registered ✓
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void handleRegister()}
                disabled={registering}
                className="rounded-lg bg-primary-600 dark:bg-sky-400 px-5 py-2.5 text-sm font-bold text-white dark:text-slate-950 shadow-lg shadow-primary-600/20 dark:shadow-sky-500/20 transition hover:opacity-90 disabled:opacity-50"
              >
                {registering ? 'Registering…' : 'Register'}
              </button>
              {registerError && (
                <p className="mt-2 text-sm text-red-600 dark:text-red-400">{registerError}</p>
              )}
            </>
          )}
        </div>
      </header>

      {/* Contest info / announcements */}
      {contest.description && (
        <section className="mb-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
            About this contest
          </h2>
          <p className="mt-3 whitespace-pre-wrap text-slate-700 dark:text-slate-300 leading-relaxed">
            {contest.description}
          </p>
        </section>
      )}

      {/* Problems */}
      <section className="mb-8">
        <h2 className="mb-4 text-xl font-bold text-slate-900 dark:text-white">Problems</h2>
        {phase === 'upcoming' && (
          <p className="mb-4 rounded-lg bg-amber-50 dark:bg-amber-900/20 px-4 py-2 text-sm text-amber-800 dark:text-amber-300">
            Submissions open at the start time ({formatDateTime(contest.startAt)}).
          </p>
        )}
        {sortedProblems.length === 0 ? (
          <p className="text-slate-500 dark:text-slate-400">No problems in this contest yet.</p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            {sortedProblems.map((cp) => {
              const problem = problemsById[cp.problemId];
              return (
                <li key={cp.letter} className="flex items-center gap-4 px-4 py-3 sm:px-6">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-sm font-bold text-slate-700 dark:text-slate-200">
                    {cp.letter}
                  </span>
                  <Link
                    to={`/problems/${cp.problemId}?contest=${contest.id}`}
                    className="min-w-0 flex-1 truncate font-semibold text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400"
                  >
                    {problem?.title ?? cp.problemId}
                  </Link>
                  {problem && (
                    <span className="hidden text-xs text-slate-500 dark:text-slate-400 sm:inline">
                      {problem.difficulty}
                    </span>
                  )}
                  {contest.scoringMode !== 'icpc' && (
                    <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                      {cp.points} pts
                    </span>
                  )}
                  {uid && solvedByMe.has(cp.problemId) && (
                    <span className="inline-flex rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      Solved ✓
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Standings */}
      <section className="mb-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Standings</h2>
          {canExport && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleExportPNG()}
                disabled={exporting !== null}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                {exporting === 'png' ? 'Generating…' : 'Export PNG'}
              </button>
              <button
                type="button"
                onClick={handleExportPDF}
                disabled={exporting !== null}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                {exporting === 'pdf' ? 'Generating…' : 'Export PDF'}
              </button>
            </div>
          )}
        </div>
        {exportError && (
          <p className="mb-4 rounded-lg bg-red-50 dark:bg-red-900/20 px-4 py-2 text-sm text-red-700 dark:text-red-300">
            {exportError}
          </p>
        )}
        {standingsHidden ? (
          <p className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-8 text-center text-slate-500 dark:text-slate-400">
            Standings will be released when the contest ends.
          </p>
        ) : rows.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-8 text-center text-slate-500 dark:text-slate-400">
            No participants yet
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            <table className="w-full min-w-[640px] text-center text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400">
                  <th className="px-3 py-3 font-semibold">Rank</th>
                  <th className="px-3 py-3 text-left font-semibold">Participant</th>
                  <th className="px-3 py-3 font-semibold">Solved</th>
                  {sortedProblems.map((cp) => (
                    <th key={cp.letter} className="px-2 py-3 font-semibold">
                      {cp.letter}
                    </th>
                  ))}
                  <th className="px-3 py-3 font-semibold">{scoreLabel}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((row) => (
                  <tr
                    key={row.userId}
                    className={
                      row.userId === uid
                        ? 'bg-sky-50 dark:bg-sky-900/20'
                        : 'text-slate-700 dark:text-slate-300'
                    }
                  >
                    <td className="px-3 py-2.5 font-bold text-slate-900 dark:text-white">{row.rank}</td>
                    <td className="px-3 py-2.5 text-left font-medium text-slate-900 dark:text-white">
                      {row.userName}
                      {row.userId === uid && (
                        <span className="ml-2 text-xs text-sky-600 dark:text-sky-400">(you)</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-bold">{row.solved}</td>
                    {sortedProblems.map((cp) => (
                      <td key={cp.letter} className="px-2 py-2.5">
                        {standingsCell(row, cp.letter)}
                      </td>
                    ))}
                    <td className="px-3 py-2.5 font-bold text-slate-900 dark:text-white">
                      {formatPenalty(row, contest)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Contest submissions */}
      <section>
        <h2 className="mb-4 text-xl font-bold text-slate-900 dark:text-white">Submissions</h2>
        {submissions.length === 0 ? (
          <p className="text-slate-500 dark:text-slate-400">No submissions in this contest yet.</p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            {[...submissions]
              .sort((a, b) => b.createdAt - a.createdAt)
              .map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200">
                    {letterOf(s.problemId)}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-900 dark:text-white">
                    {s.userName}
                    <span className="ml-2 text-sm text-slate-500 dark:text-slate-400">
                      {problemsById[s.problemId]?.title ?? s.problemId}
                    </span>
                  </span>
                  <span className={verdictBadge(s.verdict)}>{s.verdict}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {formatDateTime(s.createdAt)}
                  </span>
                  <Link
                    to={`/submissions/${s.id}`}
                    className="text-sm font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    View →
                  </Link>
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}
