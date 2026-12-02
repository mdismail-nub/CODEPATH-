// CODEPATH OJ — Problems list page.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Star } from 'lucide-react';
import { listBookmarks, listProblems, listSubmissions, toggleBookmark } from '../store';
import { useOJ } from '../ojContext';
import { ALL_SEED_TAGS } from '../seed';
import type { Difficulty, OJProblem, Submission } from '../types';

const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  Easy: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-400/20',
  Medium:
    'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-400/20',
  Hard: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-400/20',
};

const DIFFICULTIES: Array<'All' | Difficulty> = ['All', 'Easy', 'Medium', 'Hard'];

interface ProblemStats {
  total: number;
  accepted: number;
}

export default function ProblemsPage() {
  const { uid } = useOJ();
  const [problems, setProblems] = useState<OJProblem[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState<'All' | Difficulty>('All');
  const [tag, setTag] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([listProblems(), listSubmissions()])
      .then(([loadedProblems, loadedSubmissions]) => {
        if (cancelled) return;
        setProblems(loadedProblems);
        setSubmissions(loadedSubmissions);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load problems.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!uid) {
      setBookmarks([]);
      return;
    }
    let cancelled = false;
    listBookmarks(uid)
      .then((ids) => {
        if (!cancelled) setBookmarks(ids);
      })
      .catch(() => {
        // Bookmarks are non-critical; the list still works without them.
      });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const statsByProblem = useMemo(() => {
    const map = new Map<string, ProblemStats>();
    for (const sub of submissions) {
      const entry = map.get(sub.problemId) ?? { total: 0, accepted: 0 };
      entry.total += 1;
      if (sub.verdict === 'AC') entry.accepted += 1;
      map.set(sub.problemId, entry);
    }
    return map;
  }, [submissions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return problems.filter((p) => {
      if (difficulty !== 'All' && p.difficulty !== difficulty) return false;
      if (tag !== 'All' && !p.tags.includes(tag)) return false;
      if (q && !p.title.toLowerCase().includes(q) && !p.id.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [problems, search, difficulty, tag]);

  const handleToggleBookmark = async (problemId: string) => {
    if (!uid) return;
    const updated = await toggleBookmark(uid, problemId);
    setBookmarks(updated);
  };

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-24 sm:px-6 lg:px-8">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          Problems
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Practice coding problems and track your progress. Acceptance rates are computed from
          real submissions.
        </p>
      </header>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title or ID (e.g. CP-1001)…"
            aria-label="Search problems"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>

        <div className="flex gap-2" role="group" aria-label="Filter by difficulty">
          {DIFFICULTIES.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDifficulty(d)}
              aria-pressed={difficulty === d}
              className={`rounded-full px-3 py-2 text-xs font-semibold ring-1 ring-inset transition-colors ${
                difficulty === d
                  ? 'bg-slate-900 text-white ring-slate-900 dark:bg-white dark:text-slate-950 dark:ring-white'
                  : 'bg-white text-slate-600 ring-slate-200 hover:text-slate-900 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-800 dark:hover:text-white'
              }`}
            >
              {d}
            </button>
          ))}
        </div>

        <select
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          aria-label="Filter by tag"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
        >
          <option value="All">All tags</option>
          {ALL_SEED_TAGS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
          {error}
        </p>
      )}

      {loading ? (
        <p className="py-16 text-center text-sm text-slate-500 dark:text-slate-400" aria-live="polite">
          Loading problems…
        </p>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">No problems found</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Try a different search, difficulty, or tag.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th scope="col" className="px-4 py-3 font-semibold">
                  ID
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Title
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Difficulty
                </th>
                <th scope="col" className="hidden px-4 py-3 font-semibold md:table-cell">
                  Tags
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Acceptance
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Submissions
                </th>
                {uid && (
                  <th scope="col" className="px-4 py-3 text-center font-semibold">
                    <span className="sr-only">Bookmark</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {filtered.map((problem) => {
                const stats = statsByProblem.get(problem.id) ?? { total: 0, accepted: 0 };
                const acceptance =
                  stats.total > 0 ? `${Math.round((stats.accepted / stats.total) * 100)}%` : '—';
                const bookmarked = bookmarks.includes(problem.id);
                return (
                  <tr
                    key={problem.id}
                    className="border-b border-slate-100 last:border-0 hover:bg-slate-50 dark:border-slate-800/60 dark:hover:bg-slate-800/50"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {problem.id}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/problems/${problem.id}`}
                        className="font-medium text-slate-900 hover:text-sky-600 dark:text-white dark:hover:text-sky-400"
                      >
                        {problem.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${DIFFICULTY_STYLES[problem.difficulty]}`}
                      >
                        {problem.difficulty}
                      </span>
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell">
                      <div className="flex flex-wrap gap-1">
                        {problem.tags.map((t) => (
                          <span
                            key={t}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-300">
                      {acceptance}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-300">
                      {stats.total}
                    </td>
                    {uid && (
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => void handleToggleBookmark(problem.id)}
                          aria-label={
                            bookmarked
                              ? `Remove ${problem.title} from bookmarks`
                              : `Bookmark ${problem.title}`
                          }
                          aria-pressed={bookmarked}
                          title={bookmarked ? 'Remove bookmark' : 'Bookmark'}
                          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-amber-500 dark:hover:bg-slate-800"
                        >
                          <Star
                            className={`h-4 w-4 ${bookmarked ? 'fill-amber-400 text-amber-400' : ''}`}
                          />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
