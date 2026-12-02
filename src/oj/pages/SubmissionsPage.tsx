// CODEPATH OJ — all submissions, with verdict / language / search filters
// and pagination (20 per page).

import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { listSubmissions } from '../store';
import { OJ_LANGUAGES } from '../languages';
import type { Submission, Verdict } from '../types';
import { VERDICT_LABELS } from '../types';

const PAGE_SIZE = 20;

const VERDICT_FILTERS: Array<'All' | Verdict> = ['All', 'AC', 'WA', 'TLE', 'MLE', 'CE', 'RE'];

export const VERDICT_BADGE_CLASSES: Record<Verdict, string> = {
  AC: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  WA: 'bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300',
  TLE: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  MLE: 'bg-purple-100 text-purple-800 dark:bg-purple-500/15 dark:text-purple-300',
  CE: 'bg-slate-200 text-slate-700 dark:bg-slate-500/20 dark:text-slate-300',
  RE: 'bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300',
  PENDING: 'bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300',
  RUNNING: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300',
  IE: 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300',
};

export function verdictBadgeClass(verdict: Verdict): string {
  return VERDICT_BADGE_CLASSES[verdict];
}

export function formatRelativeTime(ts: number): string {
  const diffMs = Date.now() - ts;
  if (diffMs < 0) return 'just now';
  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

function formatTimeMs(timeMs?: number | null): string {
  if (timeMs == null) return '—';
  return `${timeMs} ms`;
}

function formatMemoryKb(memoryKb?: number | null): string {
  if (memoryKb == null) return '—';
  if (memoryKb >= 1024) return `${(memoryKb / 1024).toFixed(1)} MB`;
  return `${memoryKb} KB`;
}

const inputClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30';

export default function SubmissionsPage() {
  const navigate = useNavigate();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [verdictFilter, setVerdictFilter] = useState<'All' | Verdict>('All');
  const [languageFilter, setLanguageFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listSubmissions()
      .then((items) => {
        if (!cancelled) setSubmissions(items);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load submissions.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions.filter((s) => {
      if (verdictFilter !== 'All' && s.verdict !== verdictFilter) return false;
      if (languageFilter !== 'all' && s.languageId !== Number(languageFilter)) return false;
      if (q && !s.userName.toLowerCase().includes(q) && !s.problemId.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [submissions, verdictFilter, languageFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Page numbers: show all when few, otherwise a window around the current page.
  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const start = Math.max(1, Math.min(safePage - 2, totalPages - 4));
    return Array.from({ length: 5 }, (_, i) => start + i);
  }, [totalPages, safePage]);

  const resetPage = () => setPage(1);

  return (
    <div className="mx-auto w-full max-w-screen-2xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Submissions
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Every judged submission, newest first.
        </p>
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
          Verdict
          <select
            value={verdictFilter}
            onChange={(e) => {
              setVerdictFilter(e.target.value as 'All' | Verdict);
              resetPage();
            }}
            className={inputClass}
            aria-label="Filter by verdict"
          >
            {VERDICT_FILTERS.map((v) => (
              <option key={v} value={v}>
                {v === 'All' ? 'All verdicts' : `${v} — ${VERDICT_LABELS[v]}`}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
          Language
          <select
            value={languageFilter}
            onChange={(e) => {
              setLanguageFilter(e.target.value);
              resetPage();
            }}
            className={inputClass}
            aria-label="Filter by language"
          >
            <option value="all">All languages</option>
            {Array.from(new Map(OJ_LANGUAGES.map((l) => [l.id, l])).values()).map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.name}
              </option>
            ))}
          </select>
        </label>

        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            resetPage();
          }}
          placeholder="Search by user name or problem id…"
          className={`${inputClass} sm:min-w-64 sm:flex-1`}
          aria-label="Search submissions by user name or problem id"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16" role="status" aria-label="Loading submissions">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-sky-400 dark:border-slate-700 dark:border-t-sky-400" />
          <span className="ml-3 text-sm text-slate-500 dark:text-slate-400">Loading submissions…</span>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900/50">
          <p className="text-sm font-medium text-slate-900 dark:text-white">No submissions found</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {submissions.length === 0
              ? 'Nobody has submitted anything yet.'
              : 'Try clearing the filters or searching for something else.'}
          </p>
        </div>
      ) : (
        <>
          <p className="mb-3 text-sm text-slate-500 dark:text-slate-400" aria-live="polite">
            {filtered.length} submission{filtered.length === 1 ? '' : 's'}
            {filtered.length !== submissions.length && ` (of ${submissions.length} total)`}
          </p>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                <tr>
                  <th scope="col" className="px-4 py-3">Verdict</th>
                  <th scope="col" className="px-4 py-3">Problem</th>
                  <th scope="col" className="px-4 py-3">User</th>
                  <th scope="col" className="px-4 py-3">Language</th>
                  <th scope="col" className="px-4 py-3">Time</th>
                  <th scope="col" className="px-4 py-3">Memory</th>
                  <th scope="col" className="px-4 py-3">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {pageItems.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => navigate(`/submissions/${s.id}`)}
                    className="cursor-pointer bg-white transition-colors hover:bg-slate-50 dark:bg-slate-950 dark:hover:bg-slate-900"
                  >
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${verdictBadgeClass(s.verdict)}`}
                        title={VERDICT_LABELS[s.verdict]}
                      >
                        {s.verdict}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/problems/${s.problemId}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-mono font-semibold text-sky-600 hover:underline dark:text-sky-400"
                      >
                        {s.problemId}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">{s.userName}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{s.languageName}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatTimeMs(s.timeMs)}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatMemoryKb(s.memoryKb)}</td>
                    <td
                      className="px-4 py-3 text-slate-500 dark:text-slate-400"
                      title={new Date(s.createdAt).toLocaleString()}
                    >
                      {formatRelativeTime(s.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <nav className="mt-6 flex flex-wrap items-center justify-center gap-1" aria-label="Submissions pagination">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={safePage === 1}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Prev
              </button>
              {pageNumbers[0] > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setPage(1)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    1
                  </button>
                  <span className="px-1 text-sm text-slate-400">…</span>
                </>
              )}
              {pageNumbers.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPage(n)}
                  aria-current={n === safePage ? 'page' : undefined}
                  className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                    n === safePage
                      ? 'border-primary-600 bg-primary-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {n}
                </button>
              ))}
              {pageNumbers[pageNumbers.length - 1] < totalPages && (
                <>
                  <span className="px-1 text-sm text-slate-400">…</span>
                  <button
                    type="button"
                    onClick={() => setPage(totalPages)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {totalPages}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage === totalPages}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Next
              </button>
            </nav>
          )}
          <p className="mt-3 text-center text-xs text-slate-400 dark:text-slate-500">
            Page {safePage} of {totalPages}
          </p>
        </>
      )}
    </div>
  );
}
