import {
  useMemo,
  useState,
  type FormEvent,
  useEffect,
  useRef,
  type ReactNode,
} from 'react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import { archiveHrDepartment, createHrDepartment, listHrDepartments, listHrEmployees, listHrTeams, updateHrDepartment, type HrDepartment } from '../../../api/hrDirectory';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns3,
  Eye,
  Filter,
  History,
  Mail,
  MoreVertical,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  UsersRound,
  X,
  PencilLine,
  Trash2,
  ChevronDown,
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

type DepartmentStatus = 'Active' | 'Inactive';
type EmployeeStatus = 'Active' | 'Inactive' | 'On Leave' | 'Terminated';
type ScreenView = 'list' | 'form' | 'details';
type DetailsTab = 'Overview' | 'Teams' | 'Employees' | 'Activity';
type DeptSortField =
  | 'name'
  | 'code'
  | 'manager'
  | 'totalTeams'
  | 'totalEmployees'
  | 'status';
type TeamSortField = 'name' | 'code' | 'leader' | 'totalEmployees' | 'status';
type EmpSortField =
  | 'employeeId'
  | 'fullName'
  | 'designation'
  | 'team'
  | 'joiningDate'
  | 'status';
type EmployeeCountFilter = 'All' | '0' | '1-10' | '11-25' | '25+';

interface EmployeeItem {
  id: string;
  employeeId: string;
  fullName: string;
  designation: string;
  email: string;
  phone: string;
  joiningDate: string;
  status: EmployeeStatus;
  departmentId: string | null;
  teamId: string | null;
  photoUrl?: string;
}

interface TeamItem {
  id: string;
  departmentId: string;
  name: string;
  code: string;
  description: string;
  leaderId: string | null;
  status: DepartmentStatus;
  createdAt: string;
}

interface ActivityItem {
  id: string;
  description: string;
  dateTime: string;
  user: string;
}

interface DepartmentItem {
  id: string;
  name: string;
  code: string;
  description: string;
  managerId: string | null;
  status: DepartmentStatus;
  createdAt: string;
  updatedAt: string;
  activities: ActivityItem[];
}

const DEPT_COLUMNS: { label: string; field: DeptSortField }[] = [
  { label: 'Department Name', field: 'name' },
  { label: 'Department Code', field: 'code' },
  { label: 'Department Manager', field: 'manager' },
  { label: 'Total Teams', field: 'totalTeams' },
  { label: 'Total Employees', field: 'totalEmployees' },
  { label: 'Status', field: 'status' },
];

const INITIAL_EMPLOYEES: EmployeeItem[] = [
  {
    id: 'emp-1',
    employeeId: 'PX-1001',
    fullName: 'Sujal Naik',
    designation: 'Project Manager',
    email: 'sujal.naik@pixtron.in',
    phone: '+91 98201 44551',
    joiningDate: '2024-03-15',
    status: 'Active',
    departmentId: 'dept-5',
    teamId: 'team-5',
  },
  {
    id: 'emp-2',
    employeeId: 'PX-1002',
    fullName: 'Aarav Sharma',
    designation: 'Software Developer',
    email: 'aarav.sharma@pixtron.in',
    phone: '+91 98450 22334',
    joiningDate: '2024-06-10',
    status: 'Active',
    departmentId: 'dept-1',
    teamId: 'team-1',
  },
  {
    id: 'emp-3',
    employeeId: 'PX-1003',
    fullName: 'Priya Patel',
    designation: 'HR Executive',
    email: 'priya.patel@pixtron.in',
    phone: '+91 97654 33445',
    joiningDate: '2023-11-01',
    status: 'Active',
    departmentId: 'dept-3',
    teamId: 'team-3',
  },
  {
    id: 'emp-4',
    employeeId: 'PX-1004',
    fullName: 'Rohan Verma',
    designation: 'Sales Executive',
    email: 'rohan.verma@pixtron.in',
    phone: '+91 98250 55667',
    joiningDate: '2025-01-20',
    status: 'On Leave',
    departmentId: 'dept-2',
    teamId: 'team-2',
  },
  {
    id: 'emp-5',
    employeeId: 'PX-1005',
    fullName: 'Sneha Iyer',
    designation: 'Engineer',
    email: 'sneha.iyer@pixtron.in',
    phone: '+91 98401 44556',
    joiningDate: '2024-09-05',
    status: 'Active',
    departmentId: 'dept-4',
    teamId: 'team-4',
  },
  {
    id: 'emp-6',
    employeeId: 'PX-1006',
    fullName: 'Vikram Desai',
    designation: 'Accountant',
    email: 'vikram.desai@pixtron.in',
    phone: '+91 98901 66778',
    joiningDate: '2023-05-12',
    status: 'Inactive',
    departmentId: 'dept-6',
    teamId: null,
  },
  {
    id: 'emp-7',
    employeeId: 'PX-1007',
    fullName: 'Neha Kulkarni',
    designation: 'QA Engineer',
    email: 'neha.kulkarni@pixtron.in',
    phone: '+91 98112 77889',
    joiningDate: '2025-02-10',
    status: 'Active',
    departmentId: 'dept-1',
    teamId: 'team-1',
  },
  {
    id: 'emp-8',
    employeeId: 'PX-1008',
    fullName: 'Karan Malhotra',
    designation: 'Sales Manager',
    email: 'karan.malhotra@pixtron.in',
    phone: '+91 98223 88990',
    joiningDate: '2024-04-18',
    status: 'Active',
    departmentId: 'dept-2',
    teamId: 'team-2',
  },
  {
    id: 'emp-9',
    employeeId: 'PX-1009',
    fullName: 'Ananya Joshi',
    designation: 'UI/UX Designer',
    email: 'ananya.joshi@pixtron.in',
    phone: '+91 98334 99001',
    joiningDate: '2025-03-01',
    status: 'Active',
    departmentId: null,
    teamId: null,
  },
  {
    id: 'emp-10',
    employeeId: 'PX-1010',
    fullName: 'Siddharth Rao',
    designation: 'Automation Engineer',
    email: 'siddharth.rao@pixtron.in',
    phone: '+91 98445 10112',
    joiningDate: '2025-04-14',
    status: 'Active',
    departmentId: null,
    teamId: null,
  },
];

const INITIAL_TEAMS: TeamItem[] = [
  {
    id: 'team-1',
    departmentId: 'dept-1',
    name: 'Core Platform & ERP',
    code: 'IT-ERP',
    description: 'Maintains internal Pixtron CRM, ERP modules, and cloud infrastructure.',
    leaderId: 'emp-2',
    status: 'Active',
    createdAt: '2024-06-15',
  },
  {
    id: 'team-2',
    departmentId: 'dept-2',
    name: 'Enterprise B2B Sales',
    code: 'SAL-ENT',
    description: 'Handles key industrial accounts, quotations, and enterprise renewals.',
    leaderId: 'emp-8',
    status: 'Active',
    createdAt: '2024-05-01',
  },
  {
    id: 'team-3',
    departmentId: 'dept-3',
    name: 'Talent & Operations',
    code: 'HR-OPS',
    description: 'Recruitment, onboarding, attendance, and employee welfare.',
    leaderId: 'emp-3',
    status: 'Active',
    createdAt: '2024-01-10',
  },
  {
    id: 'team-4',
    departmentId: 'dept-4',
    name: 'Vision Hardware R&D',
    code: 'ENG-VIS',
    description: 'Industrial camera calibration, PLC integration, and hardware testing.',
    leaderId: 'emp-5',
    status: 'Active',
    createdAt: '2024-09-12',
  },
  {
    id: 'team-5',
    departmentId: 'dept-5',
    name: 'Field Commissioning',
    code: 'PRJ-COM',
    description: 'On-site installation, commissioning, and customer handover.',
    leaderId: 'emp-1',
    status: 'Active',
    createdAt: '2024-04-02',
  },
];

const INITIAL_DEPARTMENTS: DepartmentItem[] = [
  {
    id: 'dept-1',
    name: 'IT',
    code: 'IT001',
    description: 'Information Technology, internal software systems, cybersecurity, and cloud operations.',
    managerId: 'emp-2',
    status: 'Active',
    createdAt: '2024-01-15',
    updatedAt: '2026-11-20',
    activities: [
      {
        id: 'act-1',
        description: 'Employee Neha Kulkarni (PX-1007) assigned to team Core Platform & ERP.',
        dateTime: '2026-11-20 11:15 AM',
        user: 'Sujal Naik',
      },
      {
        id: 'act-2',
        description: 'Department created with code IT001.',
        dateTime: '2024-01-15 09:30 AM',
        user: 'Sujal Naik',
      },
    ],
  },
  {
    id: 'dept-2',
    name: 'Sales',
    code: 'SAL001',
    description: 'B2B lead generation, client acquisition, quotations, and account growth.',
    managerId: 'emp-8',
    status: 'Active',
    createdAt: '2024-01-18',
    updatedAt: '2026-11-28',
    activities: [
      {
        id: 'act-3',
        description: 'Department manager assigned to Karan Malhotra (PX-1008).',
        dateTime: '2026-11-28 03:40 PM',
        user: 'Sujal Naik',
      },
      {
        id: 'act-4',
        description: 'Department created with code SAL001.',
        dateTime: '2024-01-18 10:00 AM',
        user: 'Sujal Naik',
      },
    ],
  },
  {
    id: 'dept-3',
    name: 'HR',
    code: 'HR001',
    description: 'Human resources, recruitment, payroll compliance, and employee relations.',
    managerId: 'emp-3',
    status: 'Active',
    createdAt: '2024-01-10',
    updatedAt: '2026-10-14',
    activities: [
      {
        id: 'act-5',
        description: 'New team Talent & Operations (HR-OPS) created.',
        dateTime: '2026-10-14 02:10 PM',
        user: 'Priya Patel',
      },
    ],
  },
  {
    id: 'dept-4',
    name: 'Engineering',
    code: 'ENG001',
    description: 'Machine vision design, automation engineering, and technical QA.',
    managerId: 'emp-5',
    status: 'Active',
    createdAt: '2024-02-05',
    updatedAt: '2026-11-05',
    activities: [
      {
        id: 'act-6',
        description: 'Department information updated.',
        dateTime: '2026-11-05 04:25 PM',
        user: 'Sneha Iyer',
      },
    ],
  },
  {
    id: 'dept-5',
    name: 'Projects',
    code: 'PRJ001',
    description: 'Turnkey project execution, installation, commissioning, and customer handover.',
    managerId: 'emp-1',
    status: 'Active',
    createdAt: '2024-02-12',
    updatedAt: '2026-12-01',
    activities: [
      {
        id: 'act-7',
        description: 'Department manager assigned to Sujal Naik (PX-1001).',
        dateTime: '2026-12-01 10:00 AM',
        user: 'Sujal Naik',
      },
    ],
  },
  {
    id: 'dept-6',
    name: 'Finance',
    code: 'FIN001',
    description: 'Accounting, invoicing, vendor payouts, and statutory compliance.',
    managerId: null,
    status: 'Inactive',
    createdAt: '2024-03-01',
    updatedAt: '2026-09-10',
    activities: [
      {
        id: 'act-8',
        description: 'Department status changed to Inactive.',
        dateTime: '2026-09-10 05:00 PM',
        user: 'Sujal Naik',
      },
    ],
  },
];

const DEPT_STATUS_BADGE: Record<DepartmentStatus, string> = {
  Active: 'bg-[#E1F5EE] text-[#085041] ring-1 ring-[#A7F3D0]',
  Inactive: 'bg-[#F3F4F6] text-[#374151] ring-1 ring-[#D1D5DB]',
};

const EMP_STATUS_BADGE: Record<EmployeeStatus, string> = {
  Active: 'bg-[#E1F5EE] text-[#085041] ring-1 ring-[#A7F3D0]',
  Inactive: 'bg-[#F3F4F6] text-[#374151] ring-1 ring-[#D1D5DB]',
  'On Leave': 'bg-[#FDEBDD] text-[#9A3F10] ring-1 ring-[#FED7AA]',
  Terminated: 'bg-red-100 text-red-700 ring-1 ring-red-200',
};

const todayISO = () => new Date().toISOString().slice(0, 10);

const nowDateTimeLabel = () => {
  const d = new Date();
  return `${d.toISOString().slice(0, 10)} ${d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
};

const formatDateNice = (iso: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const initialsOf = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

function generateDeptCode(name: string, existingCodes: string[]): string {
  const clean = name.replace(/[^a-zA-Z]/g, '').toUpperCase();
  const prefix = (clean.slice(0, 3) || 'DEP').padEnd(3, 'X');
  let n = 1;
  while (existingCodes.includes(`${prefix}${String(n).padStart(3, '0')}`)) {
    n += 1;
  }
  return `${prefix}${String(n).padStart(3, '0')}`;
}

export function Departments() {
  const live = import.meta.env.VITE_AUTH_MODE !== 'demo';
  const [departments, setDepartments] = useState<DepartmentItem[]>(live ? [] : INITIAL_DEPARTMENTS);
  const [teams, setTeams] = useState<TeamItem[]>(live ? [] : INITIAL_TEAMS);
  const [employees, setEmployees] = useState<EmployeeItem[]>(live ? [] : INITIAL_EMPLOYEES);
  const [liveError, setLiveError] = useState('');
  const mapDepartment = (row: HrDepartment): DepartmentItem => ({
    id: row.id, name: row.name, code: row.code ?? '', description: row.description ?? '',
    managerId: row.managerId, status: 'Active', createdAt: row.createdAt.slice(0, 10),
    updatedAt: row.updatedAt.slice(0, 10), activities: [],
  });
  useEffect(() => {
    if (!live) return;
    let active = true;
    Promise.all([listHrDepartments(), listHrTeams(), listHrEmployees()]).then(([departmentRows, teamRows, employeeRows]) => {
      if (!active) return;
      setDepartments(departmentRows.filter((row) => !row.archived).map(mapDepartment));
      setTeams(teamRows.filter((row) => !row.archived).map((row) => ({
        id: row.id, departmentId: row.departmentId, name: row.name, code: row.code ?? '',
        description: row.description ?? '', leaderId: row.managerId, status: row.status,
        createdAt: row.createdAt.slice(0, 10),
      })));
      setEmployees(employeeRows.filter((row) => !row.archived).map((row) => ({
        id: row.id, employeeId: row.employeeCode, fullName: `${row.firstName} ${row.lastName}`,
        designation: row.designation ?? '', email: row.email, phone: row.phone ?? '',
        joiningDate: row.joiningDate ?? '', status: row.employmentStatus,
        departmentId: row.departmentId, teamId: teamRows.find((team) => team.employeeIds.includes(row.id))?.id ?? null,
      })));
      setLiveError('');
    }).catch((error) => { if (active) setLiveError(error instanceof Error ? error.message : 'Department directory unavailable'); });
    return () => { active = false; };
  }, [live]);

  const [view, setView] = useState<ScreenView>('list');
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);
  const [detailsTab, setDetailsTab] = useState<DetailsTab>('Overview');

  // List screen states
  const [searchQuery, setSearchQuery] = useState('');
  const [filterManagerId, setFilterManagerId] = useState('All');
  const [filterManagerSearch, setFilterManagerSearch] = useState('');
  const [showFilterManagerDrop, setShowFilterManagerDrop] = useState(false);
  const [filterStatus, setFilterStatus] = useState<'All' | DepartmentStatus>('All');
  const [filterEmpCount, setFilterEmpCount] = useState<EmployeeCountFilter>('All');
  const [sortField, setSortField] = useState<DeptSortField>('name');
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showColMenu, setShowColMenu] = useState(false);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [visibleCols, setVisibleCols] = useState<DeptSortField[]>(
    DEPT_COLUMNS.map((c) => c.field),
  );

  // Add/Edit Department Form states
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
  const [formReturnView, setFormReturnView] = useState<'list' | 'details'>('list');
  const [isDirty, setIsDirty] = useState(false);
  const [fName, setFName] = useState('');
  const [fCode, setFCode] = useState('');
  const [fCodeManual, setFCodeManual] = useState(false);
  const [fDescription, setFDescription] = useState('');
  const [fManagerId, setFManagerId] = useState<string | null>(null);
  const [fManagerSearch, setFManagerSearch] = useState('');
  const [showFormManagerDrop, setShowFormManagerDrop] = useState(false);
  const [fStatus, setFStatus] = useState<DepartmentStatus>('Active');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Confirmations & Modals
  const [deptStatusConfirm, setDeptStatusConfirm] = useState<{
    dept: DepartmentItem;
    nextStatus: DepartmentStatus;
  } | null>(null);
  const [discardConfirm, setDiscardConfirm] = useState(false);

  // Details - Overview Change Manager
  const [showChangeManagerModal, setShowChangeManagerModal] = useState(false);
  const [changeManagerSearch, setChangeManagerSearch] = useState('');
  const [pendingManagerId, setPendingManagerId] = useState<string | null>(null);

  // Details - Teams tab
  const [teamSearch, setTeamSearch] = useState('');
  const [teamStatusFilter, setTeamStatusFilter] = useState<'All' | DepartmentStatus>('All');
  const [teamSortField, setTeamSortField] = useState<TeamSortField>('name');
  const [teamSortAsc, setTeamSortAsc] = useState(true);
  const [teamPage, setTeamPage] = useState(1);
  const [openTeamMenuId, setOpenTeamMenuId] = useState<string | null>(null);
  const [viewingTeam, setViewingTeam] = useState<TeamItem | null>(null);
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [tName, setTName] = useState('');
  const [tCode, setTCode] = useState('');
  const [tDescription, setTDescription] = useState('');
  const [tStatus, setTStatus] = useState<DepartmentStatus>('Active');
  const [tLeaderId, setTLeaderId] = useState<string | null>(null);
  const [tLeaderSearch, setTLeaderSearch] = useState('');
  const [showTLeaderDrop, setShowTLeaderDrop] = useState(false);
  const [tMemberIds, setTMemberIds] = useState<string[]>([]);
  const [tMemberSearch, setTMemberSearch] = useState('');
  const [showTMemberDrop, setShowTMemberDrop] = useState(false);
  const [teamFormError, setTeamFormError] = useState('');
  const [teamStatusConfirm, setTeamStatusConfirm] = useState<{
    team: TeamItem;
    nextStatus: DepartmentStatus;
  } | null>(null);

  // Details - Employees tab
  const [deptEmpSearch, setDeptEmpSearch] = useState('');
  const [deptEmpTeamFilter, setDeptEmpTeamFilter] = useState('All');
  const [deptEmpStatusFilter, setDeptEmpStatusFilter] = useState<'All' | EmployeeStatus>('All');
  const [deptEmpSortField, setDeptEmpSortField] = useState<EmpSortField>('employeeId');
  const [deptEmpSortAsc, setDeptEmpSortAsc] = useState(true);
  const [deptEmpPage, setDeptEmpPage] = useState(1);
  const [openEmpMenuId, setOpenEmpMenuId] = useState<string | null>(null);
  const [viewingEmployee, setViewingEmployee] = useState<EmployeeItem | null>(null);
  const [changeTeamEmp, setChangeTeamEmp] = useState<EmployeeItem | null>(null);
  const [changeTeamTargetId, setChangeTeamTargetId] = useState<string>('');
  const [removeEmpConfirm, setRemoveEmpConfirm] = useState<EmployeeItem | null>(null);

  // Assign Employee Modal
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignSearch, setAssignSearch] = useState('');
  const [assignSelectedIds, setAssignSelectedIds] = useState<string[]>([]);
  const [assignTargetTeamId, setAssignTargetTeamId] = useState<string>('');
  const [moveConfirmPending, setMoveConfirmPending] = useState<{
    movingEmployees: EmployeeItem[];
    allSelectedIds: string[];
  } | null>(null);

  // Toast
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const notify = (text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 2600);
  };

  // Lookups
  const employeeById = useMemo(() => {
    const map = new Map<string, EmployeeItem>();
    employees.forEach((e) => map.set(e.id, e));
    return map;
  }, [employees]);

  const deptById = useMemo(() => {
    const map = new Map<string, DepartmentItem>();
    departments.forEach((d) => map.set(d.id, d));
    return map;
  }, [departments]);

  const teamById = useMemo(() => {
    const map = new Map<string, TeamItem>();
    teams.forEach((t) => map.set(t.id, t));
    return map;
  }, [teams]);

  const addDepartmentActivity = (deptId: string, description: string) => {
    const entry: ActivityItem = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      description,
      dateTime: nowDateTimeLabel(),
      user: 'Sujal Naik',
    };
    setDepartments((prev) =>
      prev.map((d) =>
        d.id === deptId
          ? { ...d, updatedAt: todayISO(), activities: [entry, ...d.activities] }
          : d,
      ),
    );
  };

  // Summary counts
  const summaryCounts = useMemo(() => {
    const totalDepartments = departments.length;
    const totalTeams = teams.length;
    const totalAssignedEmployees = employees.filter((e) => e.departmentId !== null).length;
    const unassignedEmployees = employees.filter((e) => e.departmentId === null).length;
    return {
      totalDepartments,
      totalTeams,
      totalAssignedEmployees,
      unassignedEmployees,
    };
  }, [departments, teams, employees]);

  const deptStatsMap = useMemo(() => {
    const map = new Map<string, { teamCount: number; empCount: number }>();
    departments.forEach((d) => {
      const teamCount = teams.filter((t) => t.departmentId === d.id).length;
      const empCount = employees.filter((e) => e.departmentId === d.id).length;
      map.set(d.id, { teamCount, empCount });
    });
    return map;
  }, [departments, teams, employees]);

  const activeFilterCount =
    (filterManagerId !== 'All' ? 1 : 0) +
    (filterStatus !== 'All' ? 1 : 0) +
    (filterEmpCount !== 'All' ? 1 : 0);

  const clearFilters = () => {
    setSearchQuery('');
    setFilterManagerId('All');
    setFilterManagerSearch('');
    setFilterStatus('All');
    setFilterEmpCount('All');
    setPage(1);
  };

  const filteredDepartments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return departments
      .filter((d) => {
        const mgr = d.managerId ? employeeById.get(d.managerId) : undefined;
        const mgrName = mgr?.fullName ?? 'Unassigned';
        const stats = deptStatsMap.get(d.id) ?? { teamCount: 0, empCount: 0 };

        if (q) {
          const hit =
            d.name.toLowerCase().includes(q) ||
            d.code.toLowerCase().includes(q) ||
            mgrName.toLowerCase().includes(q);
          if (!hit) return false;
        }
        if (filterManagerId !== 'All' && d.managerId !== filterManagerId) return false;
        if (filterStatus !== 'All' && d.status !== filterStatus) return false;

        if (filterEmpCount === '0' && stats.empCount !== 0) return false;
        if (filterEmpCount === '1-10' && (stats.empCount < 1 || stats.empCount > 10))
          return false;
        if (filterEmpCount === '11-25' && (stats.empCount < 11 || stats.empCount > 25))
          return false;
        if (filterEmpCount === '25+' && stats.empCount <= 25) return false;

        return true;
      })
      .sort((a, b) => {
        const statsA = deptStatsMap.get(a.id) ?? { teamCount: 0, empCount: 0 };
        const statsB = deptStatsMap.get(b.id) ?? { teamCount: 0, empCount: 0 };
        const mgrA = (a.managerId ? employeeById.get(a.managerId)?.fullName : '') ?? '';
        const mgrB = (b.managerId ? employeeById.get(b.managerId)?.fullName : '') ?? '';

        let cmp = 0;
        if (sortField === 'name') cmp = a.name.localeCompare(b.name);
        else if (sortField === 'code') cmp = a.code.localeCompare(b.code);
        else if (sortField === 'manager') cmp = mgrA.localeCompare(mgrB);
        else if (sortField === 'totalTeams') cmp = statsA.teamCount - statsB.teamCount;
        else if (sortField === 'totalEmployees') cmp = statsA.empCount - statsB.empCount;
        else if (sortField === 'status') cmp = a.status.localeCompare(b.status);

        return sortAsc ? cmp : -cmp;
      });
  }, [
    departments,
    employeeById,
    deptStatsMap,
    searchQuery,
    filterManagerId,
    filterStatus,
    filterEmpCount,
    sortField,
    sortAsc,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredDepartments.length / rowsPerPage));
  const safePage = Math.min(page, totalPages);
  const paginatedDepartments = filteredDepartments.slice(
    (safePage - 1) * rowsPerPage,
    safePage * rowsPerPage,
  );

  const selectedDepartment =
    departments.find((d) => d.id === selectedDeptId) ?? null;

  const handleSort = (field: DeptSortField) => {
    if (sortField === field) {
      setSortAsc((p) => !p);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const renderSortIcon = (field: DeptSortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="inline h-3 w-3 text-slate-400" />;
    }
    return sortAsc ? (
      <ArrowUp className="inline h-3 w-3 text-[#ED691D]" />
    ) : (
      <ArrowDown className="inline h-3 w-3 text-[#ED691D]" />
    );
  };

  const toggleColumn = (field: DeptSortField) => {
    setVisibleCols((prev) => {
      if (prev.includes(field)) {
        return prev.length > 1 ? prev.filter((c) => c !== field) : prev;
      }
      return DEPT_COLUMNS.map((c) => c.field).filter(
        (f) => f === field || prev.includes(f),
      );
    });
  };

  // ---------- Open Add / Edit Department Form ----------
  const openAddDepartment = () => {
    setEditingDeptId(null);
    setFormReturnView('list');
    setFName('');
    setFCode(generateDeptCode('DEP', departments.map((d) => d.code)));
    setFCodeManual(false);
    setFDescription('');
    setFManagerId(null);
    setFManagerSearch('');
    setShowFormManagerDrop(false);
    setFStatus('Active');
    setFormErrors({});
    setIsDirty(false);
    setView('form');
  };

  const openEditDepartment = (dept: DepartmentItem, returnTo: 'list' | 'details') => {
    setEditingDeptId(dept.id);
    setFormReturnView(returnTo);
    setFName(dept.name);
    setFCode(dept.code);
    setFCodeManual(true);
    setFDescription(dept.description);
    setFManagerId(dept.managerId);
    setFManagerSearch('');
    setShowFormManagerDrop(false);
    setFStatus(dept.status);
    setFormErrors({});
    setIsDirty(false);
    setView('form');
  };

  const handleSaveDepartment = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const trimmedName = fName.trim();
    const trimmedCode = fCode.trim().toUpperCase();

    if (!trimmedName) errs.name = 'Department Name is required.';
    if (!trimmedCode) {
      errs.code = 'Department Code is required.';
    } else {
      const duplicate = departments.some(
        (d) => d.code.toUpperCase() === trimmedCode && d.id !== editingDeptId,
      );
      if (duplicate) errs.code = 'Department Code must be unique.';
    }
    if (fManagerId) {
      const mgr = employeeById.get(fManagerId);
      if (mgr && mgr.status === 'Inactive') {
        errs.manager = 'Inactive employees cannot be assigned as manager.';
      }
    }

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    if (live) {
      const body = { name: trimmedName, code: trimmedCode, description: fDescription.trim() || null, managerId: fManagerId };
      void (editingDeptId ? updateHrDepartment(editingDeptId, body) : createHrDepartment(body))
        .then((saved) => {
          const mapped = mapDepartment(saved);
          setDepartments((current) => editingDeptId
            ? current.map((item) => item.id === saved.id ? mapped : item)
            : [mapped, ...current]);
          setIsDirty(false);
          setView(editingDeptId ? formReturnView : 'list');
          notify(editingDeptId ? 'Department updated successfully.' : 'Department created successfully.');
        })
        .catch((error) => notify(error instanceof Error ? error.message : 'Department save failed', 'error'));
      return;
    }

    if (editingDeptId) {
      const existing = deptById.get(editingDeptId);
      const newActs: ActivityItem[] = [];
      if (existing) {
        if (existing.managerId !== fManagerId) {
          const newMgr = fManagerId ? employeeById.get(fManagerId)?.fullName : 'Unassigned';
          newActs.push({
            id: `act-${Date.now()}-m`,
            description: `Department manager changed to ${newMgr}.`,
            dateTime: nowDateTimeLabel(),
            user: 'Sujal Naik',
          });
        }
        if (existing.status !== fStatus) {
          newActs.push({
            id: `act-${Date.now()}-s`,
            description: `Department status changed to ${fStatus}.`,
            dateTime: nowDateTimeLabel(),
            user: 'Sujal Naik',
          });
        }
        newActs.push({
          id: `act-${Date.now()}-u`,
          description: 'Department information updated.',
          dateTime: nowDateTimeLabel(),
          user: 'Sujal Naik',
        });
      }

      setDepartments((prev) =>
        prev.map((d) =>
          d.id === editingDeptId
            ? {
              ...d,
              name: trimmedName,
              code: trimmedCode,
              description: fDescription.trim(),
              managerId: fManagerId,
              status: fStatus,
              updatedAt: todayISO(),
              activities: [...newActs, ...d.activities],
            }
            : d,
        ),
      );
      notify('Department updated successfully.');
      setView(formReturnView);
    } else {
      const newId = `dept-${Date.now()}`;
      const mgrName = fManagerId ? employeeById.get(fManagerId)?.fullName : null;
      const acts: ActivityItem[] = [
        {
          id: `act-${Date.now()}-c`,
          description: `Department created with code ${trimmedCode}.`,
          dateTime: nowDateTimeLabel(),
          user: 'Sujal Naik',
        },
      ];
      if (mgrName) {
        acts.unshift({
          id: `act-${Date.now()}-m`,
          description: `Department manager assigned to ${mgrName}.`,
          dateTime: nowDateTimeLabel(),
          user: 'Sujal Naik',
        });
      }
      const created: DepartmentItem = {
        id: newId,
        name: trimmedName,
        code: trimmedCode,
        description: fDescription.trim(),
        managerId: fManagerId,
        status: fStatus,
        createdAt: todayISO(),
        updatedAt: todayISO(),
        activities: acts,
      };
      setDepartments((prev) => [created, ...prev]);
      notify('Department created successfully.');
      setView('list');
    }
    setIsDirty(false);
  };

  const confirmToggleDeptStatus = () => {
    if (!deptStatusConfirm) return;
    const { dept, nextStatus } = deptStatusConfirm;
    setDepartments((prev) =>
      prev.map((d) =>
        d.id === dept.id
          ? {
            ...d,
            status: nextStatus,
            updatedAt: todayISO(),
            activities: [
              {
                id: `act-${Date.now()}`,
                description: `Department status changed to ${nextStatus}.`,
                dateTime: nowDateTimeLabel(),
                user: 'Sujal Naik',
              },
              ...d.activities,
            ],
          }
          : d,
      ),
    );
    notify(
      nextStatus === 'Active'
        ? `Department "${dept.name}" activated.`
        : `Department "${dept.name}" deactivated.`,
    );
    setDeptStatusConfirm(null);
  };

  // ---------- Team Modal Handlers ----------
  const openAddTeamModal = () => {
    if (!selectedDepartment || selectedDepartment.status === 'Inactive') return;
    setEditingTeamId(null);
    setTName('');
    setTCode(`${selectedDepartment.code.slice(0, 3)}-T${teams.filter((t) => t.departmentId === selectedDepartment.id).length + 1}`);
    setTDescription('');
    setTStatus('Active');
    setTLeaderId(null);
    setTLeaderSearch('');
    setShowTLeaderDrop(false);
    setTMemberIds([]);
    setTMemberSearch('');
    setShowTMemberDrop(false);
    setTeamFormError('');
    setTeamModalOpen(true);
  };

  const openEditTeamModal = (team: TeamItem) => {
    setEditingTeamId(team.id);
    setTName(team.name);
    setTCode(team.code);
    setTDescription(team.description);
    setTStatus(team.status);
    setTLeaderId(team.leaderId);
    setTLeaderSearch('');
    setShowTLeaderDrop(false);
    const currentMembers = employees
      .filter((e) => e.departmentId === team.departmentId && e.teamId === team.id)
      .map((e) => e.id);
    setTMemberIds(currentMembers);
    setTMemberSearch('');
    setShowTMemberDrop(false);
    setTeamFormError('');
    setTeamModalOpen(true);
  };

  const handleSaveTeam = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDepartment) return;
    if (!tName.trim() || !tCode.trim()) {
      setTeamFormError('Team Name and Team Code are required.');
      return;
    }
    const duplicateCode = teams.some(
      (t) =>
        t.departmentId === selectedDepartment.id &&
        t.code.toUpperCase() === tCode.trim().toUpperCase() &&
        t.id !== editingTeamId,
    );
    if (duplicateCode) {
      setTeamFormError('Team Code must be unique within this department.');
      return;
    }

    if (editingTeamId) {
      const oldTeam = teamById.get(editingTeamId);
      setTeams((prev) =>
        prev.map((t) =>
          t.id === editingTeamId
            ? {
              ...t,
              name: tName.trim(),
              code: tCode.trim().toUpperCase(),
              description: tDescription.trim(),
              leaderId: tLeaderId,
              status: tStatus,
            }
            : t,
        ),
      );
      setEmployees((prev) =>
        prev.map((emp) => {
          if (emp.departmentId !== selectedDepartment.id) return emp;
          if (tMemberIds.includes(emp.id)) {
            return { ...emp, teamId: editingTeamId };
          }
          if (emp.teamId === editingTeamId) {
            return { ...emp, teamId: null };
          }
          return emp;
        }),
      );
      if (oldTeam && oldTeam.leaderId !== tLeaderId) {
        const ldr = tLeaderId ? employeeById.get(tLeaderId)?.fullName : 'Unassigned';
        addDepartmentActivity(
          selectedDepartment.id,
          `Team leader for "${tName.trim()}" changed to ${ldr}.`,
        );
      } else {
        addDepartmentActivity(
          selectedDepartment.id,
          `Team "${tName.trim()}" (${tCode.trim().toUpperCase()}) updated.`,
        );
      }
      notify('Team updated successfully.');
    } else {
      const newTeamId = `team-${Date.now()}`;
      const newTeam: TeamItem = {
        id: newTeamId,
        departmentId: selectedDepartment.id,
        name: tName.trim(),
        code: tCode.trim().toUpperCase(),
        description: tDescription.trim(),
        leaderId: tLeaderId,
        status: tStatus,
        createdAt: todayISO(),
      };
      setTeams((prev) => [newTeam, ...prev]);
      if (tMemberIds.length > 0) {
        setEmployees((prev) =>
          prev.map((emp) =>
            tMemberIds.includes(emp.id)
              ? { ...emp, departmentId: selectedDepartment.id, teamId: newTeamId }
              : emp,
          ),
        );
      }
      addDepartmentActivity(
        selectedDepartment.id,
        `New team "${newTeam.name}" (${newTeam.code}) created with ${tMemberIds.length} member(s).`,
      );
      notify('Team created successfully.');
    }
    setTeamModalOpen(false);
  };

  // ---------- Assign Employees to Department ----------
  const openAssignEmployeesModal = () => {
    if (!selectedDepartment || selectedDepartment.status === 'Inactive') return;
    setAssignSearch('');
    setAssignSelectedIds([]);
    setAssignTargetTeamId('');
    setMoveConfirmPending(null);
    setAssignModalOpen(true);
  };

  const executeEmployeeAssignment = (idsToAssign: string[]) => {
    if (!selectedDepartment) return;
    const targetTeam = assignTargetTeamId ? teamById.get(assignTargetTeamId) : null;
    const movedFromOther: string[] = [];

    idsToAssign.forEach((eid) => {
      const emp = employeeById.get(eid);
      if (emp && emp.departmentId && emp.departmentId !== selectedDepartment.id) {
        const prevDept = deptById.get(emp.departmentId)?.name ?? 'another department';
        movedFromOther.push(`${emp.fullName} (from ${prevDept})`);
      }
    });

    setEmployees((prev) =>
      prev.map((emp) =>
        idsToAssign.includes(emp.id)
          ? {
            ...emp,
            departmentId: selectedDepartment.id,
            teamId: assignTargetTeamId || null,
          }
          : emp,
      ),
    );

    if (movedFromOther.length > 0) {
      addDepartmentActivity(
        selectedDepartment.id,
        `Employee(s) moved to ${selectedDepartment.name}: ${movedFromOther.join(', ')}.`,
      );
    } else {
      const names = idsToAssign
        .map((id) => employeeById.get(id)?.fullName)
        .filter(Boolean)
        .join(', ');
      addDepartmentActivity(
        selectedDepartment.id,
        `Employee(s) assigned to department${targetTeam ? ` & team "${targetTeam.name}"` : ''}: ${names}.`,
      );
    }

    notify(`${idsToAssign.length} employee(s) assigned to ${selectedDepartment.name}.`);
    setMoveConfirmPending(null);
    setAssignModalOpen(false);
  };

  const handleConfirmAssignEmployees = () => {
    if (!selectedDepartment || assignSelectedIds.length === 0) return;
    const moving = assignSelectedIds
      .map((id) => employeeById.get(id))
      .filter((e): e is EmployeeItem => Boolean(e && e.departmentId && e.departmentId !== selectedDepartment.id));

    if (moving.length > 0) {
      setMoveConfirmPending({
        movingEmployees: moving,
        allSelectedIds: assignSelectedIds,
      });
      return;
    }
    executeEmployeeAssignment(assignSelectedIds);
  };

  // =====================================================================
  // SCREEN 2: ADD / EDIT DEPARTMENT FORM
  // =====================================================================
  const renderFormOverlay = () => {
    const activeEmployeesForManager = employees.filter((e) => e.status !== 'Inactive');
    const filteredMgrOptions = activeEmployeesForManager.filter((e) => {
      const q = fManagerSearch.toLowerCase();
      return (
        e.fullName.toLowerCase().includes(q) ||
        e.employeeId.toLowerCase().includes(q) ||
        e.designation.toLowerCase().includes(q)
      );
    });
    const selectedMgr = fManagerId ? employeeById.get(fManagerId) : null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
        <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
            <h2 className="text-lg font-bold text-[#003985]">{editingDeptId ? 'Edit Department' : 'Add Department'}</h2>
            <button
              type="button"
              onClick={() => {
                if (isDirty) setDiscardConfirm(true);
                else setView(formReturnView);
              }}
              aria-label="Close modal"
              className="rounded-full p-1 text-slate-400 transition-all duration-200 hover:bg-slate-100 hover:text-[#003985] active:scale-95"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form
            onSubmit={handleSaveDepartment}
            className="bg-white"
          >
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
              Department Information
            </div>

            <div className="grid grid-cols-1 gap-5 px-6 py-5 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#003985]">
                  Department Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={fName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFName(val);
                    if (!editingDeptId && !fCodeManual) {
                      setFCode(generateDeptCode(val || 'DEP', departments.map((d) => d.code)));
                    }
                    setIsDirty(true);
                    setFormErrors((prev) => ({ ...prev, name: '' }));
                  }}
                  placeholder="e.g., IT, Sales, HR, Engineering, Finance"
                  className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                />
                {formErrors.name && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">{formErrors.name}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#003985]">
                  Department Code <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={fCode}
                  onChange={(e) => {
                    setFCode(e.target.value.toUpperCase());
                    setFCodeManual(true);
                    setIsDirty(true);
                    setFormErrors((prev) => ({ ...prev, code: '' }));
                  }}
                  placeholder="e.g., IT001, SAL001, HR001"
                  className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 font-mono text-xs uppercase text-[#003985] outline-none focus:border-[#003985]"
                />
                {formErrors.code && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">{formErrors.code}</p>
                )}
              </div>

              {/* Department Manager Searchable Dropdown */}
              <div className="relative">
                <label className="mb-1 block text-xs font-semibold text-[#003985]">
                  Department Manager
                </label>
                <button
                  type="button"
                  onClick={() => setShowFormManagerDrop((p) => !p)}
                  className="flex h-9 w-full items-center justify-between rounded-lg border border-[#DDDBDA] bg-white px-3 text-left text-xs text-slate-800 hover:border-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100 outline-none focus:border-[#003985]"
                >
                  <span className="truncate">
                    {selectedMgr
                      ? `${selectedMgr.fullName} (${selectedMgr.employeeId}) — ${selectedMgr.designation}`
                      : 'Select Department Manager (Optional)'}
                  </span>
                  <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </button>

                {showFormManagerDrop && (
                  <div className="absolute left-0 top-full z-40 mt-1 w-full rounded-xl border border-[#DDDBDA] bg-white p-2 shadow-xl">
                    <input
                      type="text"
                      value={fManagerSearch}
                      onChange={(e) => setFManagerSearch(e.target.value)}
                      placeholder="Search active employee by name, ID, designation..."
                      className="mb-2 h-8 w-full rounded-lg border border-[#DDDBDA] px-2.5 text-xs outline-none focus:border-[#003985] text-[#003985]"
                    />
                    <div className="max-h-48 overflow-y-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setFManagerId(null);
                          setShowFormManagerDrop(false);
                          setIsDirty(true);
                        }}
                        className="block w-full rounded-md px-2.5 py-1.5 text-left text-xs text-slate-500 hover:bg-[#F4F6F9] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                      >
                        — Unassigned —
                      </button>
                      {filteredMgrOptions.map((emp) => (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() => {
                            setFManagerId(emp.id);
                            setShowFormManagerDrop(false);
                            setIsDirty(true);
                            setFormErrors((prev) => ({ ...prev, manager: '' }));
                          }}
                          className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-[#F4F6F9] ${fManagerId === emp.id ? 'bg-[#E6F1FB] font-semibold text-[#003985]' : 'text-slate-700'
                            } transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100`}
                        >
                          <div>
                            <div className="font-semibold text-[#003985]">
                              {emp.fullName}{' '}
                              <span className="font-mono text-[11px] text-[#5C5C5C]">
                                ({emp.employeeId})
                              </span>
                            </div>
                            <div className="text-[11px] text-[#5C5C5C]">{emp.designation}</div>
                          </div>
                          {fManagerId === emp.id && <Check className="h-3.5 w-3.5 text-[#ED691D]" />}
                        </button>
                      ))}
                      {filteredMgrOptions.length === 0 && (
                        <p className="px-2.5 py-3 text-center text-xs text-slate-400">
                          No active employees match your search.
                        </p>
                      )}
                    </div>
                  </div>
                )}
                {formErrors.manager && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">{formErrors.manager}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#003985]">
                  Department Status
                </label>
                <select
                  value={fStatus}
                  disabled={live}
                  onChange={(e) => {
                    setFStatus(e.target.value as DepartmentStatus);
                    setIsDirty(true);
                  }}
                  className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#003985]">
                  Department Description
                </label>
                <textarea
                  rows={4}
                  value={fDescription}
                  onChange={(e) => {
                    setFDescription(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="Describe the department's responsibilities and operational scope..."
                  className="w-full rounded-lg border border-[#DDDBDA] p-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4">
              <button
                type="button"
                onClick={() => {
                  if (isDirty) setDiscardConfirm(true);
                  else setView(formReturnView);
                }}
                className="rounded-lg border border-[#DDDBDA] bg-white px-4 py-2 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#ED691D] px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                {editingDeptId ? 'Update Department' : 'Save Department'}
              </button>
            </div>
          </form>
        </div>

        {discardConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
              <h3 className="text-sm font-bold text-[#003985]">Discard Unsaved Changes?</h3>
              <p className="mt-1.5 text-xs text-[#5C5C5C]">
                You have unsaved changes in this department form. Leaving now will discard them.
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDiscardConfirm(false)}
                  className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Stay
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDiscardConfirm(false);
                    setIsDirty(false);
                    setView(formReturnView);
                  }}
                  className="rounded-md bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Discard Changes
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // =====================================================================
  // SCREEN 3: DEPARTMENT DETAILS
  // =====================================================================
  if ((view === 'details' || (view === 'form' && formReturnView === 'details')) && selectedDepartment) {
    const deptTeams = teams.filter((t) => t.departmentId === selectedDepartment.id);
    const deptEmployees = employees.filter((e) => e.departmentId === selectedDepartment.id);
    const manager = selectedDepartment.managerId
      ? employeeById.get(selectedDepartment.managerId) ?? null
      : null;

    const activeEmpCount = deptEmployees.filter((e) => e.status === 'Active').length;
    const inactiveEmpCount = deptEmployees.filter((e) => e.status === 'Inactive').length;
    const onLeaveEmpCount = deptEmployees.filter((e) => e.status === 'On Leave').length;

    const isDeptInactive = selectedDepartment.status === 'Inactive';

    // Filtered Teams
    const filteredTeams = deptTeams
      .filter((t) => {
        const q = teamSearch.trim().toLowerCase();
        if (q && !t.name.toLowerCase().includes(q) && !t.code.toLowerCase().includes(q)) {
          return false;
        }
        if (teamStatusFilter !== 'All' && t.status !== teamStatusFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const ldrA = (a.leaderId ? employeeById.get(a.leaderId)?.fullName : '') ?? '';
        const ldrB = (b.leaderId ? employeeById.get(b.leaderId)?.fullName : '') ?? '';
        const cntA = deptEmployees.filter((e) => e.teamId === a.id).length;
        const cntB = deptEmployees.filter((e) => e.teamId === b.id).length;

        let cmp = 0;
        if (teamSortField === 'name') cmp = a.name.localeCompare(b.name);
        else if (teamSortField === 'code') cmp = a.code.localeCompare(b.code);
        else if (teamSortField === 'leader') cmp = ldrA.localeCompare(ldrB);
        else if (teamSortField === 'totalEmployees') cmp = cntA - cntB;
        else if (teamSortField === 'status') cmp = a.status.localeCompare(b.status);
        return teamSortAsc ? cmp : -cmp;
      });
    const teamTotalPages = Math.max(1, Math.ceil(filteredTeams.length / 10));
    const safeTeamPage = Math.min(teamPage, teamTotalPages);
    const paginatedTeams = filteredTeams.slice(
      (safeTeamPage - 1) * 10,
      safeTeamPage * 10,
    );

    // Filtered Department Employees
    const filteredDeptEmps = deptEmployees
      .filter((e) => {
        const q = deptEmpSearch.trim().toLowerCase();
        if (
          q &&
          !e.fullName.toLowerCase().includes(q) &&
          !e.employeeId.toLowerCase().includes(q)
        ) {
          return false;
        }
        if (deptEmpTeamFilter === 'Unassigned' && e.teamId !== null) return false;
        if (
          deptEmpTeamFilter !== 'All' &&
          deptEmpTeamFilter !== 'Unassigned' &&
          e.teamId !== deptEmpTeamFilter
        ) {
          return false;
        }
        if (deptEmpStatusFilter !== 'All' && e.status !== deptEmpStatusFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const tA = (a.teamId ? teamById.get(a.teamId)?.name : '') ?? '';
        const tB = (b.teamId ? teamById.get(b.teamId)?.name : '') ?? '';
        let cmp = 0;
        if (deptEmpSortField === 'employeeId') cmp = a.employeeId.localeCompare(b.employeeId);
        else if (deptEmpSortField === 'fullName') cmp = a.fullName.localeCompare(b.fullName);
        else if (deptEmpSortField === 'designation') cmp = a.designation.localeCompare(b.designation);
        else if (deptEmpSortField === 'team') cmp = tA.localeCompare(tB);
        else if (deptEmpSortField === 'joiningDate') cmp = a.joiningDate.localeCompare(b.joiningDate);
        else if (deptEmpSortField === 'status') cmp = a.status.localeCompare(b.status);
        return deptEmpSortAsc ? cmp : -cmp;
      });
    const empTotalPages = Math.max(1, Math.ceil(filteredDeptEmps.length / 10));
    const safeEmpPage = Math.min(deptEmpPage, empTotalPages);
    const paginatedDeptEmps = filteredDeptEmps.slice(
      (safeEmpPage - 1) * 10,
      safeEmpPage * 10,
    );

    // Eligible active employees for Team Leader / Team Members (belonging to this department)
    const eligibleDeptEmployees = employees.filter(
      (e) => e.departmentId === selectedDepartment.id && e.status === 'Active',
    );
    const eligibleMembersForTeam = eligibleDeptEmployees.filter(
      (e) => e.teamId === null || e.teamId === editingTeamId,
    );

    // Assign Employee modal candidates (active, not already in this department)
    const assignableCandidates = employees.filter((e) => {
      if (e.status === 'Inactive') return false;
      if (e.departmentId === selectedDepartment.id) return false;
      const q = assignSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        e.fullName.toLowerCase().includes(q) ||
        e.employeeId.toLowerCase().includes(q) ||
        e.designation.toLowerCase().includes(q)
      );
    });

    const DETAIL_TABS: DetailsTab[] = ['Overview', 'Teams', 'Employees', 'Activity'];

    return (
      <div className="space-y-4">
        {/* Back button */}
        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            onClick={() => setView('list')}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Departments
          </button>
        </div>

        {/* 3.1 Department Profile Header */}
        <div className="rounded-[10px] border border-[#D4D4D4] bg-white p-5 shadow-xs">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#003985] text-white">
                <Building2 className="h-7 w-7" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl font-bold text-[#003985]">
                    {selectedDepartment.name}
                  </h1>
                  <span className="rounded-md bg-[#F4F6F9] px-2 py-0.5 font-mono text-xs font-semibold text-[#003985] ring-1 ring-[#D4D4D4]">
                    {selectedDepartment.code}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${DEPT_STATUS_BADGE[selectedDepartment.status]}`}
                  >
                    {selectedDepartment.status}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#5C5C5C]">
                  <span>
                    <strong className="text-[#003985]">Manager:</strong>{' '}
                    {manager ? `${manager.fullName} (${manager.employeeId})` : 'Unassigned'}
                  </span>
                  <span>
                    <strong className="text-[#003985]">Total Teams:</strong> {deptTeams.length}
                  </span>
                  <span>
                    <strong className="text-[#003985]">Total Employees:</strong>{' '}
                    {deptEmployees.length}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openEditDepartment(selectedDepartment, 'details')}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                <PencilLine className="h-3.5 w-3.5" />
                Edit Department
              </button>
            </div>
          </div>

          {isDeptInactive && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>
                This department is currently <strong>Inactive</strong>. Creating new teams or assigning new employees is disabled until the department is activated.
              </span>
            </div>
          )}
        </div>

        {/* 3.2 Department Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-x-6 bg-white pt-3 shadow-[0_0_0_100vmax_#ffffff] [clip-path:inset(0_-100vmax)]">
          {(live ? ['Overview'] as DetailsTab[] : DETAIL_TABS).map((tab) => {
            const active = detailsTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setDetailsTab(tab)}
                className={`relative whitespace-nowrap pb-3 text-sm font-semibold transition-colors ${active
                  ? 'text-[#003985]'
                  : 'text-[#6B85B0] hover:text-[#003985]'
                  }`}
              >
                {tab}
                {tab === 'Teams' && (
                  <span
                    className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${active ? 'bg-[#E6F1FB] text-[#003985]' : 'bg-[#F4F6F9] text-[#5C5C5C]'
                      }`}
                  >
                    {deptTeams.length}
                  </span>
                )}
                {tab === 'Employees' && (
                  <span
                    className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${active ? 'bg-[#E6F1FB] text-[#003985]' : 'bg-[#F4F6F9] text-[#5C5C5C]'
                      }`}
                  >
                    {deptEmployees.length}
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

        {/* TAB 1: OVERVIEW */}
        {detailsTab === 'Overview' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* 4.1 Department Information Card */}
            <div className="rounded-[10px] border border-[#D4D4D4] bg-white p-5 shadow-xs lg:col-span-2">
              <h2 className="mb-3 border-b border-[#F1F1F1] pb-2 text-sm font-bold text-[#003985]">
                Department Information
              </h2>
              <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-medium text-[#5C5C5C]">Department Name</p>
                  <p className="mt-0.5 font-semibold text-[#003985]">
                    {selectedDepartment.name}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#5C5C5C]">Department Code</p>
                  <p className="mt-0.5 font-mono font-semibold text-[#003985]">
                    {selectedDepartment.code}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#5C5C5C]">Department Manager</p>
                  <p className="mt-0.5 font-semibold text-[#003985]">
                    {manager ? manager.fullName : 'Unassigned'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#5C5C5C]">Department Status</p>
                  <span
                    className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${DEPT_STATUS_BADGE[selectedDepartment.status]}`}
                  >
                    {selectedDepartment.status}
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#5C5C5C]">Created Date</p>
                  <p className="mt-0.5 font-semibold text-[#003985]">
                    {formatDateNice(selectedDepartment.createdAt)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#5C5C5C]">Last Updated Date</p>
                  <p className="mt-0.5 font-semibold text-[#003985]">
                    {formatDateNice(selectedDepartment.updatedAt)}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-[11px] font-medium text-[#5C5C5C]">Description</p>
                  <p className="mt-1 leading-relaxed text-[#444444]">
                    {selectedDepartment.description || 'No description provided.'}
                  </p>
                </div>
              </div>

              {/* 4.2 Department Statistics */}
              <h3 className="mb-3 mt-6 border-b border-[#F1F1F1] pb-2 text-sm font-bold text-[#003985]">
                Department Statistics
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {[
                  { label: 'Total Employees', value: deptEmployees.length, bg: '#E6F1FB', fg: '#0C447C', Icon: Users },
                  { label: 'Total Teams', value: deptTeams.length, bg: '#EEF0FB', fg: '#3730A3', Icon: UsersRound },
                  { label: 'Active Employees', value: activeEmpCount, bg: '#E1F5EE', fg: '#085041', Icon: UserCheck },
                  { label: 'Inactive Employees', value: inactiveEmpCount, bg: '#F3F4F6', fg: '#374151', Icon: UserMinus },
                  { label: 'On Leave', value: onLeaveEmpCount, bg: '#FDEBDD', fg: '#9A3F10', Icon: Clock },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    style={{ background: stat.bg, color: stat.fg }}
                    className="group relative flex min-h-[96px] flex-col justify-between overflow-hidden rounded-[14px] p-4 shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-3 -right-2 opacity-15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-30 motion-reduce:transition-none"
                    >
                      <stat.Icon className="h-16 w-16" />
                    </span>
                    <div className="text-2xl font-bold leading-tight">{stat.value}</div>
                    <div className="mt-1.5 text-[11px] font-semibold">{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* 4.3 Department Manager Card */}
            <div className="rounded-[10px] border border-[#D4D4D4] bg-white p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between border-b border-[#F1F1F1] pb-2">
                <h2 className="text-sm font-bold text-[#003985]">Department Manager</h2>
                <button
                  type="button"
                  onClick={() => {
                    setPendingManagerId(selectedDepartment.managerId);
                    setChangeManagerSearch('');
                    setShowChangeManagerModal(true);
                  }}
                  className="rounded-md border border-[#003985] px-2.5 py-1 text-[11px] font-semibold text-[#003985] hover:bg-[#E6F1FB] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Change Manager
                </button>
              </div>

              {manager ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#003985] text-sm font-bold text-white">
                      {manager.photoUrl ? (
                        <img
                          src={manager.photoUrl}
                          alt={manager.fullName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        initialsOf(manager.fullName)
                      )}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[#003985]">{manager.fullName}</p>
                      <p className="text-xs text-[#5C5C5C]">{manager.designation}</p>
                      <p className="mt-0.5 font-mono text-[11px] font-semibold text-[#0176D3]">
                        {manager.employeeId}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2 border-t border-[#F1F1F1] pt-3 text-xs">
                    <div className="flex items-center gap-2 text-[#444444]">
                      <Mail className="h-3.5 w-3.5 text-[#005e85]" />
                      <span>{manager.email}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[#444444]">
                      <Phone className="h-3.5 w-3.5 text-[#005e85]" />
                      <span>{manager.phone}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-[#D4D4D4] bg-[#F8FAFC] p-6 text-center">
                  <Users className="mx-auto mb-2 h-8 w-8 text-slate-400" />
                  <p className="text-xs font-semibold text-[#003985]">No Manager Assigned</p>
                  <p className="mt-1 text-[11px] text-[#5C5C5C]">
                    Assign an active employee as the manager of this department.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: TEAMS */}
        {detailsTab === 'Teams' && (
          <div className="space-y-3">
            <div className={TB_BAR}>
              <div className="flex flex-1 flex-wrap items-center gap-3">
                <h2 className="text-sm font-bold text-[#003985]">Teams</h2>
                <div className={TB_SEARCH_WRAP}>
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={teamSearch}
                    onChange={(e) => {
                      setTeamSearch(e.target.value);
                      setTeamPage(1);
                    }}
                    placeholder="Search team name or code..."
                    className={TB_SEARCH_INPUT}
                  />
                </div>

              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isDeptInactive}
                  onClick={openAddTeamModal}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15] disabled:cursor-not-allowed disabled:opacity-50 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Team
                </button>
                <ToolbarActions
                  table="Departments-0"
                  onRefresh={() => {
                    setTeamSearch('');
                    setTeamStatusFilter('All');
                    setTeamPage(1);
                    notify('Teams list refreshed.');
                  }}
                  sort={{
                    options: [
                      { id: 'name', label: 'Team Name' },
                      { id: 'code', label: 'Team Code' },
                      { id: 'leader', label: 'Team Leader' },
                      { id: 'totalEmployees', label: 'Total Employees' },
                      { id: 'status', label: 'Status' },
                    ],
                    value: teamSortField,
                    asc: teamSortAsc,
                    onPick: (id) => {
                      if (teamSortField === id) setTeamSortAsc((p) => !p);
                      else {
                        setTeamSortField(id as TeamSortField);
                        setTeamSortAsc(true);
                      }
                      setTeamPage(1);
                    },
                  }}
                  filters={<><select
                    value={teamStatusFilter}
                    onChange={(e) => {
                      setTeamStatusFilter(e.target.value as 'All' | DepartmentStatus);
                      setTeamPage(1);
                    }}
                    className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]"
                  >
                    <option value="All">All Status</option>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select></>}
                  onClear={() => {
                    setTeamStatusFilter('All');
                    setTeamPage(1);
                  }}
                  filterActive={teamStatusFilter !== 'All'}
                  onDelete={(ids, table) => { if (table === 'Departments-0') setTeams((prev) => prev.filter((r) => !ids.includes(String(r.id)))); }}
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
              <table data-bulk="Departments-0" className="w-full min-w-[740px] text-left text-xs">
                <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                  <tr className="divide-x divide-[#D4D4D4]"><th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label="Select all rows" onChange={(e) => { const on = e.currentTarget.checked; e.currentTarget.closest('table')?.querySelectorAll<HTMLInputElement>('input[data-row]').forEach((box) => { box.checked = on; }); }} /></th>
                    <th className="w-16 px-3 py-2.5">Sr. No.</th>
                    {(
                      [
                        { label: 'Team Name', field: 'name' },
                        { label: 'Team Code', field: 'code' },
                        { label: 'Team Leader', field: 'leader' },
                        { label: 'Total Employees', field: 'totalEmployees' },
                        { label: 'Status', field: 'status' },
                      ] as { label: string; field: TeamSortField }[]
                    ).map((col) => (
                      <th
                        key={col.field}
                        onClick={() => {
                          if (teamSortField === col.field) setTeamSortAsc((p) => !p);
                          else {
                            setTeamSortField(col.field);
                            setTeamSortAsc(true);
                          }
                        }}
                        className="cursor-pointer border-l border-[#D4D4D4] px-3 py-2.5 hover:bg-slate-200/60"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {col.label}
                          <ArrowUpDown className="h-3 w-3 text-slate-400" />
                        </span>
                      </th>
                    ))}
                    <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4D4D4] bg-white">
                  {paginatedTeams.map((team, idx) => {
                    const leader = team.leaderId ? employeeById.get(team.leaderId) : null;
                    const count = deptEmployees.filter((e) => e.teamId === team.id).length;
                    return (
                      <tr
                        key={team.id}
                        onClick={() => setViewingTeam(team)}
                        className="cursor-pointer transition hover:bg-[#F4F6F9]/80"
                      ><td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" data-row value={team.id} aria-label="Select row" /></td>
                        <td className="px-3 py-2.5 text-black">
                          {(safeTeamPage - 1) * 10 + idx + 1}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-black">
                          {team.name}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">
                          {team.code}
                        </td>
                        <td className="px-3 py-2.5 text-black">
                          {leader ? `${leader.fullName} (${leader.employeeId})` : 'Unassigned'}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-black">{count}</td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${DEPT_STATUS_BADGE[team.status]}`}
                          >
                            {team.status}
                          </span>
                        </td>
                        <td
                          className="relative px-2 py-2.5 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setOpenTeamMenuId((prev) =>
                                prev === team.id ? null : team.id,
                              )
                            }
                            aria-label={`Actions for ${team.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C5C5C] hover:bg-[#F3F3F3] hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                          {openTeamMenuId === team.id && (
                            <div className="absolute right-8 top-2 z-40 w-44 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 text-left shadow-xl">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenTeamMenuId(null);
                                  setViewingTeam(team);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                View Team
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenTeamMenuId(null);
                                  openEditTeamModal(team);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                              >
                                <PencilLine className="h-3.5 w-3.5" />
                                Edit Team
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenTeamMenuId(null);
                                  setTeamStatusConfirm({
                                    team,
                                    nextStatus: team.status === 'Active' ? 'Inactive' : 'Active',
                                  });
                                }}
                                className={`flex w-full items-center gap-2 border-t border-[#F1F1F1] px-3 py-1.5 text-xs font-medium ${team.status === 'Active'
                                  ? 'text-red-600 hover:bg-red-50'
                                  : 'text-emerald-700 hover:bg-emerald-50'
                                  }`}
                              >
                                {team.status === 'Active' ? (
                                  <>
                                    <UserMinus className="h-3.5 w-3.5" />
                                    Deactivate Team
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="h-3.5 w-3.5" />
                                    Activate Team
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {paginatedTeams.length === 0 && (
                    <tr>
                      <td colSpan={8} className="bg-white py-10 text-center text-xs text-[#5C5C5C]">
                        No teams found in this department.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: EMPLOYEES */}
        {detailsTab === 'Employees' && (
          <div className="space-y-3">
            <div className="flex flex-col gap-3 rounded-lg border border-[#D4D4D4] bg-white px-4 py-3 shadow-xs sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-wrap items-center gap-3">
                <h2 className="text-sm font-bold text-[#003985]">Employees</h2>
                <div className="relative w-full sm:w-60">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={deptEmpSearch}
                    onChange={(e) => {
                      setDeptEmpSearch(e.target.value);
                      setDeptEmpPage(1);
                    }}
                    placeholder="Search employee name or ID..."
                    className="w-full rounded-md border border-[#D4D4D4] py-2 pl-9 pr-3 text-xs focus:border-[#003985] focus:outline-none"
                  />
                </div>
                <select
                  value={deptEmpTeamFilter}
                  onChange={(e) => {
                    setDeptEmpTeamFilter(e.target.value);
                    setDeptEmpPage(1);
                  }}
                  className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]"
                >
                  <option value="All">All Teams</option>
                  <option value="Unassigned">Unassigned Team</option>
                  {deptTeams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <select
                  value={deptEmpStatusFilter}
                  onChange={(e) => {
                    setDeptEmpStatusFilter(e.target.value as 'All' | EmployeeStatus);
                    setDeptEmpPage(1);
                  }}
                  className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]"
                >
                  <option value="All">All Status</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                  <option value="On Leave">On Leave</option>
                </select>
              </div>

              <button
                type="button"
                disabled={isDeptInactive}
                onClick={openAssignEmployeesModal}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15] disabled:cursor-not-allowed disabled:opacity-50 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Assign Employee
              </button>
            </div>

            <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                  <tr className="divide-x divide-[#D4D4D4]"><th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label="Select all rows" onChange={(e) => { const on = e.currentTarget.checked; e.currentTarget.closest('table')?.querySelectorAll<HTMLInputElement>('input[data-row]').forEach((box) => { box.checked = on; }); }} /></th>
                    <th className="w-16 px-3 py-2.5">Sr. No.</th>
                    {(
                      [
                        { label: 'Employee ID', field: 'employeeId' },
                        { label: 'Employee Name', field: 'fullName' },
                        { label: 'Designation', field: 'designation' },
                        { label: 'Team', field: 'team' },
                        { label: 'Joining Date', field: 'joiningDate' },
                        { label: 'Status', field: 'status' },
                      ] as { label: string; field: EmpSortField }[]
                    ).map((col) => (
                      <th
                        key={col.field}
                        onClick={() => {
                          if (deptEmpSortField === col.field) setDeptEmpSortAsc((p) => !p);
                          else {
                            setDeptEmpSortField(col.field);
                            setDeptEmpSortAsc(true);
                          }
                        }}
                        className="cursor-pointer border-l border-[#D4D4D4] px-3 py-2.5 hover:bg-slate-200/60"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {col.label}
                          <ArrowUpDown className="h-3 w-3 text-slate-400" />
                        </span>
                      </th>
                    ))}
                    <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4D4D4] bg-white">
                  {paginatedDeptEmps.map((emp, idx) => {
                    const empTeam = emp.teamId ? teamById.get(emp.teamId) : null;
                    return (
                      <tr key={emp.id} className="transition hover:bg-[#F4F6F9]/80"><td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" data-row aria-label="Select row" /></td>
                        <td className="px-3 py-2.5 text-black">
                          {(safeEmpPage - 1) * 10 + idx + 1}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">
                          {emp.employeeId}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-black">
                          {emp.fullName}
                        </td>
                        <td className="px-3 py-2.5 text-black">{emp.designation}</td>
                        <td className="px-3 py-2.5 text-black">
                          {empTeam ? empTeam.name : <span className="text-slate-400">Unassigned</span>}
                        </td>
                        <td className="px-3 py-2.5 text-black">
                          {formatDateNice(emp.joiningDate)}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${EMP_STATUS_BADGE[emp.status]}`}
                          >
                            {emp.status}
                          </span>
                        </td>
                        <td className="relative px-2 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenEmpMenuId((prev) =>
                                prev === emp.id ? null : emp.id,
                              )
                            }
                            aria-label={`Actions for ${emp.fullName}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C5C5C] hover:bg-[#F3F3F3] hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                          {openEmpMenuId === emp.id && (
                            <div className="absolute right-8 top-2 z-40 w-48 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 text-left shadow-xl">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenEmpMenuId(null);
                                  setViewingEmployee(emp);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                View Employee Profile
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenEmpMenuId(null);
                                  setChangeTeamEmp(emp);
                                  setChangeTeamTargetId(emp.teamId ?? '');
                                }}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                              >
                                <UsersRound className="h-3.5 w-3.5" />
                                Change Team
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenEmpMenuId(null);
                                  setRemoveEmpConfirm(emp);
                                }}
                                className="flex w-full items-center gap-2 border-t border-[#F1F1F1] px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                              >
                                <UserMinus className="h-3.5 w-3.5" />
                                Remove from Department
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {paginatedDeptEmps.length === 0 && (
                    <tr>
                      <td colSpan={9} className="bg-white py-10 text-center text-xs text-[#5C5C5C]">
                        No employees assigned matching the current criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: ACTIVITY */}
        {detailsTab === 'Activity' && (
          <div className="rounded-[10px] border border-[#D4D4D4] bg-white p-5 shadow-xs">
            <h2 className="mb-4 flex items-center gap-2 border-b border-[#F1F1F1] pb-2 text-sm font-bold text-[#003985]">
              <History className="h-4 w-4 text-[#ED691D]" />
              Department Activity Timeline
            </h2>
            {selectedDepartment.activities.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#5C5C5C]">
                No activity recorded yet.
              </p>
            ) : (
              <div className="relative space-y-4 pl-6 before:absolute before:bottom-2 before:left-2 before:top-2 before:w-0.5 before:bg-[#D4D4D4]">
                {selectedDepartment.activities.map((act) => (
                  <div key={act.id} className="relative">
                    <span className="absolute -left-[21px] top-1 h-3 w-3 rounded-full border-2 border-white bg-[#ED691D] ring-2 ring-[#FDEBDD]" />
                    <div className="rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3">
                      <p className="text-xs font-semibold text-[#003985]">
                        {act.description}
                      </p>
                      <p className="mt-1 text-[11px] text-[#5C5C5C]">
                        {act.dateTime} &bull; Performed by <strong>{act.user}</strong>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Change Manager Modal */}
        {showChangeManagerModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#F1F1F1] pb-3">
                <h3 className="text-sm font-bold text-[#003985]">Change Department Manager</h3>
                <button
                  type="button"
                  onClick={() => setShowChangeManagerModal(false)}
                  className="text-slate-400 hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3">
                <input
                  type="text"
                  value={changeManagerSearch}
                  onChange={(e) => setChangeManagerSearch(e.target.value)}
                  placeholder="Search active employee by name, ID, designation..."
                  className="h-9 w-full rounded-md border border-[#D4D4D4] px-3 text-xs focus:border-[#003985] focus:outline-none"
                />
                <div className="mt-2 max-h-60 space-y-1 overflow-y-auto">
                  {employees
                    .filter((e) => {
                      if (e.status === 'Inactive') return false;
                      const q = changeManagerSearch.toLowerCase();
                      return (
                        e.fullName.toLowerCase().includes(q) ||
                        e.employeeId.toLowerCase().includes(q) ||
                        e.designation.toLowerCase().includes(q)
                      );
                    })
                    .map((emp) => (
                      <button
                        key={emp.id}
                        type="button"
                        onClick={() => setPendingManagerId(emp.id)}
                        className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs ${pendingManagerId === emp.id
                          ? 'border-[#ED691D] bg-[#FFF1E8]'
                          : 'border-[#E5E7EB] hover:bg-[#F4F6F9]'
                          } transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100`}
                      >
                        <div>
                          <p className="font-semibold text-[#003985]">
                            {emp.fullName} ({emp.employeeId})
                          </p>
                          <p className="text-[11px] text-[#5C5C5C]">{emp.designation}</p>
                        </div>
                        {pendingManagerId === emp.id && (
                          <Check className="h-4 w-4 text-[#ED691D]" />
                        )}
                      </button>
                    ))}
                </div>
              </div>
              <div className="mt-4 flex justify-end gap-2 border-t border-[#F1F1F1] pt-3">
                <button
                  type="button"
                  onClick={() => setShowChangeManagerModal(false)}
                  className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (live) {
                      void updateHrDepartment(selectedDepartment.id, { managerId: pendingManagerId }).then((saved) => {
                        setDepartments((current) => current.map((item) => item.id === saved.id ? mapDepartment(saved) : item));
                        setShowChangeManagerModal(false);
                        notify('Department manager updated.');
                      }).catch((error) => notify(error instanceof Error ? error.message : 'Manager update failed', 'error'));
                      return;
                    }
                    const mgrName = pendingManagerId
                      ? employeeById.get(pendingManagerId)?.fullName ?? 'Unassigned'
                      : 'Unassigned';
                    setDepartments((prev) =>
                      prev.map((d) =>
                        d.id === selectedDepartment.id
                          ? { ...d, managerId: pendingManagerId, updatedAt: todayISO() }
                          : d,
                      ),
                    );
                    addDepartmentActivity(
                      selectedDepartment.id,
                      `Department manager changed to ${mgrName}.`,
                    );
                    notify(`Department manager updated to ${mgrName}.`);
                    setShowChangeManagerModal(false);
                  }}
                  className="rounded-md bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Confirm
                </button>
              </div>
            </div>
          </div>
        )}

        {/* View Team Details Modal */}
        {viewingTeam && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#F1F1F1] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#003985]">{viewingTeam.name}</h3>
                  <p className="font-mono text-[11px] text-[#5C5C5C]">{viewingTeam.code}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingTeam(null)}
                  className="text-slate-400 hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[11px] text-[#5C5C5C]">Team Leader</span>
                    <p className="font-semibold text-[#003985]">
                      {viewingTeam.leaderId
                        ? employeeById.get(viewingTeam.leaderId)?.fullName ?? 'Unassigned'
                        : 'Unassigned'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#5C5C5C]">Status</span>
                    <p className="mt-0.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${DEPT_STATUS_BADGE[viewingTeam.status]}`}
                      >
                        {viewingTeam.status}
                      </span>
                    </p>
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-[#5C5C5C]">Description</span>
                  <p className="mt-0.5 text-[#444444]">
                    {viewingTeam.description || 'No description provided.'}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-[#003985]">
                    Assigned Team Members (
                    {deptEmployees.filter((e) => e.teamId === viewingTeam.id).length})
                  </span>
                  <div className="mt-1.5 max-h-40 space-y-1 overflow-y-auto">
                    {deptEmployees
                      .filter((e) => e.teamId === viewingTeam.id)
                      .map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between rounded-md bg-[#F8FAFC] px-3 py-1.5"
                        >
                          <span className="font-medium text-[#003985]">
                            {m.fullName} ({m.employeeId})
                          </span>
                          <span className="text-[11px] text-[#5C5C5C]">{m.designation}</span>
                        </div>
                      ))}
                    {deptEmployees.filter((e) => e.teamId === viewingTeam.id).length === 0 && (
                      <p className="text-slate-400">No members assigned to this team yet.</p>
                    )}
                  </div>
                </div>
              </div>
              <div className="mt-4 flex justify-end gap-2 border-t border-[#F1F1F1] pt-3">
                <button
                  type="button"
                  onClick={() => setViewingTeam(null)}
                  className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const t = viewingTeam;
                    setViewingTeam(null);
                    openEditTeamModal(t);
                  }}
                  className="rounded-md bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Edit Team
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Add / Edit Team Modal */}
        {teamModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <form
              onSubmit={handleSaveTeam}
              className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
                <h3 className="text-lg font-bold text-[#003985]">
                  {editingTeamId ? 'Edit Team' : 'Add Team'}
                </h3>
                <button
                  type="button"
                  onClick={() => setTeamModalOpen(false)}
                  className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">Team Information</div>
              <div className="max-h-[75vh] space-y-4 overflow-y-auto px-6 py-5 text-xs">
                {teamFormError && (
                  <div className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
                    {teamFormError}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">
                      Team Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={tName}
                      onChange={(e) => {
                        setTName(e.target.value);
                        setTeamFormError('');
                      }}
                      placeholder="e.g., Core Platform"
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 outline-none focus:border-[#003985] text-[#003985]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">
                      Team Code <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={tCode}
                      onChange={(e) => {
                        setTCode(e.target.value.toUpperCase());
                        setTeamFormError('');
                      }}
                      placeholder="e.g., IT-ERP"
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 font-mono uppercase outline-none focus:border-[#003985] text-[#003985]"
                    />
                  </div>

                  {/* Team Leader */}
                  <div className="relative">
                    <label className="mb-1 block font-semibold text-[#003985]">
                      Team Leader
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowTLeaderDrop((p) => !p)}
                      className="flex h-9 w-full items-center justify-between rounded-lg border border-[#DDDBDA] bg-white px-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100 outline-none focus:border-[#003985] text-[#003985]"
                    >
                      <span className="truncate">
                        {tLeaderId && employeeById.get(tLeaderId)
                          ? `${employeeById.get(tLeaderId)!.fullName} (${employeeById.get(tLeaderId)!.employeeId})`
                          : 'Select Team Leader'}
                      </span>
                      <Search className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                    {showTLeaderDrop && (
                      <div className="absolute left-0 top-full z-40 mt-1 w-full rounded-xl border border-[#DDDBDA] bg-white p-2 shadow-xl">
                        <input
                          type="text"
                          value={tLeaderSearch}
                          onChange={(e) => setTLeaderSearch(e.target.value)}
                          placeholder="Search active employee..."
                          className="mb-1.5 h-8 w-full rounded-lg border border-[#DDDBDA] px-2 text-xs outline-none focus:border-[#003985] text-[#003985]"
                        />
                        <div className="max-h-36 overflow-y-auto">
                          {employees
                            .filter((emp) => {
                              if (emp.status !== 'Active') return false;
                              const q = tLeaderSearch.toLowerCase();
                              return (
                                emp.fullName.toLowerCase().includes(q) ||
                                emp.employeeId.toLowerCase().includes(q) ||
                                emp.designation.toLowerCase().includes(q)
                              );
                            })
                            .map((emp) => (
                              <button
                                key={emp.id}
                                type="button"
                                onClick={() => {
                                  setTLeaderId(emp.id);
                                  setShowTLeaderDrop(false);
                                }}
                                className="block w-full rounded px-2 py-1.5 text-left hover:bg-[#F4F6F9] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                              >
                                <div className="font-semibold text-[#003985]">
                                  {emp.fullName} ({emp.employeeId})
                                </div>
                                <div className="text-[11px] text-[#5C5C5C]">
                                  {emp.designation}
                                </div>
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">
                      Team Status
                    </label>
                    <select
                      value={tStatus}
                      onChange={(e) => setTStatus(e.target.value as DepartmentStatus)}
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 outline-none focus:border-[#003985] text-[#003985]"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Team Description
                  </label>
                  <textarea
                    rows={2}
                    value={tDescription}
                    onChange={(e) => setTDescription(e.target.value)}
                    placeholder="Describe team focus and responsibilities..."
                    className="w-full rounded-lg border border-[#DDDBDA] p-2.5 outline-none focus:border-[#003985]"
                  />
                </div>

                {/* Assign Employees Multi-select */}
                <div className="relative">
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Assign Employees (Active department members not in another team)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowTMemberDrop((p) => !p)}
                    className="flex h-9 w-full items-center justify-between rounded-lg border border-[#DDDBDA] bg-white px-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100 outline-none focus:border-[#003985] text-[#003985]"
                  >
                    <span>
                      {tMemberIds.length > 0
                        ? `${tMemberIds.length} employee(s) selected`
                        : 'Select employees for this team'}
                    </span>
                    <Search className="h-3.5 w-3.5 text-slate-400" />
                  </button>

                  {showTMemberDrop && (
                    <div className="mt-1 rounded-xl border border-[#DDDBDA] bg-white p-2 shadow-lg">
                      <input
                        type="text"
                        value={tMemberSearch}
                        onChange={(e) => setTMemberSearch(e.target.value)}
                        placeholder="Search by employee name or ID..."
                        className="mb-1.5 h-8 w-full rounded-lg border border-[#DDDBDA] px-2.5 text-xs outline-none focus:border-[#003985] text-[#003985]"
                      />
                      <div className="max-h-36 space-y-1 overflow-y-auto">
                        {eligibleMembersForTeam
                          .filter((e) => {
                            const q = tMemberSearch.toLowerCase();
                            return (
                              e.fullName.toLowerCase().includes(q) ||
                              e.employeeId.toLowerCase().includes(q)
                            );
                          })
                          .map((emp) => {
                            const checked = tMemberIds.includes(emp.id);
                            return (
                              <label
                                key={emp.id}
                                className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 hover:bg-[#F4F6F9]"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setTMemberIds((prev) =>
                                      checked
                                        ? prev.filter((x) => x !== emp.id)
                                        : [...prev, emp.id],
                                    )
                                  }
                                  className="h-3.5 w-3.5 accent-[#ED691D]"
                                />
                                <span className="font-medium text-[#003985]">
                                  {emp.fullName} ({emp.employeeId})
                                </span>
                                <span className="text-[11px] text-[#5C5C5C]">
                                  — {emp.designation}
                                </span>
                              </label>
                            );
                          })}
                        {eligibleMembersForTeam.length === 0 && (
                          <p className="py-2 text-center text-[11px] text-slate-400">
                            No available unassigned active employees in this department.
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {tMemberIds.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {tMemberIds.map((id) => {
                        const emp = employeeById.get(id);
                        if (!emp) return null;
                        return (
                          <span
                            key={id}
                            className="inline-flex items-center gap-1 rounded-full bg-[#E6F1FB] px-2.5 py-1 text-[11px] font-semibold text-[#003985]"
                          >
                            {emp.fullName} ({emp.employeeId})
                            <button
                              type="button"
                              onClick={() =>
                                setTMemberIds((prev) => prev.filter((x) => x !== id))
                              }
                              className="text-[#003985]/70 hover:text-red-600 transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4">
                <button
                  type="button"
                  onClick={() => setTeamModalOpen(false)}
                  className="rounded-lg border border-[#DDDBDA] bg-white px-4 py-2 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#ED691D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  {editingTeamId ? 'Update Team' : 'Save Team'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Team Deactivate / Activate Confirm */}
        {teamStatusConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
              <h3 className="text-sm font-bold text-[#003985]">
                {teamStatusConfirm.nextStatus === 'Inactive'
                  ? 'Deactivate Team?'
                  : 'Activate Team?'}
              </h3>
              <p className="mt-1.5 text-xs text-[#5C5C5C]">
                Are you sure you want to mark{' '}
                <strong>{teamStatusConfirm.team.name}</strong> as{' '}
                {teamStatusConfirm.nextStatus}?
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTeamStatusConfirm(null)}
                  className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const { team, nextStatus } = teamStatusConfirm;
                    setTeams((prev) =>
                      prev.map((t) =>
                        t.id === team.id ? { ...t, status: nextStatus } : t,
                      ),
                    );
                    addDepartmentActivity(
                      selectedDepartment.id,
                      `Team "${team.name}" marked ${nextStatus}.`,
                    );
                    notify(`Team "${team.name}" is now ${nextStatus}.`);
                    setTeamStatusConfirm(null);
                  }}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-semibold text-white ${teamStatusConfirm.nextStatus === 'Inactive'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                    } transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100`}
                >
                  Confirm
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Assign Employee to Department Modal */}
        {assignModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-2xl overflow-hidden rounded-xl bg-white shadow-2xl">
              <div className="flex items-center justify-between bg-[#003985] px-5 py-3 text-white">
                <h3 className="text-sm font-bold">
                  Assign Employees to {selectedDepartment.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="text-white/80 hover:text-white transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 p-5 text-xs">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={assignSearch}
                      onChange={(e) => setAssignSearch(e.target.value)}
                      placeholder="Search active employee by name, ID, designation..."
                      className="h-9 w-full rounded-md border border-[#D4D4D4] pl-9 pr-3 focus:border-[#003985] focus:outline-none"
                    />
                  </div>
                  <div>
                    <select
                      value={assignTargetTeamId}
                      onChange={(e) => setAssignTargetTeamId(e.target.value)}
                      className="h-9 w-full rounded-md border border-[#D4D4D4] bg-white px-3 text-[#003985]"
                    >
                      <option value="">Assign to Team (Optional)</option>
                      {deptTeams
                        .filter((t) => t.status === 'Active')
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.code})
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <div className="max-h-64 overflow-y-auto rounded-lg border border-[#D4D4D4]">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 border-b border-[#D4D4D4] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                      <tr className="divide-x divide-[#D4D4D4]">
                        <th className="w-10 px-3 py-2" />
                        <th className="px-3 py-2">Employee ID</th>
                        <th className="px-3 py-2">Employee Name</th>
                        <th className="px-3 py-2">Designation</th>
                        <th className="px-3 py-2">Current Department</th>
                        <th className="px-3 py-2">Current Team</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {assignableCandidates.map((emp) => {
                        const checked = assignSelectedIds.includes(emp.id);
                        const curDept = emp.departmentId
                          ? deptById.get(emp.departmentId)?.name ?? '—'
                          : 'Unassigned';
                        const curTeam = emp.teamId
                          ? teamById.get(emp.teamId)?.name ?? '—'
                          : '—';
                        return (
                          <tr
                            key={emp.id}
                            onClick={() =>
                              setAssignSelectedIds((prev) =>
                                checked
                                  ? prev.filter((x) => x !== emp.id)
                                  : [...prev, emp.id],
                              )
                            }
                            className="cursor-pointer hover:bg-[#F4F6F9]"
                          >
                            <td className="px-3 py-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => { }}
                                className="h-3.5 w-3.5 accent-[#ED691D]"
                              />
                            </td>
                            <td className="px-3 py-2 font-mono text-[11px] font-semibold text-black">
                              {emp.employeeId}
                            </td>
                            <td className="px-3 py-2 font-semibold text-black">
                              {emp.fullName}
                            </td>
                            <td className="px-3 py-2 text-black">{emp.designation}</td>
                            <td className="px-3 py-2 text-black">{curDept}</td>
                            <td className="px-3 py-2 text-black">{curTeam}</td>
                          </tr>
                        );
                      })}
                      {assignableCandidates.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            No eligible active employees available to assign.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#D4D4D4] bg-[#F8FAFC] px-5 py-3">
                <span className="text-xs text-[#5C5C5C]">
                  {assignSelectedIds.length} employee(s) selected
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAssignModalOpen(false)}
                    className="rounded-md border border-[#D4D4D4] bg-white px-4 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={assignSelectedIds.length === 0}
                    onClick={handleConfirmAssignEmployees}
                    className="rounded-md bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#d65b15] disabled:opacity-50 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                  >
                    Assign to Department
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Confirm Moving Employees From Another Department */}
        {moveConfirmPending && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
              <h3 className="text-sm font-bold text-[#003985]">
                Move Employees From Another Department?
              </h3>
              <p className="mt-1.5 text-xs text-[#5C5C5C]">
                The following selected employee(s) currently belong to another department and will be moved to{' '}
                <strong>{selectedDepartment.name}</strong>:
              </p>
              <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto rounded-md bg-[#F8FAFC] p-2.5 text-xs text-[#003985]">
                {moveConfirmPending.movingEmployees.map((emp) => (
                  <li key={emp.id}>
                    • <strong>{emp.fullName}</strong> ({emp.employeeId}) — currently in{' '}
                    {emp.departmentId ? deptById.get(emp.departmentId)?.name : 'another department'}
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMoveConfirmPending(null)}
                  className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() =>
                    executeEmployeeAssignment(moveConfirmPending.allSelectedIds)
                  }
                  className="rounded-md bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Confirm Move
                </button>
              </div>
            </div>
          </div>
        )}

        {/* View Employee Profile Modal */}
        {viewingEmployee && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#F1F1F1] pb-3">
                <h3 className="text-sm font-bold text-[#003985]">Employee Profile</h3>
                <button
                  type="button"
                  onClick={() => setViewingEmployee(null)}
                  className="text-slate-400 hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 space-y-3 text-xs">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#003985] text-sm font-bold text-white">
                    {initialsOf(viewingEmployee.fullName)}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[#003985]">
                      {viewingEmployee.fullName}
                    </p>
                    <p className="text-[#5C5C5C]">
                      {viewingEmployee.designation} &bull; {viewingEmployee.employeeId}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 border-t border-[#F1F1F1] pt-3">
                  <div>
                    <span className="text-[11px] text-[#5C5C5C]">Department</span>
                    <p className="font-semibold text-[#003985]">
                      {selectedDepartment.name}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#5C5C5C]">Team</span>
                    <p className="font-semibold text-[#003985]">
                      {viewingEmployee.teamId
                        ? teamById.get(viewingEmployee.teamId)?.name ?? 'Unassigned'
                        : 'Unassigned'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#5C5C5C]">Email</span>
                    <p className="font-semibold text-[#003985]">{viewingEmployee.email}</p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#5C5C5C]">Phone</span>
                    <p className="font-semibold text-[#003985]">{viewingEmployee.phone}</p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#5C5C5C]">Joining Date</span>
                    <p className="font-semibold text-[#003985]">
                      {formatDateNice(viewingEmployee.joiningDate)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#5C5C5C]">Status</span>
                    <p className="mt-0.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${EMP_STATUS_BADGE[viewingEmployee.status]}`}
                      >
                        {viewingEmployee.status}
                      </span>
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-4 flex justify-end border-t border-[#F1F1F1] pt-3">
                <button
                  type="button"
                  onClick={() => setViewingEmployee(null)}
                  className="rounded-md bg-[#003985] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Change Team Modal */}
        {changeTeamEmp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
              <h3 className="text-sm font-bold text-[#003985]">Change Team Assignment</h3>
              <p className="mt-1 text-xs text-[#5C5C5C]">
                Select a team for <strong>{changeTeamEmp.fullName}</strong> inside{' '}
                <strong>{selectedDepartment.name}</strong>.
              </p>
              <select
                value={changeTeamTargetId}
                onChange={(e) => setChangeTeamTargetId(e.target.value)}
                className="mt-3 h-9 w-full rounded-md border border-[#D4D4D4] bg-white px-3 text-xs text-[#003985]"
              >
                <option value="">Unassigned (No Team)</option>
                {deptTeams
                  .filter((t) => t.status === 'Active')
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.code})
                    </option>
                  ))}
              </select>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setChangeTeamEmp(null)}
                  className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextTeamName = changeTeamTargetId
                      ? teamById.get(changeTeamTargetId)?.name ?? 'Unassigned'
                      : 'Unassigned';
                    setEmployees((prev) =>
                      prev.map((e) =>
                        e.id === changeTeamEmp.id
                          ? { ...e, teamId: changeTeamTargetId || null }
                          : e,
                      ),
                    );
                    addDepartmentActivity(
                      selectedDepartment.id,
                      `${changeTeamEmp.fullName} assigned to team: ${nextTeamName}.`,
                    );
                    notify(`Updated team for ${changeTeamEmp.fullName}.`);
                    setChangeTeamEmp(null);
                  }}
                  className="rounded-md bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Remove Employee from Department Confirmation */}
        {removeEmpConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
              <h3 className="text-sm font-bold text-[#003985]">
                Remove from Department?
              </h3>
              <p className="mt-1.5 text-xs text-[#5C5C5C]">
                Remove <strong>{removeEmpConfirm.fullName}</strong> from{' '}
                <strong>{selectedDepartment.name}</strong>? Their team assignment inside this department will also be cleared, while keeping their employee record intact.
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRemoveEmpConfirm(null)}
                  className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmployees((prev) =>
                      prev.map((e) =>
                        e.id === removeEmpConfirm.id
                          ? { ...e, departmentId: null, teamId: null }
                          : e,
                      ),
                    );
                    addDepartmentActivity(
                      selectedDepartment.id,
                      `Employee ${removeEmpConfirm.fullName} (${removeEmpConfirm.employeeId}) removed from department.`,
                    );
                    notify(`${removeEmpConfirm.fullName} removed from department.`);
                    setRemoveEmpConfirm(null);
                  }}
                  className="rounded-md bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Remove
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
        {view === 'form' && renderFormOverlay()}
      </div>
    );
  }

  // =====================================================================
  // SCREEN 1: DEPARTMENTS LIST
  // =====================================================================
  const summaryCards: {
    label: string;
    value: number;
    bg: string;
    fg: string;
    Icon: typeof Building2;
    onClick?: () => void;
  }[] = [
      {
        label: 'Total Departments',
        value: summaryCounts.totalDepartments,
        bg: '#E6F1FB',
        fg: '#0C447C',
        Icon: Building2,
        onClick: () => {
          setFilterStatus('All');
          setFilterEmpCount('All');
          setPage(1);
        },
      },
      {
        label: 'Total Teams',
        value: summaryCounts.totalTeams,
        bg: '#EEF0FB',
        fg: '#3730A3',
        Icon: UsersRound,
      },
      {
        label: 'Total Employees',
        value: summaryCounts.totalAssignedEmployees,
        bg: '#E1F5EE',
        fg: '#085041',
        Icon: Users,
      },
      {
        label: 'Unassigned Employees',
        value: summaryCounts.unassignedEmployees,
        bg: '#FDEBDD',
        fg: '#9A3F10',
        Icon: UserMinus,
      },
    ];

  const currentSortLabel =
    DEPT_COLUMNS.find((c) => c.field === sortField)?.label ?? 'Department Name';
  const selectedFilterMgr =
    filterManagerId !== 'All' ? employeeById.get(filterManagerId) : null;

  return (
    <div className="space-y-4">
      {liveError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{liveError}</p>}
      {/* 1.1 Page Header */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Departments</h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAddDepartment}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Department
          </button>
        </div>
      </div>

      {/* 1.2 Department Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summaryCards.map(({ label, value, bg, fg, Icon, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            style={{ background: bg, color: fg }}
            className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-[14px] p-5 text-left shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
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
        ))}
      </div>

      {/* Sub-info */}
      <p className="px-1 text-xs text-[#5C5C5C]">
        {filteredDepartments.length} items &bull; Sorted by {currentSortLabel} (
        {sortAsc ? 'A–Z' : 'Z–A'}) &bull; Filtered by {filterStatus}
      </p>

      {/* 1.3 Opportunities-style Toolbar Row */}
      <div className="relative flex flex-col gap-3 rounded-lg border border-[#D4D4D4] bg-white px-3 py-3 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4">
        <div className="relative w-full min-w-0 sm:min-w-[220px] sm:flex-1 sm:max-w-md">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search by department name, code, or manager..."
            className="w-full rounded-md border border-[#D4D4D4] bg-white py-2 pl-9 pr-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#003985] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setPage(1);
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ToolbarActions
            table="Departments-1"
            onRefresh={() => {
              clearFilters();
              setShowSortMenu(false);
              setShowColMenu(false);
              setShowFilterPanel(false);
              if (live) {
                void Promise.all([listHrDepartments(), listHrTeams(), listHrEmployees()]).then(([departmentRows, teamRows, employeeRows]) => {
                  setDepartments(departmentRows.filter((row) => !row.archived).map(mapDepartment));
                  setTeams(teamRows.filter((row) => !row.archived).map((row) => ({
                    id: row.id, departmentId: row.departmentId, name: row.name, code: row.code ?? '',
                    description: row.description ?? '', leaderId: row.managerId, status: row.status,
                    createdAt: row.createdAt.slice(0, 10),
                  })));
                  setEmployees(employeeRows.filter((row) => !row.archived).map((row) => ({
                    id: row.id, employeeId: row.employeeCode, fullName: `${row.firstName} ${row.lastName}`,
                    designation: row.designation ?? '', email: row.email, phone: row.phone ?? '',
                    joiningDate: row.joiningDate ?? '', status: row.employmentStatus,
                    departmentId: row.departmentId, teamId: teamRows.find((team) => team.employeeIds.includes(row.id))?.id ?? null,
                  })));
                  setLiveError('');
                }).catch((error) => setLiveError(error instanceof Error ? error.message : 'Department refresh failed'));
                return;
              }
              notify('Departments list refreshed.');
            }}
            columns={{
              all: DEPT_COLUMNS.map((c) => c.label),
              visible: DEPT_COLUMNS.filter((c) => visibleCols.includes(c.field)).map((c) => c.label),
              onToggle: (label) => {
                const col = DEPT_COLUMNS.find((c) => c.label === label);
                if (col) toggleColumn(col.field);
              },
            }}
            sort={{
              options: DEPT_COLUMNS.map((c) => ({ id: c.field, label: c.label })),
              value: sortField,
              asc: sortAsc,
              onPick: (id) => handleSort(id as DeptSortField),
            }}
            onFilter={() => setShowFilterPanel(true)}
            onClear={clearFilters}
            filterActive={activeFilterCount > 0}
            onDelete={(ids, table) => {
              if (table !== 'Departments-1') return;
              if (!live) { setDepartments((prev) => prev.filter((r) => !ids.includes(String(r.id)))); return; }
              if (ids.length !== 1) { notify('Archive one department at a time.', 'error'); return; }
              void archiveHrDepartment(String(ids[0])).then(() => {
                setDepartments((prev) => prev.filter((r) => !ids.includes(String(r.id))));
                notify('Departments archived.');
              }).catch((error) => notify(error instanceof Error ? error.message : 'Department archive failed', 'error'));
            }}
          />

          {/* Filter (opens on hover) */}
          <div
            className="relative -ml-2"
            onMouseEnter={() => {
              setShowFilterPanel(true);
              setShowSortMenu(false);
              setShowColMenu(false);
            }}
            onMouseLeave={() => setShowFilterPanel(false)}
          >
            <button
              type="button"
              onClick={() => {
                setShowFilterPanel(true);
                setShowSortMenu(false);
                setShowColMenu(false);
              }}
              title="Filter"
              aria-label="Filter"
              className={`!hidden relative flex h-8 w-8 items-center justify-center rounded-full border transition ${activeFilterCount > 0 || showFilterPanel
                ? 'border-[#ED691D] bg-[#ED691D]/10 text-[#ED691D]'
                : 'border-[#D4D4D4] bg-[#FFFFFF] text-[#005e85] hover:bg-[#F4F6F9]'
                } transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100`}
            >
              <Filter className="h-3.5 w-3.5" />
              {activeFilterCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#ED691D] text-[9px] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {(
              <div
                aria-hidden={!showFilterPanel}
                className={`absolute right-0 top-10 z-40 w-72 origin-top-right rounded-xl border border-[#DDDBDA] bg-white p-4 text-xs shadow-xl transition-all duration-200 ease-out before:absolute before:-top-2 before:left-0 before:h-2 before:w-full before:content-[''] motion-reduce:transition-none ${showFilterPanel
                  ? 'visible translate-y-0 scale-100 opacity-100'
                  : 'invisible -translate-y-1 scale-95 opacity-0'
                  }`}
              >
                <div className="mb-3 flex items-center justify-between border-b border-[#F1F1F1] pb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#003985]">
                    Filter Departments
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowFilterPanel(false)}
                    className="rounded p-0.5 text-slate-400 hover:bg-[#F4F6F9] hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="space-y-3">
                  {/* Searchable Manager Dropdown */}
                  <div className="relative">
                    <label className="mb-1 block text-[11px] font-semibold text-[#003985]">
                      Department Manager
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowFilterManagerDrop((p) => !p)}
                      className="flex h-8 w-full items-center justify-between rounded-md border border-[#D4D4D4] bg-white px-2.5 text-left text-xs text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                    >
                      <span className="truncate">
                        {selectedFilterMgr ? selectedFilterMgr.fullName : 'All Managers'}
                      </span>
                      <Search className="h-3 w-3 text-slate-400" />
                    </button>
                    {showFilterManagerDrop && (
                      <div className="absolute left-0 top-full z-50 mt-1 w-full rounded-lg border border-[#DDDBDA] bg-white p-2 shadow-xl">
                        <input
                          type="text"
                          value={filterManagerSearch}
                          onChange={(e) => setFilterManagerSearch(e.target.value)}
                          placeholder="Search manager..."
                          className="mb-1.5 h-7 w-full rounded border border-[#D4D4D4] px-2 text-xs"
                        />
                        <div className="max-h-36 overflow-y-auto">
                          <button
                            type="button"
                            onClick={() => {
                              setFilterManagerId('All');
                              setShowFilterManagerDrop(false);
                              setPage(1);
                            }}
                            className="block w-full rounded px-2 py-1 text-left text-xs hover:bg-[#F4F6F9] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                          >
                            All Managers
                          </button>
                          {employees
                            .filter((e) => {
                              const q = filterManagerSearch.toLowerCase();
                              return (
                                e.fullName.toLowerCase().includes(q) ||
                                e.employeeId.toLowerCase().includes(q)
                              );
                            })
                            .map((emp) => (
                              <button
                                key={emp.id}
                                type="button"
                                onClick={() => {
                                  setFilterManagerId(emp.id);
                                  setShowFilterManagerDrop(false);
                                  setPage(1);
                                }}
                                className="block w-full rounded px-2 py-1 text-left text-xs text-[#003985] hover:bg-[#F4F6F9] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                              >
                                {emp.fullName} ({emp.employeeId})
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#003985]">
                      Department Status
                    </label>
                    <select
                      value={filterStatus}
                      onChange={(e) => {
                        setFilterStatus(e.target.value as 'All' | DepartmentStatus);
                        setPage(1);
                      }}
                      className="h-8 w-full rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]"
                    >
                      <option value="All">All Status</option>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#003985]">
                      Employee Count
                    </label>
                    <select
                      value={filterEmpCount}
                      onChange={(e) => {
                        setFilterEmpCount(e.target.value as EmployeeCountFilter);
                        setPage(1);
                      }}
                      className="h-8 w-full rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]"
                    >
                      <option value="All">All</option>
                      <option value="0">No Employees</option>
                      <option value="1-10">1–10 Employees</option>
                      <option value="11-25">11–25 Employees</option>
                      <option value="25+">More than 25 Employees</option>
                    </select>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#F1F1F1] pt-3">
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-md border border-[#D4D4D4] px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                  >
                    Clear Filters
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFilterPanel(false)}
                    className="rounded-md bg-[#ED691D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 1.4 Department Directory Table */}
      <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
        <table data-bulk="Departments-1" className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
            <tr className="divide-x divide-[#D4D4D4]"><th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label="Select all rows" onChange={(e) => { const on = e.currentTarget.checked; e.currentTarget.closest('table')?.querySelectorAll<HTMLInputElement>('input[data-row]').forEach((box) => { box.checked = on; }); }} /></th>
              <th className="w-16 px-3 py-2.5">Sr. No.</th>
              {DEPT_COLUMNS.filter((c) => visibleCols.includes(c.field)).map((col) => (
                <th
                  key={col.field}
                  onClick={() => handleSort(col.field)}
                  className="cursor-pointer border-l border-[#D4D4D4] px-3 py-2.5 hover:bg-slate-200/60"
                >
                  <span className="inline-flex items-center gap-1.5">
                    {col.label}
                    {renderSortIcon(col.field)}
                  </span>
                </th>
              ))}
              <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
            </tr>
          </thead>

          <tbody className="divide-y divide-[#D4D4D4] bg-white">
            {paginatedDepartments.map((dept, idx) => {
              const mgr = dept.managerId ? employeeById.get(dept.managerId) : null;
              const stats = deptStatsMap.get(dept.id) ?? { teamCount: 0, empCount: 0 };
              return (
                <tr
                  key={dept.id}
                  onClick={() => {
                    setSelectedDeptId(dept.id);
                    setDetailsTab('Overview');
                    setView('details');
                  }}
                  className="cursor-pointer transition hover:bg-[#F4F6F9]/80"
                ><td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" data-row value={dept.id} aria-label="Select row" /></td>
                  <td className="px-3 py-2.5 text-black">
                    {(safePage - 1) * rowsPerPage + idx + 1}
                  </td>
                  {visibleCols.includes('name') && (
                    <td className="px-3 py-2.5 font-semibold text-black">
                      {dept.name}
                    </td>
                  )}
                  {visibleCols.includes('code') && (
                    <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">
                      {dept.code}
                    </td>
                  )}
                  {visibleCols.includes('manager') && (
                    <td className="px-3 py-2.5 text-black">
                      {mgr ? (
                        `${mgr.fullName} (${mgr.employeeId})`
                      ) : (
                        <span className="text-slate-400">Unassigned</span>
                      )}
                    </td>
                  )}
                  {visibleCols.includes('totalTeams') && (
                    <td className="px-3 py-2.5 font-semibold text-black">
                      {stats.teamCount}
                    </td>
                  )}
                  {visibleCols.includes('totalEmployees') && (
                    <td className="px-3 py-2.5 font-semibold text-black">
                      {stats.empCount}
                    </td>
                  )}
                  {visibleCols.includes('status') && (
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${DEPT_STATUS_BADGE[dept.status]}`}
                      >
                        {dept.status}
                      </span>
                    </td>
                  )}
                  <td
                    className="relative px-2 py-2.5 text-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenRowMenuId((prev) =>
                          prev === dept.id ? null : dept.id,
                        )
                      }
                      aria-label={`Actions for ${dept.name}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C5C5C] hover:bg-[#F3F3F3] hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>

                    {openRowMenuId === dept.id && (
                      <div className="absolute right-8 top-2 z-40 w-48 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 text-left shadow-xl">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenRowMenuId(null);
                            setSelectedDeptId(dept.id);
                            setDetailsTab('Overview');
                            setView('details');
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View Department
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenRowMenuId(null);
                            openEditDepartment(dept, 'list');
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                        >
                          <PencilLine className="h-3.5 w-3.5" />
                          Edit Department
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenRowMenuId(null);
                            setDeptStatusConfirm({
                              dept,
                              nextStatus: dept.status === 'Active' ? 'Inactive' : 'Active',
                            });
                          }}
                          disabled={live}
                          className={`flex w-full items-center gap-2 border-t border-[#F1F1F1] px-3 py-1.5 text-xs font-medium ${dept.status === 'Active'
                            ? 'text-red-600 hover:bg-red-50'
                            : 'text-emerald-700 hover:bg-emerald-50'
                            }`}
                        >
                          {dept.status === 'Active' ? (
                            <>
                              <UserMinus className="h-3.5 w-3.5" />
                              Deactivate Department
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" />
                              Activate Department
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {filteredDepartments.length === 0 && (
          <div className="flex flex-col items-center justify-center bg-white py-12 text-center">
            <EmptyBoxIllustration />
            <p className="mt-3 text-sm font-bold text-[#003985]">
              No departments found.
            </p>
            <p className="mt-1 text-xs text-[#5C5C5C]">
              Try adjusting your search or filter criteria.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 rounded-md border border-[#003985] px-4 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#E6F1FB] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Pagination */}
      {filteredDepartments.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4D4D4] bg-white px-4 py-2.5 text-xs text-[#5C5C5C]">
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <select
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(Number(e.target.value));
                setPage(1);
              }}
              className="h-7 rounded border border-[#D4D4D4] bg-white px-2 text-xs text-[#003985]"
            >
              {[5, 10, 25, 50].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <span>
              Showing {(safePage - 1) * rowsPerPage + 1}–
              {Math.min(safePage * rowsPerPage, filteredDepartments.length)} of{' '}
              {filteredDepartments.length}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded border border-[#D4D4D4] px-2.5 py-1 text-xs font-medium text-[#003985] hover:bg-[#F3F3F3] disabled:opacity-40 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPage(n)}
                className={`h-7 min-w-[28px] rounded px-2 text-xs font-semibold ${n === safePage
                  ? 'bg-[#003985] text-white'
                  : 'text-[#003985] hover:bg-[#F3F3F3]'
                  } transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100`}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage === totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded border border-[#D4D4D4] px-2.5 py-1 text-xs font-medium text-[#003985] hover:bg-[#F3F3F3] disabled:opacity-40 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Department Deactivate / Activate Confirmation */}
      {deptStatusConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-[#003985]">
              {deptStatusConfirm.nextStatus === 'Inactive'
                ? 'Deactivate Department?'
                : 'Activate Department?'}
            </h3>
            <p className="mt-1.5 text-xs text-[#5C5C5C]">
              Are you sure you want to change{' '}
              <strong>{deptStatusConfirm.dept.name}</strong> status to{' '}
              <strong>{deptStatusConfirm.nextStatus}</strong>?
              {deptStatusConfirm.nextStatus === 'Inactive' &&
                ' Creating new teams or assigning new employees will be disabled while keeping existing records intact.'}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeptStatusConfirm(null)}
                className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmToggleDeptStatus}
                className={`rounded-md px-4 py-1.5 text-xs font-semibold text-white ${deptStatusConfirm.nextStatus === 'Inactive'
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
                  } transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100`}
              >
                Confirm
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
      {view === 'form' && renderFormOverlay()}
    </div>
  );
}

export default Departments;
