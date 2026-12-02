// CODEPATH OJ — Vercel serverless function: GET /api/judge/health.
//
// Same response shape as GET /api/judge/health in server.ts (local dev),
// plus a `runtime` field noting the Vercel serverless runtime.
// localJudgeEnabled is always false here: there are no compilers in a
// Vercel serverless function, so the local fallback judge is unavailable.

export default function handler(_req: any, res: any): void {
  res.json({
    judge0Url: process.env.JUDGE0_URL ?? 'https://ce.judge0.com',
    judge0Configured: Boolean(process.env.JUDGE0_URL || process.env.JUDGE0_API_KEY),
    localJudgeEnabled: false,
    runtime: 'vercel-serverless',
  });
}
