// CODEPATH OJ — Single problem page: statement + editor + judge.
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import ReactMarkdown from 'react-markdown';
import { Check, Copy, Play } from 'lucide-react';
import { getProblem, listSubmissions, saveSubmission } from '../store';
import { useOJ } from '../ojContext';
import { DEFAULT_LANGUAGE_ID, DEFAULT_LANGUAGE_KEY, OJ_LANGUAGES, getLanguageByKey } from '../languages';
import { runJudge } from '../judge';
import type { JudgeRunResult } from '../judge';
import type { Difficulty, OJProblem, Submission, Verdict } from '../types';
import { VERDICT_LABELS } from '../types';

// ---------- Monaco error boundary ----------

interface MonacoErrorBoundaryProps {
  children: React.ReactNode;
  onError: () => void;
}

class MonacoErrorBoundary extends React.Component<
  MonacoErrorBoundaryProps,
  { hasError: boolean }
> {
  constructor(props: MonacoErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(): void {
    this.props.onError();
  }

  render(): React.ReactNode {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

// ---------- helpers ----------

const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  Easy: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-400/20',
  Medium:
    'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-400/20',
  Hard: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-400/20',
};

const VERDICT_STYLES: Record<Verdict, string> = {
  AC: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-400/20',
  WA: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-400/20',
  TLE: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-400/20',
  MLE: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-400/20',
  CE: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-400/20',
  RE: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-400/20',
  PENDING:
    'bg-slate-50 text-slate-600 ring-slate-500/20 dark:bg-slate-500/10 dark:text-slate-400 dark:ring-slate-400/20',
  RUNNING:
    'bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-500/10 dark:text-sky-400 dark:ring-sky-400/20',
  IE: 'bg-slate-50 text-slate-600 ring-slate-500/20 dark:bg-slate-500/10 dark:text-slate-400 dark:ring-slate-400/20',
};

function draftKey(problemId: string, languageKey: string): string {
  return `oj_draft_${problemId}_${languageKey}`;
}

/** Minimal A+B starter per language, so every language runs out of the box. */
function starterCode(languageKey: string): string {
  switch (languageKey) {
    case 'c': // C
      return [
        '#include <stdio.h>',
        '',
        'int main(void) {',
        '    long long a, b;',
        '    if (scanf("%lld %lld", &a, &b) != 2) return 0;',
        '    printf("%lld\\n", a + b);',
        '    return 0;',
        '}',
        '',
      ].join('\n');
    case 'java': // Java
      return [
        'import java.util.*;',
        '',
        'public class Main {',
        '    public static void main(String[] args) {',
        '        Scanner sc = new Scanner(System.in);',
        '        long a = sc.nextLong();',
        '        long b = sc.nextLong();',
        '        System.out.println(a + b);',
        '    }',
        '}',
        '',
      ].join('\n');
    case 'javascript': // JavaScript
      return [
        "const fs = require('fs');",
        'const data = fs.readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);',
        'const [a = 0, b = 0] = data;',
        'console.log(a + b);',
        '',
      ].join('\n');
    case 'python3': // Python
      return [
        'import sys',
        '',
        '',
        'def main():',
        '    data = sys.stdin.read().strip().split()',
        '    if len(data) < 2:',
        '        return',
        '    a, b = int(data[0]), int(data[1])',
        '    print(a + b)',
        '',
        '',
        "if __name__ == '__main__':",
        '    main()',
        '',
      ].join('\n');
    case 'go': // Go
      return [
        'package main',
        '',
        'import "fmt"',
        '',
        'func main() {',
        '    var a, b int64',
        '    if _, err := fmt.Scan(&a, &b); err != nil {',
        '        return',
        '    }',
        '    fmt.Println(a + b)',
        '}',
        '',
      ].join('\n');
    default: // C++
      return [
        '#include <bits/stdc++.h>',
        'using namespace std;',
        '',
        'int main() {',
        '    ios::sync_with_stdio(false);',
        '    cin.tie(nullptr);',
        '    long long a, b;',
        '    if (!(cin >> a >> b)) return 0;',
        '    cout << a + b << "\\n";',
        '    return 0;',
        '}',
        '',
      ].join('\n');
  }
}

function loadDraft(problemId: string, languageKey: string): string {
  try {
    return localStorage.getItem(draftKey(problemId, languageKey)) ?? starterCode(languageKey);
  } catch {
    return starterCode(languageKey);
  }
}

function saveDraft(problemId: string, languageKey: string, code: string): void {
  try {
    localStorage.setItem(draftKey(problemId, languageKey), code);
  } catch {
    // Draft persistence is best-effort.
  }
}

// ---------- page ----------

export default function ProblemPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { uid, displayName } = useOJ();

  const [problem, setProblem] = useState<OJProblem | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [languageKey, setLanguageKey] = useState<string>(DEFAULT_LANGUAGE_KEY);
  const [code, setCode] = useState('');
  const [monacoFailed, setMonacoFailed] = useState(false);

  const [running, setRunning] = useState<'samples' | 'submit' | null>(null);
  const [result, setResult] = useState<JudgeRunResult | null>(null);
  const [resultKind, setResultKind] = useState<'samples' | 'submit' | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const [mySubmissions, setMySubmissions] = useState<Submission[]>([]);
  const [copiedSample, setCopiedSample] = useState<number | null>(null);

  const contestId = searchParams.get('contest');

  // Load the problem.
  useEffect(() => {
    if (!id) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setLoadError(null);
    setResult(null);
    setResultKind(null);
    getProblem(id)
      .then((p) => {
        if (cancelled) return;
        if (!p) setNotFound(true);
        else setProblem(p);
      })
      .catch((e: unknown) => {
        if (!cancelled)
          setLoadError(e instanceof Error ? e.message : 'Failed to load the problem.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Languages this problem allows (empty = all supported).
  const languages = useMemo(() => {
    if (!problem?.allowedLanguages?.length) return OJ_LANGUAGES;
    const allowed = OJ_LANGUAGES.filter((l) => problem.allowedLanguages?.includes(l.id));
    return allowed.length > 0 ? allowed : OJ_LANGUAGES;
  }, [problem]);

  // If the current language is not allowed for this problem, switch to the first allowed one.
  useEffect(() => {
    if (problem && !languages.some((l) => l.key === languageKey)) {
      setLanguageKey(languages[0].key);
    }
  }, [problem, languages, languageKey]);

  // Load the per-problem, per-language draft (or starter) when problem/language changes.
  useEffect(() => {
    if (!problem) return;
    setCode(loadDraft(problem.id, languageKey));
  }, [problem, languageKey]);

  // Load my submissions for this problem.
  useEffect(() => {
    if (!uid || !problem) {
      setMySubmissions([]);
      return;
    }
    let cancelled = false;
    listSubmissions()
      .then((all) => {
        if (!cancelled)
          setMySubmissions(
            all.filter((s) => s.userId === uid && s.problemId === problem.id),
          );
      })
      .catch(() => {
        // Non-critical; the editor still works without the history.
      });
    return () => {
      cancelled = true;
    };
  }, [uid, problem]);

  const language = getLanguageByKey(languageKey);
  const isGuest = !uid;

  const handleCodeChange = (value: string) => {
    setCode(value);
    if (problem) saveDraft(problem.id, languageKey, value);
  };

  const handleCopySample = async (index: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSample(index);
      window.setTimeout(() => setCopiedSample((cur) => (cur === index ? null : cur)), 1500);
    } catch {
      setRunError('Could not copy to clipboard.');
    }
  };

  const handleRun = async (samplesOnly: boolean) => {
    if (!problem) return;
    if (isGuest) {
      setRunError('Please sign in to run code and submit solutions.');
      return;
    }
    const kind: 'samples' | 'submit' = samplesOnly ? 'samples' : 'submit';
    setRunning(kind);
    setRunError(null);
    setResult(null);
    setResultKind(null);
    try {
      const res = await runJudge(
        {
          problemId: problem.id,
          languageId: language?.id ?? DEFAULT_LANGUAGE_ID,
          languageKey,
          source: code,
          samplesOnly,
        },
        problem.testCases,
      );
      setResult(res);
      setResultKind(kind);

      if (!samplesOnly) {
        const times = res.caseResults.map((c) => c.timeMs).filter((t): t is number => t !== null);
        const memories = res.caseResults
          .map((c) => c.memoryKb)
          .filter((m): m is number => m !== null);
        const submission: Submission = {
          id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          problemId: problem.id,
          contestId: contestId ?? null,
          userId: uid,
          userName: displayName,
          languageId: language?.id ?? DEFAULT_LANGUAGE_ID,
          languageName: language?.name ?? `Language ${languageKey}`,
          source: code,
          verdict: res.verdict,
          caseVerdicts: res.caseResults.map((c) => c.verdict),
          timeMs: times.length > 0 ? Math.max(...times) : null,
          memoryKb: memories.length > 0 ? Math.max(...memories) : null,
          compileOutput: res.caseResults.find((c) => c.compileOutput)?.compileOutput ?? '',
          stderr: res.caseResults.find((c) => c.stderr)?.stderr ?? '',
          judge: res.judge,
          createdAt: Date.now(),
        };
        await saveSubmission(submission);
        setMySubmissions((prev) => [submission, ...prev]);
      }
    } catch (e: unknown) {
      setRunError(
        e instanceof Error ? e.message : 'Judge unreachable. Please try again later.',
      );
    } finally {
      setRunning(null);
    }
  };

  // Cases shown alongside the latest run results.
  const displayCases = useMemo(() => {
    if (!problem || !result || !resultKind) return [];
    if (resultKind === 'samples') {
      return problem.samples.map((s) => ({ input: s.input, output: s.output, hidden: false }));
    }
    return problem.testCases.map((t) => ({
      input: t.input,
      output: t.output,
      hidden: t.hidden ?? false,
    }));
  }, [problem, result, resultKind]);

  if (loading) {
    return (
      <div className="mx-auto max-w-screen-2xl px-4 py-24 sm:px-6 lg:px-8">
        <p className="py-16 text-center text-sm text-slate-500 dark:text-slate-400" aria-live="polite">
          Loading problem…
        </p>
      </div>
    );
  }

  if (notFound || !problem) {
    return (
      <div className="mx-auto max-w-screen-2xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Problem not found</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            No problem exists with ID {id ? <code className="font-mono">{id}</code> : '—'}.
          </p>
          <Link
            to="/problems"
            className="mt-6 inline-block rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 dark:bg-white dark:text-slate-950"
          >
            Back to problems
          </Link>
        </div>
      </div>
    );
  }

  const firstCompileOutput = result?.caseResults.find((c) => c.compileOutput)?.compileOutput;
  const firstStderr = result?.caseResults.find((c) => c.stderr)?.stderr;

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-24 sm:px-6 lg:px-8">
      <Link
        to="/problems"
        className="text-sm font-medium text-sky-600 hover:underline dark:text-sky-400"
      >
        ← All problems
      </Link>

      {loadError && (
        <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
          {loadError}
        </p>
      )}

      <div className="mt-4 grid gap-8 lg:grid-cols-2">
        {/* Left column: statement */}
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            <span className="mr-2 font-mono text-base text-slate-400">{problem.id}</span>
            {problem.title}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${DIFFICULTY_STYLES[problem.difficulty]}`}
            >
              {problem.difficulty}
            </span>
            {problem.tags.map((t) => (
              <span
                key={t}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                {t}
              </span>
            ))}
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {problem.timeLimitMs} ms · {problem.memoryLimitMb} MB
            </span>
            {contestId && (
              <span className="rounded-md bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700 ring-1 ring-inset ring-sky-600/20 dark:bg-sky-500/10 dark:text-sky-400 dark:ring-sky-400/20">
                Contest: {contestId}
              </span>
            )}
          </div>

          <div className="prose prose-slate mt-6 max-w-none dark:prose-invert prose-code:text-sky-600 prose-code:before:content-none prose-code:after:content-none dark:prose-code:text-sky-400">
            <ReactMarkdown>{problem.statement}</ReactMarkdown>
          </div>

          <section className="mt-8">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Input
            </h2>
            <div className="prose prose-slate mt-2 max-w-none text-sm dark:prose-invert prose-code:text-sky-600 prose-code:before:content-none prose-code:after:content-none dark:prose-code:text-sky-400">
              <ReactMarkdown>{problem.inputSpec}</ReactMarkdown>
            </div>
          </section>

          <section className="mt-6">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Output
            </h2>
            <div className="prose prose-slate mt-2 max-w-none text-sm dark:prose-invert prose-code:text-sky-600 prose-code:before:content-none prose-code:after:content-none dark:prose-code:text-sky-400">
              <ReactMarkdown>{problem.outputSpec}</ReactMarkdown>
            </div>
          </section>

          <section className="mt-6">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Constraints
            </h2>
            <div className="prose prose-slate mt-2 max-w-none text-sm dark:prose-invert prose-code:text-sky-600 prose-code:before:content-none prose-code:after:content-none dark:prose-code:text-sky-400">
              <ReactMarkdown>{problem.constraints}</ReactMarkdown>
            </div>
          </section>

          <section className="mt-8">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Samples
            </h2>
            <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Input
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Output
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      <span className="sr-only">Copy</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {problem.samples.map((sample, i) => (
                    <tr
                      key={i}
                      className="border-b border-slate-100 align-top last:border-0 dark:border-slate-800/60"
                    >
                      <td className="px-4 py-3">
                        <pre className="whitespace-pre-wrap font-mono text-xs text-slate-700 dark:text-slate-200">
                          {sample.input}
                        </pre>
                        {sample.explanation && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {sample.explanation}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <pre className="whitespace-pre-wrap font-mono text-xs text-slate-700 dark:text-slate-200">
                          {sample.output}
                        </pre>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void handleCopySample(i, sample.input)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          {copiedSample === i ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-500" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" /> Copy input
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {problem.editorial && (
            <section className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Editorial
              </h2>
              <div className="prose prose-slate mt-2 max-w-none text-sm dark:prose-invert prose-code:text-sky-600 prose-code:before:content-none prose-code:after:content-none dark:prose-code:text-sky-400">
                <ReactMarkdown>{problem.editorial}</ReactMarkdown>
              </div>
            </section>
          )}
        </div>

        {/* Right column: editor + results */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="oj-language" className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Language
            </label>
            <select
              id="oj-language"
              value={languageKey}
              onChange={(e) => setLanguageKey(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            >
              {languages.map((l) => (
                <option key={l.key} value={l.key}>
                  {l.name}
                </option>
              ))}
            </select>
            <span className="text-xs text-slate-400 dark:text-slate-500">
              Draft saved locally per problem &amp; language.
            </span>
          </div>

          {isGuest && (
            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400">
              Please sign in to run code and submit solutions.
            </p>
          )}

          <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
            {monacoFailed ? (
              <textarea
                value={code}
                onChange={(e) => handleCodeChange(e.target.value)}
                aria-label="Code editor"
                spellCheck={false}
                className="h-[420px] w-full resize-y bg-slate-950 p-4 font-mono text-sm text-slate-100 focus:outline-none"
              />
            ) : (
              <MonacoErrorBoundary onError={() => setMonacoFailed(true)}>
                <Editor
                  height="420px"
                  language={language?.monaco ?? 'cpp'}
                  value={code}
                  onChange={(value) => handleCodeChange(value ?? '')}
                  theme="vs-dark"
                  options={{
                    minimap: { enabled: false },
                    fontSize: 14,
                    automaticLayout: true,
                    scrollBeyondLastLine: false,
                  }}
                />
              </MonacoErrorBoundary>
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleRun(true)}
              disabled={running !== null}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Play className="h-4 w-4" />
              {running === 'samples' ? 'Running samples…' : 'Run Samples'}
            </button>
            <button
              type="button"
              onClick={() => void handleRun(false)}
              disabled={running !== null}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50 dark:bg-sky-400 dark:text-slate-950"
            >
              {running === 'submit' ? 'Submitting…' : 'Submit'}
            </button>
          </div>

          {runError && (
            <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
              {runError}
            </p>
          )}

          {result && (
            <section className="mt-6" aria-live="polite">
              <div
                className={`rounded-2xl border px-4 py-3 ${
                  result.verdict === 'AC'
                    ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-500/30 dark:bg-emerald-500/10'
                    : 'border-red-200 bg-red-50 dark:border-red-500/30 dark:bg-red-500/10'
                }`}
              >
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {resultKind === 'samples' ? 'Sample run: ' : 'Submission: '}
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${VERDICT_STYLES[result.verdict]}`}
                  >
                    {result.verdict} — {VERDICT_LABELS[result.verdict]}
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Judge: {result.judge === 'judge0' ? 'Judge0' : 'Local judge'} ·{' '}
                  {result.caseResults.filter((c) => c.verdict === 'AC').length}/
                  {result.caseResults.length} cases passed
                </p>
              </div>

              {firstCompileOutput && (
                <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-xl bg-slate-950 p-4 font-mono text-xs text-red-300">
                  {firstCompileOutput}
                </pre>
              )}
              {firstStderr && (
                <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-xl bg-slate-950 p-4 font-mono text-xs text-red-300">
                  {firstStderr}
                </pre>
              )}

              <ul className="mt-4 space-y-3">
                {result.caseResults.map((caseResult, i) => {
                  const expected = displayCases[i];
                  const mismatch =
                    caseResult.verdict !== 'AC' && expected && !expected.hidden;
                  return (
                    <li
                      key={i}
                      className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          Case {i + 1}
                          {expected?.hidden ? ' (hidden)' : ''}
                        </span>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${VERDICT_STYLES[caseResult.verdict]}`}
                        >
                          {caseResult.verdict}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {caseResult.timeMs !== null ? `${caseResult.timeMs} ms` : '—'}
                          {caseResult.memoryKb !== null ? ` · ${caseResult.memoryKb} KB` : ''}
                        </span>
                      </div>
                      {mismatch && (
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              Your output
                            </p>
                            <pre className="mt-1 whitespace-pre-wrap rounded-lg bg-slate-100 p-3 font-mono text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              {caseResult.stdout || '(empty)'}
                            </pre>
                          </div>
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              Expected output
                            </p>
                            <pre className="mt-1 whitespace-pre-wrap rounded-lg bg-slate-100 p-3 font-mono text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              {expected.output || '(empty)'}
                            </pre>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {mySubmissions.length > 0 && (
            <section className="mt-8">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Your submissions for this problem
              </h2>
              <ul className="mt-3 space-y-2">
                {mySubmissions.map((sub) => (
                  <li
                    key={sub.id}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <Link
                      to={`/submissions/${sub.id}`}
                      className="font-medium text-sky-600 hover:underline dark:text-sky-400"
                    >
                      {new Date(sub.createdAt).toLocaleString()}
                    </Link>
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${VERDICT_STYLES[sub.verdict]}`}
                    >
                      {sub.verdict}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {sub.languageName}
                      {sub.timeMs !== null && sub.timeMs !== undefined
                        ? ` · ${sub.timeMs} ms`
                        : ''}
                      {` · ${sub.judge === 'judge0' ? 'Judge0' : 'Local judge'}`}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
