import type {
  DocumentCategory,
  Milestone,
  MilestoneStatus,
  Priority,
  Project,
  ProjectStatus,
  Task,
  TaskStatus,
} from './types';

/* ---------- ids and dates ---------- */

export const uid = (prefix: string): string =>
  `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function todayISO(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function fmtDate(iso?: string): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}-${m}-${y}` : iso;
}

export function fmtTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export function isoFromTs(ts: number): string {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

// Accepts yyyy-mm-dd, dd-mm-yyyy or dd/mm/yyyy. Returns '' when invalid.
export function parseDateInput(value: string): string {
  const v = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(v);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}

export function daysBetween(fromISO: string, toISO: string): number {
  return Math.round((Date.parse(toISO) - Date.parse(fromISO)) / 86400000);
}

/* ---------- numbers ---------- */

export const formatINR = (n: number): string => `₹${Math.round(n).toLocaleString('en-IN')}`;

export const toNumber = (s: string): number => (s.trim() === '' ? 0 : Number(s.trim()));

export const isNumeric = (s: string): boolean => /^\d+(\.\d{1,2})?$/.test(s.trim());

/* ---------- derived project data ---------- */

export function isProjectOverdue(p: Project): boolean {
  return Boolean(p.deadline) && p.deadline < todayISO() && p.status !== 'Completed' && p.status !== 'Cancelled';
}

export function isTaskOverdue(t: Task): boolean {
  return Boolean(t.dueDate) && t.dueDate < todayISO() && t.status !== 'Completed';
}

export function isMilestoneOverdue(m: Milestone): boolean {
  return Boolean(m.dueDate) && m.dueDate < todayISO() && m.status !== 'Completed';
}

// Progress is driven only by tasks. No tasks means 0% (a Completed project is 100%).
export function projectProgress(p: Project, tasks: Task[]): number {
  if (p.status === 'Completed') return 100;
  const own = tasks.filter((t) => t.projectId === p.id);
  if (own.length === 0) return 0;
  return Math.round((own.filter((t) => t.status === 'Completed').length / own.length) * 100);
}

/* ---------- badge styles ---------- */

export function statusBadge(s: ProjectStatus): string {
  switch (s) {
    case 'Not Started':
      return 'bg-slate-100 text-slate-700';
    case 'Planning':
      return 'bg-sky-50 text-[#0176D3]';
    case 'In Progress':
      return 'bg-amber-50 text-amber-800';
    case 'On Hold':
      return 'bg-orange-50 text-[#ED691D]';
    case 'Completed':
      return 'bg-emerald-50 text-emerald-700';
    case 'Cancelled':
      return 'bg-red-50 text-red-700';
  }
}

export function priorityBadge(p: Priority): string {
  switch (p) {
    case 'Low':
      return 'bg-slate-100 text-slate-600';
    case 'Medium':
      return 'bg-sky-50 text-[#0176D3]';
    case 'High':
      return 'bg-orange-50 text-[#ED691D]';
    case 'Critical':
      return 'bg-red-50 text-red-700';
  }
}

export function taskStatusBadge(s: TaskStatus): string {
  switch (s) {
    case 'To Do':
      return 'bg-slate-100 text-slate-700';
    case 'In Progress':
      return 'bg-amber-50 text-amber-800';
    case 'Review':
      return 'bg-violet-50 text-violet-700';
    case 'Completed':
      return 'bg-emerald-50 text-emerald-700';
    case 'Blocked':
      return 'bg-red-50 text-red-700';
  }
}

export function milestoneBadge(s: MilestoneStatus): string {
  switch (s) {
    case 'Pending':
      return 'bg-slate-100 text-slate-700';
    case 'In Progress':
      return 'bg-amber-50 text-amber-800';
    case 'Completed':
      return 'bg-emerald-50 text-emerald-700';
    case 'Delayed':
      return 'bg-red-50 text-red-700';
  }
}

export const MILESTONE_DOT: Record<MilestoneStatus, string> = {
  Pending: '#94A3B8',
  'In Progress': '#F5A800',
  Completed: '#1D9E75',
  Delayed: '#E24B4A',
};

export function docTypeFromName(name: string): string {
  const ext = name.includes('.') ? name.split('.').pop() : '';
  return ext ? ext.toUpperCase() : 'FILE';
}

export function fmtFileSize(bytes: number): string {
  const kb = Math.max(1, Math.round(bytes / 1024));
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
}

export const categoryOrOther = (c: string, list: DocumentCategory[]): DocumentCategory =>
  (list.find((x) => x.toLowerCase() === c.trim().toLowerCase()) ?? 'Other');

/* ---------- CSV / Excel helpers ---------- */

const csvCell = (v: string | number): string => {
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const toCsv = (rows: Array<Array<string | number>>): string =>
  rows.map((r) => r.map(csvCell).join(',')).join('\r\n');

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell);
      cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

export function downloadFile(filename: string, content: BlobPart, mime: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const escHtml = (s: string | number): string =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// "Excel" export is an HTML table saved as .xls, which Excel opens directly.
export function exportTable(
  format: 'CSV' | 'Excel',
  baseName: string,
  header: string[],
  rows: Array<Array<string | number>>,
): void {
  if (format === 'CSV') {
    downloadFile(`${baseName}.csv`, `\uFEFF${toCsv([header, ...rows])}`, 'text/csv;charset=utf-8');
    return;
  }
  const head = `<tr>${header.map((h) => `<th>${escHtml(h)}</th>`).join('')}</tr>`;
  const body = rows.map((r) => `<tr>${r.map((c) => `<td>${escHtml(c)}</td>`).join('')}</tr>`).join('');
  const html = `<html><head><meta charset="utf-8"></head><body><table border="1">${head}${body}</table></body></html>`;
  downloadFile(`${baseName}.xls`, html, 'application/vnd.ms-excel');
}
