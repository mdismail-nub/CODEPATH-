// CODEPATH OJ — contest list with status filters, plus a create-contest
// form for hosts and admins (see permissions.ts).

import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { listContests, listProblems, saveContest } from '../store';
import { useOJ } from '../ojContext';
import { canCreateContest } from '../permissions';
import type { Contest, ContestProblem, OJProblem, ScoringMode } from '../types';

type ContestStatus = 'Upcoming' | 'Running' | 'Ended';
type TabFilter = 'All' | ContestStatus;

const TABS: TabFilter[] = ['All', 'Upcoming', 'Running', 'Ended'];

const SCORING_MODE_LABELS: Record<ScoringMode, string> = {
  icpc: 'ICPC',
  codeforces: 'Codeforces',
  custom: 'Custom',
};

function contestStatus(contest: Contest, now: number): ContestStatus {
  if (now < contest.startAt) return 'Upcoming';
  if (now <= contest.endAt) return 'Running';
  return 'Ended';
}

const STATUS_BADGE_CLASSES: Record<ContestStatus, string> = {
  Upcoming: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300',
  Running: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  Ended: 'bg-slate-200 text-slate-700 dark:bg-slate-500/20 dark:text-slate-300',
};

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30';

const labelClass = 'mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300';

interface SelectedProblem {
  problemId: string;
  points: number;
}

export default function ContestsPage() {
  const navigate = useNavigate();
  const { role, uid, displayName } = useOJ();
  const [contests, setContests] = useState<Contest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabFilter>('All');
  const [now, setNow] = useState(() => Date.now());

  // --- create-contest form state ---
  const [problems, setProblems] = useState<OJProblem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [scoringMode, setScoringMode] = useState<ScoringMode>('icpc');
  const [wrongPenaltyMinutes, setWrongPenaltyMinutes] = useState(20);
  const [cfDecayPerMinute, setCfDecayPerMinute] = useState(0);
  const [isPublic, setIsPublic] = useState(true);
  const [standingsVisible, setStandingsVisible] = useState(true);
  const [selected, setSelected] = useState<SelectedProblem[]>([]);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const canCreate = canCreateContest(role);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listContests()
      .then((items) => {
        if (!cancelled) setContests(items);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load contests.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    // Refresh "now" so Running/Ended flips without a reload.
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!canCreate || !showForm) return;
    let cancelled = false;
    listProblems()
      .then((items) => {
        if (!cancelled) setProblems(items);
      })
      .catch(() => {
        if (!cancelled) setProblems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [canCreate, showForm]);

  const filtered = useMemo(
    () => (tab === 'All' ? contests : contests.filter((c) => contestStatus(c, now) === tab)),
    [contests, tab, now],
  );

  const toggleProblem = (problemId: string) => {
    setSelected((prev) => {
      if (prev.some((p) => p.problemId === problemId)) {
        return prev.filter((p) => p.problemId !== problemId);
      }
      // Default points: 100, 200, 300, … by selection order.
      return [...prev, { problemId, points: (prev.length + 1) * 100 }];
    });
    setFormErrors((prev) => {
      const next = { ...prev };
      delete next.problems;
      return next;
    });
  };

  const setPoints = (problemId: string, points: number) => {
    setSelected((prev) => prev.map((p) => (p.problemId === problemId ? { ...p, points } : p)));
  };

  const letterFor = (problemId: string): string => {
    const idx = selected.findIndex((p) => p.problemId === problemId);
    return idx >= 0 ? String.fromCharCode('A'.charCodeAt(0) + idx) : '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!title.trim()) errors.title = 'Title is required.';
    const startMs = startAt ? new Date(startAt).getTime() : NaN;
    const endMs = endAt ? new Date(endAt).getTime() : NaN;
    if (!startAt) errors.startAt = 'Start time is required.';
    else if (Number.isNaN(startMs)) errors.startAt = 'Start time is invalid.';
    if (!endAt) errors.endAt = 'End time is required.';
    else if (Number.isNaN(endMs)) errors.endAt = 'End time is invalid.';
    if (!errors.startAt && !errors.endAt && endMs <= startMs) {
      errors.endAt = 'End time must be after the start time.';
    }
    if (selected.length === 0) errors.problems = 'Select at least one problem.';
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const contestProblems: ContestProblem[] = selected.map((p, i) => ({
      letter: String.fromCharCode('A'.charCodeAt(0) + i),
      problemId: p.problemId,
      points: p.points,
    }));
    const nowMs = Date.now();
    const contest: Contest = {
      id: `ct_${Date.now()}`,
      title: title.trim(),
      description: description.trim(),
      startAt: startMs,
      endAt: endMs,
      scoringMode,
      wrongPenaltyMinutes,
      cfDecayPerMinute: scoringMode === 'codeforces' ? cfDecayPerMinute : undefined,
      isPublic,
      standingsVisible,
      hostId: uid ?? '',
      hostName: displayName,
      problems: contestProblems,
      createdAt: nowMs,
      updatedAt: nowMs,
    };

    setSaving(true);
    setSaveError(null);
    try {
      await saveContest(contest);
      navigate(`/contests/${contest.id}`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to create contest.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-screen-2xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Contests
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Timed competitions with ICPC, Codeforces or custom scoring.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-primary-700 dark:bg-sky-400 dark:text-slate-950 dark:hover:bg-sky-300"
          >
            {showForm ? 'Hide form' : 'Create contest'}
          </button>
        )}
      </div>

      {/* Status tabs */}
      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Filter contests by status">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
              tab === t
                ? 'border-primary-600 bg-primary-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950'
                : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {t}
            {t !== 'All' && (
              <span className="ml-1.5 text-xs opacity-75">
                {contests.filter((c) => contestStatus(c, now) === t).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16" role="status" aria-label="Loading contests">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-sky-400 dark:border-slate-700 dark:border-t-sky-400" />
          <span className="ml-3 text-sm text-slate-500 dark:text-slate-400">Loading contests…</span>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900/50">
          <p className="text-sm font-medium text-slate-900 dark:text-white">No contests found</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {contests.length === 0
              ? 'No contests have been created yet.'
              : `There are no ${tab.toLowerCase()} contests right now.`}
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((contest) => {
            const status = contestStatus(contest, now);
            return (
              <li
                key={contest.id}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900/50"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/contests/${contest.id}`}
                    className="text-lg font-bold text-slate-900 hover:text-sky-600 dark:text-white dark:hover:text-sky-400"
                  >
                    {contest.title}
                  </Link>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_BADGE_CLASSES[status]}`}
                  >
                    {status}
                  </span>
                </div>
                {contest.description && (
                  <p className="mt-2 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">
                    {contest.description}
                  </p>
                )}
                <dl className="mt-4 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400 dark:text-slate-500">Scoring</dt>
                    <dd className="font-medium">{SCORING_MODE_LABELS[contest.scoringMode]}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400 dark:text-slate-500">Problems</dt>
                    <dd className="font-medium">{contest.problems.length}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400 dark:text-slate-500">Host</dt>
                    <dd className="font-medium">{contest.hostName}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400 dark:text-slate-500">Starts</dt>
                    <dd className="font-medium" title={new Date(contest.startAt).toLocaleString()}>
                      {new Date(contest.startAt).toLocaleString()}
                    </dd>
                  </div>
                </dl>
                <Link
                  to={`/contests/${contest.id}`}
                  className="mt-4 inline-block text-sm font-semibold text-sky-600 hover:underline dark:text-sky-400"
                >
                  View contest →
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {/* Create-contest form (host / admin only) */}
      <section className="mt-10">
        {canCreate ? (
          showForm && (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/50"
            >
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Create a contest</h2>

              <div className="mt-5 grid gap-5 md:grid-cols-2">
                <div>
                  <label htmlFor="contest-title" className={labelClass}>
                    Title *
                  </label>
                  <input
                    id="contest-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className={inputClass}
                    aria-invalid={!!formErrors.title}
                    aria-describedby={formErrors.title ? 'contest-title-error' : undefined}
                  />
                  {formErrors.title && (
                    <p id="contest-title-error" className="mt-1 text-sm text-red-600 dark:text-red-400">
                      {formErrors.title}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="contest-scoring" className={labelClass}>
                    Scoring mode
                  </label>
                  <select
                    id="contest-scoring"
                    value={scoringMode}
                    onChange={(e) => setScoringMode(e.target.value as ScoringMode)}
                    className={inputClass}
                  >
                    <option value="icpc">ICPC</option>
                    <option value="codeforces">Codeforces</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="contest-description" className={labelClass}>
                    Description
                  </label>
                  <textarea
                    id="contest-description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="contest-start" className={labelClass}>
                    Start time *
                  </label>
                  <input
                    id="contest-start"
                    type="datetime-local"
                    value={startAt}
                    onChange={(e) => setStartAt(e.target.value)}
                    className={inputClass}
                    aria-invalid={!!formErrors.startAt}
                  />
                  {formErrors.startAt && (
                    <p className="mt-1 text-sm text-red-600 dark:text-red-400">{formErrors.startAt}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="contest-end" className={labelClass}>
                    End time *
                  </label>
                  <input
                    id="contest-end"
                    type="datetime-local"
                    value={endAt}
                    onChange={(e) => setEndAt(e.target.value)}
                    className={inputClass}
                    aria-invalid={!!formErrors.endAt}
                  />
                  {formErrors.endAt && (
                    <p className="mt-1 text-sm text-red-600 dark:text-red-400">{formErrors.endAt}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="contest-penalty" className={labelClass}>
                    Wrong-submission penalty (minutes)
                  </label>
                  <input
                    id="contest-penalty"
                    type="number"
                    min={0}
                    value={wrongPenaltyMinutes}
                    onChange={(e) => setWrongPenaltyMinutes(Number(e.target.value))}
                    className={inputClass}
                  />
                </div>

                {scoringMode === 'codeforces' && (
                  <div>
                    <label htmlFor="contest-decay" className={labelClass}>
                      Codeforces decay per minute (points)
                    </label>
                    <input
                      id="contest-decay"
                      type="number"
                      min={0}
                      step="any"
                      value={cfDecayPerMinute}
                      onChange={(e) => setCfDecayPerMinute(Number(e.target.value))}
                      className={inputClass}
                    />
                  </div>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={isPublic}
                      onChange={(e) => setIsPublic(e.target.checked)}
                      className="h-4 w-4 accent-sky-500"
                    />
                    Public contest
                  </label>
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={standingsVisible}
                      onChange={(e) => setStandingsVisible(e.target.checked)}
                      className="h-4 w-4 accent-sky-500"
                    />
                    Standings visible
                  </label>
                </div>
              </div>

              {/* Problem selection */}
              <fieldset className="mt-6">
                <legend className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Problems * <span className="font-normal text-slate-400">(letters A, B, C… are assigned in selection order)</span>
                </legend>
                {formErrors.problems && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400">{formErrors.problems}</p>
                )}
                {problems.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">No problems available.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                    {problems.map((p) => {
                      const sel = selected.find((s) => s.problemId === p.id);
                      return (
                        <li key={p.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                          <label className="flex cursor-pointer items-center gap-3 text-sm">
                            <input
                              type="checkbox"
                              checked={!!sel}
                              onChange={() => toggleProblem(p.id)}
                              className="h-4 w-4 accent-sky-500"
                            />
                            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                              {sel ? `${letterFor(p.id)}. ` : ''}
                              {p.id}
                            </span>
                            <span className="text-slate-600 dark:text-slate-300">{p.title}</span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                              {p.difficulty}
                            </span>
                          </label>
                          {sel && (
                            <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 sm:pl-7">
                              Points
                              <input
                                type="number"
                                min={0}
                                value={sel.points}
                                onChange={(e) => setPoints(p.id, Number(e.target.value))}
                                className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                                aria-label={`Points for ${p.id}`}
                              />
                            </label>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </fieldset>

              {saveError && (
                <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                  {saveError}
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="mt-6 rounded-lg bg-primary-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-primary-700 disabled:opacity-50 dark:bg-sky-400 dark:text-slate-950 dark:hover:bg-sky-300"
              >
                {saving ? 'Creating…' : 'Create contest'}
              </button>
            </form>
          )
        ) : (
          <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
            Contest creation requires the host role. Sign in as a host or admin to create a contest.
          </p>
        )}
      </section>
    </div>
  );
}
