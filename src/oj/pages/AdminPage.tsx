// CODEPATH OJ — Admin dashboard.
// Real platform stats, judge health, recent activity, user roles,
// and read-only problem / contest management. Admin only.

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useOJ } from '../ojContext';
import { canAdmin } from '../permissions';
import {
  listContests,
  listProblems,
  listSubmissions,
  listUsers,
  updateUserRole,
} from '../store';
import { acceptanceRate } from '../scoring';
import type {
  Contest,
  OJProblem,
  OJUserProfile,
  Submission,
  UserRole,
} from '../types';

interface JudgeHealth {
  judge0Url?: string;
  judge0Configured?: boolean;
  localJudgeEnabled?: boolean;
}

type HealthStatus = 'loading' | 'ok' | 'unavailable';

const ROLE_OPTIONS: UserRole[] = ['user', 'host', 'setter', 'admin'];

function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function contestStatus(contest: Contest, now: number): string {
  if (now < contest.startAt) return 'Upcoming';
  if (now <= contest.endAt) return 'Running';
  return 'Ended';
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

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
      <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
        {label}
      </p>
      <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
        {value}
      </p>
    </div>
  );
}

export default function AdminPage() {
  const { role, loading: identityLoading } = useOJ();

  const [users, setUsers] = useState<OJUserProfile[]>([]);
  const [problems, setProblems] = useState<OJProblem[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [contests, setContests] = useState<Contest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [health, setHealth] = useState<JudgeHealth | null>(null);
  const [healthStatus, setHealthStatus] = useState<HealthStatus>('loading');
  const [roleError, setRoleError] = useState<string | null>(null);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  const isAdmin = canAdmin(role);

  useEffect(() => {
    if (identityLoading || !isAdmin) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    (async () => {
      try {
        const [fetchedUsers, fetchedProblems, fetchedSubmissions, fetchedContests] =
          await Promise.all([
            listUsers(),
            listProblems(),
            listSubmissions(),
            listContests(),
          ]);
        if (cancelled) return;
        setUsers(fetchedUsers);
        setProblems(fetchedProblems);
        setSubmissions(fetchedSubmissions);
        setContests(fetchedContests);
      } catch (e) {
        if (!cancelled) {
          setLoadError(e instanceof Error ? e.message : 'Failed to load admin data.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    // Judge health: GET /api/judge/health (server.ts).
    // Response: { judge0Url, judge0Configured, localJudgeEnabled }.
    // A failed fetch means the judge server is unreachable — show that
    // gracefully instead of failing the whole dashboard.
    (async () => {
      try {
        const res = await fetch('/api/judge/health');
        if (!res.ok) throw new Error(`Health check failed (${res.status})`);
        const data = (await res.json()) as JudgeHealth;
        if (cancelled) return;
        setHealth(data);
        setHealthStatus('ok');
      } catch {
        if (!cancelled) setHealthStatus('unavailable');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [identityLoading, isAdmin]);

  const stats = useMemo(() => {
    const now = Date.now();
    const accepted = submissions.filter((s) => s.verdict === 'AC').length;
    return {
      totalUsers: users.length,
      totalProblems: problems.length,
      totalSubmissions: submissions.length,
      accepted,
      acceptanceRatePct: Math.round(acceptanceRate(accepted, submissions.length) * 100),
      activeContests: contests.filter((c) => now >= c.startAt && now <= c.endAt).length,
      endedContests: contests.filter((c) => now > c.endAt).length,
    };
  }, [users, problems, submissions, contests]);

  const recentSubmissions = useMemo(
    () =>
      [...submissions]
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 10),
    [submissions],
  );

  const problemById = useMemo(() => {
    const byId: Record<string, OJProblem> = {};
    for (const p of problems) byId[p.id] = p;
    return byId;
  }, [problems]);

  async function handleRoleChange(uid: string, nextRole: UserRole) {
    setRoleError(null);
    setUpdatingUid(uid);
    const previous = users;
    setUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, role: nextRole } : u)));
    try {
      await updateUserRole(uid, nextRole);
    } catch (e) {
      setUsers(previous);
      setRoleError(e instanceof Error ? e.message : 'Failed to update role.');
    } finally {
      setUpdatingUid(null);
    }
  }

  const shell = 'mx-auto max-w-screen-2xl px-4 sm:px-6 lg:px-8 pt-24 pb-32';
  const sectionTitle = 'mb-4 text-xl font-bold text-slate-900 dark:text-white';
  const tableWrap =
    'overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm';
  const tableHead =
    'border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400';
  const tableCell = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-300';

  // Page shell is always rendered; non-admins get the denial inside it.
  if (!identityLoading && !isAdmin) {
    return (
      <div className={shell}>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Admin
        </h1>
        <p className="mt-6 rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-900/20 px-6 py-8 text-center font-medium text-red-700 dark:text-red-300">
          Access denied — administrators only.
        </p>
      </div>
    );
  }

  return (
    <div className={shell}>
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          Admin Dashboard
        </h1>
        <p className="mt-2 text-slate-500 dark:text-slate-400">
          Platform overview, judge health and user management.
        </p>
      </header>

      {loading ? (
        <p className="text-slate-500 dark:text-slate-400">Loading admin data…</p>
      ) : (
        <>
          {loadError && (
            <p className="mb-6 rounded-lg bg-red-50 dark:bg-red-900/20 px-4 py-2 text-sm text-red-700 dark:text-red-300">
              {loadError}
            </p>
          )}

          {/* Dashboard stats */}
          <section className="mb-8">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
              <StatCard label="Total users" value={String(stats.totalUsers)} />
              <StatCard label="Total problems" value={String(stats.totalProblems)} />
              <StatCard label="Total submissions" value={String(stats.totalSubmissions)} />
              <StatCard label="Accepted submissions" value={String(stats.accepted)} />
              <StatCard label="Acceptance rate" value={`${stats.acceptanceRatePct}%`} />
              <StatCard label="Active contests" value={String(stats.activeContests)} />
              <StatCard label="Ended contests" value={String(stats.endedContests)} />
            </div>
          </section>

          {/* System health */}
          <section className="mb-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">System health</h2>
            {healthStatus === 'loading' && (
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                Checking judge health…
              </p>
            )}
            {healthStatus === 'unavailable' && (
              <p className="mt-3 text-sm text-red-600 dark:text-red-400">
                Judge server unreachable — could not reach /api/judge/health. The local
                fallback judge may still be available; check the server logs.
              </p>
            )}
            {healthStatus === 'ok' && health && (
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex flex-wrap gap-2">
                  <dt className="font-semibold text-slate-900 dark:text-white">Judge0 URL:</dt>
                  <dd className="break-all text-slate-600 dark:text-slate-300">
                    {health.judge0Url ?? 'https://ce.judge0.com'}
                  </dd>
                </div>
                <div className="flex flex-wrap gap-2">
                  <dt className="font-semibold text-slate-900 dark:text-white">Judge0 configured:</dt>
                  <dd className="text-slate-600 dark:text-slate-300">
                    {health.judge0Configured ? 'Yes' : 'No (using default Judge0 CE)'}
                  </dd>
                </div>
                <div className="flex flex-wrap gap-2">
                  <dt className="font-semibold text-slate-900 dark:text-white">
                    Local fallback judge:
                  </dt>
                  <dd className="text-slate-600 dark:text-slate-300">
                    {health.localJudgeEnabled ? 'Enabled' : 'Disabled'}
                  </dd>
                </div>
                <p className="pt-1 text-slate-500 dark:text-slate-400">
                  Judge status: {health.judge0Configured || health.localJudgeEnabled
                    ? 'available'
                    : 'default Judge0 CE endpoint (no custom configuration)'}
                  .
                </p>
              </dl>
            )}
          </section>

          {/* Recent activity */}
          <section className="mb-8">
            <h2 className={sectionTitle}>Recent activity</h2>
            {recentSubmissions.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400">No submissions yet.</p>
            ) : (
              <div className={tableWrap}>
                <table className="w-full min-w-[640px]">
                  <thead>
                    <tr className={tableHead}>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Problem</th>
                      <th className="px-4 py-3">Verdict</th>
                      <th className="px-4 py-3">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {recentSubmissions.map((s) => (
                      <tr key={s.id}>
                        <td className={tableCell}>{s.userName}</td>
                        <td className={tableCell}>
                          <Link
                            to={`/problems/${s.problemId}`}
                            className="font-medium text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400"
                          >
                            {problemById[s.problemId]?.title ?? s.problemId}
                          </Link>
                        </td>
                        <td className={tableCell}>
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${VERDICT_STYLES[s.verdict] ?? VERDICT_STYLES.PENDING}`}
                          >
                            {s.verdict}
                          </span>
                        </td>
                        <td className={tableCell}>{formatDateTime(s.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* User management */}
          <section className="mb-8">
            <h2 className={sectionTitle}>User management</h2>
            <p className="mb-4 text-sm text-slate-500 dark:text-slate-400">
              Role changes apply to the Firestore users document; privileged
              (setter/host/admin) writes are additionally enforced by Firestore rules
              and custom claims (see DEPLOYMENT_GUIDE.md).
            </p>
            {roleError && (
              <p className="mb-4 rounded-lg bg-red-50 dark:bg-red-900/20 px-4 py-2 text-sm text-red-700 dark:text-red-300">
                {roleError}
              </p>
            )}
            {users.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400">No users found.</p>
            ) : (
              <div className={tableWrap}>
                <table className="w-full min-w-[640px]">
                  <thead>
                    <tr className={tableHead}>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {users.map((u) => (
                      <tr key={u.uid}>
                        <td className={`${tableCell} font-medium text-slate-900 dark:text-white`}>
                          {u.displayName}
                        </td>
                        <td className={tableCell}>{u.email ?? '—'}</td>
                        <td className={tableCell}>
                          <select
                            value={u.role}
                            disabled={updatingUid === u.uid}
                            onChange={(e) => void handleRoleChange(u.uid, e.target.value as UserRole)}
                            aria-label={`Role for ${u.displayName}`}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-sm text-slate-900 dark:text-white disabled:opacity-50"
                          >
                            {ROLE_OPTIONS.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Problem management (read-only) */}
          <section className="mb-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Problem management
              </h2>
              <Link
                to="/problems"
                className="text-sm font-semibold text-sky-600 dark:text-sky-400 hover:underline"
              >
                Create problem →
              </Link>
            </div>
            <p className="mb-4 text-sm text-slate-500 dark:text-slate-400">
              Read-only list — problem creation lives on the Problems page. No delete
              action is offered here to avoid accidental data loss.
            </p>
            {problems.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400">No problems yet.</p>
            ) : (
              <div className={tableWrap}>
                <table className="w-full min-w-[640px]">
                  <thead>
                    <tr className={tableHead}>
                      <th className="px-4 py-3">Problem</th>
                      <th className="px-4 py-3">Difficulty</th>
                      <th className="px-4 py-3">Submissions</th>
                      <th className="px-4 py-3">Accepted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {problems.map((p) => (
                      <tr key={p.id}>
                        <td className={tableCell}>
                          <Link
                            to={`/problems/${p.id}`}
                            className="font-medium text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400"
                          >
                            {p.title}
                          </Link>
                          <span className="ml-2 text-xs text-slate-400 dark:text-slate-500">
                            {p.id}
                          </span>
                        </td>
                        <td className={tableCell}>{p.difficulty}</td>
                        <td className={tableCell}>{p.submissionCount}</td>
                        <td className={tableCell}>{p.acceptedCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Contest management */}
          <section>
            <h2 className={sectionTitle}>Contest management</h2>
            {contests.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400">No contests yet.</p>
            ) : (
              <div className={tableWrap}>
                <table className="w-full min-w-[640px]">
                  <thead>
                    <tr className={tableHead}>
                      <th className="px-4 py-3">Contest</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Start</th>
                      <th className="px-4 py-3">Scoring</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {contests.map((c) => (
                      <tr key={c.id}>
                        <td className={tableCell}>
                          <Link
                            to={`/contests/${c.id}`}
                            className="font-medium text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400"
                          >
                            {c.title}
                          </Link>
                        </td>
                        <td className={tableCell}>{contestStatus(c, Date.now())}</td>
                        <td className={tableCell}>{formatDateTime(c.startAt)}</td>
                        <td className={tableCell}>{c.scoringMode}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
