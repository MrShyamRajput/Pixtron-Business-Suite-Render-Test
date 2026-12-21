import {
  useMemo,
  useRef,
  useState,
  type FormEvent,
  useEffect,
  type ReactNode,
} from 'react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import { apiRequest } from '../../../api/http';
import { listHrEmployees, type HrEmployee } from '../../../api/hrDirectory';
import {
  Columns3,
  ArrowUpDown,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudUpload,
  Download,
  Eye,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
  PencilLine,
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

type LeaveTab = 'Leave Overview' | 'Leave Balance' | 'Leave History' | 'Holiday Calendar';
type LeaveView = 'tabs' | 'apply';
type LeaveType = 'Casual Leave' | 'Sick Leave' | 'Earned / Privilege Leave' | 'Unpaid Leave';
type LeaveStatus = 'Draft' | 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';
type RoleView = 'HR' | 'Manager' | 'Employee';
type HolidayCategory = 'Public Holiday' | 'Regional Holiday' | 'Company Holiday' | 'Department Holiday' | 'Other';

interface EmployeeRef {
  employeeId: string;
  employeeName: string;
  department: string;
  designation: string;
  reportingManager: string;
}

interface LeaveRequest {
  id: string;
  requestId: string;
  employeeId: string;
  employeeName: string;
  department: string;
  designation: string;
  reportingManager: string;
  leaveType: LeaveType;
  fromDate: string;
  toDate: string;
  isHalfDay: boolean;
  halfDaySession?: 'First Half' | 'Second Half';
  totalDays: number;
  reason: string;
  attachmentName?: string;
  requestDate: string;
  status: LeaveStatus;
  reviewedBy?: string;
  reviewDate?: string;
  reviewerComments?: string;
}

interface LeaveAllocation {
  employeeId: string;
  year: number;
  casual: number;
  sick: number;
  earned: number;
}

interface HolidayItem {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  category: HolidayCategory;
  description: string;
  location: string;
  departmentId?: string | null;
  status: 'Active' | 'Inactive';
}

const LEAVE_TYPES: LeaveType[] = [
  'Casual Leave',
  'Sick Leave',
  'Earned / Privilege Leave',
  'Unpaid Leave',
];

const DEPARTMENTS = ['All', 'IT', 'HR', 'Sales', 'Engineering', 'Projects', 'Finance'];

const STATUS_BADGE: Record<LeaveStatus, string> = {
  Draft: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
  Pending: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  Approved: 'bg-[#E1F5EE] text-[#085041] ring-1 ring-[#A7F3D0]',
  Rejected: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  Cancelled: 'bg-[#F3F4F6] text-[#374151] ring-1 ring-[#D1D5DB]',
};

const EMPLOYEES_LIST: EmployeeRef[] = [
  {
    employeeId: 'PX-1001',
    employeeName: 'Sujal Naik',
    department: 'Projects',
    designation: 'Project Manager',
    reportingManager: 'Vikram Deshmukh',
  },
  {
    employeeId: 'PX-1002',
    employeeName: 'Aarav Sharma',
    department: 'IT',
    designation: 'Software Developer',
    reportingManager: 'Sujal Naik',
  },
  {
    employeeId: 'PX-1003',
    employeeName: 'Priya Patel',
    department: 'HR',
    designation: 'HR Executive',
    reportingManager: 'Vikram Deshmukh',
  },
  {
    employeeId: 'PX-1004',
    employeeName: 'Rohan Verma',
    department: 'Sales',
    designation: 'Sales Executive',
    reportingManager: 'Sujal Naik',
  },
  {
    employeeId: 'PX-1005',
    employeeName: 'Sneha Iyer',
    department: 'Engineering',
    designation: 'Engineer',
    reportingManager: 'Sujal Naik',
  },
  {
    employeeId: 'PX-1006',
    employeeName: 'Vikram Desai',
    department: 'Finance',
    designation: 'Finance Analyst',
    reportingManager: 'Vikram Deshmukh',
  },
];

const LOGGED_IN_USER = EMPLOYEES_LIST[0]; // Sujal Naik

const todayISO = () => new Date().toISOString().slice(0, 10);
const addDaysISO = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};
const TODAY = todayISO();

const INITIAL_HOLIDAYS: HolidayItem[] = [
  {
    id: 'hol-1',
    name: 'Republic Day',
    date: '2026-01-26',
    category: 'Public Holiday',
    description: 'National holiday celebrating the Constitution of India.',
    location: 'All Locations',
    status: 'Active',
  },
  {
    id: 'hol-2',
    name: 'Independence Day',
    date: '2026-08-15',
    category: 'Public Holiday',
    description: 'National Independence Day.',
    location: 'All Locations',
    status: 'Active',
  },
  {
    id: 'hol-3',
    name: 'Gandhi Jayanti',
    date: '2026-10-02',
    category: 'Public Holiday',
    description: 'Birth anniversary of Mahatma Gandhi.',
    location: 'All Locations',
    status: 'Active',
  },
  {
    id: 'hol-4',
    name: 'Christmas Day',
    date: '2026-12-25',
    category: 'Company Holiday',
    description: 'Annual Christmas company holiday.',
    location: 'All Locations',
    status: 'Active',
  },
];

const INITIAL_ALLOCATIONS: LeaveAllocation[] = EMPLOYEES_LIST.map((e) => ({
  employeeId: e.employeeId,
  year: 2026,
  casual: 12,
  sick: 8,
  earned: 15,
}));

const INITIAL_REQUESTS: LeaveRequest[] = [
  {
    id: 'lv-1',
    requestId: 'LR-2026-001',
    employeeId: 'PX-1004',
    employeeName: 'Rohan Verma',
    department: 'Sales',
    designation: 'Sales Executive',
    reportingManager: 'Sujal Naik',
    leaveType: 'Casual Leave',
    fromDate: TODAY,
    toDate: TODAY,
    isHalfDay: false,
    totalDays: 1,
    reason: 'Personal family function in Pune.',
    requestDate: addDaysISO(-3),
    status: 'Approved',
    reviewedBy: 'Sujal Naik',
    reviewDate: addDaysISO(-2),
    reviewerComments: 'Approved. Handover completed.',
  },
  {
    id: 'lv-2',
    requestId: 'LR-2026-002',
    employeeId: 'PX-1002',
    employeeName: 'Aarav Sharma',
    department: 'IT',
    designation: 'Software Developer',
    reportingManager: 'Sujal Naik',
    leaveType: 'Sick Leave',
    fromDate: addDaysISO(2),
    toDate: addDaysISO(3),
    isHalfDay: false,
    totalDays: 2,
    reason: 'Dental surgery & recovery.',
    requestDate: TODAY,
    status: 'Pending',
  },
  {
    id: 'lv-3',
    requestId: 'LR-2026-003',
    employeeId: 'PX-1005',
    employeeName: 'Sneha Iyer',
    department: 'Engineering',
    designation: 'Engineer',
    reportingManager: 'Sujal Naik',
    leaveType: 'Earned / Privilege Leave',
    fromDate: addDaysISO(7),
    toDate: addDaysISO(9),
    isHalfDay: false,
    totalDays: 3,
    reason: 'Planned annual family vacation.',
    requestDate: addDaysISO(-1),
    status: 'Pending',
  },
  {
    id: 'lv-4',
    requestId: 'LR-2026-004',
    employeeId: 'PX-1001',
    employeeName: 'Sujal Naik',
    department: 'Projects',
    designation: 'Project Manager',
    reportingManager: 'Vikram Deshmukh',
    leaveType: 'Casual Leave',
    fromDate: addDaysISO(-10),
    toDate: addDaysISO(-9),
    isHalfDay: false,
    totalDays: 2,
    reason: 'Personal travel.',
    requestDate: addDaysISO(-14),
    status: 'Approved',
    reviewedBy: 'Vikram Deshmukh',
    reviewDate: addDaysISO(-12),
  },
];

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

function calculateWorkingLeaveDays(
  fromIso: string,
  toIso: string,
  isHalfDay: boolean,
  holidays: HolidayItem[],
): number {
  if (!fromIso || !toIso || toIso < fromIso) return 0;
  if (isHalfDay) return 0.5;
  const holidaySet = new Set(
    holidays.filter((h) => h.status === 'Active').map((h) => h.date),
  );
  let count = 0;
  const cur = new Date(`${fromIso}T00:00:00`);
  const end = new Date(`${toIso}T00:00:00`);
  while (cur <= end) {
    const day = cur.getDay();
    const iso = cur.toISOString().slice(0, 10);
    if (day !== 0 && day !== 6 && !holidaySet.has(iso)) {
      count += 1;
    }
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

export function Leave({ apiMode = false, employeeId = null }: { apiMode?: boolean; employeeId?: string | null }) {
  const [activeTab, setActiveTab] = useState<LeaveTab>('Leave Overview');
  const [view, setView] = useState<LeaveView>('tabs');
  // API mode must never start in the demo HR on-behalf view.
  const [roleView, setRoleView] = useState<RoleView>(apiMode ? 'Employee' : 'HR');

  const [requests, setRequests] = useState<LeaveRequest[]>(apiMode ? [] : INITIAL_REQUESTS);
  const [allocations, setAllocations] = useState<LeaveAllocation[]>(apiMode ? [] : INITIAL_ALLOCATIONS);
  const [holidays, setHolidays] = useState<HolidayItem[]>(apiMode ? [] : INITIAL_HOLIDAYS);
  const [apiEmployees, setApiEmployees] = useState<HrEmployee[]>([]);
  const [apiCanApplyOnBehalf, setApiCanApplyOnBehalf] = useState(false);
  const [apiBalanceEmployee, setApiBalanceEmployee] = useState(employeeId ?? '');
  const [apiBalanceType, setApiBalanceType] = useState<LeaveType>('Casual Leave');
  const [apiBalanceResult, setApiBalanceResult] = useState<{ employeeId: string; leaveType: string; usedDays: number | string } | null>(null);
  const [apiBalanceError, setApiBalanceError] = useState('');
  const [apiBalanceLoading, setApiBalanceLoading] = useState(false);

  const loadApiLeaves = async () => {
    if (!apiMode) return;
    const [page, employees, holidayRows, permissions] = await Promise.all([
      apiRequest<{ items: Array<Record<string, unknown>> }>('/leaves?page=1&limit=100'),
      listHrEmployees().catch(() => []),
      apiRequest<Array<Record<string, unknown>>>('/holiday-calendar').catch(() => []),
      apiRequest<Array<{ module?: string; feature?: string; action?: string; scope?: string }>>('/settings/me/permissions').catch(() => []),
    ]);
    const activeEmployees = employees.filter((row) => row.employmentStatus === 'Active' && !row.archived);
    setApiEmployees(activeEmployees);
    const canApplyOnBehalf = permissions.some((grant) =>
      grant.module === 'hr' && grant.feature === 'leave' && grant.action === 'create' && grant.scope !== 'own',
    );
    setApiCanApplyOnBehalf(canApplyOnBehalf);
    setRoleView(canApplyOnBehalf ? 'HR' : 'Employee');

    if (!apiBalanceEmployee) setApiBalanceEmployee(employeeId ?? activeEmployees[0]?.id ?? '');
    const names = new Map(employees.map((row) => [row.id, `${row.firstName} ${row.lastName}`]));
    setRequests(page.items.map((row): LeaveRequest => ({
      id: String(row.id ?? ''), requestId: String(row.id ?? ''), employeeId: String(row.employeeId ?? ''),
      employeeName: names.get(String(row.employeeId ?? '')) ?? String(row.employeeId ?? ''),
      department: '', designation: '', reportingManager: '', leaveType: String(row.leaveType ?? 'Other') as LeaveType,
      fromDate: String(row.startDate ?? ''), toDate: String(row.endDate ?? ''), isHalfDay: false, totalDays: (Date.parse(String(row.endDate)) - Date.parse(String(row.startDate))) / 86400000 + 1,
      reason: String(row.reason ?? ''), requestDate: String(row.createdAt ?? '').slice(0, 10),
      status: String(row.status ?? 'Pending') as LeaveStatus,
      reviewedBy: typeof row.decisionBy === 'string' ? row.decisionBy : undefined,
      reviewerComments: typeof row.decisionReason === 'string' ? row.decisionReason : undefined,
    })));
    setHolidays(holidayRows.map((row): HolidayItem => ({
      id: String(row.id ?? ''), name: String(row.name ?? ''), date: String(row.holidayDate ?? ''),
      category: row.departmentId ? 'Department Holiday' : 'Company Holiday',
      description: typeof row.description === 'string' ? row.description : '',
      location: typeof row.departmentId === 'string' ? row.departmentId : 'Company',
      departmentId: typeof row.departmentId === 'string' ? row.departmentId : null,
      status: 'Active',
    })));
  };

  useEffect(() => {
    if (!apiMode) return;
    void loadApiLeaves().catch((cause) => notify(cause instanceof Error ? cause.message : 'Unable to load leave records'));
  }, [apiMode, employeeId]);
  const employeeOptions: EmployeeRef[] = apiMode
    ? [
      ...apiEmployees.map((row) => ({ employeeId: row.id, employeeName: `${row.firstName} ${row.lastName}`, department: '', designation: row.designation ?? '', reportingManager: '' })),
      ...(employeeId && !apiEmployees.some((row) => row.id === employeeId) ? [{ employeeId, employeeName: 'Your employee record', department: '', designation: '', reportingManager: '' }] : []),
    ]
    : EMPLOYEES_LIST;

  // Overview & History filters
  const [ovSearch, setOvSearch] = useState('');
  const [ovDept, setOvDept] = useState('All');
  const [ovType, setOvType] = useState<'All' | LeaveType>('All');
  const [ovStatus, setOvStatus] = useState<'All' | LeaveStatus>('All');
  const [ovSortField, setOvSortField] = useState<'employeeName' | 'fromDate' | 'totalDays' | 'status'>('fromDate');
  const [ovSortAsc, setOvSortAsc] = useState(false);
  const [ovPage, setOvPage] = useState(1);
  const [ovRowsPerPage, setOvRowsPerPage] = useState(10);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);

  // Apply Leave Form states
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [fEmpId, setFEmpId] = useState(employeeId ?? (apiMode ? '' : LOGGED_IN_USER.employeeId));
  const [fLeaveType, setFLeaveType] = useState<LeaveType>('Casual Leave');
  const [fFromDate, setFFromDate] = useState(TODAY);
  const [fToDate, setFToDate] = useState(TODAY);
  const [fIsHalfDay, setFIsHalfDay] = useState(false);
  const [fHalfSession, setFHalfSession] = useState<'First Half' | 'Second Half'>('First Half');
  const [fReason, setFReason] = useState('');
  const [fAttachment, setFAttachment] = useState('');
  const [fDirty, setFDirty] = useState(false);
  const [fError, setFError] = useState('');
  const [discardConfirm, setDiscardConfirm] = useState(false);
  const applyFileRef = useRef<HTMLInputElement>(null);

  // Leave Balance tab states
  const [balSearch, setBalSearch] = useState('');
  const [balDept, setBalDept] = useState('All');
  const [balYear, setBalYear] = useState(2026);
  const [selectedBalanceEmp, setSelectedBalanceEmp] = useState<EmployeeRef | null>(null);
  const [entitlementModalEmp, setEntitlementModalEmp] = useState<EmployeeRef | null>(null);
  const [entCasual, setEntCasual] = useState(12);
  const [entSick, setEntSick] = useState(8);
  const [entEarned, setEntEarned] = useState(15);

  // Holiday Calendar states
  const [calYear, setCalYear] = useState(2026);
  const [calMonth, setCalMonth] = useState(new Date().getMonth());
  const [calViewMode, setCalViewMode] = useState<'Monthly' | 'Yearly'>('Monthly');
  const [selectedHoliday, setSelectedHoliday] = useState<HolidayItem | null>(null);
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [editingHolidayId, setEditingHolidayId] = useState<string | null>(null);
  const [hName, setHName] = useState('');
  const [hDate, setHDate] = useState(TODAY);
  const [hCat, setHCat] = useState<HolidayCategory>('Public Holiday');
  const [hDesc, setHDesc] = useState('');
  const [hLoc, setHLoc] = useState('All Locations');
  const [deleteHolidayConfirm, setDeleteHolidayConfirm] = useState<HolidayItem | null>(null);

  // Details & Review Modals
  const [viewingRequest, setViewingRequest] = useState<LeaveRequest | null>(null);
  const [reviewAction, setReviewAction] = useState<{
    req: LeaveRequest;
    action: 'Approve' | 'Reject';
  } | null>(null);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');

  // Toast
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const notify = (text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 2600);
  };

  // Role-scoped requests
  const scopedRequests = useMemo(() => {
    if (roleView === 'Employee') {
      return requests.filter((r) => r.employeeId === LOGGED_IN_USER.employeeId);
    }
    if (roleView === 'Manager') {
      return requests.filter(
        (r) =>
          r.reportingManager === LOGGED_IN_USER.employeeName ||
          r.employeeId === LOGGED_IN_USER.employeeId,
      );
    }
    return requests;
  }, [requests, roleView]);

  // Summary counts
  const summary = useMemo(() => {
    const onLeaveToday = requests.filter(
      (r) => r.status === 'Approved' && r.fromDate <= TODAY && r.toDate >= TODAY,
    ).length;
    const pending = scopedRequests.filter((r) => r.status === 'Pending').length;
    const currentMonth = TODAY.slice(0, 7);
    const approvedThisMonth = scopedRequests.filter(
      (r) => r.status === 'Approved' && r.fromDate.startsWith(currentMonth),
    ).length;
    return {
      totalEmployees: employeeOptions.length,
      onLeaveToday,
      pending,
      approvedThisMonth,
    };
  }, [requests, scopedRequests]);

  // Filtered requests
  const filteredRequests = useMemo(() => {
    const q = ovSearch.trim().toLowerCase();
    return scopedRequests
      .filter((r) => {
        if (ovDept !== 'All' && r.department !== ovDept) return false;
        if (ovType !== 'All' && r.leaveType !== ovType) return false;
        if (ovStatus !== 'All' && r.status !== ovStatus) return false;
        if (
          q &&
          !r.employeeName.toLowerCase().includes(q) &&
          !r.employeeId.toLowerCase().includes(q) &&
          !r.leaveType.toLowerCase().includes(q) &&
          !r.requestId.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (ovSortField === 'totalDays') cmp = a.totalDays - b.totalDays;
        else cmp = a[ovSortField].localeCompare(b[ovSortField]);
        return ovSortAsc ? cmp : -cmp;
      });
  }, [scopedRequests, ovDept, ovType, ovStatus, ovSearch, ovSortField, ovSortAsc]);

  const ovTotalPages = Math.max(1, Math.ceil(filteredRequests.length / ovRowsPerPage));
  const ovSafePage = Math.min(ovPage, ovTotalPages);
  const paginatedRequests = filteredRequests.slice(
    (ovSafePage - 1) * ovRowsPerPage,
    ovSafePage * ovRowsPerPage,
  );

  const balFiltered = useMemo(
    () =>
      employeeOptions.filter((emp) => {
        if (roleView === 'Employee' && emp.employeeId !== LOGGED_IN_USER.employeeId) return false;
        if (balDept !== 'All' && emp.department !== balDept) return false;
        const q = balSearch.trim().toLowerCase();
        if (q && !emp.employeeName.toLowerCase().includes(q) && !emp.employeeId.toLowerCase().includes(q)) return false;
        return true;
      }),
    [roleView, balDept, balSearch],
  );
  const balSorted = useListSort(balFiltered, [
    { id: 'employeeId', label: 'Employee ID', get: (e) => e.employeeId },
    { id: 'employeeName', label: 'Employee Name', get: (e) => e.employeeName },
    { id: 'department', label: 'Department', get: (e) => e.department },
  ]);

  // Leave Balance helper for an employee & leave type
  const getBalanceFor = (empId: string, type: LeaveType) => {
    const alloc = allocations.find((a) => a.employeeId === empId && a.year === balYear) ?? {
      casual: 12,
      sick: 8,
      earned: 15,
    };
    const empReqs = requests.filter(
      (r) => r.employeeId === empId && r.leaveType === type,
    );
    const used = empReqs
      .filter((r) => r.status === 'Approved')
      .reduce((s, r) => s + r.totalDays, 0);
    const pending = empReqs
      .filter((r) => r.status === 'Pending')
      .reduce((s, r) => s + r.totalDays, 0);

    if (type === 'Unpaid Leave') {
      return { allocated: 0, used, pending, remaining: 0 };
    }
    const allocated =
      type === 'Casual Leave'
        ? alloc.casual
        : type === 'Sick Leave'
          ? alloc.sick
          : alloc.earned;
    return {
      allocated,
      used,
      pending,
      remaining: Math.max(0, allocated - used),
    };
  };

  // Apply for Leave handlers
  const openApplyForm = (draft?: LeaveRequest) => {
    if (draft) {
      setEditingDraftId(draft.id);
      setFEmpId(draft.employeeId);
      setFLeaveType(draft.leaveType);
      setFFromDate(draft.fromDate);
      setFToDate(draft.toDate);
      setFIsHalfDay(draft.isHalfDay);
      setFHalfSession(draft.halfDaySession ?? 'First Half');
      setFReason(draft.reason);
      setFAttachment(draft.attachmentName ?? '');
    } else {
      setEditingDraftId(null);
      setFEmpId(apiMode ? (employeeId ?? '') : LOGGED_IN_USER.employeeId);
      setFLeaveType('Casual Leave');
      setFFromDate(TODAY);
      setFToDate(TODAY);
      setFIsHalfDay(false);
      setFHalfSession('First Half');
      setFReason('');
      setFAttachment('');
    }
    setFError('');
    setFDirty(false);
    setView('apply');
  };

  const calculatedDays = useMemo(
    () => calculateWorkingLeaveDays(fFromDate, fToDate, fIsHalfDay, holidays),
    [fFromDate, fToDate, fIsHalfDay, holidays],
  );

  const selectedFormEmp = employeeOptions.find((e) => e.employeeId === fEmpId) ?? (apiMode
    ? { employeeId: employeeId ?? '', employeeName: employeeId ? 'Current employee' : 'No linked HR employee', department: '', designation: '', reportingManager: '' }
    : LOGGED_IN_USER);
  const formBalance = getBalanceFor(selectedFormEmp.employeeId, fLeaveType);
  const exceedsBalance =
    fLeaveType !== 'Unpaid Leave' && calculatedDays > formBalance.remaining;

  const submitLeaveApplication = (asDraft: boolean) => {
    if (!fFromDate || !fToDate || fToDate < fFromDate) {
      setFError('To Date cannot be earlier than From Date.');
      return;
    }
    if (!asDraft && !fReason.trim()) {
      setFError('Reason for Leave is required.');
      return;
    }
    if (!apiMode && !asDraft && calculatedDays <= 0) {
      setFError('Selected range contains 0 eligible working days.');
      return;
    }
    if (apiMode) {
      const targetEmployee = apiCanApplyOnBehalf ? fEmpId : employeeId;
      if (apiCanApplyOnBehalf && targetEmployee && !apiEmployees.some((row) => row.id === targetEmployee)) {
        setFError("Select an active HR employee.");
        return;
      }
      if (!targetEmployee) { setFError('Select an active HR employee.'); return; }
      if (asDraft) { setFError('Draft saving is unavailable for live leave requests.'); return; }
      void apiRequest('/leaves', { method: 'POST', body: { employeeId: targetEmployee, leaveType: fLeaveType, startDate: fFromDate, endDate: fToDate, reason: fReason.trim() } })
        .then(loadApiLeaves).then(() => { notify('Leave request submitted.'); setFDirty(false); setView('tabs'); })
        .catch((cause) => setFError(cause instanceof Error ? cause.message : 'Leave request failed'));
      return;
    }
    const overlap = !apiMode && requests.some(
      (r) =>
        r.id !== editingDraftId &&
        r.employeeId === selectedFormEmp.employeeId &&
        (r.status === 'Pending' || r.status === 'Approved') &&
        !(fToDate < r.fromDate || fFromDate > r.toDate),
    );
    if (!asDraft && overlap) {
      setFError('An overlapping Pending or Approved leave request already exists.');
      return;
    }

    const nextStatus: LeaveStatus = asDraft ? 'Draft' : 'Pending';
    if (editingDraftId) {
      setRequests((prev) =>
        prev.map((r) =>
          r.id === editingDraftId
            ? {
              ...r,
              employeeId: selectedFormEmp.employeeId,
              employeeName: selectedFormEmp.employeeName,
              department: selectedFormEmp.department,
              designation: selectedFormEmp.designation,
              reportingManager: selectedFormEmp.reportingManager,
              leaveType: fLeaveType,
              fromDate: fFromDate,
              toDate: fToDate,
              isHalfDay: fIsHalfDay,
              halfDaySession: fIsHalfDay ? fHalfSession : undefined,
              totalDays: calculatedDays,
              reason: fReason.trim(),
              attachmentName: fAttachment || undefined,
              status: nextStatus,
            }
            : r,
        ),
      );
      notify(asDraft ? 'Draft updated.' : 'Leave request submitted.');
    } else {
      const newReq: LeaveRequest = {
        id: `lv-${Date.now()}`,
        requestId: `LR-2026-${String(requests.length + 1).padStart(3, '0')}`,
        employeeId: selectedFormEmp.employeeId,
        employeeName: selectedFormEmp.employeeName,
        department: selectedFormEmp.department,
        designation: selectedFormEmp.designation,
        reportingManager: selectedFormEmp.reportingManager,
        leaveType: fLeaveType,
        fromDate: fFromDate,
        toDate: fToDate,
        isHalfDay: fIsHalfDay,
        halfDaySession: fIsHalfDay ? fHalfSession : undefined,
        totalDays: calculatedDays,
        reason: fReason.trim(),
        attachmentName: fAttachment || undefined,
        requestDate: TODAY,
        status: nextStatus,
      };
      setRequests((prev) => [newReq, ...prev]);
      notify(
        asDraft
          ? `Saved as Draft (${newReq.requestId}).`
          : `Leave request ${newReq.requestId} submitted (Pending).`,
      );
    }
    setFDirty(false);
    setView('tabs');
  };

  const handleConfirmReview = () => {
    if (!reviewAction) return;
    const { req, action } = reviewAction;
    if (action === 'Reject' && !reviewComment.trim()) {
      setReviewError('Rejection reason is required.');
      return;
    }
    if (apiMode) {
      const endpoint = `/leaves/${encodeURIComponent(req.id)}/${action === 'Approve' ? 'approve' : 'reject'}`;
      void apiRequest(endpoint, { method: 'PATCH', body: { reason: reviewComment.trim() || null } })
        .then(loadApiLeaves).then(() => { notify(action === 'Approve' ? 'Leave approved.' : 'Leave rejected.'); setReviewAction(null); setReviewComment(''); setReviewError(''); })
        .catch((cause) => setReviewError(cause instanceof Error ? cause.message : 'Leave decision failed'));
      return;
    }
    setRequests((prev) =>
      prev.map((r) =>
        r.id === req.id
          ? {
            ...r,
            status: action === 'Approve' ? 'Approved' : 'Rejected',
            reviewedBy: LOGGED_IN_USER.employeeName,
            reviewDate: TODAY,
            reviewerComments: reviewComment.trim() || undefined,
          }
          : r,
      ),
    );
    notify(
      action === 'Approve'
        ? `Leave ${req.requestId} approved.`
        : `Leave ${req.requestId} rejected.`,
    );
    setReviewAction(null);
    setReviewComment('');
    setReviewError('');
  };

  const exportLeaveHistoryCSV = () => {
    const headers = [
      'Request ID',
      'Employee ID',
      'Employee Name',
      'Department',
      'Leave Type',
      'From Date',
      'To Date',
      'Total Days',
      'Request Date',
      'Status',
    ];
    const rows = [
      headers.join(','),
      ...filteredRequests.map((r) =>
        [
          r.requestId,
          r.employeeId,
          `"${r.employeeName}"`,
          r.department,
          `"${r.leaveType}"`,
          r.fromDate,
          r.toDate,
          r.totalDays,
          r.requestDate,
          r.status,
        ].join(','),
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'leave_history.csv';
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${filteredRequests.length} leave record(s).`);
  };

  // =========================================================================
  // SCREEN 2: APPLY FOR LEAVE FORM
  // =========================================================================
  const renderApplyOverlay = () => {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
        <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
            <h2 className="text-lg font-bold text-[#003985]">Apply for Leave</h2>
            <button
              type="button"
              onClick={() => {
                if (fDirty) setDiscardConfirm(true);
                else setView('tabs');
              }}
              aria-label="Close modal"
              className="rounded-full p-1 text-slate-400 transition-all duration-200 hover:bg-slate-100 hover:text-[#003985] active:scale-95"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              submitLeaveApplication(false);
            }}
            className="bg-white"
          >
            {/* 2.1 Employee Information */}
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
              Employee Information
            </div>
            <div className="grid grid-cols-1 gap-4 px-6 py-5 text-xs sm:grid-cols-2 lg:grid-cols-5">
              {(apiMode ? apiCanApplyOnBehalf : roleView === 'HR') ? (
                <div className="lg:col-span-2">
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Select Employee (HR On-Behalf)
                  </label>
                  <select
                    value={fEmpId}
                    onChange={(e) => {
                      setFEmpId(e.target.value);
                      setFDirty(true);
                    }}
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-[#003985] outline-none focus:border-[#003985]"
                  >
                    <option value="">Select an active HR employee</option>
                    {employeeOptions.map((emp) => (
                      <option key={emp.employeeId} value={emp.employeeId}>
                        {emp.employeeName} ({apiMode ? apiEmployees.find((row) => row.id === emp.employeeId)?.employeeCode ?? emp.employeeId : emp.employeeId})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <span className="text-[11px] text-[#5C5C5C]">Employee Name</span>
                  <p className="mt-1 font-semibold text-[#003985]">
                    {selectedFormEmp.employeeName}
                  </p>
                </div>
              )}
              <div>
                <span className="text-[11px] text-[#5C5C5C]">Employee ID</span>
                <p className="mt-1 font-mono font-semibold text-[#003985]">
                  {selectedFormEmp.employeeId}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-[#5C5C5C]">Department</span>
                <p className="mt-1 font-semibold text-[#003985]">
                  {selectedFormEmp.department}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-[#5C5C5C]">Reporting Manager</span>
                <p className="mt-1 font-semibold text-[#003985]">
                  {selectedFormEmp.reportingManager}
                </p>
              </div>
            </div>

            {/* 2.2 Leave Information + 2.3 Balance Preview */}
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
              Leave Information &amp; Balance Preview
            </div>
            <div className="grid grid-cols-1 gap-6 px-6 py-5 text-xs lg:grid-cols-3">
              <div className="space-y-4 lg:col-span-2">
                {fError && (
                  <div className="rounded-md bg-red-50 px-3 py-2 font-medium text-red-600">
                    {fError}
                  </div>
                )}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">
                      Leave Type *
                    </label>
                    <select
                      value={fLeaveType}
                      onChange={(e) => {
                        setFLeaveType(e.target.value as LeaveType);
                        setFDirty(true);
                      }}
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-[#003985] outline-none focus:border-[#003985]"
                    >
                      {LEAVE_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">
                      Duration Option
                    </label>
                    <div className="flex h-9 items-center gap-4">
                      <label className="flex cursor-pointer items-center gap-1.5">
                        <input
                          type="radio"
                          checked={!fIsHalfDay}
                          onChange={() => {
                            setFIsHalfDay(false);
                            setFDirty(true);
                          }}
                          className="accent-[#ED691D]"
                        />
                        <span>Full Day</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-1.5">
                        <input
                          type="radio"
                          checked={fIsHalfDay}
                          onChange={() => {
                            setFIsHalfDay(true);
                            setFToDate(fFromDate);
                            setFDirty(true);
                          }}
                          className="accent-[#ED691D]"
                        />
                        <span>Half Day</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">
                      From Date *
                    </label>
                    <input
                      type="date"
                      value={fFromDate}
                      onChange={(e) => {
                        setFFromDate(e.target.value);
                        if (fIsHalfDay || fToDate < e.target.value) {
                          setFToDate(e.target.value);
                        }
                        setFDirty(true);
                        setFError('');
                      }}
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 outline-none focus:border-[#003985] text-[#003985]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">
                      To Date *
                    </label>
                    <input
                      type="date"
                      value={fToDate}
                      disabled={fIsHalfDay}
                      onChange={(e) => {
                        setFToDate(e.target.value);
                        setFDirty(true);
                        setFError('');
                      }}
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 disabled:bg-[#F3F3F3] outline-none focus:border-[#003985] text-[#003985]"
                    />
                  </div>

                  {fIsHalfDay && (
                    <div>
                      <label className="mb-1 block font-semibold text-[#003985]">
                        Half-Day Session
                      </label>
                      <select
                        value={fHalfSession}
                        onChange={(e) =>
                          setFHalfSession(e.target.value as 'First Half' | 'Second Half')
                        }
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 outline-none focus:border-[#003985] text-[#003985]"
                      >
                        <option value="First Half">First Half</option>
                        <option value="Second Half">Second Half</option>
                      </select>
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Reason for Leave *
                  </label>
                  <textarea
                    rows={3}
                    value={fReason}
                    onChange={(e) => {
                      setFReason(e.target.value);
                      setFDirty(true);
                      setFError('');
                    }}
                    placeholder="Describe why you need leave..."
                    className="w-full rounded-lg border border-[#DDDBDA] p-2.5"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Supporting Document (Optional)
                  </label>
                  <input
                    ref={applyFileRef}
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setFAttachment(f.name);
                        setFDirty(true);
                      }
                    }}
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => applyFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDDBDA] px-3 py-1.5 font-semibold text-[#003985] hover:bg-[#F3F3F3] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                    >
                      <CloudUpload className="h-3.5 w-3.5" />
                      {fAttachment || 'Upload Attachment'}
                    </button>
                    {fAttachment && (
                      <button
                        type="button"
                        onClick={() => setFAttachment('')}
                        className="text-red-600 hover:underline transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 2.3 Leave Balance Preview Card */}
              <div className={apiMode ? 'hidden' : 'rounded-xl border border-[#D4D4D4] bg-[#F8FAFC] p-4'}>
                <h3 className="mb-3 border-b border-[#E5E7EB] pb-2 text-sm font-bold text-[#003985]">
                  Leave Balance Preview
                </h3>
                {fLeaveType === 'Unpaid Leave' ? (
                  <div className="space-y-2 text-xs text-[#5C5C5C]">
                    <p>
                      <strong>Unpaid Leave</strong> does not deduct from paid leave
                      entitlements.
                    </p>
                    <p>
                      Requested Days:{' '}
                      <strong className="text-[#003985]">{calculatedDays}</strong>
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#5C5C5C]">Total Allocated</span>
                      <strong className="text-[#003985]">{formBalance.allocated}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#5C5C5C]">Already Used</span>
                      <strong className="text-[#003985]">{formBalance.used}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#5C5C5C]">Pending Days</span>
                      <strong className="text-amber-700">{formBalance.pending}</strong>
                    </div>
                    <div className="flex justify-between border-t border-[#E5E7EB] pt-2">
                      <span className="font-semibold text-[#003985]">
                        Available Balance
                      </span>
                      <strong className="text-[#085041]">{formBalance.remaining}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#5C5C5C]">Requested Days</span>
                      <strong className="text-[#ED691D]">{calculatedDays}</strong>
                    </div>
                    <div className="flex justify-between border-t border-[#E5E7EB] pt-2">
                      <span className="font-semibold text-[#003985]">
                        Remaining After Approval
                      </span>
                      <strong
                        className={
                          exceedsBalance ? 'text-red-600' : 'text-[#003985]'
                        }
                      >
                        {Math.max(0, formBalance.remaining - calculatedDays)}
                      </strong>
                    </div>
                    {exceedsBalance && (
                      <p className="rounded bg-red-50 p-2 text-[11px] font-medium text-red-600">
                        Warning: Requested days exceed available balance.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4 text-xs">
              <button
                type="button"
                onClick={() => {
                  if (fDirty) setDiscardConfirm(true);
                  else setView('tabs');
                }}
                className="rounded-lg border border-[#DDDBDA] bg-white px-4 py-2 font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Cancel
              </button>
              {!apiMode && <button
                type="button"
                onClick={() => submitLeaveApplication(true)}
                className="rounded-md border border-[#003985] bg-white px-4 py-2 font-semibold text-[#003985] hover:bg-[#E6F1FB] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Save as Draft
              </button>}
              <button
                type="submit"
                className="rounded-lg bg-[#ED691D] px-5 py-2 font-semibold text-white shadow-sm hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Submit Request
              </button>
            </div>
          </form>
        </div>

        {discardConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
              <h3 className="text-sm font-bold text-[#003985]">Discard Changes?</h3>
              <p className="mt-1 text-xs text-[#5C5C5C]">
                Discard unsaved leave application details?
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDiscardConfirm(false)}
                  className="rounded-md border border-[#D4D4D4] px-3 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Stay
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDiscardConfirm(false);
                    setFDirty(false);
                    setView('tabs');
                  }}
                  className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Discard
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // =========================================================================
  // MAIN TABS VIEW
  // =========================================================================
  const TABS: LeaveTab[] = [
    'Leave Overview',
    'Leave History',
    'Leave Balance',
    'Holiday Calendar',
  ];

  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  const firstDayOfMonth = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Leave Management</h1>
            <p className="text-xs text-[#5C5C5C]">{formatDateNice(TODAY)}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!apiMode && <div className="flex items-center gap-1 rounded-lg border border-[#D4D4D4] bg-white p-1 text-xs">
            {(['HR', 'Manager', 'Employee'] as RoleView[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleView(r)}
                className={`rounded-md px-2.5 py-1 font-semibold transition ${roleView === r
                  ? 'bg-[#003985] text-white'
                  : 'text-[#003985] hover:bg-[#F4F6F9]'
                  } transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100`}
              >
                {r}
              </button>
            ))}
          </div>}

          <button
            type="button"
            onClick={() => openApplyForm()}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
          >
            <Plus className="h-3.5 w-3.5" />
            Apply for Leave
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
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
              <span
                className={`absolute bottom-0 left-0 h-[3px] w-full bg-[#ED691D] transition-transform duration-300 ${active ? 'scale-x-100' : 'scale-x-0'
                  }`}
              />
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* TAB 1 & TAB 3: LEAVE OVERVIEW / LEAVE HISTORY                     */}
      {/* ================================================================= */}
      {(activeTab === 'Leave Overview' || activeTab === 'Leave History') && (
        <div className="space-y-4">
          {activeTab === 'Leave Overview' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: 'Total Employees', value: summary.totalEmployees, bg: '#E6F1FB', fg: '#0C447C', Icon: Users },
                { label: 'On Leave Today', value: summary.onLeaveToday, bg: '#FDEBDD', fg: '#9A3F10', Icon: Calendar },
                { label: 'Pending Requests', value: summary.pending, bg: '#FEF3C7', fg: '#92400E', Icon: Clock },
                { label: 'Approved This Month', value: summary.approvedThisMonth, bg: '#E1F5EE', fg: '#085041', Icon: UserCheck },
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
          )}

          {/* Toolbar & Filters */}
          <div className={`${TB_BAR} text-xs`}>
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <div className={TB_SEARCH_WRAP}>
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={ovSearch}
                  onChange={(e) => {
                    setOvSearch(e.target.value);
                    setOvPage(1);
                  }}
                  placeholder="Search employee, ID, leave type..."
                  className={TB_SEARCH_INPUT}
                />
              </div>






            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeTab === 'Leave History' && (
                <button
                  type="button"
                  onClick={exportLeaveHistoryCSV}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985] hover:bg-[#F3F3F3] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              )}
              <ToolbarActions
                table="Leave-0"
                onRefresh={() => {
                  setOvSearch('');
                  setOvDept('All');
                  setOvType('All');
                  setOvStatus('All');
                  setOvPage(1);
                }}
                sort={{
                  options: [
                    { id: 'employeeName', label: 'Employee Name' },
                    { id: 'fromDate', label: 'From Date' },
                    { id: 'totalDays', label: 'Total Days' },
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
                filters={<>{roleView !== 'Employee' && (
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
                    value={ovType}
                    onChange={(e) => {
                      setOvType(e.target.value as 'All' | LeaveType);
                      setOvPage(1);
                    }}
                    className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985]"
                  >
                    <option value="All">All Leave Types</option>
                    {LEAVE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <select
                    value={ovStatus}
                    onChange={(e) => {
                      setOvStatus(e.target.value as 'All' | LeaveStatus);
                      setOvPage(1);
                    }}
                    className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985]"
                  >
                    <option value="All">All Status</option>
                    {(['Draft', 'Pending', 'Approved', 'Rejected', 'Cancelled'] as LeaveStatus[]).map(
                      (s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ),
                    )}
                  </select></>}
                onClear={() => {
                  setOvDept('All');
                  setOvType('All');
                  setOvStatus('All');
                  setOvPage(1);
                }}
                filterActive={ovDept !== 'All' || ovType !== 'All' || ovStatus !== 'All'}
                onDelete={(ids, table) => { if (table === 'Leave-0') setRequests((prev) => prev.filter((r) => !ids.includes(String(r.id)))); }}
              />
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table data-bulk="Leave-0" className="w-full min-w-[900px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]"><th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label="Select all rows" onChange={(e) => { const on = e.currentTarget.checked; e.currentTarget.closest('table')?.querySelectorAll<HTMLInputElement>('input[data-row]').forEach((box) => { box.checked = on; }); }} /></th>
                  <th className="w-14 px-3 py-2.5">Sr. No.</th>
                  {activeTab === 'Leave History' && (
                    <th className="border-l border-[#D4D4D4] px-3 py-2.5">Request ID</th>
                  )}
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee ID</th>
                  <th
                    onClick={() => {
                      if (ovSortField === 'employeeName') setOvSortAsc((p) => !p);
                      else {
                        setOvSortField('employeeName');
                        setOvSortAsc(true);
                      }
                    }}
                    className="cursor-pointer border-l border-[#D4D4D4] px-3 py-2.5"
                  ><span className="inline-flex items-center gap-1.5">Employee Name <ArrowUpDown className="inline h-3 w-3 text-slate-400" /></span></th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Department</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Leave Type</th>
                  <th
                    onClick={() => {
                      if (ovSortField === 'fromDate') setOvSortAsc((p) => !p);
                      else {
                        setOvSortField('fromDate');
                        setOvSortAsc(true);
                      }
                    }}
                    className="cursor-pointer border-l border-[#D4D4D4] px-3 py-2.5"
                  ><span className="inline-flex items-center gap-1.5">From Date <ArrowUpDown className="inline h-3 w-3 text-slate-400" /></span></th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">To Date</th>
                  <th
                    onClick={() => {
                      if (ovSortField === 'totalDays') setOvSortAsc((p) => !p);
                      else {
                        setOvSortField('totalDays');
                        setOvSortAsc(true);
                      }
                    }}
                    className="cursor-pointer border-l border-[#D4D4D4] px-3 py-2.5"
                  ><span className="inline-flex items-center gap-1.5">Total Days <ArrowUpDown className="inline h-3 w-3 text-slate-400" /></span></th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Request Date</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Status</th>
                  <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {paginatedRequests.map((req, idx) => (
                  <tr
                    key={req.id}
                    onClick={() => setViewingRequest(req)}
                    className="cursor-pointer transition hover:bg-[#F4F6F9]/80"
                  ><td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" data-row value={req.id} aria-label="Select row" /></td>
                    <td className="px-3 py-2.5 text-black">
                      {(ovSafePage - 1) * ovRowsPerPage + idx + 1}
                    </td>
                    {activeTab === 'Leave History' && (
                      <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">
                        {req.requestId}
                      </td>
                    )}
                    <td className="px-3 py-2.5 font-mono text-[11px] text-black">
                      {req.employeeId}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-black">
                      {req.employeeName}
                    </td>
                    <td className="px-3 py-2.5 text-black">{req.department}</td>
                    <td className="px-3 py-2.5 text-black">{req.leaveType}</td>
                    <td className="px-3 py-2.5 text-black">
                      {formatDateNice(req.fromDate)}
                    </td>
                    <td className="px-3 py-2.5 text-black">
                      {formatDateNice(req.toDate)}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-black">
                      {req.totalDays}
                    </td>
                    <td className="px-3 py-2.5 text-black">
                      {formatDateNice(req.requestDate)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[req.status]}`}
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
                          setOpenRowMenuId((p) => (p === req.id ? null : req.id))
                        }
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C5C5C] hover:bg-[#F3F3F3] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                      {openRowMenuId === req.id && (
                        <div className="absolute right-8 top-2 z-40 w-44 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 text-left shadow-xl">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenRowMenuId(null);
                              setViewingRequest(req);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View Request
                          </button>
                          {req.status === 'Draft' &&
                            req.employeeId === LOGGED_IN_USER.employeeId && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenRowMenuId(null);
                                  openApplyForm(req);
                                }}
                                className="flex w-full items-center gap-2 border-t border-[#F1F1F1] px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                              >
                                <PencilLine className="h-3.5 w-3.5" />
                                Edit Draft
                              </button>
                            )}
                          {roleView !== 'Employee' &&
                            req.status === 'Pending' &&
                            req.employeeId !== LOGGED_IN_USER.employeeId && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenRowMenuId(null);
                                    setReviewComment('');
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
                                    setOpenRowMenuId(null);
                                    setReviewComment('');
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

            {filteredRequests.length === 0 && (
              <div className="flex flex-col items-center justify-center bg-white py-10 text-center">
                <EmptyBoxIllustration />
                <p className="mt-2 text-sm font-bold text-[#003985]">
                  No leave requests found.
                </p>
              </div>
            )}
          </div>

          {filteredRequests.length > 0 && (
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
                <span>Total: {filteredRequests.length}</span>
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
      {/* TAB 2: LEAVE BALANCE                                              */}
      {/* ================================================================= */}
      {activeTab === 'Leave Balance' && apiMode && (
        <section className="rounded-xl border border-[#D4D4D4] bg-white p-5">
          <h2 className="text-base font-bold text-[#003985]">Leave Usage</h2>
          <p className="mt-1 text-xs text-[#5C5C5C]">Shows approved days used from the backend. Leave entitlements are not configured by the current API.</p>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-xs font-semibold text-[#003985]">Employee
              <select value={apiBalanceEmployee} onChange={(event) => { setApiBalanceEmployee(event.target.value); setApiBalanceResult(null); }} className="h-9 min-w-64 rounded border border-slate-300 bg-white px-2">
                {employeeOptions.map((employee) => <option key={employee.employeeId} value={employee.employeeId}>{employee.employeeName} ({employee.employeeId})</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-xs font-semibold text-[#003985]">Leave type
              <select value={apiBalanceType} onChange={(event) => { setApiBalanceType(event.target.value as LeaveType); setApiBalanceResult(null); }} className="h-9 min-w-52 rounded border border-slate-300 bg-white px-2">
                {LEAVE_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </label>
            <button type="button" disabled={!apiBalanceEmployee || apiBalanceLoading} onClick={() => {
              setApiBalanceLoading(true); setApiBalanceError('');
              void apiRequest<{ employeeId: string; leaveType: string; usedDays: number | string }>(`/leaves/balance/${encodeURIComponent(apiBalanceEmployee)}?leaveType=${encodeURIComponent(apiBalanceType)}`)
                .then(setApiBalanceResult).catch((cause) => setApiBalanceError(cause instanceof Error ? cause.message : 'Unable to load leave usage'))
                .finally(() => setApiBalanceLoading(false));
            }} className="h-9 rounded bg-[#003985] px-4 text-xs font-semibold text-white disabled:opacity-50">{apiBalanceLoading ? 'Loading…' : 'Load usage'}</button>
          </div>
          {apiBalanceError && <p role="alert" className="mt-3 rounded bg-red-50 p-2 text-sm text-red-700">{apiBalanceError}</p>}
          {apiBalanceResult && <p className="mt-4 rounded bg-[#F8FAFC] p-4 text-sm">{apiBalanceResult.leaveType}: <strong>{apiBalanceResult.usedDays}</strong> approved days used</p>}
        </section>
      )}
      {activeTab === 'Leave Balance' && !apiMode && (
        <div className="space-y-4">
          <div className={`${TB_BAR} text-xs`}>
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <div className={TB_SEARCH_WRAP}>
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={balSearch}
                  onChange={(e) => setBalSearch(e.target.value)}
                  placeholder="Search employee name or ID..."
                  className={TB_SEARCH_INPUT}
                />
              </div>
              {roleView !== 'Employee' && (
                <select
                  value={balDept}
                  onChange={(e) => setBalDept(e.target.value)}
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
                value={balYear}
                onChange={(e) => setBalYear(Number(e.target.value))}
                className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985]"
              >
                {[2025, 2026, 2027].map((y) => (
                  <option key={y} value={y}>
                    Year {y}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToolbarActions
                table="Leave-Balance"
                onRefresh={() => {
                  setBalSearch('');
                  setBalDept('All');
                }}
                sort={balSorted.sort}
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table data-cols="Leave-Balance" className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]"><th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label="Select all rows" onChange={(e) => { const on = e.currentTarget.checked; e.currentTarget.closest('table')?.querySelectorAll<HTMLInputElement>('input[data-row]').forEach((box) => { box.checked = on; }); }} /></th>
                  <th className="w-14 px-3 py-2.5">Sr. No.</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee ID</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee Name</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Department</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Casual (Rem / Alloc)</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Sick (Rem / Alloc)</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Earned (Rem / Alloc)</th>
                  {roleView === 'HR' && (
                    <th className="border-l border-[#D4D4D4] px-3 py-2.5 text-right">Manage</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {balSorted.rows.map((emp, idx) => {
                  const c = getBalanceFor(emp.employeeId, 'Casual Leave');
                  const s = getBalanceFor(emp.employeeId, 'Sick Leave');
                  const e = getBalanceFor(emp.employeeId, 'Earned / Privilege Leave');
                  return (
                    <tr
                      key={emp.employeeId}
                      onClick={() => setSelectedBalanceEmp(emp)}
                      className="cursor-pointer hover:bg-[#F4F6F9]/80"
                    ><td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" data-row aria-label="Select row" /></td>
                      <td className="px-3 py-2.5 text-black">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">
                        {emp.employeeId}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-black">
                        {emp.employeeName}
                      </td>
                      <td className="px-3 py-2.5 text-black">{emp.department}</td>
                      <td className="px-3 py-2.5 font-semibold text-black">
                        {c.remaining} / {c.allocated}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-black">
                        {s.remaining} / {s.allocated}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-black">
                        {e.remaining} / {e.allocated}
                      </td>
                      {roleView === 'HR' && (
                        <td
                          className="px-3 py-2.5 text-right"
                          onClick={(ev) => ev.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              const alloc = allocations.find(
                                (a) => a.employeeId === emp.employeeId && a.year === balYear,
                              );
                              setEntCasual(alloc?.casual ?? 12);
                              setEntSick(alloc?.sick ?? 8);
                              setEntEarned(alloc?.earned ?? 15);
                              setEntitlementModalEmp(emp);
                            }}
                            className="rounded border border-[#003985] px-2.5 py-1 text-[11px] font-semibold text-[#003985] hover:bg-[#E6F1FB] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                          >
                            Edit Allocation
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: HOLIDAY CALENDAR                                           */}
      {/* ================================================================= */}
      {activeTab === 'Holiday Calendar' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4D4D4] bg-white px-4 py-3 text-xs shadow-sm">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (calMonth === 0) {
                    setCalMonth(11);
                    setCalYear((y) => y - 1);
                  } else setCalMonth((m) => m - 1);
                }}
                className="rounded border border-[#D4D4D4] p-1.5 text-[#003985] hover:bg-[#F3F3F3] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[130px] text-center text-sm font-bold text-[#003985]">
                {monthNames[calMonth]} {calYear}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (calMonth === 11) {
                    setCalMonth(0);
                    setCalYear((y) => y + 1);
                  } else setCalMonth((m) => m + 1);
                }}
                className="rounded border border-[#D4D4D4] p-1.5 text-[#003985] hover:bg-[#F3F3F3] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {(['Monthly', 'Yearly'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCalViewMode(m)}
                  className={`rounded-md border px-3 py-1.5 font-semibold ${calViewMode === m
                    ? 'border-[#003985] bg-[#003985] text-white'
                    : 'border-[#D4D4D4] text-[#003985]'
                    } transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100`}
                >
                  {m} View
                </button>
              ))}
              {roleView === 'HR' && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingHolidayId(null);
                    setHName('');
                    setHDate(TODAY);
                    setHCat('Public Holiday');
                    setHDesc('');
                    setHLoc('All Locations');
                    setHolidayModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-3.5 py-1.5 font-semibold text-white hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Holiday
                </button>
              )}
            </div>
          </div>

          {calViewMode === 'Monthly' ? (
            <div className="rounded-xl border border-[#D4D4D4] bg-white p-4 shadow-xs">
              <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-bold text-[#5C5C5C]">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>
              <div className="mt-1 grid grid-cols-7 gap-2">
                {Array.from({ length: firstDayOfMonth }).map((_, i) => (
                  <div key={`empty-${i}`} className="h-20 rounded-lg bg-[#F8FAFC]" />
                ))}
                {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
                  const iso = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                  const dayOfWeek = new Date(`${iso}T00:00:00`).getDay();
                  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
                  const hol = holidays.find((h) => h.date === iso && h.status === 'Active');
                  const approvedLeaves = requests.filter(
                    (r) =>
                      r.status === 'Approved' && r.fromDate <= iso && r.toDate >= iso,
                  );

                  return (
                    <div
                      key={iso}
                      onClick={() => hol && setSelectedHoliday(hol)}
                      className={`min-h-[80px] rounded-lg border p-2 text-xs transition ${hol
                        ? 'cursor-pointer border-[#ED691D] bg-[#FFF1E8]'
                        : isWeekend
                          ? 'border-[#E5E7EB] bg-[#F3F4F6]'
                          : 'border-[#E5E7EB] bg-white'
                        }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-bold ${iso === TODAY
                            ? 'rounded-full bg-[#003985] px-1.5 py-0.5 text-white'
                            : 'text-[#003985]'
                            }`}
                        >
                          {day}
                        </span>
                        {isWeekend && (
                          <span className="text-[10px] text-[#5C5C5C]">Off</span>
                        )}
                      </div>
                      {hol && (
                        <p className="mt-1 truncate rounded bg-[#ED691D] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          {hol.name}
                        </p>
                      )}
                      {approvedLeaves.length > 0 && (
                        <p className="mt-1 truncate rounded bg-[#E1F5EE] px-1.5 py-0.5 text-[10px] font-semibold text-[#085041]">
                          {approvedLeaves.length} on leave
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className="w-14 px-3 py-2.5">Sr. No.</th>
                    <th className="border-l border-[#D4D4D4] px-3 py-2.5">Holiday Name</th>
                    <th className="border-l border-[#D4D4D4] px-3 py-2.5">Date</th>
                    <th className="border-l border-[#D4D4D4] px-3 py-2.5">Day</th>
                    <th className="border-l border-[#D4D4D4] px-3 py-2.5">Category</th>
                    <th className="border-l border-[#D4D4D4] px-3 py-2.5">Description</th>
                    {roleView === 'HR' && (
                      <th className="border-l border-[#D4D4D4] px-3 py-2.5 text-right">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4D4D4] bg-white">
                  {holidays
                    .filter((h) => h.date.startsWith(String(calYear)))
                    .map((h, idx) => (
                      <tr key={h.id} className="hover:bg-[#F4F6F9]/80">
                        <td className="px-3 py-2.5 text-black">{idx + 1}</td>
                        <td className="px-3 py-2.5 font-semibold text-black">
                          {h.name}
                        </td>
                        <td className="px-3 py-2.5 text-black">
                          {formatDateNice(h.date)}
                        </td>
                        <td className="px-3 py-2.5 text-black">
                          {new Date(`${h.date}T00:00:00`).toLocaleDateString('en-US', {
                            weekday: 'long',
                          })}
                        </td>
                        <td className="px-3 py-2.5 text-black">{h.category}</td>
                        <td className="px-3 py-2.5 text-black">{h.description}</td>
                        {roleView === 'HR' && (
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingHolidayId(h.id);
                                setHName(h.name);
                                setHDate(h.date);
                                setHCat(h.category);
                                setHDesc(h.description);
                                setHLoc(h.location);
                                setHolidayModalOpen(true);
                              }}
                              className="mr-2 text-[#003985] hover:underline transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                            >
                              <PencilLine className="inline h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteHolidayConfirm(h)}
                              className="text-red-600 hover:underline transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                            >
                              <Trash2 className="inline h-3.5 w-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* MODALS                                                            */}
      {/* ================================================================= */}
      {/* View Request Modal */}
      {viewingRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F1F1F1] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#003985]">
                  Leave Request {viewingRequest.requestId}
                </h3>
                <p className="text-[11px] text-[#5C5C5C]">
                  {viewingRequest.employeeName} ({viewingRequest.employeeId}) &bull;{' '}
                  {viewingRequest.department}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingRequest(null)}
                className="text-slate-400 hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[11px] text-[#5C5C5C]">Leave Type</span>
                <p className="font-semibold text-[#003985]">{viewingRequest.leaveType}</p>
              </div>
              <div>
                <span className="text-[11px] text-[#5C5C5C]">Total Days</span>
                <p className="font-semibold text-[#003985]">{viewingRequest.totalDays}</p>
              </div>
              <div>
                <span className="text-[11px] text-[#5C5C5C]">From Date</span>
                <p className="font-semibold text-[#003985]">
                  {formatDateNice(viewingRequest.fromDate)}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-[#5C5C5C]">To Date</span>
                <p className="font-semibold text-[#003985]">
                  {formatDateNice(viewingRequest.toDate)}
                </p>
              </div>
              <div className="col-span-2">
                <span className="text-[11px] text-[#5C5C5C]">Reason</span>
                <p className="mt-0.5 text-[#444444]">{viewingRequest.reason}</p>
              </div>
              {viewingRequest.reviewedBy && (
                <div className="col-span-2 rounded-lg bg-[#F8FAFC] p-2.5">
                  <p className="font-semibold text-[#003985]">
                    Reviewed by {viewingRequest.reviewedBy} on{' '}
                    {formatDateNice(viewingRequest.reviewDate ?? '')}
                  </p>
                  {viewingRequest.reviewerComments && (
                    <p className="mt-1 text-[#5C5C5C]">
                      {viewingRequest.reviewerComments}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-[#F1F1F1] pt-3">
              {viewingRequest.employeeId === (apiMode ? employeeId : LOGGED_IN_USER.employeeId) &&
                viewingRequest.status === 'Pending' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (apiMode) {
                        void apiRequest(`/leaves/${encodeURIComponent(viewingRequest.id)}/cancel`, { method: 'POST' })
                          .then(loadApiLeaves).then(() => { notify('Leave request cancelled.'); setViewingRequest(null); })
                          .catch((cause) => notify(cause instanceof Error ? cause.message : 'Leave cancellation failed'));
                        return;
                      }
                      setRequests((prev) =>
                        prev.map((r) =>
                          r.id === viewingRequest.id
                            ? { ...r, status: 'Cancelled' }
                            : r,
                        ),
                      );
                      notify(`Leave ${viewingRequest.requestId} cancelled.`);
                      setViewingRequest(null);
                    }}
                    className="rounded-md border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                  >
                    Cancel Leave
                  </button>
                )}
              <button
                type="button"
                onClick={() => setViewingRequest(null)}
                className="rounded-md bg-[#003985] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Approve / Reject Modal */}
      {reviewAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-[#003985]">
              {reviewAction.action} Leave {reviewAction.req.requestId}?
            </h3>
            <p className="mt-1 text-xs text-[#5C5C5C]">
              {reviewAction.req.employeeName} &bull; {reviewAction.req.leaveType} (
              {reviewAction.req.totalDays} day(s))
            </p>
            <div className="mt-3">
              <label className="mb-1 block text-xs font-semibold text-[#003985]">
                Reviewer Comments{' '}
                {reviewAction.action === 'Reject' ? '(Required)' : '(Optional)'}
              </label>
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => {
                  setReviewComment(e.target.value);
                  setReviewError('');
                }}
                placeholder="Add comments..."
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

      {/* Leave Balance Details Modal */}
      {selectedBalanceEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F1F1F1] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#003985]">
                  {selectedBalanceEmp.employeeName} ({selectedBalanceEmp.employeeId})
                </h3>
                <p className="text-[11px] text-[#5C5C5C]">
                  {selectedBalanceEmp.department} &bull; Year {balYear}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBalanceEmp(null)}
                className="text-slate-400 hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              {LEAVE_TYPES.map((type) => {
                const b = getBalanceFor(selectedBalanceEmp.employeeId, type);
                const pct =
                  b.allocated > 0
                    ? Math.min(100, Math.round((b.used / b.allocated) * 100))
                    : 0;
                return (
                  <div key={type} className="rounded-lg border border-[#E5E7EB] p-3">
                    <div className="flex justify-between font-semibold text-[#003985]">
                      <span>{type}</span>
                      <span>
                        {type === 'Unpaid Leave'
                          ? `Used: ${b.used} day(s)`
                          : `Remaining: ${b.remaining} / ${b.allocated}`}
                      </span>
                    </div>
                    {type !== 'Unpaid Leave' && (
                      <>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                          <div
                            className="h-full bg-[#ED691D]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[11px] text-[#5C5C5C]">
                          Used: {b.used} &bull; Pending: {b.pending}
                        </p>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Edit Allocation Modal */}
      {entitlementModalEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-[#003985]">
              Update Leave Allocation ({balYear})
            </h3>
            <p className="mt-0.5 text-xs text-[#5C5C5C]">
              {entitlementModalEmp.employeeName} ({entitlementModalEmp.employeeId})
            </p>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Casual Leave
                </label>
                <input
                  type="number"
                  min={0}
                  value={entCasual}
                  onChange={(e) => setEntCasual(Number(e.target.value))}
                  className="h-9 w-full rounded-md border border-[#D4D4D4] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Sick Leave
                </label>
                <input
                  type="number"
                  min={0}
                  value={entSick}
                  onChange={(e) => setEntSick(Number(e.target.value))}
                  className="h-9 w-full rounded-md border border-[#D4D4D4] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Earned / Privilege Leave
                </label>
                <input
                  type="number"
                  min={0}
                  value={entEarned}
                  onChange={(e) => setEntEarned(Number(e.target.value))}
                  className="h-9 w-full rounded-md border border-[#D4D4D4] px-3"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEntitlementModalEmp(null)}
                className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setAllocations((prev) =>
                    prev.map((a) =>
                      a.employeeId === entitlementModalEmp.employeeId &&
                        a.year === balYear
                        ? { ...a, casual: entCasual, sick: entSick, earned: entEarned }
                        : a,
                    ),
                  );
                  notify(`Updated allocation for ${entitlementModalEmp.employeeName}.`);
                  setEntitlementModalEmp(null);
                }}
                className="rounded-md bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Save Allocation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Holiday Detail Modal */}
      {selectedHoliday && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-[#003985]">{selectedHoliday.name}</h3>
            <p className="mt-1 text-xs text-[#5C5C5C]">
              {formatDateNice(selectedHoliday.date)} &bull; {selectedHoliday.category}
            </p>
            <p className="mt-3 text-xs text-[#444444]">
              {selectedHoliday.description || 'Official company holiday.'}
            </p>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedHoliday(null)}
                className="rounded-md bg-[#003985] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Holiday Modal */}
      {holidayModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-[#003985]">
              {editingHolidayId ? 'Edit Holiday' : 'Add Holiday'}
            </h3>
            <div className="mt-3 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Holiday Name *
                </label>
                <input
                  type="text"
                  value={hName}
                  onChange={(e) => setHName(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#D4D4D4] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Holiday Date *
                </label>
                <input
                  type="date"
                  value={hDate}
                  onChange={(e) => setHDate(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#D4D4D4] px-3"
                />
              </div>
              <div className={apiMode ? 'hidden' : ''}>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Category
                </label>
                <select
                  value={hCat}
                  onChange={(e) => setHCat(e.target.value as HolidayCategory)}
                  className="h-9 w-full rounded-md border border-[#D4D4D4] bg-white px-3"
                >
                  <option value="Public Holiday">Public Holiday</option>
                  <option value="Regional Holiday">Regional Holiday</option>
                  <option value="Company Holiday">Company Holiday</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={hDesc}
                  onChange={(e) => setHDesc(e.target.value)}
                  className="w-full rounded-md border border-[#D4D4D4] p-2.5"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setHolidayModalOpen(false)}
                className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!hName.trim() || !hDate) return;
                  if (apiMode) {
                    const holiday = holidays.find((row) => row.id === editingHolidayId);
                    const body = { name: hName.trim(), holidayDate: hDate, description: hDesc.trim() || null, departmentId: holiday?.departmentId ?? null };
                    const request = editingHolidayId
                      ? apiRequest(`/holiday-calendar/${encodeURIComponent(editingHolidayId)}`, { method: 'PATCH', body })
                      : apiRequest('/holiday-calendar', { method: 'POST', body });
                    void request.then(loadApiLeaves).then(() => { notify(editingHolidayId ? 'Holiday updated.' : 'Holiday added.'); setHolidayModalOpen(false); setEditingHolidayId(null); })
                      .catch((cause) => notify(cause instanceof Error ? cause.message : 'Holiday save failed'));
                    return;
                  }
                  if (editingHolidayId) {
                    setHolidays((prev) =>
                      prev.map((h) =>
                        h.id === editingHolidayId
                          ? {
                            ...h,
                            name: hName.trim(),
                            date: hDate,
                            category: hCat,
                            description: hDesc.trim(),
                            location: hLoc,
                          }
                          : h,
                      ),
                    );
                    notify('Holiday updated.');
                  } else {
                    setHolidays((prev) => [
                      ...prev,
                      {
                        id: `hol-${Date.now()}`,
                        name: hName.trim(),
                        date: hDate,
                        category: hCat,
                        description: hDesc.trim(),
                        location: hLoc,
                        status: 'Active',
                      },
                    ]);
                    notify('Holiday added.');
                  }
                  setHolidayModalOpen(false);
                }}
                className="rounded-md bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Save Holiday
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Holiday Confirm */}
      {deleteHolidayConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-[#003985]">Delete Holiday?</h3>
            <p className="mt-1 text-xs text-[#5C5C5C]">
              Remove <strong>{deleteHolidayConfirm.name}</strong> from the holiday calendar?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteHolidayConfirm(null)}
                className="rounded-md border border-[#D4D4D4] px-3 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (apiMode) {
                    void apiRequest(`/holiday-calendar/${encodeURIComponent(deleteHolidayConfirm.id)}`, { method: 'DELETE' })
                      .then(loadApiLeaves).then(() => { notify('Holiday removed.'); setDeleteHolidayConfirm(null); })
                      .catch((cause) => notify(cause instanceof Error ? cause.message : 'Holiday deletion failed'));
                    return;
                  }
                  setHolidays((prev) =>
                    prev.filter((h) => h.id !== deleteHolidayConfirm.id),
                  );
                  notify('Holiday removed.');
                  setDeleteHolidayConfirm(null);
                }}
                className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Delete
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
      {view === 'apply' && renderApplyOverlay()}
    </div>
  );
}

export default Leave;

