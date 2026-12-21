import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import { apiRequest } from '../../../api/http';
import { listHrEmployees } from '../../../api/hrDirectory';
import {
  Columns3,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudUpload,
  Download,
  Eye,
  FileSpreadsheet,
  LogIn,
  LogOut,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Timer,
  UserCheck,
  Users,
  UserX,
  X,
  XCircle,
  Trash2,
  Filter,
  ChevronDown,
  Check,
} from 'lucide-react';



/* ══════════ Shared list toolbar — same as Contacts: Refresh · Columns · Sort · ⋮ (Delete / Filter) ══════════ */
type TbOpt = { id: string; label: string };

const ANIM =
  'transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100';

const TB_BASE = 'inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium';
const TB_IDLE = 'border-[#D4D4D4] bg-white text-slate-700 hover:bg-[#F3F3F3]';

/** Container + search-box classes, identical to the Contacts toolbar. */
const TB_BAR =
  'flex flex-col gap-3 rounded-lg border border-[#D4D4D4] bg-white px-3 py-3 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4';
const TB_SEARCH_WRAP = 'relative w-full min-w-0 sm:min-w-[220px] sm:flex-1 sm:max-w-md';
const TB_SEARCH_INPUT =
  'w-full rounded-md border border-[#D4D4D4] bg-white py-2 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#003985] focus:outline-none';

/** Closes a dropdown on outside click / Escape. Attach the returned ref to the wrapper element. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) closeRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return ref;
}

/** Dropdown panel: search box + checkbox list + footer (column picker). */
function CheckPanel({
  open, label, options, selected, onToggle, footer, pos,
}: {
  open: boolean; label: string; options: TbOpt[]; selected: string[];
  onToggle: (id: string) => void; footer?: ReactNode; pos: string;
}) {
  const [q, setQ] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) searchRef.current?.focus();
    else setQ('');
  }, [open]);
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div
      aria-hidden={!open}
      className={`absolute ${pos} z-40 w-64 rounded-xl border border-[#DDDBDA] bg-white shadow-xl transition-all duration-200 ease-out motion-reduce:transition-none ${open ? 'visible translate-y-0 scale-100 opacity-100' : 'invisible -translate-y-1 scale-95 opacity-0'
        }`}
    >
      <div className="relative border-b border-[#ECEBEA] px-3 py-2.5">
        <Search className="pointer-events-none absolute left-5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          ref={searchRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={label}
          aria-label={`Search ${label}`}
          className="h-7 w-full bg-transparent pl-6 text-sm text-[#003985] outline-none placeholder:text-slate-400"
        />
      </div>

      <div role="listbox" aria-multiselectable="true" className="max-h-72 space-y-0.5 overflow-y-auto p-1.5 [scrollbar-width:thin]">
        {shown.length === 0 && <p className="px-3 py-4 text-center text-xs text-slate-400">No matches found</p>}
        {shown.map((o) => {
          const on = selected.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              role="option"
              aria-selected={on}
              onClick={() => onToggle(o.id)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 hover:bg-[#E6F1FB] hover:text-[#0176D3] ${on ? 'font-semibold text-[#003985]' : 'text-slate-700'
                }`}
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors duration-150 ${on ? 'border-[#0176D3] bg-[#0176D3] text-white' : 'border-[#C9C9C9] bg-white'
                  }`}
              >
                {on && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <span className="truncate">{o.label}</span>
            </button>
          );
        })}
      </div>

      {footer && <div className="flex items-center justify-between border-t border-[#ECEBEA] px-3 py-2 text-xs">{footer}</div>}
    </div>
  );
}

/** Refresh button (spins for 700 ms, then runs onRefresh) — same as Contacts. */
function ToolbarRefresh({ onRefresh }: { onRefresh: () => void }) {
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return (
    <button
      type="button"
      onClick={() => {
        if (busy) return;
        setBusy(true);
        timer.current = setTimeout(() => {
          onRefresh();
          setBusy(false);
        }, 700);
      }}
      title="Refresh"
      className={`group ${TB_BASE} ${TB_IDLE} ${ANIM}`}
    >
      <RefreshCw className={`h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180 ${busy ? 'animate-spin' : ''}`} />
      Refresh
    </button>
  );
}

type TbColumns = { all: string[]; visible: string[]; onToggle: (label: string) => void };

/**
 * Columns button + searchable checkbox dropdown (same as Contacts).
 * Pass `columns` when the page keeps its own column state, otherwise pass `table`
 * (the table's data-bulk / data-cols id) and columns are shown/hidden on that table directly.
 */
function ToolbarColumns({ columns, table }: { columns?: TbColumns; table?: string }) {
  const [open, setOpen] = useState(false);
  const [labels, setLabels] = useState<string[]>([]);
  const [hiddenSelf, setHiddenSelf] = useState<string[]>([]);
  const ref = useDismiss(open, () => setOpen(false));

  const findTable = () =>
    table
      ? document.querySelector<HTMLTableElement>(`table[data-bulk="${table}"], table[data-cols="${table}"]`)
      : null;
  const headCells = (t: HTMLTableElement) =>
    Array.from(t.querySelectorAll<HTMLTableCellElement>('thead tr:first-child th'));

  // Self-managed mode: hide / show the table's columns, and keep them hidden after re-renders.
  useEffect(() => {
    if (columns || !table) return;
    const t = findTable();
    if (!t) return;
    const apply = () => {
      const heads = headCells(t);
      const hide = new Set<number>();
      heads.forEach((th, i) => { if (hiddenSelf.includes((th.textContent ?? '').trim())) hide.add(i); });
      t.querySelectorAll<HTMLTableRowElement>('tr').forEach((tr) => {
        if (tr.children.length !== heads.length) return;
        Array.from(tr.children).forEach((cell, i) => {
          (cell as HTMLElement).style.display = hide.has(i) ? 'none' : '';
        });
      });
    };
    apply();
    const mo = new MutationObserver(apply);
    mo.observe(t, { childList: true, subtree: true });
    return () => mo.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hiddenSelf, table, columns]);

  const all = columns ? columns.all : labels;
  const visible = columns ? columns.visible : labels.filter((l) => !hiddenSelf.includes(l));
  const hidden = visible.length < all.length;

  const toggle = (id: string) => {
    if (visible.includes(id) && visible.length === 1) return; // keep at least one column
    if (columns) columns.onToggle(id);
    else setHiddenSelf((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };
  const showAll = () => {
    if (columns) columns.all.filter((c) => !columns.visible.includes(c)).forEach(columns.onToggle);
    else setHiddenSelf([]);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        title="Columns"
        aria-label="Columns"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (!columns) {
            const t = findTable();
            if (t) setLabels(headCells(t).map((th) => (th.textContent ?? '').trim()).filter(Boolean));
          }
          setOpen((v) => !v);
        }}
        className={`${TB_BASE} ${ANIM} ${open || hidden ? 'border-[#003985] bg-[#E6F1FB] text-[#003985]' : TB_IDLE}`}
      >
        <Columns3 className="h-3.5 w-3.5" />
        Columns
      </button>
      <CheckPanel
        open={open}
        label="Columns"
        options={all.map((c) => ({ id: c, label: c }))}
        selected={visible}
        onToggle={toggle}
        pos="right-0 top-full mt-1.5 origin-top-right"
        footer={
          <>
            <span className="text-slate-500">{visible.length} of {all.length} shown</span>
            {hidden && (
              <button type="button" onClick={showAll} className="font-semibold text-[#0176D3] hover:underline">
                Show all
              </button>
            )}
          </>
        }
      />
    </div>
  );
}

type TbSort = { options: TbOpt[]; value: string; asc?: boolean; onPick: (id: string) => void };

/** Sort button + hover dropdown — same look as the Contacts Sort menu. */
function ToolbarSort({ sort }: { sort: TbSort }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Sort"
        className={`${TB_BASE} ${TB_IDLE} ${ANIM}`}
      >
        <ArrowUpDown className="h-3.5 w-3.5" />
        Sort
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div className="absolute right-0 top-9 z-40 w-48 rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] py-1 shadow-xl before:absolute before:-top-2 before:left-0 before:h-2 before:w-full before:content-['']">
          {sort.options.map((o) => {
            const active = sort.value === o.id;
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  sort.onPick(o.id);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs ${active
                  ? 'bg-[#ED691D] font-semibold text-white'
                  : 'text-[#003985] hover:bg-[#F4F6F9]'
                  }`}
              >
                <span>{o.label}</span>
                {active && sort.asc !== undefined && <span className="text-[10px]">{sort.asc ? '↑' : '↓'}</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Client-side sort for tables that had no sorting yet. Returns the sorted rows + props for <ToolbarSort />. */
function useListSort<T>(
  rows: T[],
  cols: { id: string; label: string; get: (r: T) => string | number }[],
): { rows: T[]; sort: TbSort } {
  const [key, setKey] = useState('');
  const [asc, setAsc] = useState(true);
  const colsRef = useRef(cols);
  colsRef.current = cols;
  const sorted = useMemo(() => {
    const c = colsRef.current.find((x) => x.id === key);
    if (!c) return rows;
    return [...rows].sort((a, b) => {
      const x = c.get(a);
      const y = c.get(b);
      const r =
        typeof x === 'number' && typeof y === 'number'
          ? x - y
          : String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: 'base' });
      return asc ? r : -r;
    });
  }, [rows, key, asc]);
  return {
    rows: sorted,
    sort: {
      options: cols.map(({ id, label }) => ({ id, label })),
      value: key,
      asc,
      onPick: (id) => {
        if (id === key) setAsc((p) => !p);
        else {
          setKey(id);
          setAsc(true);
        }
      },
    },
  };
}

/** ⋮ menu: Delete (checked rows of `table`) + Filter — same as Contacts. */
function ToolbarMore({
  onDelete, filters, onFilter, onClear, table, active,
}: {
  onDelete: (ids: string[], table: string) => void;
  filters?: ReactNode;
  onFilter?: () => void;
  onClear?: () => void;
  table?: string;
  active?: boolean;
}) {
  const [filterOpen, setFilterOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<{ ids: string[]; table: string }>({ ids: [], table: '' });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const ref = useDismiss(open || filterOpen, () => {
    setOpen(false);
    setFilterOpen(false);
  });
  const findTable = () =>
    document.querySelector<HTMLTableElement>(table ? `table[data-bulk="${table}"]` : 'table[data-bulk]');
  const toggle = () => {
    setFilterOpen(false);
    const t = findTable();
    const ids = Array.from(t?.querySelectorAll<HTMLInputElement>('input[data-row]:checked') ?? [], (box) => box.value);
    setPicked({ ids, table: t?.dataset.bulk ?? '' });
    setOpen((v) => !v);
  };
  const confirmDelete = () => {
    onDelete(picked.ids, picked.table);
    findTable()?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach((box) => { box.checked = false; });
    setConfirmOpen(false);
  };
  const count = picked.ids.length;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        title="More options"
        aria-label="More options"
        className={`inline-flex items-center justify-center rounded-md border px-2.5 py-2 text-xs font-medium ${ANIM} ${active || filterOpen
          ? 'border-[#003985] bg-[#003985]/5 text-[#003985]'
          : 'border-[#D4D4D4] bg-white text-slate-700 hover:bg-[#F3F3F3]'
          }`}
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-40 w-48 overflow-hidden rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] py-1 shadow-xl">
          <button
            type="button"
            disabled={!count}
            onClick={() => {
              setOpen(false);
              setConfirmOpen(true);
            }}
            className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium ${count ? 'text-red-600 hover:bg-red-50' : 'text-slate-400'}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{count ? `Delete (${count})` : 'Delete (select rows first)'}</span>
          </button>
          {(filters || onFilter) && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                if (onFilter) onFilter();
                else setFilterOpen(true);
              }}
              className="flex w-full items-center gap-2.5 border-t border-[#F1F1F1] px-3.5 py-2 text-left text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
            >
              <Filter className="h-3.5 w-3.5" />
              <span>Filter</span>
            </button>
          )}
        </div>
      )}

      {filterOpen && (
        <div className="absolute right-0 top-10 z-40 w-72 rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-4 text-left shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-bold text-[#003985]">Filter</p>
            <button
              type="button"
              onClick={() => setFilterOpen(false)}
              aria-label="Close filters"
              className="text-slate-400 hover:text-[#003985]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex flex-col gap-2.5 text-xs [&_input]:w-full [&_select]:h-auto [&_select]:w-full [&_select]:rounded-lg [&_select]:border-[#DDDBDA] [&_select]:px-2.5 [&_select]:py-1.5">
            {filters}
          </div>
          <div className="mt-3 flex justify-end gap-2">
            {onClear && (
              <button
                type="button"
                onClick={() => {
                  onClear();
                  setFilterOpen(false);
                }}
                className="rounded-lg px-3 py-1 text-xs font-semibold text-slate-600"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={() => setFilterOpen(false)}
              className="rounded-lg bg-[#ED691D] px-3 py-1 text-xs font-semibold text-white"
            >
              Apply Filters
            </button>
          </div>
        </div>
      )}

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#FFFFFF] p-5 text-left shadow-xl">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-600">
              <Trash2 className="h-5 w-5" />
            </div>
            <h3 className="mb-1 text-base font-bold text-[#003985]">Delete selected records?</h3>
            <p className="mb-4 text-xs text-[#5C5C5C]">
              Are you sure you want to delete <strong>{count}</strong> selected record(s)? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** The whole right-hand toolbar cluster, in Contacts order: Refresh · Columns · Sort · ⋮ */
function ToolbarActions({
  table, onRefresh, columns, sort, filters, onFilter, onClear, filterActive, onDelete,
}: {
  table: string;
  onRefresh: () => void;
  columns?: TbColumns;
  sort?: TbSort;
  filters?: ReactNode;
  onFilter?: () => void;
  onClear?: () => void;
  filterActive?: boolean;
  onDelete?: (ids: string[], table: string) => void;
}) {
  return (
    <>
      <ToolbarRefresh onRefresh={onRefresh} />
      <ToolbarColumns key={table} columns={columns} table={table} />
      {sort && <ToolbarSort sort={sort} />}
      {onDelete && (
        <ToolbarMore
          table={table}
          filters={filters}
          onFilter={onFilter}
          onClear={onClear}
          active={filterActive}
          onDelete={onDelete}
        />
      )}
    </>
  );
}

type AttendanceTab = 'Overview' | 'Attendance Records' | 'Working Hours' | 'Corrections';
type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'On Leave' | 'In Progress' | 'Incomplete';
type CorrectionType =
  | 'Missing Check-in'
  | 'Missing Check-out'
  | 'Incorrect Check-in Time'
  | 'Incorrect Check-out Time'
  | 'Other';
type CorrectionStatus = 'Pending' | 'Approved' | 'Rejected';
type UserRoleView = 'HR / Manager' | 'Employee';
type DateRangePreset = 'Today' | 'Yesterday' | 'This Week' | 'This Month' | 'Custom';
type WorkingPeriod = 'Daily' | 'Weekly' | 'Monthly';

interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  date: string; // YYYY-MM-DD
  checkIn: string | null; // HH:MM (24h)
  checkOut: string | null; // HH:MM (24h)
  breakMinutes: number;
  status: AttendanceStatus;
  apiStatus?: string;
  notes?: string;
}

interface CorrectionRequest {
  id: string;
  requestId: string;
  attendanceId: string;
  employeeId: string;
  employeeName: string;
  department: string;
  attendanceDate: string;
  correctionType: CorrectionType;
  existingCheckIn: string | null;
  correctedCheckIn: string;
  existingCheckOut: string | null;
  correctedCheckOut: string;
  reason: string;
  documentName?: string;
  requestDate: string;
  status: CorrectionStatus;
  reviewedBy?: string;
  reviewDate?: string;
  reviewerComments?: string;
}

const DEPARTMENTS = ['All', 'IT', 'HR', 'Sales', 'Engineering', 'Projects', 'Finance'];
const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  'Present',
  'Absent',
  'Late',
  'On Leave',
  'In Progress',
  'Incomplete',
];

const STATUS_BADGE: Record<AttendanceStatus, string> = {
  Present: 'bg-[#E1F5EE] text-[#085041] ring-1 ring-[#A7F3D0]',
  Absent: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  Late: 'bg-[#FDEBDD] text-[#9A3F10] ring-1 ring-[#FED7AA]',
  'On Leave': 'bg-[#E6F1FB] text-[#0C447C] ring-1 ring-[#BFDBFE]',
  'In Progress': 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
  Incomplete: 'bg-orange-50 text-orange-700 ring-1 ring-orange-200',
};

const CORRECTION_BADGE: Record<CorrectionStatus, string> = {
  Pending: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  Approved: 'bg-[#E1F5EE] text-[#085041] ring-1 ring-[#A7F3D0]',
  Rejected: 'bg-red-50 text-red-700 ring-1 ring-red-200',
};

const EXPECTED_DAILY_MINUTES = 8 * 60; // 8 hours
const ALLOWED_START_MINUTES = 9 * 60 + 30; // 09:30 AM

const todayISO = () => new Date().toISOString().slice(0, 10);
const addDaysISO = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

function toMinutes(hhmm: string | null): number | null {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function formatTime12(hhmm: string | null): string {
  if (!hhmm) return '—';
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

function formatDuration(minutes: number): string {
  if (minutes <= 0) return '0h 00m';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function formatDateNice(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function calcMetrics(rec: AttendanceRecord) {
  const inMin = toMinutes(rec.checkIn);
  const outMin = toMinutes(rec.checkOut);
  if (inMin === null || outMin === null || outMin <= inMin) {
    return { totalMinutes: 0, workingMinutes: 0, overtimeMinutes: 0, shortMinutes: 0 };
  }
  const totalMinutes = outMin - inMin;
  const workingMinutes = Math.max(0, totalMinutes - rec.breakMinutes);
  const isComplete = rec.status !== 'Incomplete' && rec.status !== 'In Progress';
  const overtimeMinutes =
    isComplete && workingMinutes > EXPECTED_DAILY_MINUTES
      ? workingMinutes - EXPECTED_DAILY_MINUTES
      : 0;
  const shortMinutes =
    isComplete && workingMinutes < EXPECTED_DAILY_MINUTES
      ? EXPECTED_DAILY_MINUTES - workingMinutes
      : 0;
  return { totalMinutes, workingMinutes, overtimeMinutes, shortMinutes };
}

const LOGGED_IN_USER = {
  employeeId: 'PX-1001',
  employeeName: 'Sujal Naik',
  department: 'Projects',
};

const TODAY = todayISO();
const YESTERDAY = addDaysISO(-1);
const TWO_DAYS_AGO = addDaysISO(-2);

const INITIAL_RECORDS: AttendanceRecord[] = [
  {
    id: 'att-1',
    employeeId: 'PX-1002',
    employeeName: 'Aarav Sharma',
    department: 'IT',
    date: TODAY,
    checkIn: '09:18',
    checkOut: '18:25',
    breakMinutes: 60,
    status: 'Present',
  },
  {
    id: 'att-2',
    employeeId: 'PX-1003',
    employeeName: 'Priya Patel',
    department: 'HR',
    date: TODAY,
    checkIn: '09:25',
    checkOut: null,
    breakMinutes: 60,
    status: 'In Progress',
  },
  {
    id: 'att-3',
    employeeId: 'PX-1004',
    employeeName: 'Rohan Verma',
    department: 'Sales',
    date: TODAY,
    checkIn: null,
    checkOut: null,
    breakMinutes: 0,
    status: 'On Leave',
  },
  {
    id: 'att-4',
    employeeId: 'PX-1005',
    employeeName: 'Sneha Iyer',
    department: 'Engineering',
    date: TODAY,
    checkIn: '10:05',
    checkOut: '19:10',
    breakMinutes: 60,
    status: 'Late',
  },
  {
    id: 'att-5',
    employeeId: 'PX-1006',
    employeeName: 'Vikram Desai',
    department: 'Finance',
    date: TODAY,
    checkIn: null,
    checkOut: null,
    breakMinutes: 0,
    status: 'Absent',
  },
  {
    id: 'att-6',
    employeeId: 'PX-1007',
    employeeName: 'Neha Kulkarni',
    department: 'IT',
    date: TODAY,
    checkIn: '09:10',
    checkOut: '19:30',
    breakMinutes: 60,
    status: 'Present',
  },
  {
    id: 'att-7',
    employeeId: 'PX-1001',
    employeeName: 'Sujal Naik',
    department: 'Projects',
    date: YESTERDAY,
    checkIn: '09:20',
    checkOut: '18:45',
    breakMinutes: 60,
    status: 'Present',
  },
  {
    id: 'att-8',
    employeeId: 'PX-1002',
    employeeName: 'Aarav Sharma',
    department: 'IT',
    date: YESTERDAY,
    checkIn: '09:48',
    checkOut: '18:30',
    breakMinutes: 60,
    status: 'Late',
  },
  {
    id: 'att-9',
    employeeId: 'PX-1005',
    employeeName: 'Sneha Iyer',
    department: 'Engineering',
    date: TWO_DAYS_AGO,
    checkIn: '09:15',
    checkOut: null,
    breakMinutes: 60,
    status: 'Incomplete',
  },
];

const INITIAL_CORRECTIONS: CorrectionRequest[] = [
  {
    id: 'cor-1',
    requestId: 'CR-2026-001',
    attendanceId: 'att-9',
    employeeId: 'PX-1005',
    employeeName: 'Sneha Iyer',
    department: 'Engineering',
    attendanceDate: TWO_DAYS_AGO,
    correctionType: 'Missing Check-out',
    existingCheckIn: '09:15',
    correctedCheckIn: '09:15',
    existingCheckOut: null,
    correctedCheckOut: '18:30',
    reason: 'Forgot to click Check Out before leaving client lab.',
    requestDate: YESTERDAY,
    status: 'Pending',
  },
  {
    id: 'cor-2',
    requestId: 'CR-2026-002',
    attendanceId: 'att-8',
    employeeId: 'PX-1002',
    employeeName: 'Aarav Sharma',
    department: 'IT',
    attendanceDate: YESTERDAY,
    correctionType: 'Incorrect Check-in Time',
    existingCheckIn: '09:48',
    correctedCheckIn: '09:22',
    existingCheckOut: '18:30',
    correctedCheckOut: '18:30',
    reason: 'Biometric sync delay; was on site at 09:22 AM.',
    requestDate: YESTERDAY,
    status: 'Approved',
    reviewedBy: 'Priya Patel',
    reviewDate: TODAY,
    reviewerComments: 'Verified with gate entry log.',
  },
];

export function Attendance({ apiMode = false, employeeId = null, userName }: { apiMode?: boolean; employeeId?: string | null; userName?: string }) {
  const [activeTab, setActiveTab] = useState<AttendanceTab>('Overview');
  const [roleView, setRoleView] = useState<UserRoleView>('HR / Manager');
  const [records, setRecords] = useState<AttendanceRecord[]>(apiMode ? [] : INITIAL_RECORDS);
  const [corrections, setCorrections] = useState<CorrectionRequest[]>(apiMode ? [] : INITIAL_CORRECTIONS);

  const loadApiAttendance = async () => {
    if (!apiMode) return;
    const [page, employees] = await Promise.all([
      apiRequest<{ items: Array<Record<string, unknown>> }>('/attendance?page=1&limit=100'),
      listHrEmployees().catch(() => []),
    ]);
    const employeeNames = new Map(employees.map((row) => [row.id, `${row.firstName} ${row.lastName}`]));
    setRecords(page.items.map((row): AttendanceRecord => {
      const checkInAt = typeof row.checkInAt === 'string' ? row.checkInAt : null;
      const checkOutAt = typeof row.checkOutAt === 'string' ? row.checkOutAt : null;
      const localTime = (value: string | null) => value ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }) : null;
      const status = String(row.status ?? 'Incomplete');
      return {
        id: String(row.id ?? ''), employeeId: String(row.employeeId ?? ''),
        employeeName: employeeNames.get(String(row.employeeId ?? '')) ?? String(row.employeeId ?? ''),
        department: '', date: String(row.workDate ?? ''), checkIn: localTime(checkInAt), checkOut: localTime(checkOutAt),
        breakMinutes: 0, apiStatus: status, status: status === 'Pending Approval' ? 'Incomplete' : status === 'Rejected' ? 'Incomplete' : status === 'Approved' ? 'Present' : status as AttendanceStatus,
      };
    }));
    setCorrections(page.items.flatMap((row): CorrectionRequest[] => {
      const correction = row.correctionRequest && typeof row.correctionRequest === 'object' ? row.correctionRequest as Record<string, unknown> : null;
      if (!correction) return [];
      const requestedIn = typeof correction.requestedCheckInAt === 'string' ? correction.requestedCheckInAt : null;
      const requestedOut = typeof correction.requestedCheckOutAt === 'string' ? correction.requestedCheckOutAt : null;
      const toTime = (value: string | null) => value ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
      const id = String(row.id ?? '');
      return [{
        id, requestId: id, attendanceId: id, employeeId: String(row.employeeId ?? ''),
        employeeName: employeeNames.get(String(row.employeeId ?? '')) ?? String(row.employeeId ?? ''), department: '',
        attendanceDate: String(row.workDate ?? ''), correctionType: requestedIn && requestedOut ? 'Incorrect Check-in Time' : requestedIn ? 'Incorrect Check-in Time' : 'Missing Check-out',
        existingCheckIn: typeof row.checkInAt === 'string' ? toTime(row.checkInAt) : null, correctedCheckIn: toTime(requestedIn),
        existingCheckOut: typeof row.checkOutAt === 'string' ? toTime(row.checkOutAt) : null, correctedCheckOut: toTime(requestedOut),
        reason: String(correction.reason ?? ''), requestDate: String(row.updatedAt ?? '').slice(0, 10),
        status: String(row.correctionStatus ?? 'Pending') as CorrectionStatus,
        reviewerComments: typeof row.correctionDecisionReason === 'string' ? row.correctionDecisionReason : undefined,
      }];
    }));
  };

  useEffect(() => {
    if (!apiMode) return;
    void loadApiAttendance().then(() => setOvDate(new Date().toISOString().slice(0, 10))).catch((cause) => notify(cause instanceof Error ? cause.message : 'Unable to load attendance'));
  }, [apiMode, employeeId]);

  // Live clock
  const [nowTime, setNowTime] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  );
  useEffect(() => {
    const t = window.setInterval(() => {
      setNowTime(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      );
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  // Overview states
  const [ovDate, setOvDate] = useState(TODAY);
  const [ovDept, setOvDept] = useState('All');
  const [ovSearch, setOvSearch] = useState('');
  const [ovStatusFilter, setOvStatusFilter] = useState<'All' | AttendanceStatus>('All');
  const [ovSortField, setOvSortField] = useState<'employeeId' | 'employeeName' | 'department' | 'status'>('employeeId');
  const [ovSortAsc, setOvSortAsc] = useState(true);
  const [ovPage, setOvPage] = useState(1);
  const [ovRowsPerPage, setOvRowsPerPage] = useState(10);

  // Records tab states
  const [recSearch, setRecSearch] = useState('');
  const [recDept, setRecDept] = useState('All');
  const [recStatus, setRecStatus] = useState<'All' | AttendanceStatus>('All');
  const [recPreset, setRecPreset] = useState<DateRangePreset>('This Month');
  const [recFromDate, setRecFromDate] = useState(addDaysISO(-30));
  const [recToDate, setRecToDate] = useState(TODAY);
  const [recSortField, setRecSortField] = useState<'employeeName' | 'department' | 'date' | 'checkIn' | 'checkOut' | 'workingHours' | 'status'>('date');
  const [recSortAsc, setRecSortAsc] = useState(false);
  const [recPage, setRecPage] = useState(1);
  const [recRowsPerPage, setRecRowsPerPage] = useState(10);
  const [openRecMenuId, setOpenRecMenuId] = useState<string | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);

  // Working Hours tab states
  const [whSearch, setWhSearch] = useState('');
  const [whDept, setWhDept] = useState('All');
  const [whPeriod, setWhPeriod] = useState<WorkingPeriod>('Daily');
  const [whFromDate, setWhFromDate] = useState(addDaysISO(-30));
  const [whToDate, setWhToDate] = useState(TODAY);

  // Corrections tab states
  const [corSearch, setCorSearch] = useState('');
  const [corDept, setCorDept] = useState('All');
  const [corStatus, setCorStatus] = useState<'All' | CorrectionStatus>('All');
  const [corFromDate, setCorFromDate] = useState('');
  const [corToDate, setCorToDate] = useState('');
  const [openCorMenuId, setOpenCorMenuId] = useState<string | null>(null);

  // Modals
  const [detailRecord, setDetailRecord] = useState<AttendanceRecord | null>(null);
  const [viewingCorrection, setViewingCorrection] = useState<CorrectionRequest | null>(null);
  const [reviewAction, setReviewAction] = useState<{
    req: CorrectionRequest;
    action: 'Approve' | 'Reject';
  } | null>(null);
  const [reviewComments, setReviewComments] = useState('');
  const [reviewError, setReviewError] = useState('');

  // Submit Correction Request Modal
  const [corFormOpen, setCorFormOpen] = useState(false);
  const [corFormDirty, setCorFormDirty] = useState(false);
  const [corDiscardConfirm, setCorDiscardConfirm] = useState(false);
  const [cfDate, setCfDate] = useState(TODAY);
  const [cfType, setCfType] = useState<CorrectionType>('Missing Check-out');
  const [cfCheckIn, setCfCheckIn] = useState('09:30');
  const [cfCheckOut, setCfCheckOut] = useState('18:30');
  const [cfReason, setCfReason] = useState('');
  const [cfDocName, setCfDocName] = useState('');
  const [cfError, setCfError] = useState('');
  const corFileRef = useRef<HTMLInputElement>(null);

  // Toast
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const notify = (text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 2600);
  };

  // Logged-in user's today attendance
  const myTodayRecord = useMemo(
    () =>
      records.find(
        (r) => r.employeeId === (apiMode ? employeeId : LOGGED_IN_USER.employeeId) && r.date === (apiMode ? new Date().toISOString().slice(0, 10) : TODAY),
      ) ?? null,
    [records, apiMode, employeeId],
  );

  const myAttendanceState: 'Not Checked In' | 'In Progress' | 'Completed' | 'Incomplete' =
    !myTodayRecord
      ? 'Not Checked In'
      : myTodayRecord.status === 'Incomplete' && (!apiMode || !myTodayRecord.checkIn || Boolean(myTodayRecord.checkOut))
        ? 'Incomplete'
        : myTodayRecord.checkIn && !myTodayRecord.checkOut
          ? 'In Progress'
          : myTodayRecord.checkIn && myTodayRecord.checkOut
            ? 'Completed'
            : 'Not Checked In';

  const handleCheckIn = () => {
    if (apiMode) {
      if (!employeeId) return notify('This login is not linked to an HR employee record.', 'error');
      void apiRequest('/attendance/check-in', { method: 'POST', body: { employeeId, occurredAt: new Date().toISOString() } })
        .then(loadApiAttendance).then(() => notify('Check-in recorded.')).catch((cause) => notify(cause instanceof Error ? cause.message : 'Check-in failed', 'error'));
      return;
    }
    if (myTodayRecord && myTodayRecord.checkIn) {
      notify('You have already checked in for today.', 'error');
      return;
    }
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes(),
    ).padStart(2, '0')}`;
    const mins = now.getHours() * 60 + now.getMinutes();
    const isLate = mins > ALLOWED_START_MINUTES;

    const newRec: AttendanceRecord = {
      id: `att-${Date.now()}`,
      employeeId: LOGGED_IN_USER.employeeId,
      employeeName: LOGGED_IN_USER.employeeName,
      department: LOGGED_IN_USER.department,
      date: TODAY,
      checkIn: hhmm,
      checkOut: null,
      breakMinutes: 60,
      status: isLate ? 'Late' : 'In Progress',
    };
    setRecords((prev) => [newRec, ...prev]);
    notify(
      `Checked in at ${formatTime12(hhmm)} (${apiMode ? (userName || 'Signed-in user') : LOGGED_IN_USER.employeeName} • ${apiMode ? (employeeId || 'No linked HR employee') : LOGGED_IN_USER.employeeId}).`,
    );
  };

  const handleCheckOut = () => {
    if (apiMode) {
      if (!employeeId) return notify('This login is not linked to an HR employee record.', 'error');
      void apiRequest('/attendance/check-out', { method: 'POST', body: { employeeId, occurredAt: new Date().toISOString(), unpaidBreaks: [] } })
        .then(loadApiAttendance).then(() => notify('Check-out recorded.')).catch((cause) => notify(cause instanceof Error ? cause.message : 'Check-out failed', 'error'));
      return;
    }
    if (!myTodayRecord || !myTodayRecord.checkIn) {
      notify('Please check in before checking out.', 'error');
      return;
    }
    if (myTodayRecord.checkOut) {
      notify('Attendance session is already completed.', 'error');
      return;
    }
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes(),
    ).padStart(2, '0')}`;
    const inMins = toMinutes(myTodayRecord.checkIn) ?? 0;
    const isLate = inMins > ALLOWED_START_MINUTES;

    setRecords((prev) =>
      prev.map((r) =>
        r.id === myTodayRecord.id
          ? {
            ...r,
            checkOut: hhmm,
            status: isLate ? 'Late' : 'Present',
          }
          : r,
      ),
    );
    notify(`Checked out at ${formatTime12(hhmm)}. Session completed.`);
  };

  // Overview summary counts for selected date
  const ovDateRecords = useMemo(() => {
    return records.filter((r) => {
      if (r.date !== ovDate) return false;
      if (roleView === 'Employee' && r.employeeId !== LOGGED_IN_USER.employeeId)
        return false;
      return true;
    });
  }, [records, ovDate, roleView]);

  const ovCounts = useMemo(() => {
    const present = ovDateRecords.filter(
      (r) => r.status === 'Present' || r.status === 'In Progress',
    ).length;
    const absent = ovDateRecords.filter((r) => r.status === 'Absent').length;
    const late = ovDateRecords.filter((r) => r.status === 'Late').length;
    const onLeave = ovDateRecords.filter((r) => r.status === 'On Leave').length;
    return { present, absent, late, onLeave };
  }, [ovDateRecords]);

  const ovFiltered = useMemo(() => {
    const q = ovSearch.trim().toLowerCase();
    return ovDateRecords
      .filter((r) => {
        if (ovDept !== 'All' && r.department !== ovDept) return false;
        if (ovStatusFilter !== 'All' && r.status !== ovStatusFilter) return false;
        if (
          q &&
          !r.employeeName.toLowerCase().includes(q) &&
          !r.employeeId.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const cmp = a[ovSortField].localeCompare(b[ovSortField]);
        return ovSortAsc ? cmp : -cmp;
      });
  }, [ovDateRecords, ovDept, ovStatusFilter, ovSearch, ovSortField, ovSortAsc]);

  const ovTotalPages = Math.max(1, Math.ceil(ovFiltered.length / ovRowsPerPage));
  const ovSafePage = Math.min(ovPage, ovTotalPages);
  const ovPaginated = ovFiltered.slice(
    (ovSafePage - 1) * ovRowsPerPage,
    ovSafePage * ovRowsPerPage,
  );

  // Records tab filtering
  const applyPresetRange = (preset: DateRangePreset) => {
    setRecPreset(preset);
    if (preset === 'Today') {
      setRecFromDate(TODAY);
      setRecToDate(TODAY);
    } else if (preset === 'Yesterday') {
      setRecFromDate(YESTERDAY);
      setRecToDate(YESTERDAY);
    } else if (preset === 'This Week') {
      setRecFromDate(addDaysISO(-7));
      setRecToDate(TODAY);
    } else if (preset === 'This Month') {
      setRecFromDate(addDaysISO(-30));
      setRecToDate(TODAY);
    }
    setRecPage(1);
  };

  const recFiltered = useMemo(() => {
    const q = recSearch.trim().toLowerCase();
    return records
      .filter((r) => {
        if (roleView === 'Employee' && r.employeeId !== LOGGED_IN_USER.employeeId)
          return false;
        if (recDept !== 'All' && r.department !== recDept) return false;
        if (recStatus !== 'All' && r.status !== recStatus) return false;
        if (recFromDate && r.date < recFromDate) return false;
        if (recToDate && r.date > recToDate) return false;
        if (
          q &&
          !r.employeeName.toLowerCase().includes(q) &&
          !r.employeeId.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (recSortField === 'workingHours') {
          cmp = calcMetrics(a).workingMinutes - calcMetrics(b).workingMinutes;
        } else {
          const vA = (a[recSortField] ?? '') as string;
          const vB = (b[recSortField] ?? '') as string;
          cmp = vA.localeCompare(vB);
        }
        return recSortAsc ? cmp : -cmp;
      });
  }, [records, roleView, recDept, recStatus, recFromDate, recToDate, recSearch, recSortField, recSortAsc]);

  const recTotalPages = Math.max(1, Math.ceil(recFiltered.length / recRowsPerPage));
  const recSafePage = Math.min(recPage, recTotalPages);
  const recPaginated = recFiltered.slice(
    (recSafePage - 1) * recRowsPerPage,
    recSafePage * recRowsPerPage,
  );

  // Export CSV helper
  const exportAttendanceCSV = (rows: AttendanceRecord[], filename: string) => {
    const headers = [
      'Employee ID',
      'Employee Name',
      'Department',
      'Date',
      'Check-in',
      'Check-out',
      'Break Duration',
      'Working Hours',
      'Overtime',
      'Status',
    ];
    const csvRows = [
      headers.join(','),
      ...rows.map((r) => {
        const m = calcMetrics(r);
        return [
          r.employeeId,
          `"${r.employeeName}"`,
          r.department,
          r.date,
          formatTime12(r.checkIn),
          formatTime12(r.checkOut),
          formatDuration(r.breakMinutes),
          formatDuration(m.workingMinutes),
          formatDuration(m.overtimeMinutes),
          r.status,
        ].join(',');
      }),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${rows.length} attendance record(s).`);
  };

  // Working Hours tab filtering & summaries
  const whFiltered = useMemo(() => {
    const q = whSearch.trim().toLowerCase();
    return records.filter((r) => {
      if (roleView === 'Employee' && r.employeeId !== LOGGED_IN_USER.employeeId)
        return false;
      if (whDept !== 'All' && r.department !== whDept) return false;
      if (whFromDate && r.date < whFromDate) return false;
      if (whToDate && r.date > whToDate) return false;
      if (
        q &&
        !r.employeeName.toLowerCase().includes(q) &&
        !r.employeeId.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [records, roleView, whDept, whFromDate, whToDate, whSearch]);

  const whSummary = useMemo(() => {
    let totalWork = 0;
    let totalOvertime = 0;
    let totalShort = 0;
    let validCount = 0;
    whFiltered.forEach((r) => {
      const m = calcMetrics(r);
      if (m.workingMinutes > 0) {
        totalWork += m.workingMinutes;
        totalOvertime += m.overtimeMinutes;
        totalShort += m.shortMinutes;
        validCount += 1;
      }
    });
    const avgWork = validCount > 0 ? Math.round(totalWork / validCount) : 0;
    return { totalWork, avgWork, totalOvertime, totalShort };
  }, [whFiltered]);

  // Corrections filtering
  const corFiltered = useMemo(() => {
    const q = corSearch.trim().toLowerCase();
    return corrections.filter((c) => {
      if (roleView === 'Employee' && c.employeeId !== LOGGED_IN_USER.employeeId)
        return false;
      if (corDept !== 'All' && c.department !== corDept) return false;
      if (corStatus !== 'All' && c.status !== corStatus) return false;
      if (corFromDate && c.attendanceDate < corFromDate) return false;
      if (corToDate && c.attendanceDate > corToDate) return false;
      if (
        q &&
        !c.employeeName.toLowerCase().includes(q) &&
        !c.employeeId.toLowerCase().includes(q) &&
        !c.requestId.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [corrections, roleView, corDept, corStatus, corFromDate, corToDate, corSearch]);

  const whSorted = useListSort(whFiltered, [
    { id: 'employeeId', label: 'Employee ID', get: (r) => r.employeeId },
    { id: 'employeeName', label: 'Employee Name', get: (r) => r.employeeName },
    { id: 'department', label: 'Department', get: (r) => r.department },
    { id: 'date', label: 'Date', get: (r) => r.date },
    { id: 'checkIn', label: 'Check-in', get: (r) => r.checkIn ?? '' },
    { id: 'checkOut', label: 'Check-out', get: (r) => r.checkOut ?? '' },
    { id: 'work', label: 'Actual Working Hours', get: (r) => calcMetrics(r).workingMinutes },
    { id: 'overtime', label: 'Overtime', get: (r) => calcMetrics(r).overtimeMinutes },
  ]);
  const corSorted = useListSort(corFiltered, [
    { id: 'requestId', label: 'Request ID', get: (r) => r.requestId },
    { id: 'employeeId', label: 'Employee ID', get: (r) => r.employeeId },
    { id: 'employeeName', label: 'Employee Name', get: (r) => r.employeeName },
    { id: 'attendanceDate', label: 'Attendance Date', get: (r) => r.attendanceDate },
    { id: 'correctionType', label: 'Correction Type', get: (r) => r.correctionType },
    { id: 'requestDate', label: 'Request Date', get: (r) => r.requestDate },
    { id: 'status', label: 'Status', get: (r) => r.status },
  ]);

  const corCounts = useMemo(() => {
    const base =
      roleView === 'Employee'
        ? corrections.filter((c) => c.employeeId === LOGGED_IN_USER.employeeId)
        : corrections;
    return {
      total: base.length,
      pending: base.filter((c) => c.status === 'Pending').length,
      approved: base.filter((c) => c.status === 'Approved').length,
      rejected: base.filter((c) => c.status === 'Rejected').length,
    };
  }, [corrections, roleView]);

  // Existing record for selected correction date
  const existingRecordForCfDate = useMemo(
    () =>
      records.find(
        (r) =>
          r.employeeId === (apiMode ? employeeId : LOGGED_IN_USER.employeeId) && r.date === cfDate,
      ) ?? null,
    [records, cfDate],
  );

  const handleSubmitCorrection = (e: FormEvent) => {
    e.preventDefault();
    if (!cfDate || !cfReason.trim()) {
      setCfError('Attendance Date and Reason for Correction are required.');
      return;
    }
    if (apiMode) {
      if (!employeeId || !existingRecordForCfDate) {
        setCfError('A linked employee and existing attendance record are required for a correction.');
        return;
      }
      const body = {
        ...(cfType !== 'Missing Check-out' ? { requestedCheckInAt: new Date(`${cfDate}T${cfCheckIn}:00`).toISOString() } : {}),
        ...(cfType !== 'Incorrect Check-in Time' ? { requestedCheckOutAt: new Date(`${cfDate}T${cfCheckOut}:00`).toISOString() } : {}),
        reason: cfReason.trim(),
      };
      void apiRequest(`/attendance/${encodeURIComponent(existingRecordForCfDate.id)}/correction-request`, { method: 'POST', body })
        .then(loadApiAttendance).then(() => { setCorFormOpen(false); setCorFormDirty(false); notify('Correction request submitted.'); })
        .catch((cause) => setCfError(cause instanceof Error ? cause.message : 'Correction request failed'));
      return;
    }
    const newReq: CorrectionRequest = {
      id: `cor-${Date.now()}`,
      requestId: `CR-2026-${String(corrections.length + 1).padStart(3, '0')}`,
      attendanceId: existingRecordForCfDate?.id ?? '',
      employeeId: LOGGED_IN_USER.employeeId,
      employeeName: LOGGED_IN_USER.employeeName,
      department: LOGGED_IN_USER.department,
      attendanceDate: cfDate,
      correctionType: cfType,
      existingCheckIn: existingRecordForCfDate?.checkIn ?? null,
      correctedCheckIn: cfCheckIn,
      existingCheckOut: existingRecordForCfDate?.checkOut ?? null,
      correctedCheckOut: cfCheckOut,
      reason: cfReason.trim(),
      documentName: cfDocName || undefined,
      requestDate: TODAY,
      status: 'Pending',
    };
    setCorrections((prev) => [newReq, ...prev]);
    setCorFormOpen(false);
    setCorFormDirty(false);
    notify(`Correction request ${newReq.requestId} submitted (Pending).`);
  };

  const handleConfirmReview = () => {
    if (!reviewAction) return;
    const { req, action } = reviewAction;
    if (action === 'Reject' && !reviewComments.trim()) {
      setReviewError('Rejection reason / reviewer comment is required.');
      return;
    }
    if (apiMode) {
      void apiRequest(`/attendance/${encodeURIComponent(req.attendanceId)}/approve-correction`, {
        method: 'PATCH', body: { decision: action === 'Approve' ? 'approve' : 'reject', reason: reviewComments.trim() || null },
      }).then(loadApiAttendance).then(() => { notify(`Correction ${action.toLowerCase()}d.`); setReviewAction(null); setReviewComments(''); setReviewError(''); })
        .catch((cause) => setReviewError(cause instanceof Error ? cause.message : 'Correction decision failed'));
      return;
    }
    if (action === 'Approve') {
      // Update attendance record or create if missing
      const exists = records.some(
        (r) =>
          r.id === req.attendanceId ||
          (r.employeeId === req.employeeId && r.date === req.attendanceDate),
      );
      const inMins = toMinutes(req.correctedCheckIn) ?? 0;
      const nextStatus: AttendanceStatus =
        inMins > ALLOWED_START_MINUTES ? 'Late' : 'Present';

      if (exists) {
        setRecords((prev) =>
          prev.map((r) =>
            r.id === req.attendanceId ||
              (r.employeeId === req.employeeId && r.date === req.attendanceDate)
              ? {
                ...r,
                checkIn: req.correctedCheckIn || r.checkIn,
                checkOut: req.correctedCheckOut || r.checkOut,
                status: nextStatus,
              }
              : r,
          ),
        );
      } else {
        setRecords((prev) => [
          {
            id: `att-${Date.now()}`,
            employeeId: req.employeeId,
            employeeName: req.employeeName,
            department: req.department,
            date: req.attendanceDate,
            checkIn: req.correctedCheckIn,
            checkOut: req.correctedCheckOut,
            breakMinutes: 60,
            status: nextStatus,
          },
          ...prev,
        ]);
      }
    }

    setCorrections((prev) =>
      prev.map((c) =>
        c.id === req.id
          ? {
            ...c,
            status: action === 'Approve' ? 'Approved' : 'Rejected',
            reviewedBy: LOGGED_IN_USER.employeeName,
            reviewDate: TODAY,
            reviewerComments: reviewComments.trim() || undefined,
          }
          : c,
      ),
    );
    notify(
      action === 'Approve'
        ? `Correction ${req.requestId} approved and attendance updated.`
        : `Correction ${req.requestId} rejected.`,
    );
    setReviewAction(null);
    setReviewComments('');
    setReviewError('');
  };

  const TABS: AttendanceTab[] = [
    'Overview',
    'Attendance Records',
    'Working Hours',
    'Corrections',
  ];

  return (
    <div className="space-y-4">
      {/* Page Header + Role Switcher */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Attendance</h1>
            <p className="text-xs text-[#5C5C5C]">
              {formatDateNice(TODAY)} &bull; Live Time: {nowTime}
            </p>
          </div>
        </div>

        {/* Role View Toggle */}
        {!apiMode && <div className="flex items-center gap-2 rounded-lg border border-[#D4D4D4] bg-white p-1 text-xs shadow-xs">
          <span className="px-2 font-semibold text-[#5C5C5C]">View:</span>
          {(['HR / Manager', 'Employee'] as UserRoleView[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleView(r)}
              className={`rounded-md px-3 py-1.5 font-semibold transition ${roleView === r
                ? 'bg-[#003985] text-white'
                : 'text-[#003985] hover:bg-[#F4F6F9]'
                } transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100`}
            >
              {r}
            </button>
          ))}
        </div>}
      </div>

      {/* Module Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-x-6 bg-white pt-3 shadow-[0_0_0_100vmax_#ffffff] [clip-path:inset(0_-100vmax)]">
        {TABS.map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`relative whitespace-nowrap pb-3 text-sm font-semibold transition-colors ${active
                ? 'text-[#003985]'
                : 'text-[#6B85B0] hover:text-[#003985]'
                }`}
            >
              {tab}
              {tab === 'Corrections' && corCounts.pending > 0 && (
                <span
                  className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${active ? 'bg-[#ED691D] text-white' : 'bg-amber-100 text-amber-800'
                    }`}
                >
                  {corCounts.pending}
                </span>
              )}
              <span
                className={`absolute bottom-0 left-0 h-[3px] w-full bg-[#ED691D] transition-transform duration-300 ${active ? 'scale-x-100' : 'scale-x-0'
                  }`}
              />
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: ATTENDANCE OVERVIEW                                        */}
      {/* ================================================================= */}
      {activeTab === 'Overview' && (
        <div className="space-y-4">
          {/* 1.2 Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: 'Present',
                value: ovCounts.present,
                filterVal: 'Present' as AttendanceStatus,
                bg: '#E1F5EE',
                fg: '#085041',
                Icon: UserCheck,
              },
              {
                label: 'Absent',
                value: ovCounts.absent,
                filterVal: 'Absent' as AttendanceStatus,
                bg: '#FEE2E2',
                fg: '#991B1B',
                Icon: UserX,
              },
              {
                label: 'Late',
                value: ovCounts.late,
                filterVal: 'Late' as AttendanceStatus,
                bg: '#FDEBDD',
                fg: '#9A3F10',
                Icon: AlertTriangle,
              },
              {
                label: 'On Leave',
                value: ovCounts.onLeave,
                filterVal: 'On Leave' as AttendanceStatus,
                bg: '#E6F1FB',
                fg: '#0C447C',
                Icon: Calendar,
              },
            ].map(({ label, value, filterVal, bg, fg, Icon }) => {
              const active = ovStatusFilter === filterVal;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setOvStatusFilter((p) => (p === filterVal ? 'All' : filterVal));
                    setOvPage(1);
                  }}
                  style={{
                    background: bg,
                    color: fg,
                    borderColor: active ? fg : 'transparent',
                  }}
                  className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-[14px] border-2 p-5 text-left shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-3 -right-2 opacity-15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-30 motion-reduce:transition-none"
                  >
                    <Icon className="h-20 w-20" />
                  </span>
                  <div className="text-3xl font-bold leading-tight">{value}</div>
                  <div className="mt-2 text-xs font-semibold">{label}</div>
                </button>
              );
            })}
          </div>

          {/* 1.3 Employee Check-in / Check-out Section */}
          <div className="rounded-[10px] border border-[#D4D4D4] bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#003985] text-sm font-bold text-white">
                  SN
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-bold text-[#003985]">
                      {apiMode ? (userName || 'Signed-in user') : LOGGED_IN_USER.employeeName}
                    </h2>
                    <span className="rounded bg-[#F4F6F9] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#003985]">
                      {apiMode ? (employeeId || 'No linked HR employee') : LOGGED_IN_USER.employeeId}
                    </span>
                    <span className="text-xs text-[#5C5C5C]">
                      &bull; {apiMode ? '' : LOGGED_IN_USER.department}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-[#5C5C5C]">
                    <span>
                      <strong>Date:</strong> {formatDateNice(TODAY)}
                    </span>
                    <span>
                      <strong>Time:</strong> {nowTime}
                    </span>
                    <span>
                      <strong>Session:</strong>{' '}
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${myAttendanceState === 'Completed'
                          ? 'bg-[#E1F5EE] text-[#085041]'
                          : myAttendanceState === 'In Progress'
                            ? 'bg-sky-50 text-sky-700'
                            : myAttendanceState === 'Incomplete'
                              ? 'bg-orange-50 text-orange-700'
                              : 'bg-[#F3F4F6] text-[#374151]'
                          }`}
                      >
                        {myAttendanceState}
                      </span>
                    </span>
                    {myTodayRecord?.checkIn && (
                      <span>
                        <strong>In:</strong> {formatTime12(myTodayRecord.checkIn)}
                      </span>
                    )}
                    {myTodayRecord?.checkOut && (
                      <span>
                        <strong>Out:</strong> {formatTime12(myTodayRecord.checkOut)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {(!apiMode || employeeId) && myAttendanceState === 'Not Checked In' && (
                  <button
                    type="button"
                    onClick={handleCheckIn}
                    className="inline-flex items-center gap-2 rounded-md bg-[#ED691D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                  >
                    <LogIn className="h-4 w-4" />
                    Check In
                  </button>
                )}
                {(!apiMode || employeeId) && myAttendanceState === 'In Progress' && (
                  <button
                    type="button"
                    onClick={handleCheckOut}
                    className="inline-flex items-center gap-2 rounded-md bg-[#003985] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#002b66] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                  >
                    <LogOut className="h-4 w-4" />
                    Check Out
                  </button>
                )}
                {myAttendanceState === 'Completed' && (
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-[#E1F5EE] px-4 py-2 text-xs font-semibold text-[#085041]">
                    <CheckCircle2 className="h-4 w-4" />
                    Session Completed (
                    {formatDuration(
                      myTodayRecord ? calcMetrics(myTodayRecord).workingMinutes : 0,
                    )}
                    )
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 1.4 Today's Attendance Toolbar + Table */}
          <div className={TB_BAR}>
            <div className={TB_SEARCH_WRAP}>
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={ovSearch}
                onChange={(e) => {
                  setOvSearch(e.target.value);
                  setOvPage(1);
                }}
                placeholder="Search employee name or ID..."
                className={TB_SEARCH_INPUT}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="date"
                value={ovDate}
                onChange={(e) => {
                  setOvDate(e.target.value);
                  setOvPage(1);
                }}
                className="h-8 rounded-md border border-[#D4D4D4] px-2.5 text-[#003985]"
              />


              <ToolbarActions
                table="Attendance-0"
                onRefresh={() => {
                  setOvDate(TODAY);
                  setOvDept('All');
                  setOvSearch('');
                  setOvStatusFilter('All');
                  setOvPage(1);
                  notify('Attendance overview refreshed.');
                }}
                sort={{
                  options: [
                    { id: 'employeeId', label: 'Employee ID' },
                    { id: 'employeeName', label: 'Employee Name' },
                    { id: 'department', label: 'Department' },
                    { id: 'status', label: 'Status' },
                  ],
                  value: ovSortField,
                  asc: ovSortAsc,
                  onPick: (id) => {
                    if (ovSortField === id) setOvSortAsc((p) => !p);
                    else {
                      setOvSortField(id as typeof ovSortField);
                      setOvSortAsc(true);
                    }
                    setOvPage(1);
                  },
                }}
                filters={<>{roleView === 'HR / Manager' && (
                  <select
                    value={ovDept}
                    onChange={(e) => {
                      setOvDept(e.target.value);
                      setOvPage(1);
                    }}
                    className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985]"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d === 'All' ? 'All Departments' : d}
                      </option>
                    ))}
                  </select>
                )}
                  <select
                    value={ovStatusFilter}
                    onChange={(e) => {
                      setOvStatusFilter(e.target.value as 'All' | AttendanceStatus);
                      setOvPage(1);
                    }}
                    className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985]"
                  >
                    <option value="All">All Status</option>
                    {ATTENDANCE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select></>}
                onClear={() => {
                  setOvDept('All');
                  setOvStatusFilter('All');
                  setOvPage(1);
                }}
                filterActive={ovDept !== 'All' || ovStatusFilter !== 'All'}
                onDelete={(ids, table) => { if (!apiMode && table === 'Attendance-0') setRecords((prev) => prev.filter((r) => !ids.includes(String(r.id)))); }}
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table data-bulk="Attendance-0" className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]"><th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label="Select all rows" onChange={(e) => { const on = e.currentTarget.checked; e.currentTarget.closest('table')?.querySelectorAll<HTMLInputElement>('input[data-row]').forEach((box) => { box.checked = on; }); }} /></th>
                  <th className="w-14 px-3 py-2.5">Sr. No.</th>
                  {(
                    [
                      { label: 'Employee ID', field: 'employeeId' },
                      { label: 'Employee Name', field: 'employeeName' },
                      { label: 'Department', field: 'department' },
                    ] as const
                  ).map((c) => (
                    <th
                      key={c.field}
                      onClick={() => {
                        if (ovSortField === c.field) setOvSortAsc((p) => !p);
                        else {
                          setOvSortField(c.field);
                          setOvSortAsc(true);
                        }
                      }}
                      className="cursor-pointer border-l border-[#D4D4D4] px-3 py-2.5 hover:bg-slate-200/60"
                    >
                      <span className="inline-flex items-center gap-1">
                        {c.label}
                        <ArrowUpDown className="h-3 w-3 text-slate-400" />
                      </span>
                    </th>
                  ))}
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Check-in</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Check-out</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Working Hours</th>
                  <th
                    onClick={() => {
                      if (ovSortField === 'status') setOvSortAsc((p) => !p);
                      else {
                        setOvSortField('status');
                        setOvSortAsc(true);
                      }
                    }}
                    className="cursor-pointer border-l border-[#D4D4D4] px-3 py-2.5 hover:bg-slate-200/60"
                  >
                    <span className="inline-flex items-center gap-1">
                      Status
                      <ArrowUpDown className="h-3 w-3 text-slate-400" />
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {ovPaginated.map((rec, idx) => {
                  const m = calcMetrics(rec);
                  return (
                    <tr
                      key={rec.id}
                      onClick={() => setDetailRecord(rec)}
                      className="cursor-pointer transition hover:bg-[#F4F6F9]/80"
                    ><td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" data-row value={rec.id} aria-label="Select row" /></td>
                      <td className="px-3 py-2.5 text-black">
                        {(ovSafePage - 1) * ovRowsPerPage + idx + 1}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">
                        {rec.employeeId}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-black">
                        {rec.employeeName}
                      </td>
                      <td className="px-3 py-2.5 text-black">{rec.department}</td>
                      <td className="px-3 py-2.5 text-black">
                        {formatTime12(rec.checkIn)}
                      </td>
                      <td className="px-3 py-2.5 text-black">
                        {formatTime12(rec.checkOut)}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-black">
                        {m.workingMinutes > 0 ? formatDuration(m.workingMinutes) : '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[rec.status]}`}
                        >
                          {rec.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {ovFiltered.length === 0 && (
              <div className="flex flex-col items-center justify-center bg-white py-10 text-center">
                <EmptyBoxIllustration />
                <p className="mt-2 text-sm font-bold text-[#003985]">
                  No attendance records for {formatDateNice(ovDate)}.
                </p>
              </div>
            )}
          </div>

          {ovFiltered.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D4D4D4] bg-white px-4 py-2 text-xs text-[#5C5C5C]">
              <div className="flex items-center gap-2">
                <span>Rows:</span>
                <select
                  value={ovRowsPerPage}
                  onChange={(e) => {
                    setOvRowsPerPage(Number(e.target.value));
                    setOvPage(1);
                  }}
                  className="h-7 rounded border border-[#D4D4D4] px-2 text-[#003985]"
                >
                  {[5, 10, 25, 50].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <span>Total: {ovFiltered.length}</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={ovSafePage === 1}
                  onClick={() => setOvPage((p) => Math.max(1, p - 1))}
                  className="rounded border border-[#D4D4D4] px-2.5 py-1 text-[#003985] disabled:opacity-40 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  <ChevronLeft className="inline h-3.5 w-3.5" /> Prev
                </button>
                <span className="px-2 font-semibold text-[#003985]">
                  {ovSafePage} / {ovTotalPages}
                </span>
                <button
                  type="button"
                  disabled={ovSafePage === ovTotalPages}
                  onClick={() => setOvPage((p) => Math.min(ovTotalPages, p + 1))}
                  className="rounded border border-[#D4D4D4] px-2.5 py-1 text-[#003985] disabled:opacity-40 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Next <ChevronRight className="inline h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: ATTENDANCE RECORDS                                         */}
      {/* ================================================================= */}
      {activeTab === 'Attendance Records' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-lg border border-[#D4D4D4] bg-white px-4 py-3 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-[#003985]">Attendance Records</h2>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowExportMenu((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Attendance
                </button>
                {showExportMenu && (
                  <div className="absolute right-0 top-9 z-40 w-52 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 text-xs shadow-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setShowExportMenu(false);
                        exportAttendanceCSV(recFiltered, 'attendance_filtered.csv');
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-[#003985] hover:bg-[#F4F6F9]"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      Export Filtered (CSV)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowExportMenu(false);
                        exportAttendanceCSV(records, 'attendance_all.csv');
                      }}
                      className="flex w-full items-center gap-2 border-t border-[#F1F1F1] px-3 py-2 text-left text-[#003985] hover:bg-[#F4F6F9]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export All Records (CSV)
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className={TB_SEARCH_WRAP}>
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={recSearch}
                  onChange={(e) => {
                    setRecSearch(e.target.value);
                    setRecPage(1);
                  }}
                  placeholder="Search employee name or ID..."
                  className={TB_SEARCH_INPUT}
                />
              </div>

              {(['Today', 'Yesterday', 'This Week', 'This Month', 'Custom'] as DateRangePreset[]).map(
                (p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => applyPresetRange(p)}
                    className={`rounded-md border px-2.5 py-1.5 font-medium ${recPreset === p
                      ? 'border-[#ED691D] bg-[#ED691D] text-white'
                      : 'border-[#D4D4D4] bg-white text-[#003985] hover:bg-[#F4F6F9]'
                      } transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100`}
                  >
                    {p}
                  </button>
                ),
              )}

              <input
                type="date"
                value={recFromDate}
                onChange={(e) => {
                  setRecPreset('Custom');
                  setRecFromDate(e.target.value);
                  setRecPage(1);
                }}
                className="h-8 rounded-md border border-[#D4D4D4] px-2 text-[#003985]"
              />
              <span className="text-[#5C5C5C]">to</span>
              <input
                type="date"
                value={recToDate}
                onChange={(e) => {
                  setRecPreset('Custom');
                  setRecToDate(e.target.value);
                  setRecPage(1);
                }}
                className="h-8 rounded-md border border-[#D4D4D4] px-2 text-[#003985]"
              />




              <div className="ml-auto flex flex-wrap items-center gap-2">
                <ToolbarActions
                  table="Attendance-1"
                  onRefresh={() => {
                    setRecSearch('');
                    setRecDept('All');
                    setRecStatus('All');
                    setRecPage(1);
                    notify('Attendance records refreshed.');
                  }}
                  sort={{
                    options: [
                      { id: 'employeeName', label: 'Employee Name' },
                      { id: 'department', label: 'Department' },
                      { id: 'date', label: 'Date' },
                      { id: 'checkIn', label: 'Check-in' },
                      { id: 'checkOut', label: 'Check-out' },
                      { id: 'workingHours', label: 'Working Hours' },
                      { id: 'status', label: 'Status' },
                    ],
                    value: recSortField,
                    asc: recSortAsc,
                    onPick: (id) => {
                      if (recSortField === id) setRecSortAsc((p) => !p);
                      else {
                        setRecSortField(id as typeof recSortField);
                        setRecSortAsc(true);
                      }
                      setRecPage(1);
                    },
                  }}
                  filters={<>{roleView === 'HR / Manager' && (
                    <select
                      value={recDept}
                      onChange={(e) => {
                        setRecDept(e.target.value);
                        setRecPage(1);
                      }}
                      className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985]"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d === 'All' ? 'All Departments' : d}
                        </option>
                      ))}
                    </select>
                  )}
                    <select
                      value={recStatus}
                      onChange={(e) => {
                        setRecStatus(e.target.value as 'All' | AttendanceStatus);
                        setRecPage(1);
                      }}
                      className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985]"
                    >
                      <option value="All">All Status</option>
                      {ATTENDANCE_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select></>}
                  onClear={() => {
                    setRecDept('All');
                    setRecStatus('All');
                    setRecPage(1);
                  }}
                  filterActive={recDept !== 'All' || recStatus !== 'All'}
                  onDelete={(ids, table) => { if (!apiMode && table === 'Attendance-1') setRecords((prev) => prev.filter((r) => !ids.includes(String(r.id)))); }}
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table data-bulk="Attendance-1" className="w-full min-w-[880px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]"><th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label="Select all rows" onChange={(e) => { const on = e.currentTarget.checked; e.currentTarget.closest('table')?.querySelectorAll<HTMLInputElement>('input[data-row]').forEach((box) => { box.checked = on; }); }} /></th>
                  <th className="w-14 px-3 py-2.5">Sr. No.</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee ID</th>
                  {(
                    [
                      { label: 'Employee Name', field: 'employeeName' },
                      { label: 'Department', field: 'department' },
                      { label: 'Date', field: 'date' },
                      { label: 'Check-in', field: 'checkIn' },
                      { label: 'Check-out', field: 'checkOut' },
                    ] as const
                  ).map((c) => (
                    <th
                      key={c.field}
                      onClick={() => {
                        if (recSortField === c.field) setRecSortAsc((p) => !p);
                        else {
                          setRecSortField(c.field);
                          setRecSortAsc(true);
                        }
                      }}
                      className="cursor-pointer border-l border-[#D4D4D4] px-3 py-2.5 hover:bg-slate-200/60"
                    >
                      <span className="inline-flex items-center gap-1">
                        {c.label}
                        {recSortField === c.field ? (
                          recSortAsc ? (
                            <ArrowUp className="h-3 w-3 text-[#ED691D]" />
                          ) : (
                            <ArrowDown className="h-3 w-3 text-[#ED691D]" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 text-slate-400" />
                        )}
                      </span>
                    </th>
                  ))}
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Break Duration</th>
                  <th
                    onClick={() => {
                      if (recSortField === 'workingHours') setRecSortAsc((p) => !p);
                      else {
                        setRecSortField('workingHours');
                        setRecSortAsc(true);
                      }
                    }}
                    className="cursor-pointer border-l border-[#D4D4D4] px-3 py-2.5 hover:bg-slate-200/60"
                  >
                    <span className="inline-flex items-center gap-1">
                      Working Hours
                      <ArrowUpDown className="h-3 w-3 text-slate-400" />
                    </span>
                  </th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Status</th>
                  <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {recPaginated.map((rec, idx) => {
                  const m = calcMetrics(rec);
                  return (
                    <tr
                      key={rec.id}
                      onClick={() => setDetailRecord(rec)}
                      className="cursor-pointer transition hover:bg-[#F4F6F9]/80"
                    ><td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" data-row value={rec.id} aria-label="Select row" /></td>
                      <td className="px-3 py-2.5 text-black">
                        {(recSafePage - 1) * recRowsPerPage + idx + 1}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">
                        {rec.employeeId}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-black">
                        {rec.employeeName}
                      </td>
                      <td className="px-3 py-2.5 text-black">{rec.department}</td>
                      <td className="px-3 py-2.5 text-black">
                        {formatDateNice(rec.date)}
                      </td>
                      <td className="px-3 py-2.5 text-black">
                        {formatTime12(rec.checkIn)}
                      </td>
                      <td className="px-3 py-2.5 text-black">
                        {formatTime12(rec.checkOut)}
                      </td>
                      <td className="px-3 py-2.5 text-black">
                        {formatDuration(rec.breakMinutes)}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-black">
                        {m.workingMinutes > 0 ? formatDuration(m.workingMinutes) : '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[rec.status]}`}
                        >
                          {rec.status}
                        </span>
                      </td>
                      <td
                        className="relative px-2 py-2.5 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setOpenRecMenuId((p) => (p === rec.id ? null : rec.id))
                          }
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C5C5C] hover:bg-[#F3F3F3] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                        {openRecMenuId === rec.id && (
                          <div className="absolute right-8 top-2 z-40 w-44 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 text-left shadow-xl">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenRecMenuId(null);
                                setDetailRecord(rec);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View Details
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D4D4D4] bg-white px-4 py-2 text-xs text-[#5C5C5C]">
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>
              <select
                value={recRowsPerPage}
                onChange={(e) => {
                  setRecRowsPerPage(Number(e.target.value));
                  setRecPage(1);
                }}
                className="h-7 rounded border border-[#D4D4D4] px-2 text-[#003985]"
              >
                {[5, 10, 25, 50].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <span>Total: {recFiltered.length}</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={recSafePage === 1}
                onClick={() => setRecPage((p) => Math.max(1, p - 1))}
                className="rounded border border-[#D4D4D4] px-2.5 py-1 text-[#003985] disabled:opacity-40 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Prev
              </button>
              <span className="px-2 font-semibold text-[#003985]">
                {recSafePage} / {recTotalPages}
              </span>
              <button
                type="button"
                disabled={recSafePage === recTotalPages}
                onClick={() => setRecPage((p) => Math.min(recTotalPages, p + 1))}
                className="rounded border border-[#D4D4D4] px-2.5 py-1 text-[#003985] disabled:opacity-40 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: WORKING HOURS                                              */}
      {/* ================================================================= */}
      {activeTab === 'Working Hours' && (
        <div className="space-y-4">
          {/* 3.1 Working Hours Summary */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: 'Total Working Hours',
                value: formatDuration(whSummary.totalWork),
                bg: '#E6F1FB',
                fg: '#0C447C',
                Icon: Clock,
              },
              {
                label: 'Average Working Hours',
                value: formatDuration(whSummary.avgWork),
                bg: '#E1F5EE',
                fg: '#085041',
                Icon: Timer,
              },
              {
                label: 'Overtime Hours',
                value: formatDuration(whSummary.totalOvertime),
                bg: '#FDEBDD',
                fg: '#9A3F10',
                Icon: ShieldCheck,
              },
              {
                label: 'Short Working Hours',
                value: formatDuration(whSummary.totalShort),
                bg: '#FEE2E2',
                fg: '#991B1B',
                Icon: AlertTriangle,
              },
            ].map(({ label, value, bg, fg, Icon }) => (
              <div
                key={label}
                style={{ background: bg, color: fg }}
                className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-[14px] p-5 shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-3 -right-2 opacity-15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-30 motion-reduce:transition-none"
                >
                  <Icon className="h-20 w-20" />
                </span>
                <div className="text-2xl font-bold leading-tight">{value}</div>
                <div className="mt-2 text-xs font-semibold">{label}</div>
              </div>
            ))}
          </div>

          {/* 3.2 Working Hours Filters */}
          <div className={`${TB_BAR} text-xs`}>
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <div className={TB_SEARCH_WRAP}>
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={whSearch}
                  onChange={(e) => setWhSearch(e.target.value)}
                  placeholder="Search employee..."
                  className={TB_SEARCH_INPUT}
                />
              </div>

              <input
                type="date"
                value={whFromDate}
                onChange={(e) => setWhFromDate(e.target.value)}
                className="h-8 rounded-md border border-[#D4D4D4] px-2 text-[#003985]"
              />
              <span>to</span>
              <input
                type="date"
                value={whToDate}
                onChange={(e) => setWhToDate(e.target.value)}
                className="h-8 rounded-md border border-[#D4D4D4] px-2 text-[#003985]"
              />
              {(['Daily', 'Weekly', 'Monthly'] as WorkingPeriod[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setWhPeriod(p)}
                  className={`rounded-md border px-2.5 py-1.5 font-semibold ${whPeriod === p
                    ? 'border-[#003985] bg-[#003985] text-white'
                    : 'border-[#D4D4D4] text-[#003985] hover:bg-[#F4F6F9]'
                    } transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100`}
                >
                  {p}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  exportAttendanceCSV(whFiltered, `working_hours_${whPeriod.toLowerCase()}.csv`)
                }
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3.5 py-1.5 font-semibold text-[#003985] hover:bg-[#F3F3F3] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                <Download className="h-3.5 w-3.5" />
                Export Report
              </button>
              <ToolbarActions
                table="Attendance-2"
                onRefresh={() => {
                  setWhSearch('');
                  setWhDept('All');
                  setWhFromDate(addDaysISO(-30));
                  setWhToDate(TODAY);
                }}
                sort={whSorted.sort}
                filters={<>{roleView === 'HR / Manager' && (
                  <select
                    value={whDept}
                    onChange={(e) => setWhDept(e.target.value)}
                    className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985]"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d === 'All' ? 'All Departments' : d}
                      </option>
                    ))}
                  </select>
                )}</>}
                onClear={() => setWhDept('All')}
                filterActive={whDept !== 'All'}
                onDelete={(ids, table) => { if (!apiMode && table === 'Attendance-2') setRecords((prev) => prev.filter((r) => !ids.includes(String(r.id)))); }}
              />
            </div>
          </div>

          {/* 3.3 Working Hours Table */}
          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table data-bulk="Attendance-2" className="w-full min-w-[920px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]"><th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label="Select all rows" onChange={(e) => { const on = e.currentTarget.checked; e.currentTarget.closest('table')?.querySelectorAll<HTMLInputElement>('input[data-row]').forEach((box) => { box.checked = on; }); }} /></th>
                  <th className="w-14 px-3 py-2.5">Sr. No.</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee ID</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee Name</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Department</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Date</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Check-in</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Check-out</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Total Duration</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Break Duration</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Actual Working Hours</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Overtime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {whSorted.rows.map((rec, idx) => {
                  const m = calcMetrics(rec);
                  return (
                    <tr key={rec.id} className="hover:bg-[#F4F6F9]/80"><td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" data-row value={rec.id} aria-label="Select row" /></td>
                      <td className="px-3 py-2.5 text-black">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">
                        {rec.employeeId}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-black">
                        {rec.employeeName}
                      </td>
                      <td className="px-3 py-2.5 text-black">{rec.department}</td>
                      <td className="px-3 py-2.5 text-black">
                        {formatDateNice(rec.date)}
                      </td>
                      <td className="px-3 py-2.5 text-black">
                        {formatTime12(rec.checkIn)}
                      </td>
                      <td className="px-3 py-2.5 text-black">
                        {formatTime12(rec.checkOut)}
                      </td>
                      <td className="px-3 py-2.5 text-black">
                        {m.totalMinutes > 0 ? formatDuration(m.totalMinutes) : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-black">
                        {formatDuration(rec.breakMinutes)}
                      </td>
                      <td
                        className={`px-3 py-2.5 font-semibold ${m.shortMinutes > 0
                          ? 'text-red-600'
                          : m.workingMinutes > 0
                            ? 'text-[#085041]'
                            : 'text-slate-400'
                          }`}
                      >
                        {m.workingMinutes > 0 ? formatDuration(m.workingMinutes) : '—'}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-black">
                        {m.overtimeMinutes > 0 ? `+${formatDuration(m.overtimeMinutes)}` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: ATTENDANCE CORRECTIONS                                     */}
      {/* ================================================================= */}
      {activeTab === 'Corrections' && (
        <div className="space-y-4">
          {/* 4.2 Correction Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total Requests', value: corCounts.total, bg: '#E6F1FB', fg: '#0C447C', Icon: Users },
              { label: 'Pending Requests', value: corCounts.pending, bg: '#FDEBDD', fg: '#9A3F10', Icon: Clock },
              { label: 'Approved Requests', value: corCounts.approved, bg: '#E1F5EE', fg: '#085041', Icon: CheckCircle2 },
              { label: 'Rejected Requests', value: corCounts.rejected, bg: '#FEE2E2', fg: '#991B1B', Icon: XCircle },
            ].map(({ label, value, bg, fg, Icon }) => (
              <div
                key={label}
                style={{ background: bg, color: fg }}
                className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-[14px] p-5 shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-3 -right-2 opacity-15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-30 motion-reduce:transition-none"
                >
                  <Icon className="h-20 w-20" />
                </span>
                <div className="text-3xl font-bold leading-tight">{value}</div>
                <div className="mt-2 text-xs font-semibold">{label}</div>
              </div>
            ))}
          </div>

          {/* 4.1 Corrections Header & Filters */}
          <div className={`${TB_BAR} text-xs`}>
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <div className={TB_SEARCH_WRAP}>
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={corSearch}
                  onChange={(e) => setCorSearch(e.target.value)}
                  placeholder="Search request ID, name..."
                  className={TB_SEARCH_INPUT}
                />
              </div>


              <input
                type="date"
                value={corFromDate}
                onChange={(e) => setCorFromDate(e.target.value)}
                className="h-8 rounded-md border border-[#D4D4D4] px-2 text-[#003985]"
              />
              <input
                type="date"
                value={corToDate}
                onChange={(e) => setCorToDate(e.target.value)}
                className="h-8 rounded-md border border-[#D4D4D4] px-2 text-[#003985]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCfDate(TODAY);
                  setCfType('Missing Check-out');
                  setCfCheckIn('09:30');
                  setCfCheckOut('18:30');
                  setCfReason('');
                  setCfDocName('');
                  setCfError('');
                  setCorFormDirty(false);
                  setCorFormOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 font-semibold text-white shadow-sm hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Submit Correction Request
              </button>
              <ToolbarActions
                table="Attendance-3"
                onRefresh={() => {
                  setCorSearch('');
                  setCorDept('All');
                  setCorStatus('All');
                  setCorFromDate('');
                  setCorToDate('');
                }}
                sort={corSorted.sort}
                filters={<>{roleView === 'HR / Manager' && (
                  <select
                    value={corDept}
                    onChange={(e) => setCorDept(e.target.value)}
                    className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985]"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d === 'All' ? 'All Departments' : d}
                      </option>
                    ))}
                  </select>
                )}
                  <select
                    value={corStatus}
                    onChange={(e) => setCorStatus(e.target.value as 'All' | CorrectionStatus)}
                    className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985]"
                  >
                    <option value="All">All Status</option>
                    <option value="Pending">Pending</option>
                    <option value="Approved">Approved</option>
                    <option value="Rejected">Rejected</option>
                  </select></>}
                onClear={() => {
                  setCorDept('All');
                  setCorStatus('All');
                }}
                filterActive={corDept !== 'All' || corStatus !== 'All'}
                onDelete={(ids, table) => { if (table === 'Attendance-3') setCorrections((prev) => prev.filter((r) => !ids.includes(String(r.id)))); }}
              />
            </div>
          </div>

          {/* 4.3 Correction Requests Table */}
          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table data-bulk="Attendance-3" className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]"><th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label="Select all rows" onChange={(e) => { const on = e.currentTarget.checked; e.currentTarget.closest('table')?.querySelectorAll<HTMLInputElement>('input[data-row]').forEach((box) => { box.checked = on; }); }} /></th>
                  <th className="w-14 px-3 py-2.5">Sr. No.</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Request ID</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee ID</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee Name</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Attendance Date</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Correction Type</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Request Date</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Status</th>
                  <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {corSorted.rows.map((req, idx) => (
                  <tr
                    key={req.id}
                    onClick={() => setViewingCorrection(req)}
                    className="cursor-pointer transition hover:bg-[#F4F6F9]/80"
                  ><td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" data-row value={req.id} aria-label="Select row" /></td>
                    <td className="px-3 py-2.5 text-black">{idx + 1}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">
                      {req.requestId}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-black">
                      {req.employeeId}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-black">
                      {req.employeeName}
                    </td>
                    <td className="px-3 py-2.5 text-black">
                      {formatDateNice(req.attendanceDate)}
                    </td>
                    <td className="px-3 py-2.5 text-black">{req.correctionType}</td>
                    <td className="px-3 py-2.5 text-black">
                      {formatDateNice(req.requestDate)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${CORRECTION_BADGE[req.status]}`}
                      >
                        {req.status}
                      </span>
                    </td>
                    <td
                      className="relative px-2 py-2.5 text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setOpenCorMenuId((p) => (p === req.id ? null : req.id))
                        }
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C5C5C] hover:bg-[#F3F3F3] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                      {openCorMenuId === req.id && (
                        <div className="absolute right-8 top-2 z-40 w-44 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 text-left shadow-xl">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenCorMenuId(null);
                              setViewingCorrection(req);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View Request
                          </button>
                          {roleView === 'HR / Manager' && req.status === 'Pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenCorMenuId(null);
                                  setReviewComments('');
                                  setReviewError('');
                                  setReviewAction({ req, action: 'Approve' });
                                }}
                                className="flex w-full items-center gap-2 border-t border-[#F1F1F1] px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Approve Request
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenCorMenuId(null);
                                  setReviewComments('');
                                  setReviewError('');
                                  setReviewAction({ req, action: 'Reject' });
                                }}
                                className="flex w-full items-center gap-2 border-t border-[#F1F1F1] px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Reject Request
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODALS                                                            */}
      {/* ================================================================= */}
      {/* View Attendance Details Modal */}
      {detailRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F1F1F1] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#003985]">
                  Attendance Details
                </h3>
                <p className="text-[11px] text-[#5C5C5C]">
                  {detailRecord.employeeName} ({detailRecord.employeeId})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailRecord(null)}
                className="text-slate-400 hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {(() => {
              const m = calcMetrics(detailRecord);
              return (
                <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[11px] text-[#5C5C5C]">Department</span>
                    <p className="font-semibold text-[#003985]">
                      {detailRecord.department}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#5C5C5C]">Date</span>
                    <p className="font-semibold text-[#003985]">
                      {formatDateNice(detailRecord.date)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#5C5C5C]">Check-in</span>
                    <p className="font-semibold text-[#003985]">
                      {formatTime12(detailRecord.checkIn)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#5C5C5C]">Check-out</span>
                    <p className="font-semibold text-[#003985]">
                      {formatTime12(detailRecord.checkOut)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#5C5C5C]">Total Duration</span>
                    <p className="font-semibold text-[#003985]">
                      {m.totalMinutes > 0 ? formatDuration(m.totalMinutes) : '—'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#5C5C5C]">Break Duration</span>
                    <p className="font-semibold text-[#003985]">
                      {formatDuration(detailRecord.breakMinutes)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#5C5C5C]">
                      Actual Working Hours
                    </span>
                    <p className="font-semibold text-[#085041]">
                      {m.workingMinutes > 0 ? formatDuration(m.workingMinutes) : '—'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#5C5C5C]">Status</span>
                    <p className="mt-0.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[detailRecord.status]}`}
                      >
                        {detailRecord.status}
                      </span>
                    </p>
                  </div>
                </div>
              );
            })()}
            <div className="mt-4 flex justify-end border-t border-[#F1F1F1] pt-3">
              {apiMode && detailRecord.apiStatus === 'Pending Approval' && <button
                type="button"
                onClick={() => {
                  void apiRequest(`/attendance/${encodeURIComponent(detailRecord.id)}/decision`, { method: 'PATCH', body: { decision: 'approve' } })
                    .then(loadApiAttendance).then(() => { notify('Attendance approved.'); setDetailRecord(null); })
                    .catch((cause) => notify(cause instanceof Error ? cause.message : 'Attendance approval failed', 'error'));
                }}
                className="mr-2 rounded-md bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white"
              >Approve Attendance</button>}
              {apiMode && detailRecord.apiStatus === 'Pending Approval' && <button
                type="button"
                onClick={() => {
                  void apiRequest(`/attendance/${encodeURIComponent(detailRecord.id)}/decision`, { method: 'PATCH', body: { decision: 'reject' } })
                    .then(loadApiAttendance).then(() => { notify('Attendance rejected.'); setDetailRecord(null); })
                    .catch((cause) => notify(cause instanceof Error ? cause.message : 'Attendance rejection failed', 'error'));
                }}
                className="mr-2 rounded-md bg-red-700 px-4 py-1.5 text-xs font-semibold text-white"
              >Reject Attendance</button>}
              <button
                type="button"
                onClick={() => setDetailRecord(null)}
                className="rounded-md bg-[#003985] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submit Correction Request Modal */}
      {corFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleSubmitCorrection}
            className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
              <h3 className="text-lg font-bold text-[#003985]">Submit Attendance Correction</h3>
              <button
                aria-label="Close"
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                type="button"
                onClick={() => {
                  if (corFormDirty) setCorDiscardConfirm(true);
                  else setCorFormOpen(false);
                }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">Correction Details</div>
            <div className="max-h-[75vh] space-y-4 overflow-y-auto px-6 py-5 text-xs">
              {cfError && (
                <div className="rounded bg-red-50 px-3 py-2 text-red-600">{cfError}</div>
              )}
              <div className="grid grid-cols-3 gap-3 rounded-lg bg-[#F8FAFC] p-3">
                <div>
                  <span className="text-[11px] text-[#5C5C5C]">Employee</span>
                  <p className="font-semibold text-[#003985]">
                    {apiMode ? (userName || 'Signed-in user') : LOGGED_IN_USER.employeeName}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-[#5C5C5C]">ID</span>
                  <p className="font-mono font-semibold text-[#003985]">
                    {apiMode ? (employeeId || 'No linked HR employee') : LOGGED_IN_USER.employeeId}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-[#5C5C5C]">Department</span>
                  <p className="font-semibold text-[#003985]">
                    {apiMode ? '' : LOGGED_IN_USER.department}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Attendance Date *
                  </label>
                  <input
                    type="date"
                    value={cfDate}
                    onChange={(e) => {
                      setCfDate(e.target.value);
                      setCorFormDirty(true);
                    }}
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 outline-none focus:border-[#003985] text-[#003985]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Correction Type *
                  </label>
                  <select
                    value={cfType}
                    onChange={(e) => {
                      setCfType(e.target.value as CorrectionType);
                      setCorFormDirty(true);
                    }}
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 outline-none focus:border-[#003985] text-[#003985]"
                  >
                    <option value="Missing Check-in">Missing Check-in</option>
                    <option value="Missing Check-out">Missing Check-out</option>
                    <option value="Incorrect Check-in Time">
                      Incorrect Check-in Time
                    </option>
                    <option value="Incorrect Check-out Time">
                      Incorrect Check-out Time
                    </option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Corrected Check-in (Existing:{' '}
                    {formatTime12(existingRecordForCfDate?.checkIn ?? null)})
                  </label>
                  <input
                    type="time"
                    value={cfCheckIn}
                    onChange={(e) => {
                      setCfCheckIn(e.target.value);
                      setCorFormDirty(true);
                    }}
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 outline-none focus:border-[#003985] text-[#003985]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Corrected Check-out (Existing:{' '}
                    {formatTime12(existingRecordForCfDate?.checkOut ?? null)})
                  </label>
                  <input
                    type="time"
                    value={cfCheckOut}
                    onChange={(e) => {
                      setCfCheckOut(e.target.value);
                      setCorFormDirty(true);
                    }}
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 outline-none focus:border-[#003985] text-[#003985]"
                  />
                </div>
              </div>

              <div className={apiMode ? 'hidden' : ''}>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Reason for Correction *
                </label>
                <textarea
                  rows={3}
                  value={cfReason}
                  onChange={(e) => {
                    setCfReason(e.target.value);
                    setCorFormDirty(true);
                    setCfError('');
                  }}
                  placeholder="Explain the reason for this attendance correction..."
                  className="w-full rounded-lg border border-[#DDDBDA] p-2.5"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Supporting Document (Optional)
                </label>
                <input
                  ref={corFileRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setCfDocName(f.name);
                      setCorFormDirty(true);
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => corFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDDBDA] px-3 py-1.5 font-semibold text-[#003985] hover:bg-[#F3F3F3] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  <CloudUpload className="h-3.5 w-3.5" />
                  {cfDocName || 'Upload Supporting File'}
                </button>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4">
              <button
                type="button"
                onClick={() => {
                  if (corFormDirty) setCorDiscardConfirm(true);
                  else setCorFormOpen(false);
                }}
                className="rounded-lg border border-[#DDDBDA] bg-white px-4 py-2 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#ED691D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Submit Request
              </button>
            </div>
          </form>
        </div>
      )}

      {corDiscardConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-[#003985]">Discard Changes?</h3>
            <p className="mt-1 text-xs text-[#5C5C5C]">
              Discard unsaved attendance correction details?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCorDiscardConfirm(false)}
                className="rounded-md border border-[#D4D4D4] px-3 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => {
                  setCorDiscardConfirm(false);
                  setCorFormOpen(false);
                  setCorFormDirty(false);
                }}
                className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Correction Request Modal */}
      {viewingCorrection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F1F1F1] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#003985]">
                  Correction Request {viewingCorrection.requestId}
                </h3>
                <p className="text-[11px] text-[#5C5C5C]">
                  {viewingCorrection.employeeName} ({viewingCorrection.employeeId})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingCorrection(null)}
                className="text-slate-400 hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[11px] text-[#5C5C5C]">Attendance Date</span>
                <p className="font-semibold text-[#003985]">
                  {formatDateNice(viewingCorrection.attendanceDate)}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-[#5C5C5C]">Type</span>
                <p className="font-semibold text-[#003985]">
                  {viewingCorrection.correctionType}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-[#5C5C5C]">Existing Check-in</span>
                <p className="font-semibold text-[#003985]">
                  {formatTime12(viewingCorrection.existingCheckIn)}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-[#5C5C5C]">Corrected Check-in</span>
                <p className="font-semibold text-[#085041]">
                  {formatTime12(viewingCorrection.correctedCheckIn)}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-[#5C5C5C]">Existing Check-out</span>
                <p className="font-semibold text-[#003985]">
                  {formatTime12(viewingCorrection.existingCheckOut)}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-[#5C5C5C]">Corrected Check-out</span>
                <p className="font-semibold text-[#085041]">
                  {formatTime12(viewingCorrection.correctedCheckOut)}
                </p>
              </div>
              <div className="col-span-2">
                <span className="text-[11px] text-[#5C5C5C]">Reason</span>
                <p className="mt-0.5 text-[#444444]">{viewingCorrection.reason}</p>
              </div>
              {viewingCorrection.reviewedBy && (
                <div className="col-span-2 rounded-lg bg-[#F8FAFC] p-2.5">
                  <p className="font-semibold text-[#003985]">
                    Reviewed by {viewingCorrection.reviewedBy} on{' '}
                    {formatDateNice(viewingCorrection.reviewDate ?? '')}
                  </p>
                  {viewingCorrection.reviewerComments && (
                    <p className="mt-1 text-[#5C5C5C]">
                      {viewingCorrection.reviewerComments}
                    </p>
                  )}
                </div>
              )}
            </div>
            <div className="mt-4 flex justify-end border-t border-[#F1F1F1] pt-3">
              <button
                type="button"
                onClick={() => setViewingCorrection(null)}
                className="rounded-md bg-[#003985] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Approve / Reject Dialog */}
      {reviewAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-[#003985]">
              {reviewAction.action} Correction {reviewAction.req.requestId}?
            </h3>
            <p className="mt-1 text-xs text-[#5C5C5C]">
              {reviewAction.req.employeeName} &bull;{' '}
              {formatDateNice(reviewAction.req.attendanceDate)} (
              {formatTime12(reviewAction.req.correctedCheckIn)} –{' '}
              {formatTime12(reviewAction.req.correctedCheckOut)})
            </p>
            <div className="mt-3">
              <label className="mb-1 block text-xs font-semibold text-[#003985]">
                Reviewer Comments{' '}
                {reviewAction.action === 'Reject' ? '(Required)' : '(Optional)'}
              </label>
              <textarea
                rows={3}
                value={reviewComments}
                onChange={(e) => {
                  setReviewComments(e.target.value);
                  setReviewError('');
                }}
                placeholder="Enter comments..."
                className="w-full rounded-md border border-[#D4D4D4] p-2.5 text-xs"
              />
              {reviewError && (
                <p className="mt-1 text-[11px] text-red-600">{reviewError}</p>
              )}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewAction(null)}
                className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReview}
                className={`rounded-md px-4 py-1.5 text-xs font-semibold text-white ${reviewAction.action === 'Approve'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-red-600 hover:bg-red-700'
                  } transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100`}
              >
                Confirm {reviewAction.action}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[70] flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold text-white shadow-lg ${toast.tone === 'error' ? 'bg-red-600' : 'bg-[#003985]'
            }`}
        >
          <CheckCircle2 className="h-4 w-4 text-[#ED691D]" />
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default Attendance;
