import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type ReactNode,
} from 'react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import { archiveHrEmployee, createHrEmployee, listHrDepartments, listHrEmployees, setHrEmployeeStatus, updateHrEmployee, type HrDepartment, type HrEmployee } from '../../../api/hrDirectory';
import { ApiError, apiRequest } from '../../../api/http';
import { listResources, type ApiAllocation } from '../../../api/resources';
import { getCurrentUser } from '../../../api/auth';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudUpload,
  Columns3,
  Download,
  Eye,
  FileText,
  Filter,
  History,
  Mail,
  MapPin,
  MoreVertical,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
  UserX,
  X,
  PencilLine,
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

type EmploymentStatus = 'Active' | 'Inactive' | 'On Leave' | 'Terminated';
type EmploymentType = 'Full-time' | 'Part-time' | 'Contract' | 'Intern';
type ProfileTab = 'Overview' | 'Employment' | 'Documents' | 'Activity';
type ScreenView = 'list' | 'form' | 'profile';
type SortField =
  | 'employeeId'
  | 'fullName'
  | 'designation'
  | 'department'
  | 'manager'
  | 'joiningDate'
  | 'status';

const DIRECTORY_COLUMNS: { label: string; field: SortField }[] = [
  { label: 'Employee ID', field: 'employeeId' },
  { label: 'Employee Name', field: 'fullName' },
  { label: 'Designation', field: 'designation' },
  { label: 'Department', field: 'department' },
  { label: 'Manager', field: 'manager' },
  { label: 'Joining Date', field: 'joiningDate' },
  { label: 'Status', field: 'status' },
];

type DocCategory =
  | 'Resume / CV'
  | 'Aadhaar Card'
  | 'PAN Card'
  | 'Identity Documents'
  | 'Educational Certificates'
  | 'Experience Letter'
  | 'Appointment Letter'
  | 'Other Documents';

interface EmployeeDoc {
  id: string;
  name: string;
  category: DocCategory;
  uploadedDate: string;
  uploadedBy: string;
  fileType: string;
  url?: string;
}

interface EmployeeActivity {
  id: string;
  description: string;
  timestamp: string;
  performedBy: string;
}

interface EmployeeRecord {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  photoUrl?: string;
  dob: string;
  gender: string;
  email: string;
  phone: string;
  address: string;
  designation: string;
  department: string;
  manager: string;
  employmentType: EmploymentType;
  joiningDate: string;
  status: EmploymentStatus;
  workLocation: string;
  emergencyName: string;
  emergencyRelation: string;
  emergencyPhone: string;
  emergencyAddress: string;
  documents: EmployeeDoc[];
  activities: EmployeeActivity[];
}

const DEPARTMENTS = [
  'IT',
  'HR',
  'Sales',
  'Engineering',
  'Projects',
  'Finance',
  'Operations',
];

const DESIGNATIONS = [
  'Software Developer',
  'Sales Executive',
  'Project Manager',
  'HR Executive',
  'Engineer',
  'Finance Analyst',
  'QA Lead',
];

const WORK_LOCATIONS = [
  'Pune HQ',
  'Bengaluru',
  'Mumbai',
  'Hyderabad',
  'Remote',
];

const GENDERS = ['Male', 'Female', 'Other', 'Prefer not to say'];

const EMPLOYMENT_TYPES: EmploymentType[] = [
  'Full-time',
  'Part-time',
  'Contract',
  'Intern',
];

const EMPLOYMENT_STATUSES: EmploymentStatus[] = [
  'Active',
  'Inactive',
  'On Leave',
  'Terminated',
];

const FORM_DOC_CATEGORIES: DocCategory[] = [
  'Resume / CV',
  'Aadhaar Card',
  'PAN Card',
  'Educational Certificates',
  'Experience Letter',
  'Appointment Letter',
  'Other Documents',
];

const PROFILE_DOC_FILTERS: ('All Categories' | DocCategory)[] = [
  'All Categories',
  'Resume / CV',
  'Identity Documents',
  'Educational Certificates',
  'Experience Letter',
  'Appointment Letter',
  'Other Documents',
];

const STATUS_BADGE: Record<EmploymentStatus, string> = {
  Active: 'bg-emerald-100 text-emerald-700',
  Inactive: 'bg-slate-200 text-slate-700',
  'On Leave': 'bg-amber-100 text-amber-800',
  Terminated: 'bg-red-100 text-red-700',
};

const INITIAL_EMPLOYEES: EmployeeRecord[] = [
  {
    id: 'emp-1',
    employeeId: 'PX-1001',
    firstName: 'Sujal',
    lastName: 'Naik',
    dob: '1995-04-18',
    gender: 'Male',
    email: 'sujal.naik@pixtron.in',
    phone: '+91 98765 43210',
    address: 'Baner Road, Pune, Maharashtra 411045',
    designation: 'Project Manager',
    department: 'Projects',
    manager: 'Vikram Deshmukh',
    employmentType: 'Full-time',
    joiningDate: '2024-01-12',
    status: 'Active',
    workLocation: 'Pune HQ',
    emergencyName: 'Ramesh Naik',
    emergencyRelation: 'Father',
    emergencyPhone: '+91 98220 11223',
    emergencyAddress: 'Baner Road, Pune, Maharashtra',
    documents: [
      {
        id: 'd-1',
        name: 'Sujal_Naik_Resume.pdf',
        category: 'Resume / CV',
        uploadedDate: '2024-01-10',
        uploadedBy: 'HR Admin',
        fileType: 'PDF',
      },
      {
        id: 'd-2',
        name: 'Appointment_Letter_PX1001.pdf',
        category: 'Appointment Letter',
        uploadedDate: '2024-01-12',
        uploadedBy: 'HR Admin',
        fileType: 'PDF',
      },
    ],
    activities: [
      {
        id: 'a-2',
        description: 'Appointment Letter uploaded.',
        timestamp: '12 Jan 2024, 10:15 AM',
        performedBy: 'Priya Patel',
      },
      {
        id: 'a-1',
        description: 'Employee profile created.',
        timestamp: '12 Jan 2024, 09:30 AM',
        performedBy: 'Priya Patel',
      },
    ],
  },
  {
    id: 'emp-2',
    employeeId: 'PX-1002',
    firstName: 'Aarav',
    lastName: 'Sharma',
    dob: '1997-08-22',
    gender: 'Male',
    email: 'aarav.sharma@pixtron.in',
    phone: '+91 98201 22334',
    address: 'Indiranagar, Bengaluru, Karnataka 560038',
    designation: 'Software Developer',
    department: 'IT',
    manager: 'Sujal Naik',
    employmentType: 'Full-time',
    joiningDate: '2024-06-03',
    status: 'Active',
    workLocation: 'Bengaluru',
    emergencyName: 'Meera Sharma',
    emergencyRelation: 'Mother',
    emergencyPhone: '+91 98201 99887',
    emergencyAddress: 'Indiranagar, Bengaluru',
    documents: [
      {
        id: 'd-3',
        name: 'Aadhaar_Aarav.pdf',
        category: 'Aadhaar Card',
        uploadedDate: '2024-06-03',
        uploadedBy: 'Priya Patel',
        fileType: 'PDF',
      },
    ],
    activities: [
      {
        id: 'a-3',
        description: 'Employee profile created.',
        timestamp: '03 Jun 2024, 11:00 AM',
        performedBy: 'Priya Patel',
      },
    ],
  },
  {
    id: 'emp-3',
    employeeId: 'PX-1003',
    firstName: 'Priya',
    lastName: 'Patel',
    dob: '1994-11-05',
    gender: 'Female',
    email: 'priya.patel@pixtron.in',
    phone: '+91 97654 33445',
    address: 'Andheri West, Mumbai, Maharashtra 400053',
    designation: 'HR Executive',
    department: 'HR',
    manager: 'Vikram Deshmukh',
    employmentType: 'Full-time',
    joiningDate: '2023-09-15',
    status: 'Active',
    workLocation: 'Mumbai',
    emergencyName: 'Kiran Patel',
    emergencyRelation: 'Spouse',
    emergencyPhone: '+91 98211 44556',
    emergencyAddress: 'Andheri West, Mumbai',
    documents: [],
    activities: [
      {
        id: 'a-4',
        description: 'Employee profile created.',
        timestamp: '15 Sep 2023, 10:00 AM',
        performedBy: 'Admin',
      },
    ],
  },
  {
    id: 'emp-4',
    employeeId: 'PX-1004',
    firstName: 'Rohan',
    lastName: 'Kulkarni',
    dob: '1996-02-14',
    gender: 'Male',
    email: 'rohan.kulkarni@pixtron.in',
    phone: '+91 98450 55667',
    address: 'Kothrud, Pune, Maharashtra 411038',
    designation: 'Sales Executive',
    department: 'Sales',
    manager: 'Sujal Naik',
    employmentType: 'Full-time',
    joiningDate: '2025-02-10',
    status: 'On Leave',
    workLocation: 'Pune HQ',
    emergencyName: 'Snehal Kulkarni',
    emergencyRelation: 'Sister',
    emergencyPhone: '+91 98450 99001',
    emergencyAddress: 'Kothrud, Pune',
    documents: [],
    activities: [
      {
        id: 'a-5',
        description: 'Employment status updated to On Leave.',
        timestamp: '04 Dec 2026, 09:20 AM',
        performedBy: 'Priya Patel',
      },
      {
        id: 'a-6',
        description: 'Employee profile created.',
        timestamp: '10 Feb 2025, 10:30 AM',
        performedBy: 'Priya Patel',
      },
    ],
  },
  {
    id: 'emp-5',
    employeeId: 'PX-1005',
    firstName: 'Neha',
    lastName: 'Iyer',
    dob: '1998-07-30',
    gender: 'Female',
    email: 'neha.iyer@pixtron.in',
    phone: '+91 98401 66778',
    address: 'Gachibowli, Hyderabad, Telangana 500032',
    designation: 'Engineer',
    department: 'Engineering',
    manager: 'Sujal Naik',
    employmentType: 'Contract',
    joiningDate: '2025-05-19',
    status: 'Active',
    workLocation: 'Hyderabad',
    emergencyName: 'Suresh Iyer',
    emergencyRelation: 'Father',
    emergencyPhone: '+91 98401 77889',
    emergencyAddress: 'Gachibowli, Hyderabad',
    documents: [],
    activities: [
      {
        id: 'a-7',
        description: 'Employee profile created.',
        timestamp: '19 May 2025, 02:15 PM',
        performedBy: 'Priya Patel',
      },
    ],
  },
  {
    id: 'emp-6',
    employeeId: 'PX-1006',
    firstName: 'Karan',
    lastName: 'Verma',
    dob: '1999-12-09',
    gender: 'Male',
    email: 'karan.verma@pixtron.in',
    phone: '+91 98111 77889',
    address: 'Sector 18, Noida, Uttar Pradesh 201301',
    designation: 'Finance Analyst',
    department: 'Finance',
    manager: 'Vikram Deshmukh',
    employmentType: 'Part-time',
    joiningDate: '2024-11-01',
    status: 'Inactive',
    workLocation: 'Remote',
    emergencyName: 'Anil Verma',
    emergencyRelation: 'Father',
    emergencyPhone: '+91 98111 00112',
    emergencyAddress: 'Sector 18, Noida',
    documents: [],
    activities: [
      {
        id: 'a-8',
        description: 'Employment status updated to Inactive.',
        timestamp: '20 Nov 2026, 05:00 PM',
        performedBy: 'Priya Patel',
      },
    ],
  },
];

function fullNameOf(e: EmployeeRecord): string {
  return `${e.firstName} ${e.lastName}`.trim();
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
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

function nowStamp(): string {
  return new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function nextEmployeeId(list: EmployeeRecord[]): string {
  const nums = list
    .map((e) => Number(e.employeeId.replace(/\D/g, '')))
    .filter((n) => !Number.isNaN(n));
  const max = nums.length > 0 ? Math.max(...nums) : 1000;
  return `PX-${max + 1}`;
}

function matchesDocCategory(docCat: DocCategory, filterCat: 'All Categories' | DocCategory): boolean {
  if (filterCat === 'All Categories') return true;
  if (filterCat === 'Identity Documents') {
    return docCat === 'Identity Documents' || docCat === 'Aadhaar Card' || docCat === 'PAN Card';
  }
  return docCat === filterCat;
}

function EmployeeResources({ employeeId }: { employeeId: string }) {
  const [rows, setRows] = useState<ApiAllocation[]>([]);
  const [names, setNames] = useState(new Map<string, string>());
  const [status, setStatus] = useState<'loading' | 'ready' | 'denied' | 'error'>('loading');

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const allocations = await apiRequest<ApiAllocation[]>(`/employees/${encodeURIComponent(employeeId)}/resources`);
        const assets = allocations.length ? await listResources().catch(() => []) : [];
        if (!current) return;
        setRows(allocations);
        setNames(new Map(assets.map((asset) => [asset.id, [asset.assetTag, asset.name].join(' · ')])));
        setStatus('ready');
      } catch (error) {
        if (current) setStatus(error instanceof ApiError && error.status === 403 ? 'denied' : 'error');
      }
    })();
    return () => { current = false; };
  }, [employeeId]);

  if (status === 'denied') return null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="font-bold text-[#003985]">Allocated assets</h2>
      {status === 'loading' && <p role="status">Loading allocated assets…</p>}
      {status === 'error' && <p role="alert">Unable to load allocated assets.</p>}
      {status === 'ready' && !rows.length && <p>No active allocations.</p>}
      {status === 'ready' && rows.length > 0 && (
        <ul className="mt-2 space-y-2">
          {rows.map((row) => (
            <li key={row.id} className="rounded border border-slate-200 p-2 text-sm">
              <p className="font-semibold">{names.get(row.resourceId) ?? row.resourceId}</p>
              <p>Issued {new Date(row.issuedAt).toLocaleString()}</p>
              {row.expectedReturnAt && <p>Expected return {new Date(row.expectedReturnAt).toLocaleString()}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EmployeeAccountActions({ employee }: { employee: EmployeeRecord }) {
  const [allowed, setAllowed] = useState(false);
  const [roles, setRoles] = useState<{ id: string; code: string; name: string }[]>([]);
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [token, setToken] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setToken('');
    setNotice('');
    setError('');
  }, [employee.email]);
  useEffect(() => {
    let active = true;
    getCurrentUser().then((user) => {
      if (!active || !Array.isArray(user.roles) || !user.roles.includes('company_admin')) return;
      setAllowed(true);
      void apiRequest<{ id: string; code: string; name: string }[]>('/settings/roles').then((items) => {
        if (active) setRoles(items.filter((item) => !['super_admin', 'company_admin'].includes(item.code)));
      }).catch(() => { if (active) setError('Could not load assignable roles.'); });
    }).catch(() => { if (active) setAllowed(false); });
    return () => { active = false; };
  }, []);
  if (!allowed) return null;
  const run = (operation: () => Promise<unknown>, message: string, rateLimitMessage?: string) => {
    setBusy(true); setError(''); setNotice('');
    void operation().then(() => setNotice(message))
      .catch((cause) => setError(cause instanceof ApiError && cause.status === 429 && rateLimitMessage
        ? rateLimitMessage : cause instanceof Error ? cause.message : 'Action failed'))
      .finally(() => setBusy(false));
  };
  return <section className="rounded-xl border border-[#DDDBDA] bg-white p-5 text-sm">
    <h2 className="font-bold text-[#003985]">Employee login and mailbox</h2>
    <p className="mt-1 text-xs text-slate-600">Mailbox verification must finish before inviting a login account. Changing an unlinked employee's HR email invalidates the old proof; for a linked account, the verified login email stays separate from the HR contact email.</p>
    {notice && <p role="status" className="mt-3 text-green-700">{notice}</p>}
    {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" disabled={busy} className="rounded-md bg-[#003985] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" onClick={() => run(
        () => apiRequest(`/employees/${employee.id}/mailbox-verification`, { method: 'POST' }),
        'Verification email requested. Check the employee mailbox.',
        'Verification send limit reached. Wait 15 minutes from the recent requests before sending again.',
      )}>Send verification email</button>
      <button type="button" disabled={busy} className="rounded-md border border-red-300 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50" onClick={() => {
        if (!window.confirm('Withdraw mailbox verification? Any linked login account will be disabled and sessions revoked.')) return;
        run(() => apiRequest(`/employees/${employee.id}/mailbox-verification`, { method: 'DELETE' }), 'Mailbox verification withdrawn.');
      }}>Withdraw verification</button>
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <input aria-label="Mailbox verification token" type="password" autoComplete="off" value={token} onChange={(event) => setToken(event.target.value)} placeholder="Token from verification email" className="min-w-56 flex-1 rounded-md border border-slate-300 px-3 py-2 text-xs" />
      <button type="button" disabled={busy || !token.trim()} className="rounded-md bg-[#003985] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" onClick={() => run(
        () => apiRequest('/hr/mailbox-verification/confirm', { method: 'POST', body: { token: token.trim() } }).then(() => setToken('')),
        'Verification token accepted.',
        'Verification attempt limit reached for this connection. Wait 15 minutes from the recent attempts before confirming again.',
      )}>Confirm mailbox</button>
    </div>
    <div className="mt-4 border-t pt-3">
      <p className="mb-2 text-xs font-semibold text-[#003985]">Roles for a new login account</p>
      <div className="flex flex-wrap gap-3">{roles.map((role) => <label key={role.id} className="flex items-center gap-1 text-xs"><input type="checkbox" checked={roleIds.includes(role.id)} onChange={(event) => setRoleIds((current) => event.target.checked ? [...current, role.id] : current.filter((id) => id !== role.id))} />{role.name}</label>)}</div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy || roleIds.length === 0} className="rounded-md bg-[#ED691D] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" onClick={() => run(
          () => apiRequest('/settings/employee-accounts', { method: 'POST', body: {
            employee_id: employee.id, name: fullNameOf(employee), email: employee.email, role_ids: roleIds,
          } }), 'Login invitation requested. Check the verified mailbox.',
        )}>Invite login account</button>
        <button type="button" disabled={busy} className="rounded-md border border-[#003985] px-3 py-2 text-xs font-semibold text-[#003985] disabled:opacity-50" onClick={() => run(
          () => apiRequest(`/settings/employee-accounts/${employee.id}/reactivate`, { method: 'POST' }),
          'Account reactivation requested. Fresh login and MFA are required.',
        )}>Reactivate account</button>
      </div>
    </div>
  </section>;
}

/** Columns button + searchable "Columns" box (same on every tab). */
export function Employees() {
  const live = import.meta.env.VITE_AUTH_MODE !== 'demo';
  const [employees, setEmployees] = useState<EmployeeRecord[]>(live ? [] : INITIAL_EMPLOYEES);
  const [liveDepartments, setLiveDepartments] = useState<HrDepartment[]>([]);
  const [liveError, setLiveError] = useState('');
  const departmentOptions = live ? liveDepartments.map((item) => item.name) : DEPARTMENTS;
  const mapEmployee = (row: HrEmployee, departments = liveDepartments): EmployeeRecord => ({
    id: row.id, employeeId: row.employeeCode, firstName: row.firstName, lastName: row.lastName,
    email: row.email, phone: row.phone ?? '', designation: row.designation ?? '',
    department: departments.find((item) => item.id === row.departmentId)?.name ?? '',
    manager: employees.find((item) => item.id === row.reportingManagerId)
      ? fullNameOf(employees.find((item) => item.id === row.reportingManagerId)!) : '',
    status: row.employmentStatus,
    employmentType: (row.employmentType as EmploymentType) || 'Full-time',
    joiningDate: row.joiningDate ?? '', address: row.address ?? '', dob: '', gender: '',
    workLocation: '', emergencyName: '', emergencyRelation: '', emergencyPhone: '',
    emergencyAddress: '', documents: [], activities: [],
  });
  useEffect(() => {
    if (!live) return;
    let active = true;
    Promise.allSettled([listHrDepartments(), listHrEmployees()]).then(([departmentResult, employeeResult]) => {
      if (!active) return;
      if (employeeResult.status === 'rejected') throw employeeResult.reason;
      const departments = departmentResult.status === 'fulfilled' ? departmentResult.value : [];
      const rows = employeeResult.value;
      setLiveDepartments(departments);
      setEmployees(rows.map((row) => {
        const manager = rows.find((item) => item.id === row.reportingManagerId);
        return { ...mapEmployee(row, departments), manager: manager ? `${manager.firstName} ${manager.lastName}` : '' };
      }));
      setLiveError('');
    }).catch((error) => { if (active) setLiveError(error instanceof Error ? error.message : 'Employee directory unavailable'); });
    return () => { active = false; };
  }, [live]);
  const [view, setView] = useState<ScreenView>('list');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [profileTab, setProfileTab] = useState<ProfileTab>('Overview');

  // List states
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDepartment, setFilterDepartment] = useState('All');
  const [filterDesignation, setFilterDesignation] = useState('All');
  const [filterStatus, setFilterStatus] = useState<'All' | EmploymentStatus>('All');
  const [filterType, setFilterType] = useState<'All' | EmploymentType>('All');
  const [filterJoiningDate, setFilterJoiningDate] = useState('');
  const [sortField, setSortField] = useState<SortField>('employeeId');
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [visibleCols, setVisibleCols] = useState<SortField[]>(
    DIRECTORY_COLUMNS.map((c) => c.field),
  );

  // Confirm dialogs & modals
  const [statusConfirm, setStatusConfirm] = useState<{
    emp: EmployeeRecord;
    nextStatus: EmploymentStatus;
  } | null>(null);
  const [discardConfirm, setDiscardConfirm] = useState(false);
  const [deleteDocConfirm, setDeleteDocConfirm] = useState<EmployeeDoc | null>(null);
  const [previewDoc, setPreviewDoc] = useState<EmployeeDoc | null>(null);

  // Form states (Add / Edit)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formReturnView, setFormReturnView] = useState<'list' | 'profile'>('list');
  const [isDirty, setIsDirty] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [fEmployeeId, setFEmployeeId] = useState('');
  const [fFirstName, setFFirstName] = useState('');
  const [fLastName, setFLastName] = useState('');
  const [fPhotoUrl, setFPhotoUrl] = useState<string | undefined>(undefined);
  const [fDob, setFDob] = useState('');
  const [fGender, setFGender] = useState(GENDERS[0]);
  const [fEmail, setFEmail] = useState('');
  const [fPhone, setFPhone] = useState('');
  const [fAddress, setFAddress] = useState('');
  const [fDesignation, setFDesignation] = useState(live ? '' : DESIGNATIONS[0]);
  const [fDesignationSearch, setFDesignationSearch] = useState('');
  const [showDesigDrop, setShowDesigDrop] = useState(false);
  const [fDepartment, setFDepartment] = useState(live ? '' : DEPARTMENTS[0]);
  const [fDepartmentSearch, setFDepartmentSearch] = useState('');
  const [showDeptDrop, setShowDeptDrop] = useState(false);
  const [fManager, setFManager] = useState(live ? '' : 'Vikram Deshmukh');
  const [fEmpType, setFEmpType] = useState<EmploymentType>('Full-time');
  const [fJoiningDate, setFJoiningDate] = useState('');
  const [fStatus, setFStatus] = useState<EmploymentStatus>('Active');
  const [fLocation, setFLocation] = useState(WORK_LOCATIONS[0]);
  const [fEmergName, setFEmergName] = useState('');
  const [fEmergRel, setFEmergRel] = useState('');
  const [fEmergPhone, setFEmergPhone] = useState('');
  const [fEmergAddr, setFEmergAddr] = useState('');
  const [fDocuments, setFDocuments] = useState<EmployeeDoc[]>([]);
  const [fDocCategory, setFDocCategory] = useState<DocCategory>('Resume / CV');
  const [isDragging, setIsDragging] = useState(false);

  // Profile tab states
  const [editingEmploymentInline, setEditingEmploymentInline] = useState(false);
  const [inlineEmp, setInlineEmp] = useState({
    designation: '',
    department: '',
    manager: '',
    employmentType: 'Full-time' as EmploymentType,
    joiningDate: '',
    status: 'Active' as EmploymentStatus,
    workLocation: '',
  });
  const [docSearch, setDocSearch] = useState('');
  const [docFilterCat, setDocFilterCat] = useState<'All Categories' | DocCategory>(
    'All Categories',
  );
  const [profileDocCategory, setProfileDocCategory] =
    useState<DocCategory>('Resume / CV');

  const photoInputRef = useRef<HTMLInputElement>(null);
  const formDocInputRef = useRef<HTMLInputElement>(null);
  const profileDocInputRef = useRef<HTMLInputElement>(null);

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // Summary counts
  const counts = useMemo(() => {
    const total = employees.length;
    const active = employees.filter((e) => e.status === 'Active').length;
    const inactive = employees.filter((e) => e.status === 'Inactive').length;
    const onLeave = employees.filter((e) => e.status === 'On Leave').length;
    return { total, active, inactive, onLeave };
  }, [employees]);

  // Filtered & sorted list
  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees
      .filter((e) => {
        if (filterDepartment !== 'All' && e.department !== filterDepartment)
          return false;
        if (filterDesignation !== 'All' && e.designation !== filterDesignation)
          return false;
        if (filterStatus !== 'All' && e.status !== filterStatus) return false;
        if (filterType !== 'All' && e.employmentType !== filterType) return false;
        if (filterJoiningDate && e.joiningDate !== filterJoiningDate) return false;
        if (q) {
          const name = fullNameOf(e).toLowerCase();
          const hit =
            name.includes(q) ||
            e.employeeId.toLowerCase().includes(q) ||
            e.email.toLowerCase().includes(q) ||
            e.phone.toLowerCase().includes(q) ||
            e.designation.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const val = (rec: EmployeeRecord) =>
          sortField === 'fullName' ? fullNameOf(rec) : rec[sortField];
        const cmp = val(a).localeCompare(val(b));
        return sortAsc ? cmp : -cmp;
      });
  }, [
    employees,
    searchQuery,
    filterDepartment,
    filterDesignation,
    filterStatus,
    filterType,
    filterJoiningDate,
    sortField,
    sortAsc,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / rowsPerPage));
  const safePage = Math.min(page, totalPages);
  const paginatedEmployees = filteredEmployees.slice(
    (safePage - 1) * rowsPerPage,
    safePage * rowsPerPage,
  );

  const selectedEmployee =
    employees.find((e) => e.id === selectedId) ?? null;

  const clearFilters = () => {
    setSearchQuery('');
    setFilterDepartment('All');
    setFilterDesignation('All');
    setFilterStatus('All');
    setFilterType('All');
    setFilterJoiningDate('');
    setPage(1);
  };

  const toggleColumn = (field: SortField) => {
    setVisibleCols((prev) => {
      if (prev.includes(field)) {
        return prev.length > 1 ? prev.filter((c) => c !== field) : prev;
      }
      return DIRECTORY_COLUMNS.map((c) => c.field).filter(
        (f) => f === field || prev.includes(f),
      );
    });
  };

  const activeFilterCount =
    (filterDepartment !== 'All' ? 1 : 0) +
    (filterDesignation !== 'All' ? 1 : 0) +
    (filterStatus !== 'All' ? 1 : 0) +
    (filterType !== 'All' ? 1 : 0) +
    (filterJoiningDate !== '' ? 1 : 0);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((p) => !p);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="inline h-3 w-3 text-slate-400" />;
    }
    return sortAsc ? (
      <ArrowUp className="inline h-3 w-3 text-[#ED691D]" />
    ) : (
      <ArrowDown className="inline h-3 w-3 text-[#ED691D]" />
    );
  };

  // Open Add / Edit Form
  const openAddForm = () => {
    setEditingId(null);
    setFormReturnView('list');
    setFEmployeeId(nextEmployeeId(employees));
    setFFirstName('');
    setFLastName('');
    setFPhotoUrl(undefined);
    setFDob('');
    setFGender(GENDERS[0]);
    setFEmail('');
    setFPhone('');
    setFAddress('');
    setFDesignation(live ? '' : DESIGNATIONS[0]);
    setFDepartment(live ? '' : DEPARTMENTS[0]);
    setFManager(live ? '' : employees.length > 0 ? fullNameOf(employees[0]) : 'Vikram Deshmukh');
    setFEmpType('Full-time');
    setFJoiningDate(new Date().toISOString().slice(0, 10));
    setFStatus('Active');
    setFLocation(WORK_LOCATIONS[0]);
    setFEmergName('');
    setFEmergRel('');
    setFEmergPhone('');
    setFEmergAddr('');
    setFDocuments([]);
    setFDocCategory('Resume / CV');
    setFormErrors({});
    setIsDirty(false);
    setView('form');
  };

  const openEditForm = (emp: EmployeeRecord, returnTo: 'list' | 'profile') => {
    setEditingId(emp.id);
    setFormReturnView(returnTo);
    setFEmployeeId(emp.employeeId);
    setFFirstName(emp.firstName);
    setFLastName(emp.lastName);
    setFPhotoUrl(emp.photoUrl);
    setFDob(emp.dob);
    setFGender(emp.gender || GENDERS[0]);
    setFEmail(emp.email);
    setFPhone(emp.phone);
    setFAddress(emp.address);
    setFDesignation(emp.designation);
    setFDepartment(emp.department);
    setFManager(emp.manager);
    setFEmpType(emp.employmentType);
    setFJoiningDate(emp.joiningDate);
    setFStatus(emp.status);
    setFLocation(emp.workLocation);
    setFEmergName(emp.emergencyName);
    setFEmergRel(emp.emergencyRelation);
    setFEmergPhone(emp.emergencyPhone);
    setFEmergAddr(emp.emergencyAddress);
    setFDocuments([...emp.documents]);
    setFDocCategory('Resume / CV');
    setFormErrors({});
    setIsDirty(false);
    setOpenRowMenuId(null);
    setView('form');
  };

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setFPhotoUrl(url);
    setIsDirty(true);
    e.target.value = '';
  };

  const addFilesToFormDocs = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const today = new Date().toISOString().slice(0, 10);
    const added: EmployeeDoc[] = Array.from(files).map((file, idx) => ({
      id: `doc-${Date.now()}-${idx}`,
      name: file.name,
      category: fDocCategory,
      uploadedDate: today,
      uploadedBy: 'Sujal Naik',
      fileType: file.name.split('.').pop()?.toUpperCase() || 'FILE',
      url: URL.createObjectURL(file),
    }));
    setFDocuments((prev) => [...added, ...prev]);
    setIsDirty(true);
  };

  const handleDropDocs = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    addFilesToFormDocs(e.dataTransfer.files);
  };

  const handleDownloadDoc = (doc: EmployeeDoc) => {
    const a = document.createElement('a');
    if (doc.url) {
      a.href = doc.url;
    } else {
      const blob = new Blob([`Sample document: ${doc.name}`], {
        type: 'text/plain',
      });
      a.href = URL.createObjectURL(blob);
    }
    a.download = doc.name;
    a.click();
    notify(`Downloading ${doc.name}...`);
  };

  const handleSaveForm = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (live && !fEmployeeId.trim()) errs.employeeId = 'Employee code is required.';
    if (live && !fEmail.trim()) errs.email = 'Email is required.';
    if (!fFirstName.trim()) errs.firstName = 'First Name is required.';
    if (!fLastName.trim()) errs.lastName = 'Last Name is required.';
    if (fEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fEmail.trim())) {
      errs.email = 'Enter a valid email address.';
    }
    if (fPhone.trim() && !/^[+\d\s()-]{7,20}$/.test(fPhone.trim())) {
      errs.phone = 'Enter a valid contact number.';
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    if (live) {
      const departmentId = liveDepartments.find((item) => item.name === fDepartment)?.id ?? null;
      const reportingManagerId = employees.find((item) => item.id !== editingId && fullNameOf(item) === fManager)?.id ?? null;
      const body = {
        employeeCode: fEmployeeId.trim(), firstName: fFirstName.trim(), lastName: fLastName.trim(),
        email: fEmail.trim(), phone: fPhone.trim() || null, address: fAddress.trim() || null,
        designation: fDesignation.trim() || null, departmentId, reportingManagerId,
        employmentStatus: fStatus, employmentType: fEmpType, joiningDate: fJoiningDate || null,
      };
      void (editingId ? updateHrEmployee(editingId, body) : createHrEmployee(body))
        .then((saved) => {
          const mapped = mapEmployee(saved);
          setEmployees((current) => editingId
            ? current.map((item) => item.id === saved.id ? mapped : item)
            : [mapped, ...current]);
          setSelectedId(saved.id);
          setIsDirty(false);
          setView(editingId ? formReturnView : 'list');
          notify(editingId ? 'Employee updated successfully.' : 'Employee created successfully.');
        })
        .catch((error) => notify(error instanceof Error ? error.message : 'Employee save failed'));
      return;
    }

    const stamp = nowStamp();
    if (editingId) {
      const existing = employees.find((x) => x.id === editingId);
      const newActs: EmployeeActivity[] = [];
      if (existing) {
        if (existing.designation !== fDesignation) {
          newActs.push({
            id: `act-${Date.now()}-1`,
            description: `Designation changed from ${existing.designation} to ${fDesignation}.`,
            timestamp: stamp,
            performedBy: 'Sujal Naik',
          });
        }
        if (existing.department !== fDepartment) {
          newActs.push({
            id: `act-${Date.now()}-2`,
            description: `Department changed from ${existing.department} to ${fDepartment}.`,
            timestamp: stamp,
            performedBy: 'Sujal Naik',
          });
        }
        if (existing.manager !== fManager) {
          newActs.push({
            id: `act-${Date.now()}-3`,
            description: `Reporting manager changed to ${fManager}.`,
            timestamp: stamp,
            performedBy: 'Sujal Naik',
          });
        }
        if (existing.status !== fStatus) {
          newActs.push({
            id: `act-${Date.now()}-4`,
            description: `Employment status updated to ${fStatus}.`,
            timestamp: stamp,
            performedBy: 'Sujal Naik',
          });
        }
        if (newActs.length === 0) {
          newActs.push({
            id: `act-${Date.now()}-5`,
            description: 'Personal information updated.',
            timestamp: stamp,
            performedBy: 'Sujal Naik',
          });
        }
      }

      setEmployees((prev) =>
        prev.map((emp) =>
          emp.id === editingId
            ? {
              ...emp,
              firstName: fFirstName.trim(),
              lastName: fLastName.trim(),
              photoUrl: fPhotoUrl,
              dob: fDob,
              gender: fGender,
              email: fEmail.trim(),
              phone: fPhone.trim(),
              address: fAddress.trim(),
              designation: fDesignation,
              department: fDepartment,
              manager: fManager,
              employmentType: fEmpType,
              joiningDate: fJoiningDate,
              status: fStatus,
              workLocation: fLocation,
              emergencyName: fEmergName.trim(),
              emergencyRelation: fEmergRel.trim(),
              emergencyPhone: fEmergPhone.trim(),
              emergencyAddress: fEmergAddr.trim(),
              documents: fDocuments,
              activities: [...newActs, ...emp.activities],
            }
            : emp,
        ),
      );
      setSelectedId(editingId);
      setIsDirty(false);
      setView(formReturnView);
      notify('Employee updated successfully.');
    } else {
      const created: EmployeeRecord = {
        id: `emp-${Date.now()}`,
        employeeId: fEmployeeId,
        firstName: fFirstName.trim(),
        lastName: fLastName.trim(),
        photoUrl: fPhotoUrl,
        dob: fDob,
        gender: fGender,
        email: fEmail.trim(),
        phone: fPhone.trim(),
        address: fAddress.trim(),
        designation: fDesignation,
        department: fDepartment,
        manager: fManager,
        employmentType: fEmpType,
        joiningDate: fJoiningDate,
        status: fStatus,
        workLocation: fLocation,
        emergencyName: fEmergName.trim(),
        emergencyRelation: fEmergRel.trim(),
        emergencyPhone: fEmergPhone.trim(),
        emergencyAddress: fEmergAddr.trim(),
        documents: fDocuments,
        activities: [
          ...(fDocuments.length > 0
            ? [
              {
                id: `act-${Date.now()}-doc`,
                description: `${fDocuments.length} document(s) uploaded.`,
                timestamp: stamp,
                performedBy: 'Sujal Naik',
              },
            ]
            : []),
          {
            id: `act-${Date.now()}`,
            description: 'Employee profile created.',
            timestamp: stamp,
            performedBy: 'Sujal Naik',
          },
        ],
      };
      setEmployees((prev) => [created, ...prev]);
      setIsDirty(false);
      setView('list');
      notify('Employee created successfully.');
    }
  };

  const handleCancelForm = () => {
    if (isDirty) {
      setDiscardConfirm(true);
      return;
    }
    setView(formReturnView);
  };

  const managerOptions = Array.from(
    new Set([...(live ? [''] : ['Vikram Deshmukh']), ...employees.filter((e) => e.id !== editingId && (live ? e.status === 'Active' : true)).map((e) => fullNameOf(e))]),
  );

  // =========================================================================
  // SHARED MODALS (Preview Doc, Status Confirm, Discard Confirm, Toast)
  // =========================================================================
  const sharedOverlays = (
    <>
      {statusConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="mb-1 text-base font-bold text-[#003985]">
              {statusConfirm.nextStatus === 'Inactive'
                ? 'Deactivate Employee?'
                : 'Activate Employee?'}
            </h3>
            <p className="mb-4 text-xs text-[#5C5C5C]">
              Are you sure you want to mark{' '}
              <strong>{fullNameOf(statusConfirm.emp)}</strong> as{' '}
              <strong>{statusConfirm.nextStatus}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStatusConfirm(null)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const { emp, nextStatus } = statusConfirm;
                  if (live) {
                    void setHrEmployeeStatus(emp.id, nextStatus).then((saved) => {
                      setEmployees((current) => current.map((item) => item.id === saved.id ? mapEmployee(saved) : item));
                      setStatusConfirm(null);
                      notify(`Employee marked as ${nextStatus}.`);
                    }).catch((error) => notify(error instanceof Error ? error.message : 'Status change failed'));
                    return;
                  }
                  setEmployees((prev) =>
                    prev.map((e) =>
                      e.id === emp.id
                        ? {
                          ...e,
                          status: nextStatus,
                          activities: [
                            {
                              id: `act-${Date.now()}`,
                              description: `Employment status updated to ${nextStatus}.`,
                              timestamp: nowStamp(),
                              performedBy: 'Sujal Naik',
                            },
                            ...e.activities,
                          ],
                        }
                        : e,
                    ),
                  );
                  setStatusConfirm(null);
                  notify(`Employee marked as ${nextStatus}.`);
                }}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold text-white ${statusConfirm.nextStatus === 'Inactive'
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-[#ED691D] hover:bg-[#d85b14]'
                  } transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100`}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {discardConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="mb-1 text-base font-bold text-[#003985]">
              Discard unsaved changes?
            </h3>
            <p className="mb-4 text-xs text-[#5C5C5C]">
              You have unsaved changes. Are you sure you want to leave without
              saving?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDiscardConfirm(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiscardConfirm(false);
                  setIsDirty(false);
                  setView(formReturnView);
                }}
                className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-700 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteDocConfirm && selectedEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="mb-1 text-base font-bold text-[#003985]">
              Delete Document?
            </h3>
            <p className="mb-4 text-xs text-[#5C5C5C]">
              Remove <strong>{deleteDocConfirm.name}</strong> from{' '}
              {fullNameOf(selectedEmployee)}&apos;s documents?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteDocConfirm(null)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = deleteDocConfirm;
                  setEmployees((prev) =>
                    prev.map((e) =>
                      e.id === selectedEmployee.id
                        ? {
                          ...e,
                          documents: e.documents.filter(
                            (d) => d.id !== target.id,
                          ),
                          activities: [
                            {
                              id: `act-${Date.now()}`,
                              description: `Existing document deleted (${target.name}).`,
                              timestamp: nowStamp(),
                              performedBy: 'Sujal Naik',
                            },
                            ...e.activities,
                          ],
                        }
                        : e,
                    ),
                  );
                  setDeleteDocConfirm(null);
                  notify('Document deleted.');
                }}
                className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-700 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-[#DDDBDA] pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-[#003985]">
                  {previewDoc.name}
                </h3>
                <p className="text-[11px] text-[#5C5C5C]">
                  {previewDoc.category} &bull; {previewDoc.fileType} &bull;
                  Uploaded {formatDateNice(previewDoc.uploadedDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                aria-label="Close preview"
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex min-h-[200px] items-center justify-center rounded-xl border border-[#DDDBDA] bg-[#F8FAFC] p-4">
              {previewDoc.url &&
                ['PNG', 'JPG', 'JPEG', 'WEBP'].includes(previewDoc.fileType) ? (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.name}
                  className="max-h-72 rounded-lg object-contain"
                />
              ) : (
                <div className="text-center text-xs text-[#5C5C5C]">
                  <FileText className="mx-auto mb-2 h-10 w-10 text-[#003985]" />
                  <p className="font-semibold text-[#003985]">
                    {previewDoc.name}
                  </p>
                  <p className="mt-1">
                    Preview ready for {previewDoc.fileType} file. Use Download
                    to save locally.
                  </p>
                </div>
              )}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDownloadDoc(previewDoc)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#d85b14] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-lg border border-[#D4D4D4] px-4 py-1.5 text-xs font-semibold text-[#444444] hover:bg-[#F3F3F3] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-12 right-5 z-[60] flex items-center gap-2 rounded-lg bg-[#003985] px-4 py-2 text-xs font-medium text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-[#FBBB0D]" />
          {toast}
        </div>
      )}
    </>
  );

  // =========================================================================
  // SCREEN 2: ADD / EDIT EMPLOYEE FORM
  // =========================================================================
  if (view === 'form') {
    const filteredDepts = departmentOptions.filter((d) =>
      d.toLowerCase().includes(fDepartmentSearch.toLowerCase()),
    );
    const filteredDesigs = DESIGNATIONS.filter((d) =>
      d.toLowerCase().includes(fDesignationSearch.toLowerCase()),
    );

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleCancelForm}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Employees
            </button>
            <h1 className="text-lg font-bold text-[#003985]">
              {editingId ? 'Edit Employee' : 'Add Employee'}
            </h1>
          </div>
        </div>

        <form
          onSubmit={handleSaveForm}
          className="overflow-hidden rounded-2xl border border-[#DDDBDA] bg-white shadow-sm"
        >
          {/* 2.1 Personal Information */}
          <div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
              Personal Information
            </div>
            <div className="space-y-4 px-6 py-5 text-xs">
              <div className={live ? 'hidden' : 'flex flex-col gap-4 sm:flex-row sm:items-center'}>
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#DDDBDA] bg-[#E6F1FB] text-lg font-bold text-[#003985]">
                  {fPhotoUrl ? (
                    <img
                      src={fPhotoUrl}
                      alt="Profile preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initialsOf(`${fFirstName} ${fLastName}` || 'PX')
                  )}
                </div>
                <div className="space-y-1.5">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#003985] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#E6F1FB] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                    >
                      <CloudUpload className="h-3.5 w-3.5" />
                      {fPhotoUrl ? 'Replace Photo' : 'Upload Photo'}
                    </button>
                    {fPhotoUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setFPhotoUrl(undefined);
                          setIsDirty(true);
                        }}
                        className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                      >
                        Remove Photo
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[#5C5C5C]">
                    PNG or JPG recommended.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Employee ID
                  </label>
                  <input
                    type="text"
                    readOnly={!live}
                    value={fEmployeeId}
                    onChange={(e) => { setFEmployeeId(e.target.value); setIsDirty(true); }}
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-[#F3F3F3] px-3 font-mono text-xs text-[#5C5C5C] outline-none"
                  />
                  {formErrors.employeeId && <p className="mt-1 text-[11px] text-red-600">{formErrors.employeeId}</p>}
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">
                    First Name *
                  </label>
                  <input
                    type="text"
                    value={fFirstName}
                    onChange={(e) => {
                      setFFirstName(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="First Name"
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                  />
                  {formErrors.firstName && (
                    <p className="mt-1 text-[11px] text-red-600">
                      {formErrors.firstName}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    value={fLastName}
                    onChange={(e) => {
                      setFLastName(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="Last Name"
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                  />
                  {formErrors.lastName && (
                    <p className="mt-1 text-[11px] text-red-600">
                      {formErrors.lastName}
                    </p>
                  )}
                </div>

                <div className={live ? 'hidden' : ''}>
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={fDob}
                    onChange={(e) => {
                      setFDob(e.target.value);
                      setIsDirty(true);
                    }}
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                  />
                </div>

                <div className={live ? 'hidden' : ''}>
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Gender
                  </label>
                  <select
                    value={fGender}
                    onChange={(e) => {
                      setFGender(e.target.value);
                      setIsDirty(true);
                    }}
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                  >
                    {GENDERS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Personal Email
                  </label>
                  <input
                    type="email"
                    value={fEmail}
                    onChange={(e) => {
                      setFEmail(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="name@pixtron.in"
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                  />
                  {formErrors.email && (
                    <p className="mt-1 text-[11px] text-red-600">
                      {formErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Contact Number
                  </label>
                  <input
                    type="tel"
                    value={fPhone}
                    onChange={(e) => {
                      setFPhone(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="+91 98765 43210"
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                  />
                  {formErrors.phone && (
                    <p className="mt-1 text-[11px] text-red-600">
                      {formErrors.phone}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Address
                  </label>
                  <textarea
                    rows={2}
                    value={fAddress}
                    onChange={(e) => {
                      setFAddress(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="Full residential address..."
                    className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs text-[#003985] outline-none focus:border-[#003985]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 2.2 Employment Information */}
          <div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
              Employment Information
            </div>
            <div className="grid grid-cols-1 gap-4 px-6 py-5 text-xs sm:grid-cols-2 lg:grid-cols-3">
              {/* Searchable Designation */}
              <div className="relative">
                <label className="mb-1 block font-semibold text-[#003985]">
                  Designation
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setShowDesigDrop((p) => !p);
                    setShowDeptDrop(false);
                  }}
                  className="flex h-9 w-full items-center justify-between rounded-lg border border-[#DDDBDA] bg-white px-3 text-left text-xs text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  <span>{fDesignation}</span>
                  <Search className="h-3.5 w-3.5 text-slate-400" />
                </button>
                {showDesigDrop && (
                  <div className="absolute z-30 mt-1 w-full rounded-lg border border-[#DDDBDA] bg-white p-1.5 shadow-lg">
                    <input
                      type="text"
                      placeholder="Search designation..."
                      value={fDesignationSearch}
                      onChange={(e) => setFDesignationSearch(e.target.value)}
                      className="mb-1.5 w-full rounded border border-[#DDDBDA] px-2.5 py-1 text-xs outline-none focus:border-[#003985]"
                    />
                    <div className="max-h-36 overflow-y-auto">
                      {filteredDesigs.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            setFDesignation(d);
                            setShowDesigDrop(false);
                            setIsDirty(true);
                          }}
                          className={`block w-full rounded px-2.5 py-1.5 text-left text-xs ${fDesignation === d
                            ? 'bg-[#E6F1FB] font-semibold text-[#003985]'
                            : 'hover:bg-[#F3F3F3]'
                            } transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Searchable Department */}
              <div className="relative">
                <label className="mb-1 block font-semibold text-[#003985]">
                  Department
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setShowDeptDrop((p) => !p);
                    setShowDesigDrop(false);
                  }}
                  className="flex h-9 w-full items-center justify-between rounded-lg border border-[#DDDBDA] bg-white px-3 text-left text-xs text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  <span>{fDepartment}</span>
                  <Search className="h-3.5 w-3.5 text-slate-400" />
                </button>
                {showDeptDrop && (
                  <div className="absolute z-30 mt-1 w-full rounded-lg border border-[#DDDBDA] bg-white p-1.5 shadow-lg">
                    <input
                      type="text"
                      placeholder="Search department..."
                      value={fDepartmentSearch}
                      onChange={(e) => setFDepartmentSearch(e.target.value)}
                      className="mb-1.5 w-full rounded border border-[#DDDBDA] px-2.5 py-1 text-xs outline-none focus:border-[#003985]"
                    />
                    <div className="max-h-36 overflow-y-auto">
                      {filteredDepts.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            setFDepartment(d);
                            setShowDeptDrop(false);
                            setIsDirty(true);
                          }}
                          className={`block w-full rounded px-2.5 py-1.5 text-left text-xs ${fDepartment === d
                            ? 'bg-[#E6F1FB] font-semibold text-[#003985]'
                            : 'hover:bg-[#F3F3F3]'
                            } transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Reporting Manager
                </label>
                <select
                  value={fManager}
                  onChange={(e) => {
                    setFManager(e.target.value);
                    setIsDirty(true);
                  }}
                  className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                >
                  {managerOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Employment Type
                </label>
                <select
                  value={fEmpType}
                  onChange={(e) => {
                    setFEmpType(e.target.value as EmploymentType);
                    setIsDirty(true);
                  }}
                  className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                >
                  {EMPLOYMENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Joining Date
                </label>
                <input
                  type="date"
                  value={fJoiningDate}
                  onChange={(e) => {
                    setFJoiningDate(e.target.value);
                    setIsDirty(true);
                  }}
                  className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Employment Status
                </label>
                <select
                  value={fStatus}
                  onChange={(e) => {
                    setFStatus(e.target.value as EmploymentStatus);
                    setIsDirty(true);
                  }}
                  className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                >
                  {EMPLOYMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className={live ? 'hidden' : ''}>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Work Location
                </label>
                <select
                  value={fLocation}
                  onChange={(e) => {
                    setFLocation(e.target.value);
                    setIsDirty(true);
                  }}
                  className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                >
                  {WORK_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 2.3 Emergency Contact Details */}
          <div className={live ? 'hidden' : ''}>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
              Emergency Contact Details
            </div>
            <div className="grid grid-cols-1 gap-4 px-6 py-5 text-xs sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Emergency Contact Name
                </label>
                <input
                  type="text"
                  value={fEmergName}
                  onChange={(e) => {
                    setFEmergName(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="Contact Name"
                  className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Relationship
                </label>
                <input
                  type="text"
                  value={fEmergRel}
                  onChange={(e) => {
                    setFEmergRel(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="e.g. Father, Spouse, Sibling"
                  className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Emergency Contact Number
                </label>
                <input
                  type="tel"
                  value={fEmergPhone}
                  onChange={(e) => {
                    setFEmergPhone(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="+91 98765 00000"
                  className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Emergency Contact Address
                </label>
                <input
                  type="text"
                  value={fEmergAddr}
                  onChange={(e) => {
                    setFEmergAddr(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="Address"
                  className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                />
              </div>
            </div>
          </div>

          {/* 2.4 Employee Documents */}
          <div className={live ? 'hidden' : ''}>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
              Employee Documents
            </div>
            <div className="space-y-4 px-6 py-5 text-xs">
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-64">
                  <label className="mb-1 block font-semibold text-[#003985]">
                    Document Category
                  </label>
                  <select
                    value={fDocCategory}
                    onChange={(e) =>
                      setFDocCategory(e.target.value as DocCategory)
                    }
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                  >
                    {FORM_DOC_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  ref={formDocInputRef}
                  type="file"
                  multiple
                  onChange={(e) => {
                    addFilesToFormDocs(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => formDocInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#003985] px-4 text-xs font-semibold text-white hover:bg-[#002b66] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Select Files
                </button>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDropDocs}
                onClick={() => formDocInputRef.current?.click()}
                className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition ${isDragging
                  ? 'border-[#ED691D] bg-[#FDEBDD]/40'
                  : 'border-[#D4D4D4] bg-[#F8FAFC] hover:border-[#003985]'
                  }`}
              >
                <CloudUpload className="mx-auto mb-2 h-7 w-7 text-[#003985]" />
                <p className="font-semibold text-[#003985]">
                  Drag &amp; drop documents here, or click to browse
                </p>
                <p className="mt-1 text-[11px] text-[#5C5C5C]">
                  Supports Resume, Aadhaar, PAN, Certificates, Experience &amp;
                  Appointment Letters
                </p>
              </div>

              {fDocuments.length > 0 && (
                <div className="divide-y divide-[#ECEBEA] rounded-xl border border-[#DDDBDA]">
                  {fDocuments.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <FileText className="h-4 w-4 shrink-0 text-[#0176D3]" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#003985]">
                            {doc.name}
                          </p>
                          <p className="text-[11px] text-[#5C5C5C]">
                            {doc.category} &bull; Uploaded{' '}
                            {formatDateNice(doc.uploadedDate)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          className="rounded px-2 py-1 text-[11px] font-semibold text-[#0176D3] hover:bg-[#E6F1FB] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                        >
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadDoc(doc)}
                          className="rounded px-2 py-1 text-[11px] font-semibold text-[#003985] hover:bg-[#F3F3F3] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                        >
                          Download
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFDocuments((prev) =>
                              prev.filter((d) => d.id !== doc.id),
                            );
                            setIsDirty(true);
                          }}
                          className="rounded px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 2.5 Form Buttons */}
          <div className="flex justify-end gap-2.5 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4 text-xs">
            <button
              type="button"
              onClick={handleCancelForm}
              className="rounded-lg border border-[#D4D4D4] bg-white px-4 py-2 font-semibold text-slate-600 hover:bg-[#F3F3F3] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#ED691D] px-5 py-2 font-semibold text-white shadow-sm hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
            >
              {editingId ? 'Update Employee' : 'Save Employee'}
            </button>
          </div>
        </form>

        {sharedOverlays}
      </div>
    );
  }

  // =========================================================================
  // SCREEN 3: EMPLOYEE PROFILE
  // =========================================================================
  if (view === 'profile' && selectedEmployee) {
    const emp = selectedEmployee;
    const empName = fullNameOf(emp);
    const filteredDocs = emp.documents.filter((d) => {
      const catOk = matchesDocCategory(d.category, docFilterCat);
      const qOk =
        !docSearch.trim() ||
        d.name.toLowerCase().includes(docSearch.trim().toLowerCase());
      return catOk && qOk;
    });

    const InfoRow = ({
      label,
      value,
      className = '',
    }: {
      label: string;
      value: string;
      className?: string;
    }) => (
      <div className={`min-w-0 ${className}`}>
        <p className="text-[11px] text-[#5C5C5C]">{label}</p>
        <p className="mt-1 break-words text-xs font-semibold text-[#003985]">
          {value || '—'}
        </p>
      </div>
    );


    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => {
            setEditingEmploymentInline(false);
            setView('list');
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C5C5C] hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Employees
        </button>

        {live && <EmployeeAccountActions employee={emp} />}
        {live && <EmployeeResources key={emp.id} employeeId={emp.id} />}

        {/* 3.1 Profile Header + 3.2 Tabs */}
        <div className="overflow-hidden rounded-2xl border border-[#DDDBDA] bg-white shadow-sm">
          <div className="border-b border-slate-200">
            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#E6F1FB] text-lg font-bold text-[#003985]">
                  {emp.photoUrl ? (
                    <img src={emp.photoUrl} alt={empName} className="h-full w-full object-cover" />
                  ) : (
                    initialsOf(empName)
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-bold text-[#003985]">{empName}</h1>
                    <span className="rounded-md bg-[#F3F3F3] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#003985]">
                      {emp.employeeId}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[emp.status]}`}>
                      {emp.status}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#5C5C5C]">
                    <span className="inline-flex items-center gap-1.5">
                      <Briefcase className="h-3.5 w-3.5" />
                      {emp.designation}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5" />
                      {emp.department}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openEditForm(emp, 'profile')}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#d85b14] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                <PencilLine className="h-3.5 w-3.5" />
                Edit Profile
              </button>
            </div>

            <div className="flex flex-wrap gap-x-8 gap-y-2 border-t border-[#EEF0F3] px-5 py-3 text-xs text-[#5C5C5C]">
              <span className="inline-flex items-center gap-1.5 break-all">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                {emp.email || '—'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5" />
                {emp.phone || '—'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                {emp.workLocation}
              </span>
            </div>
          </div>

          {/* Profile Navigation Tabs */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 bg-white px-5 pt-2.5">
            {(live ? ['Overview', 'Employment'] as const : ['Overview', 'Employment', 'Documents', 'Activity'] as const).map(
              (tab) => {
                const isActive = profileTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setProfileTab(tab)}
                    className={`relative shrink-0 whitespace-nowrap pb-2.5 text-xs transition-colors sm:text-sm ${isActive
                      ? 'font-semibold text-[#003985]'
                      : 'font-medium text-slate-600 hover:text-[#003985]'
                      } transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100`}
                  >
                    {tab}
                    <span
                      className={`absolute bottom-0 left-0 h-0.5 w-full bg-[#ED691D] transition-all duration-300 ease-in-out ${isActive ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                        }`}
                    />
                  </button>
                );
              },
            )}
          </div>
        </div>

        {/* Tab Content */}
        {profileTab === 'Overview' && (
          <div className="divide-y divide-[#ECEBEA] rounded-xl border border-[#DDDBDA] bg-white shadow-xs">
            <section className="grid grid-cols-1 gap-4 p-5 md:grid-cols-[180px_1fr]">
              <h2 className="text-sm font-bold text-[#003985]">Personal Information</h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
                <InfoRow label="Employee Name" value={empName} />
                <InfoRow label="Date of Birth" value={formatDateNice(emp.dob)} />
                <InfoRow label="Gender" value={emp.gender} />
                <InfoRow label="Personal Email" value={emp.email} />
                <InfoRow label="Contact Number" value={emp.phone} />
                <InfoRow label="Address" value={emp.address} className="xl:col-span-2" />
              </div>
            </section>

            <section className="grid grid-cols-1 gap-4 p-5 md:grid-cols-[180px_1fr]">
              <h2 className="text-sm font-bold text-[#003985]">Employment Details</h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
                <InfoRow label="Employee ID" value={emp.employeeId} />
                <InfoRow label="Designation" value={emp.designation} />
                <InfoRow label="Department" value={emp.department} />
                <InfoRow label="Reporting Manager" value={emp.manager} />
                <InfoRow label="Employment Type" value={emp.employmentType} />
                <InfoRow label="Joining Date" value={formatDateNice(emp.joiningDate)} />
                <InfoRow label="Employment Status" value={emp.status} />
                <InfoRow label="Work Location" value={emp.workLocation} />
              </div>
            </section>

            <section className="grid grid-cols-1 gap-4 p-5 md:grid-cols-[180px_1fr]">
              <h2 className="text-sm font-bold text-[#003985]">Emergency Contact</h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
                <InfoRow label="Contact Name" value={emp.emergencyName} />
                <InfoRow label="Relationship" value={emp.emergencyRelation} />
                <InfoRow label="Contact Number" value={emp.emergencyPhone} />
                <InfoRow label="Address" value={emp.emergencyAddress} />
              </div>
            </section>
          </div>
        )}

        {profileTab === 'Employment' && (
          <div className="rounded-xl border border-[#DDDBDA] bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between border-b border-[#ECEBEA] pb-3">
              <h2 className="text-sm font-bold text-[#003985]">
                Employment Information
              </h2>
              {!live && !editingEmploymentInline && (
                <button
                  type="button"
                  onClick={() => {
                    setInlineEmp({
                      designation: emp.designation,
                      department: emp.department,
                      manager: emp.manager,
                      employmentType: emp.employmentType,
                      joiningDate: emp.joiningDate,
                      status: emp.status,
                      workLocation: emp.workLocation,
                    });
                    setEditingEmploymentInline(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#003985] px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#E6F1FB] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  <PencilLine className="h-3.5 w-3.5" />
                  Edit Employment Details
                </button>
              )}
            </div>

            {editingEmploymentInline ? (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">
                      Designation
                    </label>
                    <select
                      value={inlineEmp.designation}
                      onChange={(e) =>
                        setInlineEmp({
                          ...inlineEmp,
                          designation: e.target.value,
                        })
                      }
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3"
                    >
                      {DESIGNATIONS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">
                      Department
                    </label>
                    <select
                      value={inlineEmp.department}
                      onChange={(e) =>
                        setInlineEmp({
                          ...inlineEmp,
                          department: e.target.value,
                        })
                      }
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3"
                    >
                      {departmentOptions.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">
                      Reporting Manager
                    </label>
                    <select
                      value={inlineEmp.manager}
                      onChange={(e) =>
                        setInlineEmp({ ...inlineEmp, manager: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3"
                    >
                      {managerOptions.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">
                      Employment Type
                    </label>
                    <select
                      value={inlineEmp.employmentType}
                      onChange={(e) =>
                        setInlineEmp({
                          ...inlineEmp,
                          employmentType: e.target.value as EmploymentType,
                        })
                      }
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3"
                    >
                      {EMPLOYMENT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">
                      Joining Date
                    </label>
                    <input
                      type="date"
                      value={inlineEmp.joiningDate}
                      onChange={(e) =>
                        setInlineEmp({
                          ...inlineEmp,
                          joiningDate: e.target.value,
                        })
                      }
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">
                      Employment Status
                    </label>
                    <select
                      value={inlineEmp.status}
                      onChange={(e) =>
                        setInlineEmp({
                          ...inlineEmp,
                          status: e.target.value as EmploymentStatus,
                        })
                      }
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3"
                    >
                      {EMPLOYMENT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">
                      Work Location
                    </label>
                    <select
                      value={inlineEmp.workLocation}
                      onChange={(e) =>
                        setInlineEmp({
                          ...inlineEmp,
                          workLocation: e.target.value,
                        })
                      }
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3"
                    >
                      {WORK_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingEmploymentInline(false)}
                    className="rounded-lg border border-[#D4D4D4] px-4 py-1.5 font-semibold text-slate-600 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const stamp = nowStamp();
                      setEmployees((prev) =>
                        prev.map((e) =>
                          e.id === emp.id
                            ? {
                              ...e,
                              ...inlineEmp,
                              activities: [
                                {
                                  id: `act-${Date.now()}`,
                                  description: `Employment details updated (${inlineEmp.designation}, ${inlineEmp.department}, ${inlineEmp.status}).`,
                                  timestamp: stamp,
                                  performedBy: 'Sujal Naik',
                                },
                                ...e.activities,
                              ],
                            }
                            : e,
                        ),
                      );
                      setEditingEmploymentInline(false);
                      notify('Employment details updated.');
                    }}
                    className="rounded-lg bg-[#ED691D] px-4 py-1.5 font-semibold text-white hover:bg-[#d85b14] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <InfoRow label="Employee ID" value={emp.employeeId} />
                <InfoRow label="Designation" value={emp.designation} />
                <InfoRow label="Department" value={emp.department} />
                <InfoRow label="Reporting Manager" value={emp.manager} />
                <InfoRow label="Employment Type" value={emp.employmentType} />
                <InfoRow
                  label="Joining Date"
                  value={formatDateNice(emp.joiningDate)}
                />
                <InfoRow label="Employment Status" value={emp.status} />
                <InfoRow label="Work Location" value={emp.workLocation} />
              </div>
            )}
          </div>
        )}

        {profileTab === 'Documents' && (
          <div className="space-y-4 rounded-xl border border-[#DDDBDA] bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <div className="relative w-full min-w-[200px] sm:max-w-xs">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={docSearch}
                    onChange={(e) => setDocSearch(e.target.value)}
                    placeholder="Search documents by name..."
                    className="h-9 w-full rounded-md border border-[#D4D4D4] pl-9 pr-3 text-xs outline-none focus:border-[#003985]"
                  />
                </div>
                <select
                  value={docFilterCat}
                  onChange={(e) =>
                    setDocFilterCat(
                      e.target.value as 'All Categories' | DocCategory,
                    )
                  }
                  className="h-9 rounded-md border border-[#D4D4D4] bg-white px-3 text-xs text-[#003985]"
                >
                  {PROFILE_DOC_FILTERS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={profileDocCategory}
                  onChange={(e) =>
                    setProfileDocCategory(e.target.value as DocCategory)
                  }
                  aria-label="Upload category"
                  className="h-9 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]"
                >
                  {FORM_DOC_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  ref={profileDocInputRef}
                  type="file"
                  multiple
                  onChange={(e) => {
                    const files = e.target.files;
                    if (!files || files.length === 0) return;
                    const today = new Date().toISOString().slice(0, 10);
                    const added: EmployeeDoc[] = Array.from(files).map(
                      (file, idx) => ({
                        id: `doc-${Date.now()}-${idx}`,
                        name: file.name,
                        category: profileDocCategory,
                        uploadedDate: today,
                        uploadedBy: 'Sujal Naik',
                        fileType:
                          file.name.split('.').pop()?.toUpperCase() || 'FILE',
                        url: URL.createObjectURL(file),
                      }),
                    );
                    setEmployees((prev) =>
                      prev.map((item) =>
                        item.id === emp.id
                          ? {
                            ...item,
                            documents: [...added, ...item.documents],
                            activities: [
                              {
                                id: `act-${Date.now()}`,
                                description: `New document uploaded (${added.map((a) => a.name).join(', ')}).`,
                                timestamp: nowStamp(),
                                performedBy: 'Sujal Naik',
                              },
                              ...item.activities,
                            ],
                          }
                          : item,
                      ),
                    );
                    e.target.value = '';
                    notify(`${added.length} document(s) uploaded.`);
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => profileDocInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#ED691D] px-4 text-xs font-semibold text-white hover:bg-[#d85b14] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  <CloudUpload className="h-3.5 w-3.5" />
                  Upload Document
                </button>
              </div>
            </div>

            {filteredDocs.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D4D4D4] bg-[#F8FAFC] py-10 text-center">
                <EmptyBoxIllustration size={76} />
                <p className="mt-2 text-xs font-semibold text-[#003985]">
                  No documents found.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-[#D4D4D4]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#D4D4D4] bg-[#F3F3F3] text-[11px] font-semibold text-[#003985]">
                    <tr className="divide-x divide-[#D4D4D4]">
                      <th className="px-3 py-2.5">Document Name</th>
                      <th className="px-3 py-2.5">Category</th>
                      <th className="px-3 py-2.5">Uploaded Date</th>
                      <th className="px-3 py-2.5">Uploaded By</th>
                      <th className="px-3 py-2.5">File Type</th>
                      <th className="w-28 px-3 py-2.5 text-right" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEBEA] bg-white">
                    {filteredDocs.map((doc) => (
                      <tr key={doc.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-3 py-2.5 font-semibold text-black">
                          {doc.name}
                        </td>
                        <td className="px-3 py-2.5 text-black">
                          {doc.category}
                        </td>
                        <td className="px-3 py-2.5 text-black">
                          {formatDateNice(doc.uploadedDate)}
                        </td>
                        <td className="px-3 py-2.5 text-black">
                          {doc.uploadedBy}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-black">
                          {doc.fileType}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              title="Preview"
                              className="rounded p-1 text-[#0176D3] hover:bg-[#E6F1FB] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadDoc(doc)}
                              title="Download"
                              className="rounded p-1 text-[#003985] hover:bg-[#F3F3F3] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteDocConfirm(doc)}
                              title="Delete"
                              className="rounded p-1 text-red-600 hover:bg-red-50 transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {profileTab === 'Activity' && (
          <div className="rounded-xl border border-[#DDDBDA] bg-white p-5 shadow-xs">
            <h2 className="mb-4 border-b border-[#ECEBEA] pb-2 text-sm font-bold text-[#003985]">
              Activity Timeline
            </h2>
            {emp.activities.length === 0 ? (
              <p className="text-xs text-[#5C5C5C]">No activity recorded yet.</p>
            ) : (
              <ol className="relative space-y-4 border-l-2 border-[#E6F1FB] pl-5">
                {emp.activities.map((act) => (
                  <li key={act.id} className="relative">
                    <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full bg-[#ED691D] ring-4 ring-white" />
                    <p className="text-xs font-semibold text-[#003985]">
                      {act.description}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5C5C5C]">
                      <History className="mr-1 inline h-3 w-3" />
                      {act.timestamp} &bull; By {act.performedBy}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}

        {sharedOverlays}
      </div>
    );
  }

  // =========================================================================
  // SCREEN 1: EMPLOYEES LIST
  // =========================================================================
  const summaryCards: {
    label: string;
    value: number;
    statusFilterValue: 'All' | EmploymentStatus;
    bg: string;
    fg: string;
    Icon: typeof Users;
  }[] = [
      {
        label: 'Total Employees',
        value: counts.total,
        statusFilterValue: 'All',
        bg: '#E6F1FB',
        fg: '#0C447C',
        Icon: Users,
      },
      {
        label: 'Active Employees',
        value: counts.active,
        statusFilterValue: 'Active',
        bg: '#E1F5EE',
        fg: '#085041',
        Icon: UserCheck,
      },
      {
        label: 'Inactive Employees',
        value: counts.inactive,
        statusFilterValue: 'Inactive',
        bg: '#F3F4F6',
        fg: '#374151',
        Icon: UserX,
      },
      {
        label: 'On Leave',
        value: counts.onLeave,
        statusFilterValue: 'On Leave',
        bg: '#FDEBDD',
        fg: '#9A3F10',
        Icon: Clock,
      },
    ];

  const currentSortLabel =
    DIRECTORY_COLUMNS.find((c) => c.field === sortField)?.label ?? 'Employee ID';

  return (
    <div className="space-y-4">
      {liveError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{liveError}</p>}
      {/* 1.1 Page Header */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Employees</h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Employee
          </button>
        </div>
      </div>

      {/* 1.2 Employee Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summaryCards.map(({ label, value, statusFilterValue, bg, fg, Icon }) => {
          const active =
            statusFilterValue !== 'All' && filterStatus === statusFilterValue;
          return (
            <button
              key={label}
              type="button"
              onClick={() => {
                setFilterStatus(
                  statusFilterValue === 'All' || filterStatus === statusFilterValue
                    ? 'All'
                    : statusFilterValue,
                );
                setPage(1);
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
              <div className="text-3xl font-bold leading-tight tabular-nums">{value}</div>
              <div className="mt-2 text-xs font-semibold">{label}</div>
            </button>
          );
        })}
      </div>

      {/* Sub-info */}
      <p className="px-1 text-xs text-[#5C5C5C]">
        {filteredEmployees.length} items &bull; Sorted by {currentSortLabel} (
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
            placeholder="Search name, ID, email, phone, designation..."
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
            table="Employees-0"
            onRefresh={() => {
              clearFilters();
              setShowSortMenu(false);
              setShowFilterPanel(false);
              if (live) {
                void Promise.allSettled([listHrDepartments(), listHrEmployees()]).then(([departmentResult, employeeResult]) => {
                  if (employeeResult.status === 'rejected') throw employeeResult.reason;
                  const departments = departmentResult.status === 'fulfilled' ? departmentResult.value : [];
                  const rows = employeeResult.value;
                  setLiveDepartments(departments);
                  setEmployees(rows.map((row) => {
                    const manager = rows.find((item) => item.id === row.reportingManagerId);
                    return { ...mapEmployee(row, departments), manager: manager ? `${manager.firstName} ${manager.lastName}` : '' };
                  }));
                  setLiveError('');
                }).catch((error) => setLiveError(error instanceof Error ? error.message : 'Employee refresh failed'));
                return;
              }
              notify('Employees list refreshed.');
            }}
            columns={{
              all: DIRECTORY_COLUMNS.map((c) => c.label),
              visible: DIRECTORY_COLUMNS.filter((c) => visibleCols.includes(c.field)).map((c) => c.label),
              onToggle: (label) => {
                const col = DIRECTORY_COLUMNS.find((c) => c.label === label);
                if (col) toggleColumn(col.field);
              },
            }}
            sort={{
              options: DIRECTORY_COLUMNS.map((c) => ({ id: c.field, label: c.label })),
              value: sortField,
              asc: sortAsc,
              onPick: (id) => {
                handleSort(id as SortField);
                setPage(1);
              },
            }}
            onFilter={() => setShowFilterPanel(true)}
            onClear={clearFilters}
            filterActive={activeFilterCount > 0}
            onDelete={(ids, table) => {
              if (table !== 'Employees-0') return;
              if (!live) { setEmployees((prev) => prev.filter((r) => !ids.includes(String(r.id)))); return; }
              if (ids.length !== 1) { notify('Archive one employee at a time.'); return; }
              void archiveHrEmployee(String(ids[0])).then(() => {
                setEmployees((prev) => prev.filter((r) => !ids.includes(String(r.id))));
                notify('Employee records archived.');
              }).catch((error) => notify(error instanceof Error ? error.message : 'Archive failed'));
            }}
          />

          {/* Filter (opens on hover) */}
          <div
            className="relative -ml-2"
            onMouseEnter={() => {
              setShowFilterPanel(true);
              setShowSortMenu(false);
            }}
            onMouseLeave={() => setShowFilterPanel(false)}
          >
            <button
              type="button"
              onClick={() => {
                setShowFilterPanel(true);
                setShowSortMenu(false);
              }}
              title="Filter"
              aria-label="Filter"
              className={`!hidden relative inline-flex items-center justify-center rounded-md border p-2 transition ${activeFilterCount > 0 || showFilterPanel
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
                    Filter Employees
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
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#003985]">
                      Department
                    </label>
                    <select
                      value={filterDepartment}
                      onChange={(e) => {
                        setFilterDepartment(e.target.value);
                        setPage(1);
                      }}
                      className="h-8 w-full rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]"
                    >
                      <option value="All">All Departments</option>
                      {departmentOptions.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#003985]">
                      Designation
                    </label>
                    <select
                      value={filterDesignation}
                      onChange={(e) => {
                        setFilterDesignation(e.target.value);
                        setPage(1);
                      }}
                      className="h-8 w-full rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]"
                    >
                      <option value="All">All Designations</option>
                      {DESIGNATIONS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#003985]">
                      Employment Status
                    </label>
                    <select
                      value={filterStatus}
                      onChange={(e) => {
                        setFilterStatus(e.target.value as 'All' | EmploymentStatus);
                        setPage(1);
                      }}
                      className="h-8 w-full rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]"
                    >
                      <option value="All">All Status</option>
                      {EMPLOYMENT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#003985]">
                      Employment Type
                    </label>
                    <select
                      value={filterType}
                      onChange={(e) => {
                        setFilterType(e.target.value as 'All' | EmploymentType);
                        setPage(1);
                      }}
                      className="h-8 w-full rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]"
                    >
                      <option value="All">All Types</option>
                      {EMPLOYMENT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-[#003985]">
                      <Calendar className="h-3 w-3" />
                      Joining Date
                    </label>
                    <input
                      type="date"
                      value={filterJoiningDate}
                      onChange={(e) => {
                        setFilterJoiningDate(e.target.value);
                        setPage(1);
                      }}
                      className="h-8 w-full rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]"
                    />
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

      {/* 1.4 Employee Directory Table */}
      <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
        <table data-bulk="Employees-0" className="w-full min-w-[840px] text-left text-xs">
          <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
            <tr className="divide-x divide-[#D4D4D4]"><th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label="Select all rows" onChange={(e) => { const on = e.currentTarget.checked; e.currentTarget.closest('table')?.querySelectorAll<HTMLInputElement>('input[data-row]').forEach((box) => { box.checked = on; }); }} /></th>
              <th className="w-16 px-3 py-2.5">Sr. No.</th>
              {DIRECTORY_COLUMNS.filter((c) => visibleCols.includes(c.field)).map(
                (col) => (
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
                ),
              )}
              <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
            </tr>
          </thead>

          <tbody className="divide-y divide-[#D4D4D4] bg-white">
            {paginatedEmployees.map((emp, idx) => {
              const empName = fullNameOf(emp);
              return (
                <tr
                  key={emp.id}
                  onClick={() => {
                    setSelectedId(emp.id);
                    setProfileTab('Overview');
                    setEditingEmploymentInline(false);
                    setView('profile');
                  }}
                  className="cursor-pointer transition hover:bg-[#F4F6F9]/80"
                ><td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" data-row value={emp.id} aria-label="Select row" /></td>
                  <td className="px-3 py-2.5 text-black">
                    {(safePage - 1) * rowsPerPage + idx + 1}
                  </td>
                  {visibleCols.includes('employeeId') && (
                    <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">
                      {emp.employeeId}
                    </td>
                  )}
                  {visibleCols.includes('fullName') && (
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#003985] text-[10px] font-bold text-white">
                          {emp.photoUrl ? (
                            <img
                              src={emp.photoUrl}
                              alt={empName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            initialsOf(empName)
                          )}
                        </span>
                        <span className="font-semibold text-black">
                          {empName}
                        </span>
                      </div>
                    </td>
                  )}
                  {visibleCols.includes('designation') && (
                    <td className="px-3 py-2.5 text-black">
                      {emp.designation}
                    </td>
                  )}
                  {visibleCols.includes('department') && (
                    <td className="px-3 py-2.5 text-black">
                      {emp.department}
                    </td>
                  )}
                  {visibleCols.includes('manager') && (
                    <td className="px-3 py-2.5 text-black">{emp.manager}</td>
                  )}
                  {visibleCols.includes('joiningDate') && (
                    <td className="px-3 py-2.5 text-black">
                      {formatDateNice(emp.joiningDate)}
                    </td>
                  )}
                  {visibleCols.includes('status') && (
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[emp.status]}`}
                      >
                        {emp.status}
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
                          prev === emp.id ? null : emp.id,
                        )
                      }
                      aria-label={`Actions for ${empName}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C5C5C] hover:bg-[#F3F3F3] hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>

                    {openRowMenuId === emp.id && (
                      <div className="absolute right-8 top-2 z-40 w-44 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 text-left shadow-xl">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenRowMenuId(null);
                            setSelectedId(emp.id);
                            setProfileTab('Overview');
                            setEditingEmploymentInline(false);
                            setView('profile');
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(emp, 'list')}
                          className="flex w-full items-center gap-2 border-t border-[#F1F1F1] px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                        >
                          <PencilLine className="h-3.5 w-3.5" />
                          Edit Employee
                        </button>
                        {emp.status === 'Inactive' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenRowMenuId(null);
                              setStatusConfirm({ emp, nextStatus: 'Active' });
                            }}
                            className="flex w-full items-center gap-2 border-t border-[#F1F1F1] px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Activate
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenRowMenuId(null);
                              setStatusConfirm({ emp, nextStatus: 'Inactive' });
                            }}
                            className="flex w-full items-center gap-2 border-t border-[#F1F1F1] px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                            Deactivate Employee
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {filteredEmployees.length === 0 && (
          <div className="flex flex-col items-center justify-center bg-[#F8FAFC] px-4 py-14 text-center">
            <EmptyBoxIllustration size={84} />
            <p className="mt-2 text-sm font-bold text-[#003985]">
              No employees found.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#d85b14] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Pagination */}
      <div className="flex flex-col items-center justify-between gap-2 text-xs text-[#5C5C5C] sm:flex-row">
        <div>
          Showing{' '}
          {filteredEmployees.length === 0
            ? 0
            : (safePage - 1) * rowsPerPage + 1}
          –{Math.min(safePage * rowsPerPage, filteredEmployees.length)} of{' '}
          {filteredEmployees.length} records
        </div>

        <div className="flex items-center gap-2">
          <select
            value={rowsPerPage}
            onChange={(e) => {
              setRowsPerPage(Number(e.target.value));
              setPage(1);
            }}
            aria-label="Records per page"
            className="rounded-lg border border-[#D4D4D4] bg-white px-2 py-1 text-xs text-[#003985]"
          >
            {[5, 10, 25, 50].map((n) => (
              <option key={n} value={n}>
                {n} / page
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="flex items-center gap-1 rounded-lg border border-[#D4D4D4] bg-white px-2.5 py-1 disabled:opacity-40 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Previous
          </button>

          <span className="font-semibold text-[#003985]">
            {safePage} / {totalPages}
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="flex items-center gap-1 rounded-lg border border-[#D4D4D4] bg-white px-2.5 py-1 disabled:opacity-40 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {sharedOverlays}
    </div>
  );
}

export default Employees;
