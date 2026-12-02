// CODEPATH OJ — contest standings export (PNG + PDF).
// PNG: renders a styled standings table to canvas with html-to-image.
//   Large standings are chunked (~25 rows per image) so nothing is cut
//   off or unreadable; the caller downloads one PNG per chunk.
// PDF: jsPDF with a manually drawn table (no autotable dependency),
//   repeated header on every page, page numbers and export timestamp.
// Both exports are built from the same computed standings, so the
// exported files always match the on-screen table.

import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import type { Contest, StandingRow } from './types';

export const PNG_ROWS_PER_PAGE = 25;
export const BRAND = 'CODEPATH OJ';

export function formatContestDate(contest: Contest): string {
  return new Date(contest.startAt).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDuration(contest: Contest): string {
  const mins = Math.round((contest.endAt - contest.startAt) / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function scoringLabel(mode: Contest['scoringMode']): string {
  return mode === 'icpc'
    ? 'ICPC (solved, penalty)'
    : mode === 'codeforces'
      ? 'Codeforces (points)'
      : 'Custom (points)';
}

export function formatPenalty(row: StandingRow, contest: Contest): string {
  if (contest.scoringMode === 'icpc') return `${row.penaltyMinutes}`;
  return `${row.score} pts`;
}

/** Split standings into chunks for multi-image PNG export. */
export function chunkStandings(rows: StandingRow[], perPage = PNG_ROWS_PER_PAGE): StandingRow[][] {
  const chunks: StandingRow[][] = [];
  for (let i = 0; i < rows.length; i += perPage) {
    chunks.push(rows.slice(i, i + perPage));
  }
  return chunks.length > 0 ? chunks : [[]];
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function problemCell(row: StandingRow, letter: string): string {
  const cell = row.perProblem[letter];
  if (!cell) return '<td style="color:#94a3b8">–</td>';
  if (cell.solved) {
    const extra =
      cell.attempts > 0 ? `<div style="font-size:11px;color:#64748b">+${cell.attempts}</div>` : '';
    const pts =
      cell.points !== undefined ? `<div style="font-size:11px;color:#64748b">${cell.points}</div>` : '';
    return `<td style="background:#dcfce7;color:#166534;font-weight:700">✓${extra}${pts}</td>`;
  }
  if (cell.attempts > 0) {
    return `<td style="background:#fee2e2;color:#991b1b;font-weight:700">−${cell.attempts}</td>`;
  }
  return '<td style="color:#94a3b8">–</td>';
}

/** Build the standings table HTML for one PNG chunk. Pure string output
 *  (also used by tests to assert content without a DOM). */
export function standingsTableHtml(
  contest: Contest,
  rows: StandingRow[],
  chunkIndex: number,
  chunkCount: number,
): string {
  const letters = contest.problems.map((p) => p.letter);
  const headerCells = letters.map((l) => `<th>${escapeHtml(l)}</th>`).join('');
  const bodyRows = rows
    .map(
      (row) => `<tr>
        <td style="font-weight:700">${row.rank}</td>
        <td style="text-align:left;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(row.userName)}</td>
        <td style="font-weight:700">${row.solved}</td>
        ${letters.map((l) => problemCell(row, l)).join('')}
        <td style="font-weight:700">${escapeHtml(formatPenalty(row, contest))}</td>
      </tr>`,
    )
    .join('');
  const emptyRow =
    rows.length === 0
      ? `<tr><td colspan="${4 + letters.length}" style="padding:28px;color:#64748b">No participants yet — standings will appear once submissions arrive.</td></tr>`
      : '';
  const pageNote =
    chunkCount > 1 ? ` &nbsp;·&nbsp; Page ${chunkIndex + 1} of ${chunkCount}` : '';
  return `
  <div style="font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#ffffff;color:#0f172a;padding:32px;width:1100px">
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0284c7;padding-bottom:16px;margin-bottom:8px">
      <div style="display:flex;align-items:center;gap:12px">
        <div style="width:44px;height:44px;border-radius:10px;background:#0284c7;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px">CP</div>
        <div>
          <div style="font-size:22px;font-weight:800;letter-spacing:-0.02em">${BRAND}</div>
          <div style="font-size:12px;color:#64748b;letter-spacing:0.08em;text-transform:uppercase">Contest Standings</div>
        </div>
      </div>
      <div style="text-align:right;font-size:13px;color:#475569;line-height:1.6">
        <div><b>${escapeHtml(contest.title)}</b>${pageNote}</div>
        <div>${escapeHtml(formatContestDate(contest))} &nbsp;·&nbsp; Duration ${escapeHtml(formatDuration(contest))} &nbsp;·&nbsp; ${escapeHtml(scoringLabel(contest.scoringMode))}</div>
      </div>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:14px;text-align:center">
      <thead>
        <tr style="background:#f1f5f9">
          <th style="padding:10px 8px;border-bottom:2px solid #cbd5e1">Rank</th>
          <th style="padding:10px 8px;border-bottom:2px solid #cbd5e1;text-align:left">Participant</th>
          <th style="padding:10px 8px;border-bottom:2px solid #cbd5e1">Solved</th>
          ${headerCells}
          <th style="padding:10px 8px;border-bottom:2px solid #cbd5e1">${contest.scoringMode === 'icpc' ? 'Penalty' : 'Score'}</th>
        </tr>
      </thead>
      <tbody>${bodyRows}${emptyRow}</tbody>
    </table>
    <div style="margin-top:16px;font-size:11px;color:#94a3b8">Exported ${new Date().toLocaleString()} · ${BRAND} · codepath.example</div>
  </div>`;
}

/**
 * Render standings as PNG data URLs, one per ~25-row chunk.
 * Must run in a browser (uses html-to-image + DOM).
 */
export async function buildStandingsPNG(
  contest: Contest,
  rows: StandingRow[],
): Promise<string[]> {
  const chunks = chunkStandings(rows);
  const urls: string[] = [];
  for (let i = 0; i < chunks.length; i++) {
    const wrapper = document.createElement('div');
    wrapper.style.position = 'fixed';
    wrapper.style.left = '-10000px';
    wrapper.style.top = '0';
    wrapper.innerHTML = standingsTableHtml(contest, chunks[i], i, chunks.length);
    document.body.appendChild(wrapper);
    try {
      const node = wrapper.firstElementChild as HTMLElement;
      const url = await toPng(node, { pixelRatio: 2, cacheBust: true });
      urls.push(url);
    } finally {
      wrapper.remove();
    }
  }
  return urls;
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// ---------- PDF ----------

/** Build the standings PDF. Returns the jsPDF document (caller saves it).
 *  Works in Node and in the browser — used by tests too. */
export function buildStandingsPDF(contest: Contest, rows: StandingRow[]): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 40;
  const letters = contest.problems.map((p) => p.letter);
  const colW = {
    rank: 44,
    name: 190,
    solved: 52,
    problem: Math.max(28, Math.min(52, (pageW - margin * 2 - 44 - 190 - 52 - 70) / Math.max(1, letters.length))),
    score: 70,
  };
  const rowH = 22;
  const headerH = 26;
  let page = 1;

  const drawHeader = () => {
    doc.setFillColor(2, 132, 199);
    doc.rect(0, 0, pageW, 58, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(BRAND, margin, 26);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text('Contest Standings', margin, 42);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(contest.title, pageW - margin, 26, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(
      `${formatContestDate(contest)}  ·  Duration ${formatDuration(contest)}  ·  ${scoringLabel(contest.scoringMode)}`,
      pageW - margin,
      42,
      { align: 'right' },
    );
    // table header
    let x = margin;
    const y = 78;
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, pageW - margin * 2, headerH, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    const cols: { label: string; w: number; align?: 'left' | 'center' }[] = [
      { label: 'Rank', w: colW.rank },
      { label: 'Participant', w: colW.name, align: 'left' },
      { label: 'Solved', w: colW.solved },
      ...letters.map((l) => ({ label: l, w: colW.problem })),
      { label: contest.scoringMode === 'icpc' ? 'Penalty' : 'Score', w: colW.score },
    ];
    for (const c of cols) {
      doc.text(c.label, c.align === 'left' ? x + 6 : x + c.w / 2, y + 17, {
        align: c.align === 'left' ? 'left' : 'center',
      });
      x += c.w;
    }
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y + headerH, pageW - margin, y + headerH);
  };

  const drawFooter = () => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`Exported ${new Date().toLocaleString()} · ${BRAND}`, margin, pageH - 18);
    doc.text(`Page ${page}`, pageW - margin, pageH - 18, { align: 'right' });
  };

  const cellText = (row: StandingRow, letter: string): string => {
    const cell = row.perProblem[letter];
    if (!cell) return '–';
    if (cell.solved) return cell.attempts > 0 ? `✓ +${cell.attempts}` : '✓';
    if (cell.attempts > 0) return `−${cell.attempts}`;
    return '–';
  };

  drawHeader();
  let y = 78 + headerH;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);

  if (rows.length === 0) {
    doc.setTextColor(100, 116, 139);
    doc.text('No participants yet — standings will appear once submissions arrive.', margin, y + 20);
  }

  for (const row of rows) {
    if (y + rowH > pageH - 40) {
      drawFooter();
      doc.addPage();
      page += 1;
      drawHeader();
      y = 78 + headerH;
    }
    let x = margin;
    const drawCell = (text: string, w: number, opts?: { bold?: boolean; left?: boolean; color?: [number, number, number] }) => {
      doc.setTextColor(...(opts?.color ?? [15, 23, 42]));
      doc.setFont('helvetica', opts?.bold ? 'bold' : 'normal');
      const display = text.length > 28 ? text.slice(0, 27) + '…' : text;
      doc.text(display, opts?.left ? x + 6 : x + w / 2, y + 15, {
        align: opts?.left ? 'left' : 'center',
      });
      x += w;
    };
    drawCell(String(row.rank), colW.rank, { bold: true });
    drawCell(row.userName, colW.name, { left: true });
    drawCell(String(row.solved), colW.solved, { bold: true });
    for (const l of letters) {
      const cell = row.perProblem[l];
      const color: [number, number, number] | undefined = cell?.solved
        ? [22, 101, 52]
        : cell && cell.attempts > 0
          ? [153, 27, 27]
          : undefined;
      drawCell(cellText(row, l), colW.problem, { bold: !!cell?.solved, color });
    }
    drawCell(formatPenalty(row, contest), colW.score, { bold: true });
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + rowH, pageW - margin, y + rowH);
    y += rowH;
  }

  drawFooter();
  return doc;
}

/** Convenience: build + trigger a PDF download in the browser. */
export function downloadStandingsPDF(contest: Contest, rows: StandingRow[]): void {
  const doc = buildStandingsPDF(contest, rows);
  const safe = contest.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  doc.save(`${safe}-standings.pdf`);
}
