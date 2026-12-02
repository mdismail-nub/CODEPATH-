// Standings export tests — PNG chunking, HTML content, PDF layout.
// PNG pixel rendering itself needs a browser (html-to-image); it is
// verified separately with headless Chromium (see TEST_REPORT.md).
// The PDF is generated with jsPDF, which runs in Node, so it is fully
// tested here.
import { describe, it, expect } from 'vitest';
import {
  buildStandingsPDF,
  chunkStandings,
  standingsTableHtml,
  PNG_ROWS_PER_PAGE,
  BRAND,
} from '../exportStandings';
import type { Contest, StandingRow } from '../types';

const LONG_NAME =
  'Alexandria Maximillian von Hinterbergen-Washington the Third of the Competitive Programming Society';

function fixtureContest(): Contest {
  const t0 = 1_700_000_000_000;
  return {
    id: 'C-EXPORT',
    title: 'NUBCC Beginner Contest #7',
    description: 'Test export contest',
    startAt: t0,
    endAt: t0 + 2 * 3600_000,
    scoringMode: 'icpc',
    wrongPenaltyMinutes: 20,
    isPublic: true,
    standingsVisible: true,
    hostId: 'h1',
    hostName: 'Host',
    problems: [
      { letter: 'A', problemId: 'CP-1001', points: 500 },
      { letter: 'B', problemId: 'CP-1002', points: 1000 },
    ],
    createdAt: t0,
    updatedAt: t0,
  };
}

function fixtureRows(n: number): StandingRow[] {
  const rows: StandingRow[] = [];
  for (let i = 0; i < n; i++) {
    rows.push({
      rank: i + 1,
      userId: `u${i}`,
      userName: i === 0 ? LONG_NAME : `Coder ${i + 1}`,
      solved: i % 3 === 0 ? 2 : 1,
      score: 2,
      penaltyMinutes: 30 + i,
      perProblem: {
        A: { solved: true, attempts: i % 2, solveMinute: 15 + i },
        B: { solved: i % 3 === 0, attempts: 0, solveMinute: 45 },
      },
    });
  }
  return rows;
}

describe('chunkStandings', () => {
  it(`chunks 60 rows into ${Math.ceil(60 / PNG_ROWS_PER_PAGE)} PNG pages`, () => {
    const chunks = chunkStandings(fixtureRows(60));
    expect(chunks.length).toBe(3);
    expect(chunks[0]).toHaveLength(25);
    expect(chunks[2]).toHaveLength(10);
  });

  it('returns a single empty chunk for empty standings (graceful empty state)', () => {
    const chunks = chunkStandings([]);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toHaveLength(0);
  });
});

describe('standingsTableHtml', () => {
  it('includes branding, contest name, and the very long participant name', () => {
    const html = standingsTableHtml(fixtureContest(), fixtureRows(2), 0, 1);
    expect(html).toContain(BRAND);
    expect(html).toContain('NUBCC Beginner Contest #7');
    expect(html).toContain(LONG_NAME);
    expect(html).toContain('ICPC');
    expect(html).toContain('2h 0m');
  });

  it('shows an empty-state row for empty standings', () => {
    const html = standingsTableHtml(fixtureContest(), [], 0, 1);
    expect(html).toContain('No participants yet');
  });

  it('escapes HTML in participant names', () => {
    const rows = fixtureRows(1);
    rows[0].userName = '<script>alert(1)</script>';
    const html = standingsTableHtml(fixtureContest(), rows, 0, 1);
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  });
});

describe('buildStandingsPDF', () => {
  it('generates a multi-page PDF for 60 rows containing the contest name', () => {
    const doc = buildStandingsPDF(fixtureContest(), fixtureRows(60));
    const pages = doc.getNumberOfPages();
    expect(pages).toBeGreaterThan(1);
    // jsPDF output as a string must contain the contest title text.
    const out = doc.output('datauristring');
    expect(out.length).toBeGreaterThan(10000);
    const raw = Buffer.from(out.split(',')[1], 'base64').toString('latin1');
    expect(raw).toContain('NUBCC Beginner Contest');
    expect(raw).toContain(BRAND);
    expect(raw).toContain('Page 2');
  });

  it('generates a valid single-page PDF for empty standings', () => {
    const doc = buildStandingsPDF(fixtureContest(), []);
    expect(doc.getNumberOfPages()).toBe(1);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(1000);
  });

  it('handles the very long participant name without throwing', () => {
    const doc = buildStandingsPDF(fixtureContest(), fixtureRows(1));
    expect(doc.getNumberOfPages()).toBe(1);
  });
});
