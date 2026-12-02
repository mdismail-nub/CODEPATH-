// CODEPATH OJ — single submission detail view.
// Source code is only shown to its author or an admin (see permissions.ts).

import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getSubmission } from '../store';
import { useOJ } from '../ojContext';
import { canViewSource } from '../permissions';
import type { Submission } from '../types';
import { VERDICT_LABELS } from '../types';
import { formatRelativeTime, verdictBadgeClass } from './SubmissionsPage';

function formatTimeMs(timeMs?: number | null): string {
  if (timeMs == null) return '—';
  return `${timeMs} ms`;
}

function formatMemoryKb(memoryKb?: number | null): string {
  if (memoryKb == null) return '—';
  if (memoryKb >= 1024) return `${(memoryKb / 1024).toFixed(1)} MB`;
  return `${memoryKb} KB`;
}

function MetaItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900/50">
      <dt className="text-[11px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">{children}</dd>
    </div>
  );
}

export default function SubmissionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { role, uid } = useOJ();
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    getSubmission(id)
      .then((s) => {
        if (!cancelled) setSubmission(s ?? null);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load submission.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="mx-auto flex w-full max-w-screen-2xl items-center justify-center px-4 py-16 sm:px-6 lg:px-8" role="status" aria-label="Loading submission">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-sky-400 dark:border-slate-700 dark:border-t-sky-400" />
        <span className="ml-3 text-sm text-slate-500 dark:text-slate-400">Loading submission…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-screen-2xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </div>
        <Link to="/submissions" className="mt-4 inline-block text-sm font-medium text-sky-600 hover:underline dark:text-sky-400">
          ← Back to submissions
        </Link>
      </div>
    );
  }

  if (!submission) {
    return (
      <div className="mx-auto w-full max-w-screen-2xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900/50">
          <p className="text-lg font-bold text-slate-900 dark:text-white">Submission not found</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {id ? `No submission exists with id “${id}”.` : 'No submission id was given.'} It may have been
            deleted, or the link is wrong.
          </p>
          <Link
            to="/submissions"
            className="mt-6 inline-block rounded-lg bg-primary-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-primary-700 dark:bg-sky-400 dark:text-slate-950 dark:hover:bg-sky-300"
          >
            Back to submissions
          </Link>
        </div>
      </div>
    );
  }

  const showSource = canViewSource(role, submission.userId, uid ?? undefined);

  return (
    <div className="mx-auto w-full max-w-screen-2xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/submissions" className="text-sm font-medium text-sky-600 hover:underline dark:text-sky-400">
        ← All submissions
      </Link>

      {/* Verdict banner */}
      <div
        className={`mt-4 flex flex-col gap-2 rounded-xl border px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${
          submission.verdict === 'AC'
            ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-500/30 dark:bg-emerald-500/10'
            : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/50'
        }`}
      >
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-bold ${verdictBadgeClass(submission.verdict)}`}
          >
            {submission.verdict}
          </span>
          <span className="text-lg font-bold text-slate-900 dark:text-white">
            {VERDICT_LABELS[submission.verdict]}
          </span>
        </div>
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{submission.id}</span>
      </div>

      {/* Meta */}
      <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <MetaItem label="Problem">
          <Link
            to={`/problems/${submission.problemId}`}
            className="font-mono text-sky-600 hover:underline dark:text-sky-400"
          >
            {submission.problemId}
          </Link>
        </MetaItem>
        <MetaItem label="User">{submission.userName}</MetaItem>
        <MetaItem label="Language">{submission.languageName}</MetaItem>
        <MetaItem label="Time">{formatTimeMs(submission.timeMs)}</MetaItem>
        <MetaItem label="Memory">{formatMemoryKb(submission.memoryKb)}</MetaItem>
        <MetaItem label="Judge">
          {submission.judge === 'judge0' ? 'Judge0' : 'Local judge'}
        </MetaItem>
      </dl>
      <p
        className="mt-3 text-sm text-slate-500 dark:text-slate-400"
        title={new Date(submission.createdAt).toLocaleString()}
      >
        Submitted {new Date(submission.createdAt).toLocaleString()} ({formatRelativeTime(submission.createdAt)})
      </p>

      {/* Per-test-case results */}
      <section className="mt-8">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Test cases</h2>
        {submission.caseVerdicts && submission.caseVerdicts.length > 0 ? (
          <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                <tr>
                  <th scope="col" className="px-4 py-3">Case</th>
                  <th scope="col" className="px-4 py-3">Verdict</th>
                  <th scope="col" className="px-4 py-3">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {submission.caseVerdicts.map((verdict, i) => (
                  <tr key={i} className="bg-white dark:bg-slate-950">
                    <td className="px-4 py-2.5 font-mono text-slate-900 dark:text-slate-100">#{i + 1}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${verdictBadgeClass(verdict)}`}
                        title={VERDICT_LABELS[verdict]}
                      >
                        {verdict}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                      {i === 0 ? formatTimeMs(submission.timeMs) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
            No per-test-case results were recorded for this submission.
          </p>
        )}
      </section>

      {/* Source code (author / admin only) */}
      <section className="mt-8">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Source code</h2>
        {showSource ? (
          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-sm leading-relaxed text-slate-100 dark:border-slate-800">
            <code>{submission.source}</code>
          </pre>
        ) : (
          <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
            Source code is only visible to its author.
          </p>
        )}
      </section>

      {/* Compile output / stderr */}
      {submission.compileOutput && (
        <section className="mt-8">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Compile output</h2>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-sm leading-relaxed text-amber-200 dark:border-slate-800">
            <code>{submission.compileOutput}</code>
          </pre>
        </section>
      )}
      {submission.stderr && (
        <section className="mt-8">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Standard error</h2>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-sm leading-relaxed text-red-300 dark:border-slate-800">
            <code>{submission.stderr}</code>
          </pre>
        </section>
      )}
    </div>
  );
}
