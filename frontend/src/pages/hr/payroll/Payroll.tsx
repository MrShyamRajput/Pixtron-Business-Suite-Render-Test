import {
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useRef,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import {
  Columns3,
  ArrowUpDown,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  FileText,
  IndianRupee,
  Lock,
  MoreVertical,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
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

type PayrollTab =
  | 'Payroll Overview'
  | 'Salary Structures'
  | 'Payroll Processing'
  | 'Payslips'
  | 'Payments';

type PayrollLifecycleStatus =
  | 'Not Calculated'
  | 'Calculated'
  | 'Pending Approval'
  | 'Approved'
  | 'Finalized';

type PaymentStatus = 'Pending' | 'Processing' | 'Paid' | 'Failed' | 'On Hold';
type RoleView = 'HR / Admin' | 'Approver' | 'Employee';
type CalcType = 'Fixed Amount' | 'Percentage';

interface EarningComponent {
  id: string;
  name: string;
  calcType: CalcType;
  value: number;
  base: 'Basic Salary' | 'Gross Salary';
}

interface DeductionComponent {
  id: string;
  name: string;
  calcType: CalcType;
  value: number;
  base: 'Basic Salary' | 'Gross Salary';
  applicability: string;
}

interface SalaryStructure {
  id: string;
  structureId: string;
  name: string;
  department: string;
  designation: string;
  effectiveFrom: string;
  effectiveTo?: string;
  status: 'Active' | 'Inactive';
  description: string;
  earnings: EarningComponent[];
  deductions: DeductionComponent[];
}

interface PayrollEmployeeRef {
  employeeId: string;
  employeeName: string;
  department: string;
  designation: string;
  joiningDate: string;
  structureId: string;
  presentDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  overtimeHours: number;
}

interface PayrollRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  designation: string;
  joiningDate: string;
  month: number; // 1..12
  year: number;
  structureName: string;
  basicSalary: number;
  allowances: number;
  overtimePay: number;
  grossSalary: number;
  pfDeduction: number;
  ptDeduction: number;
  unpaidLeaveDeduction: number;
  otherDeductions: number;
  totalDeductions: number;
  netSalary: number;
  workingDays: number;
  presentDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  status: PayrollLifecycleStatus;
  calculatedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  approvalComments?: string;
  finalizedBy?: string;
  finalizedAt?: string;
  payslipId?: string;
  generatedDate?: string;
  paymentStatus: PaymentStatus;
  paymentDate?: string;
  paymentMethod?: string;
  transactionRef?: string;
  paymentNotes?: string;
  // Payslip-only employee details (editable from the payslip preview)
  city?: string;
  state?: string;
  gender?: string;
  fatherName?: string;
  location?: string;
  bankName?: string;
  accountNumber?: string;
  uanNumber?: string;
  pfNumber?: string;
  panNumber?: string;
  esiNumber?: string;
}

type PayslipExtraKey =
  | 'city'
  | 'state'
  | 'gender'
  | 'fatherName'
  | 'location'
  | 'bankName'
  | 'accountNumber'
  | 'uanNumber'
  | 'pfNumber'
  | 'panNumber'
  | 'esiNumber';

const MONTHS = [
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

const DEPARTMENTS = ['All', 'IT', 'HR', 'Sales', 'Engineering', 'Projects', 'Finance'];

const LIFECYCLE_BADGE: Record<PayrollLifecycleStatus, string> = {
  'Not Calculated': 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
  Calculated: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
  'Pending Approval': 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  Approved: 'bg-[#E1F5EE] text-[#085041] ring-1 ring-[#A7F3D0]',
  Finalized: 'bg-[#003985] text-white',
};

const PAYMENT_BADGE: Record<PaymentStatus, string> = {
  Pending: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  Processing: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
  Paid: 'bg-[#E1F5EE] text-[#085041] ring-1 ring-[#A7F3D0]',
  Failed: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  'On Hold': 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
};

const formatINR = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const todayISO = () => new Date().toISOString().slice(0, 10);

const INITIAL_STRUCTURES: SalaryStructure[] = [
  {
    id: 'str-1',
    structureId: 'STR-001',
    name: 'Standard Engineering & IT',
    department: 'IT',
    designation: 'Software Developer',
    effectiveFrom: '2026-01-01',
    status: 'Active',
    description: 'Standard monthly compensation structure for IT & Engineering roles.',
    earnings: [
      { id: 'e-1', name: 'Basic Salary', calcType: 'Fixed Amount', value: 25000, base: 'Basic Salary' },
      { id: 'e-2', name: 'HRA', calcType: 'Percentage', value: 40, base: 'Basic Salary' },
      { id: 'e-3', name: 'Travel Allowance', calcType: 'Fixed Amount', value: 2500, base: 'Basic Salary' },
      { id: 'e-4', name: 'Special Allowance', calcType: 'Fixed Amount', value: 12500, base: 'Basic Salary' },
    ],
    deductions: [
      { id: 'd-1', name: 'Provident Fund (PF)', calcType: 'Percentage', value: 12, base: 'Basic Salary', applicability: 'All Permanent Staff' },
      { id: 'd-2', name: 'Professional Tax', calcType: 'Fixed Amount', value: 200, base: 'Basic Salary', applicability: 'Maharashtra' },
    ],
  },
  {
    id: 'str-2',
    structureId: 'STR-002',
    name: 'Management & Projects',
    department: 'Projects',
    designation: 'Project Manager',
    effectiveFrom: '2026-01-01',
    status: 'Active',
    description: 'Compensation structure for Project Managers and Department Leads.',
    earnings: [
      { id: 'e-5', name: 'Basic Salary', calcType: 'Fixed Amount', value: 40000, base: 'Basic Salary' },
      { id: 'e-6', name: 'HRA', calcType: 'Percentage', value: 40, base: 'Basic Salary' },
      { id: 'e-7', name: 'Travel Allowance', calcType: 'Fixed Amount', value: 4000, base: 'Basic Salary' },
      { id: 'e-8', name: 'Special Allowance', calcType: 'Fixed Amount', value: 20000, base: 'Basic Salary' },
    ],
    deductions: [
      { id: 'd-3', name: 'Provident Fund (PF)', calcType: 'Fixed Amount', value: 1800, base: 'Basic Salary', applicability: 'All Permanent Staff' },
      { id: 'd-4', name: 'Professional Tax', calcType: 'Fixed Amount', value: 200, base: 'Basic Salary', applicability: 'Maharashtra' },
    ],
  },
];

function computeStructureTotals(s: SalaryStructure) {
  const basicComp = s.earnings.find((e) =>
    e.name.toLowerCase().includes('basic'),
  );
  const basic = basicComp ? basicComp.value : 0;
  let totalEarnings = 0;
  s.earnings.forEach((e) => {
    totalEarnings += e.calcType === 'Fixed Amount' ? e.value : (basic * e.value) / 100;
  });
  let totalDeductions = 0;
  s.deductions.forEach((d) => {
    const baseAmt = d.base === 'Basic Salary' ? basic : totalEarnings;
    totalDeductions += d.calcType === 'Fixed Amount' ? d.value : (baseAmt * d.value) / 100;
  });
  return {
    basic,
    allowances: Math.max(0, totalEarnings - basic),
    gross: totalEarnings,
    deductions: totalDeductions,
    net: Math.max(0, totalEarnings - totalDeductions),
  };
}

const INITIAL_EMP_REFS: PayrollEmployeeRef[] = [
  {
    employeeId: 'PX-1001',
    employeeName: 'Sujal Naik',
    department: 'Projects',
    designation: 'Project Manager',
    joiningDate: '2024-01-12',
    structureId: 'str-2',
    presentDays: 22,
    paidLeaveDays: 0,
    unpaidLeaveDays: 0,
    overtimeHours: 0,
  },
  {
    employeeId: 'PX-1002',
    employeeName: 'Aarav Sharma',
    department: 'IT',
    designation: 'Software Developer',
    joiningDate: '2024-06-03',
    structureId: 'str-1',
    presentDays: 21,
    paidLeaveDays: 1,
    unpaidLeaveDays: 0,
    overtimeHours: 2,
  },
  {
    employeeId: 'PX-1003',
    employeeName: 'Priya Patel',
    department: 'HR',
    designation: 'HR Executive',
    joiningDate: '2023-09-15',
    structureId: 'str-1',
    presentDays: 22,
    paidLeaveDays: 0,
    unpaidLeaveDays: 0,
    overtimeHours: 0,
  },
  {
    employeeId: 'PX-1004',
    employeeName: 'Rohan Verma',
    department: 'Sales',
    designation: 'Sales Executive',
    joiningDate: '2025-02-10',
    structureId: 'str-1',
    presentDays: 20,
    paidLeaveDays: 1,
    unpaidLeaveDays: 1,
    overtimeHours: 0,
  },
];

const INITIAL_PAYROLL_RECORDS: PayrollRecord[] = [
  {
    id: 'pay-1',
    employeeId: 'PX-1001',
    employeeName: 'Sujal Naik',
    department: 'Projects',
    designation: 'Project Manager',
    joiningDate: '2024-01-12',
    month: 12,
    year: 2026,
    structureName: 'Management & Projects',
    basicSalary: 40000,
    allowances: 40000,
    overtimePay: 0,
    grossSalary: 80000,
    pfDeduction: 1800,
    ptDeduction: 200,
    unpaidLeaveDeduction: 0,
    otherDeductions: 0,
    totalDeductions: 2000,
    netSalary: 78000,
    workingDays: 22,
    presentDays: 22,
    paidLeaveDays: 0,
    unpaidLeaveDays: 0,
    status: 'Finalized',
    calculatedAt: '2026-12-01',
    approvedBy: 'Vikram Deshmukh',
    approvedAt: '2026-12-03',
    finalizedBy: 'Priya Patel',
    finalizedAt: '2026-12-04',
    payslipId: 'PS-202612-1001',
    generatedDate: '2026-12-04',
    paymentStatus: 'Paid',
    paymentDate: '2026-12-05',
    paymentMethod: 'Bank Transfer',
    transactionRef: 'NEFT-99881234',
    city: 'Pune',
    state: 'Maharashtra',
    location: 'Pune',
    gender: 'Male',
  },
  {
    id: 'pay-2',
    employeeId: 'PX-1002',
    employeeName: 'Aarav Sharma',
    department: 'IT',
    designation: 'Software Developer',
    joiningDate: '2024-06-03',
    month: 12,
    year: 2026,
    structureName: 'Standard Engineering & IT',
    basicSalary: 25000,
    allowances: 25000,
    overtimePay: 1000,
    grossSalary: 51000,
    pfDeduction: 3000,
    ptDeduction: 200,
    unpaidLeaveDeduction: 0,
    otherDeductions: 0,
    totalDeductions: 3200,
    netSalary: 47800,
    workingDays: 22,
    presentDays: 21,
    paidLeaveDays: 1,
    unpaidLeaveDays: 0,
    status: 'Approved',
    calculatedAt: '2026-12-01',
    approvedBy: 'Sujal Naik',
    approvedAt: '2026-12-03',
    paymentStatus: 'Pending',
  },
  {
    id: 'pay-3',
    employeeId: 'PX-1004',
    employeeName: 'Rohan Verma',
    department: 'Sales',
    designation: 'Sales Executive',
    joiningDate: '2025-02-10',
    month: 12,
    year: 2026,
    structureName: 'Standard Engineering & IT',
    basicSalary: 25000,
    allowances: 25000,
    overtimePay: 0,
    grossSalary: 50000,
    pfDeduction: 3000,
    ptDeduction: 200,
    unpaidLeaveDeduction: 2273,
    otherDeductions: 0,
    totalDeductions: 5473,
    netSalary: 44527,
    workingDays: 22,
    presentDays: 20,
    paidLeaveDays: 1,
    unpaidLeaveDays: 1,
    status: 'Calculated',
    calculatedAt: '2026-12-02',
    paymentStatus: 'Pending',
  },
];

// ---------------------------------------------------------------------------
// PAYSLIP TEMPLATES & BRANDING
// ---------------------------------------------------------------------------
type PayslipTemplateId = 'modern' | 'classic';

interface PayslipBranding {
  templateId: PayslipTemplateId;
  companyName: string;
  address: string;
  logo: string; // data URL (uploaded image) — empty = no logo
}

interface PayslipLine {
  label: string;
  amount: number;
}

interface PayslipData {
  earnings: PayslipLine[];
  deductions: PayslipLine[];
  gross: number;
  totalDeductions: number;
  net: number;
}

const PAYSLIP_TEMPLATES: { id: PayslipTemplateId; name: string; desc: string }[] = [
  { id: 'modern', name: 'Template 1', desc: 'Orange header band, side-by-side Earnings & Deductions' },
  { id: 'classic', name: 'Template 2', desc: 'Classic bordered table, centered logo & address' },
];

// Default Pixtron Systems logo (cropped, embedded as data URL)
const PIXTRON_LOGO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAggAAADeCAMAAABv2ghKAAAAYFBMVEX///////7///n+///+//36//7//v///f///v7//fr9/f34/f36+/ze6ev7uw28wbBzkbY5X5EIPoUEOoUBOYcBOYQAOokAOocAOoYAOYYAOoUAOoIEN4MAN4UCMngBLHEYAlUYAABSDElEQVR42u1di2KburZESAIh8LXN27z8/39514ywY5yku0nT7p5sdE672zSxMRqW1nMmiva1r33ta1/72te+9rWvfX3fpbUxLknkd6O36+FbtAoLf46cU/L9SYKvm/0GfiMgxEY21sZGJ2/igBtOnPCPUeLk+/F/JV/eb+D3AUIkTzq2OjZG3Z/8KFIPS79axqVxpuJ4v4HfZYmJV/K4R2maxbFTyonld87I77JuyNieGvLdKnZp5lLn9hv4jYAAs5+kaeoLWT6sLHOy5fAdgA2YBJoI+dZYqVhMgUu59hv4XVaayq7CIDj78FWF/RYIABMv8BCbIUtFzsiPaGvNoyexr/91i6AEB0nqbX44Yh3WlWNZu9lqk8kiOGL5fgsE7evbOIsSGyaJt4dTeZW1lLLOYZ3uawVInj8ElVbswu4jfJtFPzGx9nC+LlVZVtU0jgvWdV38C+GxwQeQYUyy38DvAwT4iXl+ulbt0DRDM1RNUxESXVd1fVXJ3/u2nWVN07Qs8gv/EaScomL3Eb4XEAoNHNR927VdN/R938iaBBBN+FXXLVdd11U/DHXXj1O5A+F7+QiRyzKbn6+yzU0zCwoG+XXpseuXy6WT3zsioJvnfp6bfhjHqe2GqgIQ9qPh+wAhcXEWHcqx7apRDoYeFqHrbgYgWIJuHMdhGAQFwziMzVQLPqrrcQfCt4oaTFxEx6lrZLMFAWGtMAh/7FqxAoIEOTLgRfR1g38YJwHCnlD6RkBQxkfHazmOsvOX+r6Gzep7WocBJkE8iPrSj+VuEb7VckoVAELT1u2KAbiKzQ0CMAZ9ux4RPUHRwHEYy8MOhG8FhEQTCAKDub1tOI6EF+PQ1OtJcQmuJCxHtwgQ/A6E77PSJLHRYSkleqQb0PfBEgQ/oeskdLgQDDASvdgGAqFpl/NB7UD4VkBwRXQ4L207blYAxQ0W69cAj2EQ29DUBMJ++76Rs6hVFjOxODJ8lMggeIfdyxJbsQIBXiTcRliEPPY7Er5V+BjHXkxC1baXvrsM4gogl9T1fTgU5M8zvIa+QypBgHCp265pr2fr/Z5Z/DYLrSZxnIu7uNRtVVV1XVV0GKuwgrsY8kttd5FwYhTfUWKG6zkqzA6EbwYEk+fHczkt94X60oRCE0GA0iPxASSMA1KNFYCwHw3f6Ghgs6oxuT4cT6fT+WGx9PxQj64aOSAuww0IJwGC3W/g/9gKncmR/P4U8SVJgt9cXBQvX7R5HtqU2LO0NqeIFzHQcWwAhHoRIPyZdnY208s7JWma0KvhVe+R66cWmgy1NUrupdxUa7bjCwmmFAy7E0ODolHR8/GfnwQIbYe0Yi1uY/vHgMCW2QAEbv8OhF8DAjqRTWzS9GmmKSAB3cxiF0LzukFbYp6jNzEvbis/vwAB+YQ/BQQ0ygZ7RtP1aMj29Zm8kdgCbeM4c2sjOh4vTC/odZAJCw9awn9KE7amYgAqTWUznPnXgGAtGuvDVb4gIdqB8MnbmaaOAYKT7XeOGLhvvlr/HGwEvQbxHzOXomc9wmCkjwCEvu2H+gEIf2D2Ua4ASMAcDlrp9+3/xWVznWbiJ5jEeeu4eAB4RwNAH+zFMmgaX/wTkCB7oDyy0AEIFwChbZdj5P+IRTBG8XIxVaHcy0zevj53O9M0Exw4TDTTBeOOi/k3Gf8ED9GHARYuZ1Scob1ZPMwkdQDCVNVtf6mHBhahmwQI0R8Agtgxk2VxJpdnjYs4h0dTsW/q51yuVLY6jeMQEd7HWOLXywTroHVskiy2uYk9gVDOAgS0sg01alGlAOFPjMUnCaZqMuNxSES+EOu0A+EXYjAvD3chMPi/N9bx+IKO17iwsUujIjqWTVX3Q98GIDQAwp/YDfFbdVGIxUIeQWvvxSTs+/krQYOcA4f/+/m1giOOxUlIE/Su9HXdjU0AQk0gJH8CCE4iBl84JwZNXBat3e4i/BIQEgHC8f8+vI6xtzpNQxMTeldazjXUIxuU/gAQVOa8vpkejaE7cWD2NMIvxI/+MzgQIKTWJmIRTgDCEIDQdgRC+ieOhizTmM89nc+n4yGXzyH4S/bM4qcNrJfw65NA0DpNMr0CAUdDewPC1iJoY5moFNOdRD8K8m4cLBHzFzrkjDeoDfwdoOyIvEVhdFkwhFmej7m2CpwO7s900jO1jeSV+S6eiZwMh//7JBCMc5klEC7jgKgBVScAwT1GDRJmWIsANY4TJK8Q5r1+dpO1eCAxgA5pLKaLNpQbBoeRMxIhZBnGtK9LXTeVxCz1cj3JiZR6jdD2izNXm7x7sl55HMNb5cH6PSgAlPncyfB/BwGCyzKVn9Dx3srZIJvSt60AIdGbm4MqBrPWLHCtZQykgjZsTJZz+ExgGDJzIU9kts/bCgTrsxjtlNcJvXEjqp51eT0fdCHRsPpdFuHlWo2YHpDJJKCdM+a7ACH9RSCcBQj1IxDyaMuqlrrMMUtpbkDQIW31CARD6g3Bi5GjirUDt7bGbJOJKRj8kEMCDqr20rFlsmvRGXUwPjPut7knhMBKIwcgaJi4b+OR/IJFSLQyGTPMDZ0E+Q1AOOdoatm8hUm5f1oee1hTWn6kJh9XbJRbS16ojQcbHG0dCoNnUeJEn2Fcv1yHL8dmgGGollNuYqQUfosxuKXaLfJXOgGPmOBUpd8FCnL3Pw8EmMUbEFB0EovQLWcLpq3tc0x/IKABaWkSMPnCEwFuTWR7n7qU268tDW8SPfE6RkgZyVckaLXHq7gG7JrlbL4Eru18PUaZT+wXAkE/HAm4MqdCMY7scgCCWZtivkMewX/OWbwDoRyrfgVC3QEIOo02QNA2coZmITBw6dd+2O3vaH5x4HtdSTxhQ7ZAwNfETchPi/gl/UgHlTN38tty0lma/i4gMElBFIAzLJO4BdX7bwQE+TSfPhoylBqmZiAQLhdEDW8AAfVNAcDta/mt1+204WI6Hg45DUjmsywTl9DmVoyHewsIPj9PYRQ74GAYL22HiQqT+q8HAsqcPK/Yk5E6JNhdmonFMnH0TXAg3nv8qcTi/8WxeEvuBoQGQGD4KI/l070Rm59JAIl2x+PaB1veO19f1lKChQlwkNtvUEUozBNj43o0JKnOy7nlSC6A0AMQtTgJZyQ1zdcCQXDglfJew4fFGWZ9kSGpKh5whML8N0lss55/+BQQjA1AmOu+bka2JMimLKfIJU+BeJrlR+4/e5+XBX4+ZiMwLFWDfaPrKvH5ZvnXCXA45rnWBexCupmiROAG+Dl9IBA4WdEFy1CPI8dvnf5qICgD9FmAQOwawlw08eY+QVwsocM3SSjJGfcpJCDIV4mNjtOl7tnLjialFk3MT9x6Jk9MXpKFLYxV11XXjBibxCMNTi78ZwpzM2GEohTLEEWZ3PbcbtxOTfpHr8Hkwgmbbh2/BBBY5si+HggId/Jc3BezHmxi2M7gB/pOQNDeJT7+BBLiDDT+AIJ4av0wdgEIGGt4Kv1YmxqYcgEAhuirup7FiIxNRWqu2yL9gqAB/y4BwHI+yRkh938LBHllOcq0PSxTP/Q1pinGca7ri8StgwBBZelvAILna2qcbTjZ5GAjdZxJTJxE3yTFLNF8llp7b0w5Hj8KhIU8GQEIbQsGpWwLBCPeHYFQTWMjp8jch9HJB8qFtlsHbGV3O6Sl2nq8ilnItc8U+9QVyaGRWcxwKOXnpel7IhBzNa38yCB+6sH4rwUCXQDvc3o3AgH4MvMs7xaAgETzN+EWlRAID5HcXh09dJ3cGpXehccRQEiTXCOOw3TL2r9aXQ9Rtr03WiwEgNCtD748v8PQ1e0LGmANwsQ9qFeQH2rlH8RlOB2s9RlaZI1jn6RGdt96Rg34pksb/IRRACbOYu6/OKHEFzNRjuqW2IGpKgN2AxAiphW+CRA0z8BE/D6XmtDP/NY6vgICBiISb0/XCk/wOMJ5r+vpehAbsy1Du0QJEOQ07wIOatnty6XrmkcyJrCzwTpgiLLvhqahVTifciVOumHacQWCtqqwp0WcVFKAVjXtAozRKffZlzqLCbLJYvzl8i8wXCAW5ApN+wgp9Lcrez+KcyTbFWVvAcElsi0AwhCAINF8BSCI22HcO0CQcG+9mR3c/RccdC/sPCv9hiBhmlBV1EUiD57gVcUEgpxmcXSQ0GOclinQMzSwD9NyiNBxG/0GIJznOwa+PRB+tN4CAh575/LTAq6tampIzNnAInjn1LtAuN3QwNZ5ufR9cBlo6es2EHAMzbgWFacrkgOejbMuRjLJWQnpWWtoxsACPExTHQwC+MAztQPhNwLh/94Eghz+8BGaaQpA6AeJ5bVz28dyA4TLBgjb1TSCC9qGZgpOoEQaREIWxMYEDCj7+LhA9bGsVgJgBBqoPtrcFGYHwm9c5k0g+ChN5cls+xsQkO/Htjn1LhCaOxC67oW0sQnO4o2NKRiXocUfOyBBAQixSTT6QCzK36SNn0J6GT7KRBxYa13mdiD8rpW8zjMIEJRJUgcf4QK/buz5CF/Pucky846zWDcDeHcucyux/4yjIVA3EhEvbEwhkBCjAcouFJMkGpDwRqWazS2oYCob5adyaWfkpSTAKE8H2RkUiL8ynNuB8JSHfgMIBo+9yzRMNJ9L2cMeaQQx3G5LlPEaCO3cdEON2A+MOw2dxQu5mMjG1NNaIGE9BHQddVp4TLyaFQhoWPP6cCqR3FnKEtknn9yEB3cg/EEgYORMjoxcH0sgARn/vhwZwWWJft8i8D7OQEDVXV74+epAxtSC1ZnszzevAXgYz4fEI5sEixCFwWxjchsFNpfT8WBt7vBVcU/sDoTfCITj20DwMZBwvl4Ry0msJ0ZcPIRUvwcEcREYFcz9WFUjo0VUHYa+n1FsABpCxDCKdQlQQHmCLCxOo+PFoBM6EqPgxCMgVROzv4XEFTYlPnYg/E5f8RUQDtqbWJE4Qyx0oFVC2VACOIdGrvcswoUOYN3LiRCUgab1NyRvp7LuOtqE/sbZ19YTVGLKgyuMt5rNajwelMnR94ZWFpSD0PZEBgdtdiD8SYsQgJB470xho5VZKde52AhkheP3LAJjgu4yN5X4d2tHyjEk8pHKX+S86C91iAZkXQQ74gxW15MWFxRAiFKWnTSm4bPAkKAtMssF2kW0/tI5gx0I25zje0BwaeIL+T/ptuRBLIoU22V1HL9nETpBwQUZB+R/NtUv1vagJIZaw9zWA/1PwQWAAF5ftINohffkLDwmocnegZMo9doaiJOKRbIWlC5rDvLxY5hMtjW90QXdsqkY8pG/GZI6sH1W/pYBz3LIvA2EfmWKQn/XFghURTVW0Kru6Vr0uK7EX+x2gsaykbfUHk2b4vawI/6Vc4NPkCJ9opT8g9cYLSaRSRbENuETcUQgi0L3Dj4L3z+U6R4uSu5UuFdGh/eKOEtgvLstMakSbylwH2zcbb15KfXW0WCcWATSF6HvMTOyOxnod9CfHMXvWoSevc74Bb/ypi8LUiYOtcsps0xV21YNGH0xZC1nhPyB3P+ZQgoBvoK82XY6RkyTRcUpCUAIc5kScm6OKPky+upx82hK0HSmgA0q3KJBna1oqKE4zP1b/Z5F6CsAAe9ht/1YuL4kxxdDt6v8B/KoXr7PoLWFAplZcWerMhbOtWxtYnLxebblLgdMWuyhT1y4TY8brOURBEGEvGMqn8VRtRkN4u4pdBLsZDFaqwLhBfuGZd1aq1jcdfy6XJqSR8qTK+fWu725g6+AEHO+7Ofy+u8C4YHwBu9pxbRYdEXXdTWzOokEdBeKmmRmskgxa3ENxSYUTytHS5MYgbiIwJrAr2Xb78jlnhRerRaB24TdkPtUvLF8lr5jES5NeT0VJBTLn39I4BeAECUxJ7oAcjktU/Y3+bXkm6/LagbaBq9ktm15GTV1Y9lmtvHKpnPW914XPqBXQxWFXD+DZupxc1oQP7F5TFLgKHSKyz0JLBLhGl5EXVlmxX/luzPO7eAOqa1teQsI5muBIOYKthg9SSc5HZhxegBCv5wlHvGsNWirffYm23Ocyb/JQycH1JvzTmyElweTOXB0nIROabnbb333ekq8BYQKUnZvV3MT8ZpwNBi08UeQUAVnncUTGLG/6da0+6iUiUMSh93jTaNNijHCJ5bLFzrK720xsuCan9jHZfgQW03Rbs15sSeCAE5iAATMtdn7JTxwqIYgPMerBf3vGxDUExDe6EuR7/pCICSpgS0WM5pjdgpz1Rhb6PtLN4CciW1osi0YnrRejuHD6dU6RFnIP4tJKI6nN75BdkUeIyd3NnOGUzQBCPaN7z6m/n2LUM3n05vrIA9UDucJ9JV8oNFKwx0OG1lW4/KwwgivvJh42hsXW8WcAcLPOy9/lh8u+RPj2FRiMNHgKT8pPyd2Qr5TGbf2/3OObDtPANOzabEKb4x4bVXtDNchYR+wELJ2oS9X/RgIRwECOvu/ziIkdKYwQ6fldKg7ZJeG5gIg9BAIWg4ccgAQxAyCluH60grN4PMKFi8Nb0pMXHFatWof2qSv59zDnsJfc0kAAsxanq8v9vjt5wOc4HeAMA7tfH28gPtlHHUh+5bdgSDPMp6W4oANQOcu8iL3mjvorKtpxOtgTx91LjSfSAz+iTXI4Ttd+aNBT23o5UEpxYnmz0XgsYvVfU4Eh99jyTAjBgiBiWE6ukNBr95WzOLJ39bLwKvRVcb0MWdV1abU8GbN6UuBADsqH9r5VGcapW0JHNqxqaEPABbHcTnqF4vgBQhL/VC+rDAGi+w2/D0Wn/LzstYs7t8j9tzmhucfxlhjeP1OzK6mPElHdvFKwho5ifhixr8LhLFtp0qimap7fA/ZmKOc5sbgkAVuobOO40C2kQ9zWaJQWrMpD115UFTla5TowZa3fHQWPRhlxXYBBvLMNmupdZrY9VvXzVzLDsr2neWEKMRLlSPB3Q67x/3zHuYEOJ/nripXYn2J4JtQ8ZnRNDxVKPdd0Dh8sGzRdojSN2xYb9ac/BcDIVZpeNp1lhyul5Z8PIPYggCERtx0VBvwiEgMmQMILwsUTqhIZJhBw5NoUASZnirdFWrk4j4IojxHciOabZ+fUMccRoQrQyiiorehoFP5DhCGGv049RPWGsBVHuaMZ45JxELhQZSHmb1ZlL2hUuZw18BpVpW8fjofNnedQQJs30HOhJB3D2Mc7dq6gQotBwJGgQI8aMQfmQvy7o9AsPYkVmBq+vWC23t99+VCQjIXT8KynI8WkVlGV/rngBB9obPISlJ4a04tVLQILFVDYHY54VGjKdfKwCJ09V1JRj5Hx7ZZWAQQuUC89LhU5I2/r7oWl1NitXCQYiQzhUumj6xnjyPaWy7stZbvU95LEPweEHBhF97X+uUqulaAYIkxxWDEZD46If++Nl9d1tLKY/d2w8T6jNbbXG9dfShvWs2xb35nOBP6VX4zCCpRa626LmjkEqsgceJrIDgIO3c8kOqpX23YpW42rYJDG163nkq8mjwGLvBz/yMQxO59IRBgBpFwwQysRo/y8ACErn8AgkbRE0CAZV1XMzX1CgTE/uLvi7soD/rY9A+rwZOuC2yShOw4H8Qg+BCwUrmK79ZUk1hpWyDj8F7UULM+hm47THTc36AjEByiKbhscsYWkcRA7RDEtbubENajeqIAQTZzrnr5gMkGCFrHEjiIOajEjDfhyQ0Owos9kfdkW87AdgwPxkFFIGwqBFEYHec2rw3EFGIK68Lfg+YGKj6NOBJAgv95ICRfBwRWCShMnmhEkG01zQBC2wYg8Ggg1S4yLQTCQ8djUwUpYo85PFDNCxLQxLT0D9/Eg/0sx6ngwGG3FGZ70PQmVv52i4exFyCckJ1K/Lsp5jBwyR769cfWt5CjAb2cGJpXysDzRXOvGBs+y327WUFQt8bHq3myuU1CyZvCyMXNwaCHnRsE8jyLLmuRVp4BwYmcenI8IAkAx3DNKWwswvqWE4HweB13IR50ACMgqcVfYLuXD1vyE0DIfrKV+6cSSnACLbOmBmdaK4a6fwDCFIBgwuwjgdDUd/N6GVYgOM00rpPDgTMXI0tYYUn0wcbGosiQOhNQpalEEYdyai8CJdTDxBcZKxwMiOmR/XkXCA1kzUIf/sOQDnwENFIZboZHqRzqaHh1NG43N6fypT1LbAVeSYC8SHz8+Bhn4hHDqAkGpiCquVqR/vKizIt37YduqsYKZiwHBPjeDyZBXCIAoZo6tACyR4yWD4Wf7q7IxI8yQNy7rZrQAJoxI7YBwhtjDfYzQKjfB0IcCgeJUnEAgphrAYI4AsgpiXP8AIRgER6cNBhoAAFpRwU3UMy+TwvsAs0gK564bW19PcoHZHCv5IVMzoihnaupDopE4oeL1ZB/dZ4++NtAqHnWiyGF8OWjOwogaAJBOZ2YPERA7eNZwLP5fuh3hNQUJnhx7tGsK7khmaPG3s2vCBOBzXo8XMJjXDfBTgDAVyCBcf9THgEzB+wCxXfedJ2bRqzDekVoBlvxIOfd3I1dC6soUaT+ZyAEAvfPAUFuyXAHQrLm5CM68uBcZ4syeNqQSUCLkuCYQDBh+FEAH4DwsjPyyBAIaHxPwMoMLGN6fpHnHXNQrVhf3IZ2xjiUF5SQRRgPS8V5jLFjz2wFvg2du1AseA8IMKM0+EBC9WIRJh4NEEJhpipy8BFQNRnCscwH+jbpM89URJN3Bl3pIrdDsTSlwNDlUkYzmN0ZwvkDb0CCvD60ayDxOqOfZw0D5KgQ10b8hMwxsnrlLA6NgAdWET4FHw15tQnebhcahrs6MNDIP49dXyGDB35j/2MgHGK8WZp+BgjyieqRQEDFbyXJUZifQ1lGzDXj+i4AYeToisTOBIKYfXzKxIWj4XFnuhcgkKULDfASeomr1YI7AaNYHQNEFrssitnW4hsmeQ/ZTLTA1qAXlx3JBShyRe8DoeNdG0Jn1YvP2g0ChAztlSz8RCsQMKGLQDjEbLiOsQklNXTlNMxJgOXDkpsHAPSx8rBnC45uDv706OaD8W67uZ6HfiYVQc+JgBAHiLssVkVCB4D4DSAQA4wyxCSJJcIIAg5V2ptebiHOYaAbD81csVPUa1Nsik5vAUGBLeIXgfDCl+LExeIgkwAhOiwTSH1D0+KIfvXVImDE7J+BEGZ1XOR1IZa5GnHLQanRIbhoxaGLigj16gyjc0s1kxOuh7WVy5KbmRdZQu6D94FwH8fBw/QSPt6AYNSbQOiwCR1nRW9nhECUkzxyqES5VsGOCBSQYC05RCawgXN6oQb3fRAIWtyXtg1tnsMFB1+HjFkO1lFt1DtACHNFdHAva/h47x6HOexJPQJetG6Cz5U81nRUFL/Bl+I0KER+DQgrZ1KQh0GlC15vnKmjHI01L2kFgviNGLdXPwWE28mIIr7sNN2tETMw9LQHRA62QCHGFF62qeKzLfdFfG/Zr+Wg8yzDQ/UDIDAEu3fPbKKGiEBgyXADhAFNekFPe4UQmIYY0eEDgtQ+Cy6QQYKXtHHVgA/fjHUI/lcY4K1vE8TrUFjDl+onJEQdmSqjdywCL7pp5tAgtOJx5AvjpOhBjtehIaQGqsCz7x6B8IZFMFqbDxedXgHBvSzqsFB9ltNTLQ505JZDNmYUp/pjQJD3RZKYzuAFp2Ef3LRwOBidh5ODd7VHtyyOB3jLOQg6/gkIsn+hw3J8SMv0EjVEaNk0K1fIIxDEwGN8pwvpQbmaGTej5Qv1nAfJghKCgan1dBTbseNxgociyKLUEt8xbiQkbo+0mHh4vE2NNl8cMUn07tHQNvcE5bC+DGxNGFMCWiWGkq/N80Qy5c0evwkEg4SH+rWj4ZFej1x1Rjw48HMx00ckjPTi2kDo+pNHw2oRvECBKcgwFCfwH8W4zu2MRLATDwEVb/EOG57aOHmRekQ5mHJVP/ARZEvGZZnGeR6nRwH1hdcgEUOS8DpegCBbh6lO2dfqLqda3lVVxahLyFpodoKg9uzJCYPUM8M8OR1q+KegmF1W2U2UjqCLIKEvJgI61rLQ5ouGmneBIMCVb5ewZ70ErAmvFU5OnlvwY2Z6S3TLfugsUrDh00Boq7G7O4vrYvMGWLeQB8LeXwIQhtDmyOjqQxbBsdvFZ5jFQoqym0NCtuGLoUQZna4NJmgRist3yCOLYkS+5i/Jpvk+EMq3F85VscxylU9AGAB/2cp5msgVRRWM0K3JqvBJDioE0cgkZVnoyghnT8MwkbQw0wIG8sBXcC6v1ZoSmjFBzhRxzTZf539kEVqkI/FCN5UWuQa8lpicOdgJgdUsTw7yKVuG4VfVx2OMHH3yk9WG1xZhKqEYuzqLYlskoEtIoJgW+nAKH/CCqA5AoPmCD5u4jx0NEaommUMK+SLRMaJIOQDkqZD3tnKz5R8aJpabNS8DPSrLljX9YyA0pWDpzZVrV2gQu/B0eLQIBII8Awjy7AujIEjGQDB1RMO+jpkYFC/2KP7y2NyB0M4c/i5PdwYZzctfZ4eB55YdPC0+2rbXaQsEnrdiEI7W3k5+dCqdl/HmALMANQgQ5nI9rt4dcAFLRswOvy9wFlHbIGsd8n0aFMuCbvF+ugCEvsaDzAmqn4waXoyZxA4F6lPXkV41eGHlHJzHUjZD4WCg6WVUh5zUBOdBraGMiUMH05tAmEqYzcjS6DwQCcv2oI9WQKCJyEeLgM7LETYZQLC3Xk2QCGqUqgsFFnI0Ylsfgf+hpmfQrMPA7cAhUAxzWNA5uThHuoUxDwMB5uFhz8+HzL5vEcT8c3psOcqroF7v2QsECzQh/oHBoJmcejx9yKxt5ho2SDjGqWed7/NACF3M2a15tQiy4jY/wEiN8PJB7yxA6MHEcunhuNifBcLdvyHtjYfzCVDB10KtWfaDFN7y0LVrFhu0HKTnM17d+r3Y3/xuq5qE/YXPUaHcEAlb65wuAAT7DAQOiLYzdspietMFeQl5GORu+shAh0QsAvqMvEENvcG1NXAuajRn4PJ0ESeOdK9pRiTwcF8zGgy40d2pc+/e9RHEW4KJWVBWo2CigktiPTmN+zG4ZSS0bWldig3RPsYVbvQ5x4NcLVwE+PifdBbnYUSXyKabnf0b5XVuJRTqpxsQBgChAWpUbrKfSii9ULqHNlzv0Px2qZCwFmdglmAaBxPCCXG5a4boKDMsSDA4doIyq7N2+L6dR0AXc2rRvLHhFmePqOxpYt8GQjgajEuDnCrq4B68UOAjBv2TAhBMJt5LyyIligxwYipakqiQmEpObYgXuSLL2UmB6AWfQ96EoAZe3LtA6AU4DZs3BAjhOHYgJyoYXgUHfUCFBolQ8WDVpsmeEyQrsxLaKR3leF306agBkdP1fHxZJ/pM12UscSEBCGRpQ8ZlYDop+1mLEBQh+MYKaTZPMkieCsMahWC85kyDMJJYHjn2ajmJnWS5A5MICVuB3+tHqFYgpPQoXpZsIqzEuxZhbENgohyp5xSipdyKs4XTQlv8SR4v5Lk6hHa8NDHT4r6N8uCI6ZSDB/U5A0WztFAS/4KQAKVt1B1gHJgIejez2IfEZkWLkAYadC/epZxRp2XtyegHZrka1j82QICwn1/JlMQ7YLcf1aCM+nD1EUUSmIS+mu6udhh4m3E8MWfKa2W9DZn2scIVebHB/qcswoYLFSrnaA9ZxPlEgjmw9oLfc6rI4lt3K5Evm1aYPrlLSEY/cBbRXq/ZkbYdBjISs0JD02zzCLKjQSgXT6w8QyHRIG+EfjCcQaAOFv8tcZFBAF2x6QrVSeTBajgIOUR7HYneCAQUU7T4PwMyjCjED6xKjqCk9u9ahAFRbE+fK0GNkpZPrscnxyVw7MNrbslUQCO0nRFCqkuuFMosqAgodk58pp398XbO6wqltEr8tXsCt2cPF0y54GCacCKzk/JjUQN3UqNnGYcD93vddfGt7m0iAw0i/EdM6HzpyNtjirlv2NuGEPU9AWPksMD1rU9LP2wz2tNyhCWIt3yiHiEREoFtM4ECuUYqYDlbH79rERq4aF0Ds7HtXkHmAs5iQ0kmkhUg71281X703N38iQ6lTZ/PQx35OZOPoi0foHYi+4Ycx8lHM4uEsI5S+XbLOlbg620IhIfOJSZyxVbmSfbEHvzvAEHL0S8n4uaGiB1JXgMhYaUdbY83IDRNN59z7T8OBLb7it1qYIV6AKEp5buKLxwlfQ8I768+pPK7rkaPL4DpU7Y0fhQISAaghGElRriwqSikeNkvdE8PNTOC2Rx9Mf5fBkLqMIME1HaPb4fMB2imVbw9iqC/ipQYpknR5yT73M/l0/b9HBCMYKru2/D8IZrqhzKwSf5rQEDPRMiGX6pQONbsJTEfB4IBEMQPc+hgbNFxwaRBO6yWt18bjsbzAQOTK9nuv2oRBLeHZWwvGyCwZKrQjPHEOJCjfio+aBfE1TAsSjJQ/VEgKA8p16p7AAKzUz76F4GA1uuOJ7jEdaiCGSTL0sT+nLO4mU4GiTcUHkIHY2jhABBA9BeKx3JGTaj9kVP4XwaCOIvaRqi+to9AYExYqOTVdJnL0R2LwhxISpFaQmh41vnHgSC3dKqaDi19j0D4SiaijwMBDVgs8MqtAw4KEubojwMhilblJZPL4bBUTJxV7NgjENpLe5nr0KHnsjjyRfQvA0Fp7O2wBQK8pCI2yat5U+/1aWpegNDicQah2WcswqGUGOoFCB2yJbn2/x4QQq0cufUKoDyA+CBia9xnogZwcKI0W2jOsTDXG4CAGpR4rBVDM+PSLNNbfbo/DQTOGloAAbn17dtJ2MRW0iedkBgi7QBCF8pzsAih/fGDQHB3IPQ3ILDC85VEIB8FAossHHqbriXtgdxuTQrFjwMBNM5ZbHKLBONSNbfpBflpdheRuwXhMtxR/STn+ceBoAUIVouveOkfgNB3fDvzGggmU7J9qGp2LZufgIlPASFKWf4nEIZHIPyLRwOz/3Vg0TxaZBB8hEE25z4OBDjiVBJiubHEeXoJXbxyqwVuTVM1mHoRN1Fihqf2338BCFpZg6Ch3wBhwNsV7EB70j8kEFghCkAYRk72fRoIeJW/Bwj1XJWVbBBYNL3PTJGCl9smift4HkElgSNFKwUqwLFhKzgn7pHlRPPvifxsSP0/Z8j+LSAg+f2QUep7BNAkWtgOGhgbDDrmGusqWIS6GT8FBH8DgnicwVm8/NtAkE9S1WEsF1VSpsLBZuE+kVkMM3RGjIk2vshDe3Qd4qzQ3VNOEplxskmTFerfBYJRNirk3ZqxfwYC3Z03gHAeW/BOPQLh+HEgJOmfBQK6C8StGVDuu6zR2y2kHy6hIbgaw6C+BeEFGLBSHwXO1U9EDZhDBPOe7CmyL1OYqOzW6cFeXITpfEjyPPPiIagnILw3Dd3fgIBz+wuBwLxOAEL1+HY9wKpXutEtELQAAVnYkHsDEKpPAYFHw7wCAbH75fcCoWJyD2NMbXPryYWZRmFFLhAEjCR/IHXHQ8O8Dp7URy0CWj0Mav0690wlcNSF01Zs62bThwQNeQ6JmCjaOosKLyaxeyRA2IRzgVWN2kLqR3J/HwQCYmQJ/AA7ORkfnSYkC32UkMlkc4EAAuhLmz6UZuQTVZ8/GuYKFSwOAqEKTiC43wQEFMMZ77RjFbLInN4Qx22eyXBSBu1H61kMfiKK+4SPQP1OBxIhNIi3IZfEaZEBIXMHio2TLTK21G8bszHjAkqG94BAroavBAKKpZ7vVs+PVacWFsGo1IFGZcO45cAD0Y9Tz/3t0Zdcfx4IU4UZCjyVoQngtwGhbsiiWFfo5X9ktVlQk74JgKITRo4EEDVY+4tAcGQGs6CXQw8ORsgQP67Dn6tM3IIHzpIp70mL+sdASAiE6GuBoBWBMFxe5RFM+qS6Deo1nOx9g/py0DT63wBCswIBM3fLho7qSI63wDVH8sAMMtz2K4CAFISN0ZMwhfIjKlqXVWeMBwR6GKNc4lM0TT4DISIQxk0RaCjvFuHHn/wzQPCarD+vEkp0ZbczTEqt4SNivhsQ2uV/wSJwqBVAeGpVo2dmJEoAYw0kuNHJBS/B/BIQkhRNZxpTjnQUSfxPWbjQTspAcpjZrliYpxM44s/C9ssz2l1eAwGdOT90pj7sLBIIEZXz+kcfYZHDy6Gr6SnjpTMlIfE0oTTTkJqn+2xC6V8BQhXy+w88laGjNyy0EHgJy5A3yH4VCKg0pNqG8Xdse1uvbb89W5tXeYCFDe7mJ4HQsEAbJep3AMEyxfx4FNX0Z5OUQNjyZGX6NA3ThNoMgdAH51f9/UBAxAv+IRQVVRhr4EKDYBiMTgP7ISK3J5HwT0QNcDnlRThpH3r7gqx4D6EgCA4ioY0YBpG6uIzuHSAsm/Bxrq7nKAdF/I8Ph48WnRiioHdieF19BINJEj31iepCnRYBAhuZ6wuBgNJJkfz1QOBeNGy12Ew6KfInpVxJtIIj+VUgeOtB10saBKqMhmmRdeiPDsIF0/AXTHNoVZi3gJDBR+g3uU85SyyAEH8tENBwEIV+hEefpEadXBdk+t52jrOJpSMQBlRPOM36qX6EP+0s1jyjh9BmEK8IUOSSNqQuZp+3Czqk5nVr6EctgjwbPiuYK8G5NFGeulvnyNpVaL4eG8wb5BCQc28AQfz4sXnKLJ7FuQQQ1NcCgRTD8naXYeMscuAdTaLJNkqB6zM3Xc3hDzDUojEXTSz/O0B4GXm7EZUHUBgHBqTohgTzaz6Ctib1wUGYB6iFYK4JVnS6ymMUkNA0c9XQTZC4Rb2KGgQI5vloYIimcxQxoi8HgrGUztuW4Tit8JTvAhDQswg1bYymgI2m5rywfr+L+S8BAqlgOLv7JhDWJUDAUIBTvw4EDQId3Fj2qVGJdljGap4gB4C5idAuPbdsBxOD4La96Rh2MZkAod8Wyjt5NwLh6y2CIRVbs2nQmOXiUC7hQObD60cc7Oz7GrwrKxAwu/o/AARMp3OIG0BwDIlepIfvbMI6uAuJ2/aXfwAIgT0nkeCj0BI51uznAsHJMC7lNJ0C3Wpg2ZKDAQFlmLhmyj8JpFSK7CNyNJyWqn95L9lR0vmmr4GgNm0mHwQCxklB8MWKYi9Owtpii6HN61n7wKGx2bwjpvm6gUC4oJG5Rcn67wdCwzEPspY+Ma/e78WNTScgI/q4j0DyfZdhGCtNbeLwAduG/TsIH7uuwTgpzD0UKzHmxVGHAWwVeW7RM54CCMAAVGAU6c0C/3ENtgsG65ieNJlPbW4gsB4u28mPph4i6ZZ8yB8EgkWfVLKOnyELHkYMMMI7LOi3d5kqwjOSiKOtUi/fCDIuEPDUzN63IPR66mf7K4HwLgXvT62fAgIykprTmdCW4Qxs6NxhfYtRAluSDuXSii0Y1lEHuYslibQUmHNAqibuAYHgIHNaPgJh5GvkEo+kRY7RY20w2uSSDH1OEntoyMh8AgixAxUXuuraUA4JbYiQPGb/apZpr6hrmMWmSKMT6XkxI3apMdEnERE+3P+ARfgzQIBrYMjNRXKyqe/AJAEqJiQQagwMR2gNnMbhMndhCg4NKwu5lF2Bowl0vorZfUyWLRU74BHUcTaKCbHcFxT3gFoSjjnvCs5GEAgQqf7w0QClIs1hzZH7T2lUMWfdBUgAB2aWsR6fgbU9lzNvAsU6gSCucB+00r1XOxDkHx2TUUHewfPBJwENcDBNGNuQE8B50jlWUF4gSR6ZaTAurwqkOHWaxU6zZqXQ17msPHogM+t7MjMuJ2vBVOBJzO8LCe8wLizPNOYZwfL7cSBQwMfHJPUZSaAU+L/xrCNRpMUoxIW1cvxYmx+XBYYKB1wPkjR03FD9KnU7EEC5HkaU4fA7dKy2pLjkoP1ERpiD8tDDMIfzWI0svbM0PrIinVsgQSfgrAivxn6wwITGZpbLBX0g7VIeczkT5PnPQk0Qg/3iOMCng0BY8gkgrEIFmTouExmz6lAjw7jeDJjmOEA8sh32IBZtQkB8YWViBYKgBRX1HQiydUlgaEVEipQieh9qah2AVpQ06EWamTTBi8DiM+jizDr6ZY/ySFLnySQBCMqiRWAhEMidhnAOnJvTcj4eIIsV+G+OEGY4aXQ6CRBwHZ8AgoM+DVjZz0tomwlt15eqEsyWC99RYhpPTZcJ1wOt3A5A4FkCNi2Sge1ASIJEGXqXIc5SLkM3o/uq7tpxCkxahXdh/An7i20Kj97Y14FnwiPmEGfR2AAEXYC5Ars/kCYvGBB0219Xga4zdXrGQYJKCyCAt/XjQFj19Qw0JeT4r9b5jgHUwLVAYRzu70ixVBJjBYPQh+YeBD6F5XvvQCC5vKZkA9kKxWQysLpw/rVG64GBaEOY6ZjQ5DeskiZ49KhzjpgDzazhaDD8RjAHhKYmHMUkuyun5aYctUw4PSZx6KA9+YpV7ef6EQgEKoLp/HytAn0+aZ/ByQ1yiaqCINe0LKNs6o12M0gvzHXTYnYP9Ho7EAgEJZGbBFiZN6cl5JJIyy2HQIWx4iJ2zBiCrPm0dM0UgBDI1TokGOWQNpTeUACCPKIw1RUICJnigVwCcw+hyFNRHKvBvAxKVyk4uROKo34WCAh7SSM99gEJ3Yvkj2Ah0M3DBvAPgQx6qMVuAMUWcgc7EExC7Q4J/zJ2q8LrJpsx5kPJW+2C3I0cDpHjBleUM6oDzzpJUNEUxpoSehk0mqlxLysSC7Us7gyr2EXgLSRZOhWz5IlMMStDKdVPAgF9tJxunQJEwd8wBLCiNhK+SO4z9uQTB7gF9cTeJABhjxoIBJStAmulHAxVIHGVvZtrEI9ERZTBl4yNVXL8y6dvLjxg14bqGdlj0j46NIeBcgVE7kjqh6cS7FZDoEVGf8tlJosv5Rqq0OaeR2lKgbdPzD7qwGajPPQvJzz8XRfYlMJIvzi8jBeDHNet3R0xbTeRDgx6ue+zs/+ngCDBuJwPZN+dRhJYd5y0l60C0633UIChrKGEFcw71jd2Y0gC9JwLSChIn6aGKQXLlsepCWZAokcWsOWWQkGA3OY0DEN3PSWFQVZJfSKz6Nw6mgXKTh1UCEkAGMg9Vpm3uoU6X71O+K9qbSBfQ2K0yKA/a7K/EQgooueBn6eVq2lQa+jazwCBg0WQdiAQhhehhL679EHKB12EkE91pvBkVm1Z9G6C2t0km+BTb7zzkBkQK1zgLK4nCriEtrVqJEWv84nLFIU8EyR2DZvh60sbJGECu/0DEILHNgrS4gJEiOAnRipKnBCAH3QDgRIcaYx/AgKYGlSBkAcEtD2mTkj/FPpqevRVBAEXOa7AAtSNA2IY2TYOb6qtRYC4V0U1uZoMxLBgUELb1vNe5ho6uZ3UrwMQoi8EQkYg9GwJCv0Iayr0w0AIyiirlM/Qv9Ciy8UHlTdDJXGJ+UDyfsVz8qBoB1I8Ut8hRYthETAya9BxssGZlGJyc8kTTcOx6XU6lgs5XMrA6hNUxUB52obJDCAd5SzKACN0MCajN7pWCyiaxB7jn/ncxnN4ZSlB09/dJGBBsLpKwa5iXbwA6CFCmi0XwL4W9wJtY9kwGq1RZwOs5GbFW48yAxDqlbgdlPFk3JRT7suAAPEHAAEczOB4WYULPwUE6iAkN7m/R0nHVe5PXHwAIYnwqE/1o+wjH0afsTgQG9LwgwRczuKxHVr0edFkSZTZUhRHb9IyCfzFhiS+Tduskns9hTsCYzYdEUwiKx/EM5Ds5tFQTysVUADC+aeAoA0Ot0MJfbbpTsxPqbM1Uhj4P6pxjE05sa9GToboldwfVd7ELkHegRJkyKZIaJS8OhpmCCjREZrY5/vFI2+QaaKPIPitIfXc9b8EhOgVEOqqvus+am2RR0A8IAjfgAU9BJ5dL3J+Uw49g6z48dqhjbEJcilji0EHZJq3PS5pQe09NsLjXKb4QhvS180qn3GpOZOELgvUKTSBAL8jqHUwn/GTQIA4my8g/yk+wW04D8fC0N7bLQOljMQqXbUQB9CCBRCiJ+Y8pMPQ8R4uE0UMFLX1llRVk2lhJJFZzQMPQLBfBwRl8hUIdd/jaAAx9CePhhUIJt/K/fE+r7qP6HyN48wexUsbHkVXK2TdCja9kA7fUlk+6Pk0crMrOUXlRB5necYmisFtBLJT5/UJBSw8+kGHJwxUv2wSWSokbIDgoLwLHgANIJBAHYqEa2bzpz439D9ikNVDTQEmhdSgYaOozTeGpDjKEKCxRQmC+jf6ee/oI4C/NqCAcpHXd4FAVdgXIHwhY4pLDXwE8cwbellDXX0aCCphpudZ5Q1XXd1FwlMlDzporYO55m2T038C7azh8wI6IlSKFZCQQUOqbVdllZmR4MrDuj20fWGP5+tY9XeB5ZYN+s2qzgPZIXYugY1ZU8sU50nPDQyjfs1P+wisnUENPT8ijKzIzt2BcK57ke5kigkFEhBJOCTGUb20zxYhCrKHw+qmkxIdnvXmm2Iqoa0vuWZbIT33dfR6uCF5iaCH118yFRfmGj5hERzFNQGEtqzuayyrF7X4lCZ5quRrFdN+Lf7DNHwM5mvwICShZR7ESaQ+LjcarRXo16P86YlJkZMWozCVDzqqITHdUfO3qpYrXHcncQ2BwKOhhMhHFbToK4rR/tTn9l4c+SQtoBJ+XpbgFELTd+i6FyCCQ6A8H/MoAyscOISh5LOdzIXuY1k9fTy5WRtnMRYgnEN5o63WXwCCyb4QCHJ6lVdk5eeFufkr/oJ5nA8CIWj5aZBTR0e8yMsQLV5VPpuxRk59i8grfJHfQ6rna3nQBVj6oDyTrLMTaIeTcO+4hO9ZrqF2gB+iv/jovLG9AdXfEuThI7RjL5SwrKHThSnK6yJ7ckAHKueWxe8v9Pl6/8zrJ//JqCHoI4PEH+oFZ3JVr/5it0a6kAW6LgIDrQsXI3cQ2oGhfrWZfTjxc91vFNZR51ugo1Pyds/WX9ijL/QRUlfIpbxacqp9lN1VPiIMpsUTf3j9ilCstFBYt7E6nl//ey6xYuqckjNBjo+ItSnah9yeTm+93Ia/dG1KLACFc4l7GmQ54SQ0I+6cvCXm+ZHXTJ01CTS7o+Mb1/Ezn9ugu0UjZyKvJec35HbkSQrcWh1oZUZsFZkkZLc0+iDgKIMYUW0kgSOv37gb6GfbanKoN27pMTdfeDSgppu/XsWHXwnpXuyeV7F94wXRJiib7NFDWuDv22/S3iP0TNEjmjoUheBvWEsk8Oe3L5duvcWAGYjQCRSgvrPRcjqvA/3w3OXwJRAc1BjsJz+3QV7bqowFUNA/5uE9l/vCm+I9gXzs/wsO1JZSOsvSN24WKqyboyHzjxd5+67s64CQoDEgYXSP8xvdP3LYynluPgUEcYe0nOv2cSYC5EoWDX3YZHkeM+c9XMvQUKjD0+yVEow4ngnic0akMeVABSRtjGYzy20OF5o5GyDgZUjfg5BE0eAGdS5qZIWJftkwL0AotAANZWwIhfvcYk/RBWupbZknP5Wrc6SC0+LC4DjLqFiOtzwGE4O3zSHLJG+J2SiUntcGcOBgK+WTpuFDwZiKueAm+PRpWsbgyyY0UsgvRODysib9wjyCx+bw/eUJMd4mqBD7Is4+AwRE/ka2vHiciIkkcBJPEMopJk49bmHq5RvB34yCgneQ/vMoH3nKd2t2LDjUA+Sj2yKDfoWBmollF6pPvbdx/CrD7aLEgbwBrSOP0ReB47x8vgjva5JQr8LL5Lk8epp7mQj4be5+yjPCNLjXJNBT4pt4uTTnnw5syLhkLLwDc+t5EEZFNk9ikggcofoiT72RD+cdNXe3mhwWQPBo1YRakJhMl4l5M/7rmFcRUCPRBn2bMM9ItQr1eYsgT4tsxAMQ5K55UG8HZjQfU7QKbczrNC1ko2RnkwTM2xqiXRZAgK1SqGShuUvAgbrfGnbAqcy30wEqiLVwqADkRTpIdGGk38LOQcjCpRLFFdZIhOpS5YMFRPdjigdQPneMdqef+6wJ+OhhP5X4wNAyBQGgvN9qvGU7HRrqBLYRv9U40jASB8+M0uQhRuadriTaMJEF3wDBeCCDkjQG5CyMX437ugxzcPJAdBdpDjeG6EZH6uNKADpK1h9Vb70J000KaQK+x+aZNSHjtn5RM68YXodC0nyq1rdISKEVPQvdKvXUOMDXU2t/2aoIloTsML4h4UMQhY8b6LR5UT8ZKgF0jhdNX+bJaw1fuN+HF0rWtzmdVBg2V2EvgOkoeZraZLIuYp7GGHyOJFJGqWhf+9rXvva1r33ta1/72te+9rWvfe1rX/va177+opX429L7zfhPLROD3AzVPdTttp3BWWbIfRX9WovkWop3Yfp0X3/niuM0seC1KrzRGv0VN2Z+9Erpwqfa/qIUtbYJmgq8pxTafsv/UosArT6MqeURmmzuHTYT23pC22X2a7uXsAe1QMeHjXcg/K0rFOWzPD+ey2UOREQcDQndngW6H36tIQqzz5kN1uYQmf2W/5UL/oHlqMYVY6RzU1ZlWfZ121RVXV8xapHrXz0aDF4fPaVP6iX7+ouAoDkldOC4/ziW1Qzql7mtS4yTVmC3ton7RSCEOcGpKs87EP5aH8HolHNlFU6DCZqOWOgIHzkCiSHDX7QIxmFuHeQnu0X4e6OGDL19mMNsL+2yNn4fQkf4ApIPUI7/WvioKJJ8Xupm2S3C32sRMmsxTtU2oKA4vszXcILnnIO77BeBIC/hBQhz2847EP7a5TIJ8Y/XahxBZaXzvCjg5BeFxIxWjAPain8VCJZYg27mfjT8vUBIZPPFbI8NicPT1EWIFpXLkP+xltwXHwKCDvIODynqRFMtuxqXfwTCTRrix+5t8twTvr6t/vFlOffjb/mPO4upzsux79v5pBO04TsXoX3cy5+LHMMIHAnCeh08vPr6w1+U/BS3VO6/p5jJJM6iL+7VDP/61dTNq/BvBSqc/rg7rurlBbxfM5bv/KD85Oay3L7vbwEBtPOgozwl3CUgQXsyXsRhLu3+hGImDSpfWpvEJS+TCeizZzd+Ad8CvibGzORfIdMNPj34CFMF6fetG8nJAvT1k26Ajgl/Vke6oKhaEkbmVGLEQAXX5T4fGEVgWEkS/INev6YjU8ir3QYk5Mog7PB8Wdolyb71z86iDypr7XiCBLMNUj0O3OlOmczITcWIJ8cIc0zDGQc+Y5elgewaX09TL6iBCBuyh4w/z2u9gtOiCagx5lYswun4sg65SdMIg3KxIasMQpX1ZzFF7F3mUoxRYkJNXBadh9nC+/ccrMKwWXR/V04IR/Jz4NxRYTAK0063byhvlxWl6b71T7FdAEJVVcvJ5IU3mBsEWwnlnGgU5Ig4X8sFSgrGozABHROXpjl4LpFwwBB34uNC56BAh6j4OI2Y4S/PBzIiEAhTPfbiJYRZYfnfFSEEDqEEpQhNagP54aaZF2QzQEImVtxgUhFAOGArlxfCBXn98nSIXEQq9BvBAXgprC4ybXMDmiSxYC+XxVn1K38u3X3WV0E+FUnGqaJSjjxMYgesNdE6vYW5KtCfd+OEqMLiBtMiyKMWSbQxMdjQ8tiRWwo0N0hNNeQgEedQx1mi6SNM7dhW09w1zQjVbHiOgpKUCgfe5qdymUGzAp6Rspyu5SmPMHAcY0JcB+6NeZrEqpCLpZaDZrxKvHsAFXpdVhCAGeWDyA8eLOaeQdWnFMS4zssSCGHC7+We6X5jySMX5eUiQEBsVyRpRGGLx6F2JSd82cqtX46qUDY2AQgpieHaoLYJeiDBQRm4q+qp7CqKreViYXyS0lkEa/FUky4H5NXgrcrAwA0tDvlZck9VLHUM1GY45x5AwNVARjwQ6IAIvSReGnDMlIKfpSzBgFQiP972oDTMBZVynRg5ZHJ75W0dQEtThSvey6CvLII4huelm0vm/fKigJZZdKMtCPO53orPDwEVDY58k4q1Bq1FEMxYTmKH41gFHDRjYLnB79iSPBPEBCB0Q1vLsXErdIOlxscZ+AMMeerGrl75dqjmMQViTUP2gFwsAvEx3ih5lqatx6pf2rmapjl8dQKR6wTKLCVHlZgE5QuEK90g9ux+WS054HcgPAHBa5j4luyocjDL4wlGzEgiSRWoKnRgnZKbDKRkGMZOdBwkdGaxJGRQjPEtEC6QZxRZ6iMkU8rrUV4O3MsEQi9P5PlxHRRMS0T9prG9TOSa4U8uI7TaruSUwky7oZ4LWL7OqxiHfA+o4CYo6F2Xm0LHNFVN30uU6nxiTJyIzwirNeDACJdFVQ1xi7MdCE8RttOGSoawrnCjdOQLCa4cue08GScUpCwbUNhCtJ009wIEGN1mmgI6QKE5tcOwUNjolqM+yoZI2ADeZPgIEEx4XHlCYk3wilVDN0KGyfInDwKMQUwEVdgh4UUgBAUXsu4gYBFsNhL2dgKfEBbiDUt5pUCnmIjZSnzgzm55WWGwPg+XtacSXqXybBDM4/kr7leAgoe0RgymCtI/6UMZiHm1CwokxthMbMAwwg8Qd1BMdxmUj6GfUORFyNrYwknUkKgbEM6bxhTI+ljtE4avlOmxGX5UIoGTPP8zNxSsGGlg7KOOKgKdjBq0x3IqISR/ZG6AMSMomYPuLj3aCGpBIwEYpUVRgMiCZ0JW2H3rX1mEwF8rD/wIlU0xomCEk0eRmjmBuNiSLx83WECQkFdCwjL5Wl9DhcBTV2li2dpnHhwsGlxVUF4Uo3IHwnQ+JGARSdcFWYZVkol1iAIkGiAlynLknzoIKYMFJcjrthJ9nhIH1iPkJfNQOxdw2SKTIFe+nN+4VHFRgjLlENiAoNMW4sdk4EjRieAh1nuq+dkiMAdAsj88O+J8CxRgFsD0ZzJHfQKTa7mhLcoRWsJLCSTAmIhAALGGLkwCF4HE6VGRguXJQBINnEDyMBsBAk+fjuUMx4JCAAJcVQW++3aCvJtgCC4I1RwmOWmgzZAblC9hEToAISIQrI9VbqEm3F7kNWMPLXuQqjk4pRd6AUhKGviYF1BTFjkSIPBuQFWEkuu+nmoxmQLDkD2V15FcpV07L3AWcoEC7p0ElBREnupZHHklzh9MBLZmWkuWhUoJhAG6hqARk9PGKJ+aXEIQL1hSdBbHDkdDEfxPB/rTBNy5GjT1SDn4Qn5UvEcnVyMm4VozTilIbkRnsW4ABM1sZebl+UeSqoSzCiVQwUKW3X/OeiUvlgkQ+qaHrHRuUy/BhLxYJsGj3vMIz0DwKESr1INg+joFoXA5n+k35lS5UMgAi8mo5RyQjQYvmbFh65uwVSn+NorDPgWlU2i1BKoqIimNAhCYqvDkzIup0KJAEQbFtEkeWptTyRHcd+L38bwAJXRGpqsABEg6QPYxsxrnC4KNkZsO42Kh2QstDjnj5OfkDQgExDKXEudXaq0Ci5NcVZzt/EPPQIhAzxWhQJiDyhjtihW0SBam6OR2gy7P4dGqhpp1ZAKhoIrrOFKoiGFBidShGAiLmqQDE5qXfY5dbkMZemFcRyAg40e+tSjJSDLcz8vB5178i7DEY4RzCJ1dUKUa9WARxJLg6Uf79Uked0ghQFvV8TgiEGZQvZPjypPLukIwg1DD07ZQOdLuTsL7OUam7UuoFkLlorpQbhPkcVnKOKzqS8pjefCrstUERlfcdXnEKNfZT4xArUQLXnmQQ8YxehoCENr6uWdRB2XnZuiHMo8eWTojVsKQ2VBytkQEQheAYKKEtGsRNx39b3ki156QEJBO5QVAwBki4U7ONJfEF3LWRUbsBGXe5NTagfC+3yheXpRzygUKpnU1XZkjEKfcJRC4G7saSWOn5SxnaqGmgq84Gd4UcN2mSkJ7RKByzwvUDeMY9O/vAsGriAWLppvLJ5rh06m8dB2bHN8Bguam19x0nDIUbpMwYWovPX4OQBDUHmGpxkk+CyqTrGuID6P28YofhZKyn2A4P56vCMKGCsLXcuMKkK5TOaINTkBidAwfDyeDGFq0rohneVqQ9m0YdhzFFOcFFFsRHLwDBNS6NQK+oZurFzZ3ErYvy9D0SCm9C4TEUhZiBUKwCD4VA9PWBAJYXIOS29y2I0j6S0I0LawEDnsZ+kfpZshy5oWCHIXcPShOiSembZqJbw/bT/k3I66ZEZ/9vMDmSjxpNAmEcxYQS4R045VmQYN2N7m1qr1hEZQSs3Fa6vZSN1UZZFqgbTSWmK7pm9Dk+GOL0DwCISIQcDSsQEhSj8vqy3GWl0QOWw6uDHXtfbt/AASQ7yL9ljC1N0/IMB0iXaBHrDB4dOENRqlDPHhtGzpzcQBCgXGpc3kNeinjVZy4gzx6GdhM3wOCQ6iJFNCMUmJZVmUoFo8lC5FTiR8o3vcR8LW7RVArEKZHIECNnJXqChauRenphP6avTHlh4uMwfIEomvseJ2mEhK84i9mUQyji8RPvRwgtpQHXSwJHqHdBiVFJPa0eBiLHCtQvGpntBRA8nP1Eca2empeRY6BQID04/XNtfwDENpHICRUQ9sAAezz62XNvSB3qipclt6B8A+FBxeEyDTjsGqiBTBePLE4dfZ0Rd3npEljjmJOhY2NobSRMEfks9AvtExVN48lxM0sypi6oEV4NekkhoU+Qt3N59Pb6/2j4REISq9AcE9AQLdVkjrqeUwSDoXpXiTC9zzCD3CQkkAdmhESFiCVP7fI8hYaYSBi8r4mMgwVvlskErWj5k7gTYd+G53NZYE2altPJ/Dgm3d9BAcBE8BrkleyD8EjRbBAr+8y8xNHwyMQlq1FSFScQXspx2XhhEDrytHuQPihQQg6rHKwG4vicFvXzBgJEGQzHXKAPTbDF/qIpjRkFbQ8XEgVy3OHAqAHqwaczakJ8r3kwQ9Hw2sfQdHZKMUrlPDE+jioLaD9CQocmc+LjwAheg0EdF3KBXidF3b1gbuyXPZetR9nGfkc4tGWxxxSta1YBAFCjlwey4RLNeDGO8hilfTpqZqGXCHUvx1rjVBIEFcd4Xu1nCT4jHToWWyfN8AQCBIu9BeOXUMcFB1JAQgGLe1yKe8AQb0BBPm1BQLqFDFF9sRBlIPrVNbteEGVdE8o/ShsoOAKZ41kE8RdLOuaynqJMblNC4hxjoPspqEuMioPuY3Yx5RAgSOodnpdFCY6lnM5wpss0oizjzgtoPT+CDyIt+Cl+g5vgykIqjrElCUQ6Dnx9X4JCBCehYo9/ut8EctlUQj0vAPhlV/goDsWuXXSBHo4FEEpKF5NFV14fFBvy8SxawaKUx+XcZomlICsyRz6HiEoAmWiTDnk/Gk+2g6SdD7KsgCE/irnDBTOqSYuB1EhP5yfruhBOVOaBjNpLkUYa5HJNuinRxuMZ60BnioHa8DLlTgoD1NClhM2qETDwCz1zMZYb1ZfA6ZKAhc5toz4MKeFQDjsW79dSPy5jCpJHG+iliGYk6DnXlVoAIryXO567MRROJQSSEzlAY0sFboTTNBXkxOBAr58vQguYOGO5VSHKrWYZcMuEvYJYBgGmwlRWOjqRmhYlAhfMMLD3GbeBVkvKmZqKv6gnX1ERtvCoRUg4PwCEAYmlKCjg8OECaWBxfG4sJppLnkZzPB5FM/izB2WsWmnHQivSk1o9hNbUBQCBjyCmGyQPxYKWzexy6vwEQdIY4CjR9sHYwAokYYUnzxtBWZm0W+CTgMnPqM/YpAOHQhZit6h87XpSjYmu8zJJkXyH9lwnA3iTswYhwOHG/ZTgICcNvubOLaqg0Vg7BqAAFkjho8MOFB6lAMgVgmA0Fwo8ZxBqklQ4J0JKmqxWCzK1De8rH1tc0i53KYDeBGKIpN9lSM5S7Cp+QkpZLqG3gWROpXrQzl383Q+IQ5DEAbpLjnVPdiy5BXgpWM4TafsW0Ejmfw4sntiktGfis4U0nliEE2h/ylGy5vsMc01hi/FPLkwi40UAqauZOdDzyKPhsyhVQYSYNERfe/yFhE8AXEJxLYFIEycogIQ5COiOUmuzvsUUzhH2rkdCK+PhszK03o6Hqi0TWU0qO0ekOcZxxH5I3lyUVJmYI+OtHq6PVWewnxymshW4xVQ9Of//doZfT0xrpAvHZa+4/CJpvaenCmHg6Kon0X3U9eWy/loI4qvQVkdopoFpERj+AMBCOIs4pgRs4HDJQChJhAsgCCvRiA0dBbREiOW6ohm3GxtdChYPCe8d2fxqeKYZagrcjTg3irO9ODUsu0zl0fQQK8ZTQgFWodx89fepFRRClUMgLgPJGaEAC5eQ0L2QRDD4NOx/ZVtzCNYWXJy7Z3PEkJgABZEHVPopuc10JCjHI6WaGQBxOawnX0ALMOADYCwZhZHNKGgzsnupruPAIsAXJxRfmaHouZlTe1lnNDVtO/9c6GJZYNpkWBxnR4BlxY6vNAHfrRiDySYQOs5Rl3CdFM3MymDyBAIycWlOC3zUt6mT9DfspKwwJ33KfqgryXSjStb13m5LidVCMokdsjZAl23M6gd1wXh8uMKBM1WtX4FAgZslLwqnMW2aUZEDYaaz+JgIMV8A0LCRv1lme5DMaw+1WJ7Dm4Hwnbh+cfe1tilF95VUO2NdOVz9AdG6Bcz7E0UZ6saBxQhZPtRY8CxkHr2kc8v2siCor5cliO0e9GUAF61K6dowszbPJSyq3moWLGJmmWAlxfg6KROPZUbQ89i2zE/Ba8EQAgt7gSCIxDEoRAvRiDVc0YCLe4W8OuWu846qg0VI5R965+BgB2aG9ZjsE9N07AY3HLYWJPeIOUogxV3K0Xv1ziK1cc2QrE4YUzA8LBiixu63JqmR9ZAcIC8McrUiV2rlxXGWFmrRtUiZuOYBI3HEkZhECtSY5x67FvEGDZFWkjc2XUIFlUsHD7KpSB2OGKmFmUKjzCC4uRyzsnXwuC22Idghzic3Y8SxVRjUy+lvMreofScVjaxZacieRXrXgy6bMatpT0izwW6zdBbjJbkwh6uODVmdIiL1Y4ABDnTMRIvD1wp+9j1VYnXQ6GBXUpI76ah7XHBq2PkGXYBIYQEDehzzkPn7MjB9bLqStoG8SyREJI3wBAsnumzLlCcUggIrD5yrhX1KgxkKgp3HzjsKi+NH4xysktzBrrt61KMAdqncr8PuLwKH2OouB9WLNwnlYPfFhU2JG+0nL6GzemegUPDepPn+FiiEA3awMx4XeaZB0TJFkEJECQgFLDBkSvs47ugnS33YhJgaCRaDZ2zYH3F/68lfU/vHd46tj45Bp4U8S8RK6bipkooGNwJFikIBBY1woAtgaDWT3ZfvCxbxB/XQP/2QKBKt8Re9vBISwMUWCsRhVVsMkJhUYO1Qucavnq9HBL5McTpKE14k2uQ/D90n2IWtsCsrIOTb5wTT/PhWxDVRYwUMWWAnLSNHl/gyGHaQnkCwaQ+IrOSzTzrUQCCgW0gU5MFaYN8XYxXlpD9J/dZAqVzPPiby8LbFnGW7UOwz7WGREPW3JPRTL/wVEV4zGOP9DzqDMjaAQjyAOegzuSYKVOREcI2UChlBR1x7AMRVmCTPXrhIQTAOnaWFXeTzHSCC61NaCa1YE4JLxCCPdQeFJxABTH1DDrs8gtFRAIBtA2e47aFQZkcIYPRGJvEt+H7JCQSSDAlgdAxXBeE3FNc8b71b4SQXJ7aHXQb8Ee45ob/mEQeNEbOoaKbk3AAzcxgumLDaFBDN1mEjGQB2iP5b5g71xF7Q8jAo1Hc1PgnZHYKMG1QtN1w5EneNeIL4F9N+Pcg9o7XRoo7JI04RUW19xsVn3I0bAlrj4lj4VJ+4avQrkeHbMHrcuFV0bea7GoB/2AeWCl45p5LFLYH8huQ9yjHmlPPYuvfOmmT5J9YLfWPPbUk+S3cd8lOtvmruUc8ZoUYejHsJFLrSZLl00jtA4T/MUPBZ1jcBPG7ztcQziOlsMdg/zEcRLlEEQdy95fLdGklSjdoZ9uR8F86FzgrcEZRihWInp2HGESPd9qR/xIQEKSxvjAvI8aRgAOQnYHtxOyMxv8pKDDPLxjoq3ICBd5RFzFaTNE4uN+f/8zRgD7E0xWT8u288h9L/JAYdJ+aPRr/zyxk+zxEfcoF6X/MOPsCqWer106wff1HTgblU1QBAkUmNBIMcnTI3SW7t/jfwQFGUJLilpk3RYGWoTQlb/oeNvy34kf0HDhIa8RZRuotx2SS24Gwr33ta1/72te+9rWvfX3z9f+MUD36iTyHDAAAAABJRU5ErkJggg==';

const DEFAULT_BRANDING: PayslipBranding = {
  templateId: 'modern',
  companyName: 'Pixtron Systems Private Limited',
  address: 'Pune, Maharashtra, India',
  logo: PIXTRON_LOGO,
};

const BRANDING_STORAGE_KEY = 'pixtron.payroll.payslipBranding.v2';

function loadBranding(): PayslipBranding {
  try {
    const raw = localStorage.getItem(BRANDING_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PayslipBranding>;
      const merged = { ...DEFAULT_BRANDING, ...parsed };
      if (merged.templateId !== 'modern' && merged.templateId !== 'classic') {
        merged.templateId = 'modern';
      }
      return merged;
    }
  } catch {
    /* ignore corrupted / unavailable storage */
  }
  return DEFAULT_BRANDING;
}

const EXTRA_FIELDS: { key: PayslipExtraKey; label: string }[] = [
  { key: 'city', label: 'City' },
  { key: 'state', label: 'State' },
  { key: 'gender', label: 'Gender' },
  { key: 'fatherName', label: 'Father / Husband Name' },
  { key: 'location', label: 'Location' },
  { key: 'bankName', label: 'Bank Name' },
  { key: 'accountNumber', label: 'A/C Number' },
  { key: 'uanNumber', label: 'UAN Number' },
  { key: 'pfNumber', label: 'PF Number' },
  { key: 'panNumber', label: 'PAN Number' },
  { key: 'esiNumber', label: 'ESI Number' },
];

const fmtNum = (n: number) => Math.round(n).toLocaleString('en-IN');

const fmtDate = (iso: string | undefined, sep: string) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}${sep}${m}${sep}${y}`;
};

function amountInWords(value: number): string {
  const n = Math.round(value);
  if (n <= 0) return 'Rupees Zero Only';
  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen',
    'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (x: number) =>
    x < 20 ? ones[x] : `${tens[Math.floor(x / 10)]}${x % 10 ? ` ${ones[x % 10]}` : ''}`;
  const three = (x: number) =>
    `${x >= 100 ? `${ones[Math.floor(x / 100)]} Hundred${x % 100 ? ' ' : ''}` : ''}${x % 100 ? two(x % 100) : ''}`;

  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;
  const parts: string[] = [];
  if (crore) parts.push(`${three(crore)} Crore`);
  if (lakh) parts.push(`${two(lakh)} Lakh`);
  if (thousand) parts.push(`${two(thousand)} Thousand`);
  if (rest) parts.push(three(rest));
  return `Rupees ${parts.join(' ')} Only`;
}

function buildPayslipData(
  rec: PayrollRecord,
  structures: SalaryStructure[],
  templateId: PayslipTemplateId,
): PayslipData {
  // Earnings: prefer the real structure components, fall back to Basic + Allowances
  let earnings: PayslipLine[] = [];
  const str = structures.find((s) => s.name === rec.structureName);
  if (str) {
    const basicComp = str.earnings.find((e) => e.name.toLowerCase().includes('basic'));
    const basic = basicComp ? basicComp.value : rec.basicSalary;
    earnings = str.earnings.map((e) => ({
      label: e.name,
      amount: Math.round(e.calcType === 'Fixed Amount' ? e.value : (basic * e.value) / 100),
    }));
  }
  const structureSum = earnings.reduce((s, e) => s + e.amount, 0);
  if (!str || Math.abs(structureSum + rec.overtimePay - rec.grossSalary) > 1) {
    earnings = [
      { label: 'Basic Salary', amount: rec.basicSalary },
      { label: 'Allowances', amount: rec.allowances },
    ];
  }
  if (rec.overtimePay > 0) earnings.push({ label: 'Overtime Pay', amount: rec.overtimePay });

  // Deductions: order & names follow the selected template
  const deductions: PayslipLine[] = [];
  if (templateId === 'classic') {
    deductions.push({ label: 'Provident Fund', amount: rec.pfDeduction });
    deductions.push({ label: 'TDS', amount: 0 });
    deductions.push({ label: 'Prof. Tax', amount: rec.ptDeduction });
  } else {
    deductions.push({ label: 'Professional Tax', amount: rec.ptDeduction });
    deductions.push({ label: 'Provident Fund', amount: rec.pfDeduction });
    deductions.push({ label: 'Labour Welfare Fund', amount: 0 });
    deductions.push({ label: 'Income Tax', amount: 0 });
  }
  if (rec.unpaidLeaveDeduction > 0) {
    deductions.push({ label: 'Unpaid Leave Deduction', amount: rec.unpaidLeaveDeduction });
  }
  const accounted = rec.pfDeduction + rec.ptDeduction + rec.unpaidLeaveDeduction;
  const other = Math.round(rec.totalDeductions - accounted);
  if (other > 0) deductions.push({ label: 'Other Deductions', amount: other });

  return {
    earnings,
    deductions,
    gross: rec.grossSalary,
    totalDeductions: rec.totalDeductions,
    net: rec.netSalary,
  };
}

interface PayslipDocProps {
  rec: PayrollRecord;
  branding: PayslipBranding;
  data: PayslipData;
}

function PayslipLogo({ logo, name, className }: { logo: string; name: string; className: string }) {
  if (!logo) return null;
  return <img src={logo} alt={`${name} logo`} className={className} />;
}

// ---------------- Template 1: "Modern" (orange header band) ----------------
function PayslipModern({ rec, branding, data }: PayslipDocProps) {
  const left: [string, string | undefined][] = [
    ['Employee Code:', rec.employeeId],
    ['Name:', rec.employeeName],
    ['City:', rec.city],
    ['State:', rec.state],
    ['Department:', rec.department],
    ['Bank Name:', rec.bankName],
    ['A/C Number:', rec.accountNumber],
  ];
  const right: [string, string | undefined][] = [
    ['Joining Date:', fmtDate(rec.joiningDate, '-')],
    ['UAN Number:', rec.uanNumber],
    ['PF Number:', rec.pfNumber],
    ['PAN Number:', rec.panNumber],
    ['Designation:', rec.designation],
  ];
  const rows = Math.max(data.earnings.length, data.deductions.length);
  const daysPaid = rec.presentDays + rec.paidLeaveDays;

  return (
    <div className="bg-white p-6 text-[11px] leading-snug text-[#333]" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <PayslipLogo
            logo={branding.logo}
            name={branding.companyName}
            className="h-[70px] max-w-[170px] shrink-0 object-contain"
          />
          <div>
            <p className="text-[14px] font-bold text-[#222]">{branding.companyName}</p>
            <p className="mt-1 max-w-[380px] whitespace-pre-line text-[11px] text-[#222]">{branding.address}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[16px] font-bold text-[#222]">Payslip</p>
          <p className="text-[12px] text-[#222]">
            {MONTHS[rec.month - 1]} - {rec.year}
          </p>
        </div>
      </div>

      <div className="mt-5 bg-[#E97F36] px-3 py-3 text-white">
        <div className="grid grid-cols-2 gap-x-4 text-[10.5px]">
          <div className="space-y-1">
            {left.map(([l, v]) => (
              <div key={l} className="flex justify-between gap-2">
                <span className="font-bold">{l}</span>
                <span>{v || ''}</span>
              </div>
            ))}
          </div>
          <div className="space-y-1 border-l border-white/80 pl-4">
            {right.map(([l, v]) => (
              <div key={l} className="flex justify-between gap-2">
                <span className="font-bold">{l}</span>
                <span>{v || ''}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-5 bg-[#F3F3F3] px-3 py-1.5 text-[10.5px]">
        <span className="font-bold text-[#222]">Payroll Days:</span>
        <span>Total Days: {rec.workingDays}</span>
        <span>Days Paid: {daysPaid}</span>
        <span>Arrear Days: 0</span>
        <span>Absent Days: {rec.unpaidLeaveDays}</span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-0">
        {/* Earnings */}
        <div className="pr-4">
          <p className="flex items-center gap-1.5 text-[13px] font-bold text-[#1FA463]">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[#1FA463] text-[12px] leading-none">+</span>
            Earnings
          </p>
          <div className="mt-2 flex justify-between border-b border-[#CFCFCF] pb-1 font-bold text-[#555]">
            <span>Earning Head</span>
            <span>Total Amount</span>
          </div>
          <p className="mt-1 font-bold text-[#444]">Fixed Earnings</p>
          <div className="mt-1 space-y-1">
            {Array.from({ length: rows }).map((_, i) => {
              const e = data.earnings[i];
              return (
                <div key={i} className="flex min-h-[14px] justify-between">
                  <span>{e?.label ?? ''}</span>
                  <span>{e ? fmtNum(e.amount) : ''}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between border-t border-[#CFCFCF] pt-1 font-bold">
            <span>Gross Earnings</span>
            <span>{fmtNum(data.gross)}</span>
          </div>
        </div>

        {/* Deductions */}
        <div className="border-l border-[#CFCFCF] pl-4">
          <p className="flex items-center gap-1.5 text-[13px] font-bold text-[#D32F2F]">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[#D32F2F] text-[12px] leading-none">−</span>
            Deductions
          </p>
          <div className="mt-2 flex justify-between border-b border-[#CFCFCF] pb-1 font-bold text-[#555]">
            <span>Deduction Head</span>
            <span>Total Amount</span>
          </div>
          <p className="mt-1 font-bold text-[#444]">Statutory Deductions</p>
          <div className="mt-1 space-y-1">
            {Array.from({ length: rows }).map((_, i) => {
              const d = data.deductions[i];
              return (
                <div key={i} className="flex min-h-[14px] justify-between">
                  <span>{d?.label ?? ''}</span>
                  <span>{d ? fmtNum(d.amount) : ''}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between border-t border-[#CFCFCF] pt-1 font-bold">
            <span>Gross Deductions</span>
            <span>{fmtNum(data.totalDeductions)}</span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between bg-[#F1F1F1] px-3 py-2 text-[13px] font-bold text-[#222]">
        <span>Net Salary</span>
        <span>{fmtNum(data.net)}</span>
      </div>
      <p className="mt-2 px-3 text-[11px]">
        <span className="font-bold">Net Amount in words :</span> {amountInWords(data.net)}
      </p>
    </div>
  );
}

// ---------------- Template 2: "Classic" (bordered table) ----------------
function PayslipClassic({ rec, branding, data }: PayslipDocProps) {
  const rows = Math.max(data.earnings.length, data.deductions.length, 5);
  const daysPayable = rec.presentDays + rec.paidLeaveDays;
  const info: [string, string | undefined][] = [
    ['Department', rec.department],
    ['Emp. Code', rec.employeeId],
    ['DOJ', fmtDate(rec.joiningDate, '/')],
    ['Gender', rec.gender],
    ['Designation', rec.designation],
    ['A/C No.', rec.accountNumber],
    ['PAN', rec.panNumber],
    ['UAN No', rec.uanNumber],
    ['PF No.', rec.pfNumber],
    ['Days Payable', String(daysPayable)],
    ['ESI No.', rec.esiNumber || 'N/A'],
    ['Location', rec.location],
  ];

  return (
    <div className="bg-white px-8 py-7 text-[12px] leading-snug text-black" style={{ fontFamily: '"Times New Roman", Times, serif' }}>
      <div className="flex min-h-[56px] justify-center">
        <PayslipLogo
          logo={branding.logo}
          name={branding.companyName}
          className="max-h-[64px] max-w-[260px] object-contain"
        />
      </div>
      <p className="mt-5 text-center text-[14px] font-bold">{branding.companyName}</p>
      <p className="whitespace-pre-line text-center text-[12px]">{branding.address}</p>
      <p className="text-center text-[12px]">
        Pay Slip for the month of {MONTHS[rec.month - 1]}-{rec.year}
      </p>

      <div className="mt-1 border border-black">
        <div className="border-b border-black py-0.5 text-center text-[13px] font-bold uppercase">
          {rec.employeeName}
        </div>

        <div className="grid grid-cols-[1.1fr_1.3fr_0.9fr_1.2fr_0.8fr_1.7fr] gap-x-2 gap-y-1 px-1 py-1">
          {info.map(([l, v]) => (
            <div key={l} className="contents">
              <span className="font-bold">{l}</span>
              <span className="break-words">{v || ''}</span>
            </div>
          ))}
          <span className="font-bold">Father/Hus.Name:</span>
          <span className="col-span-5">{rec.fatherName || ''}</span>
        </div>

        <table className="w-full table-fixed border-collapse">
          <colgroup>
            <col style={{ width: '36%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '36%' }} />
            <col style={{ width: '14%' }} />
          </colgroup>
          <thead>
            <tr>
              <th colSpan={2} className="py-0.5 text-center font-bold">Earning</th>
              <th colSpan={2} className="py-0.5 text-center font-bold">Deduction</th>
            </tr>
            <tr className="border-y border-black">
              <th className="border-r border-black py-0.5 text-center font-bold">Description</th>
              <th className="border-r border-black py-0.5 text-center font-bold">Amount</th>
              <th className="border-r border-black py-0.5 text-center font-bold">Description</th>
              <th className="py-0.5 text-center font-bold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }).map((_, i) => {
              const e = data.earnings[i];
              const d = data.deductions[i];
              return (
                <tr key={i}>
                  <td className="h-[22px] border-r border-black px-1">{e?.label ?? ''}</td>
                  <td className="border-r border-black px-1 text-right">{e ? fmtNum(e.amount) : ''}</td>
                  <td className="border-r border-black px-1">{d?.label ?? ''}</td>
                  <td className="px-1 text-right">{d ? fmtNum(d.amount) : ''}</td>
                </tr>
              );
            })}
            <tr className="border-y border-black font-bold">
              <td className="border-r border-black px-1">Gross Pay (A)</td>
              <td className="border-r border-black px-1 text-right">{fmtNum(data.gross)}</td>
              <td className="border-r border-black px-1">Gross Deduction (B)</td>
              <td className="px-1 text-right">{fmtNum(data.totalDeductions)}</td>
            </tr>
            <tr className="font-bold">
              <td colSpan={2} className="border-r border-black px-1 py-0.5">
                <div className="flex justify-between">
                  <span>Net Paid (A - B)</span>
                  <span>{fmtNum(data.net)}</span>
                </div>
              </td>
              <td colSpan={2} className="px-1 py-0.5">
                (in words) {amountInWords(data.net)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-[11px] italic">
        Remarks : This is computer generated Payslip and does not require any signature.
      </p>
    </div>
  );
}

function PayslipDocument(props: PayslipDocProps) {
  return props.branding.templateId === 'classic' ? (
    <PayslipClassic {...props} />
  ) : (
    <PayslipModern {...props} />
  );
}

// Tiny thumbnails for the template picker
function TemplateThumb({ id }: { id: PayslipTemplateId }) {
  if (id === 'modern') {
    return (
      <div className="h-24 w-full rounded border border-[#D4D4D4] bg-white p-1.5">
        <div className="flex justify-between">
          <div className="h-3 w-8 rounded-sm bg-slate-300" />
          <div className="h-2 w-6 rounded-sm bg-slate-300" />
        </div>
        <div className="mt-1.5 h-6 rounded-sm bg-[#E97F36]" />
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          <div className="space-y-1">
            <div className="h-1 rounded bg-slate-300" />
            <div className="h-1 rounded bg-slate-300" />
            <div className="h-1 rounded bg-slate-300" />
          </div>
          <div className="space-y-1 border-l border-slate-300 pl-1.5">
            <div className="h-1 rounded bg-slate-300" />
            <div className="h-1 rounded bg-slate-300" />
            <div className="h-1 rounded bg-slate-300" />
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="h-24 w-full rounded border border-[#D4D4D4] bg-white p-1.5">
      <div className="mx-auto h-3 w-10 rounded-sm bg-slate-300" />
      <div className="mx-auto mt-1 h-1 w-14 rounded bg-slate-300" />
      <div className="mt-1.5 h-[52px] border border-slate-500 p-1">
        <div className="h-1 rounded bg-slate-300" />
        <div className="mt-1 h-1 rounded bg-slate-300" />
        <div className="mt-1.5 grid grid-cols-2 gap-1 border-t border-slate-500 pt-1">
          <div className="h-1 rounded bg-slate-300" />
          <div className="h-1 rounded bg-slate-300" />
        </div>
      </div>
    </div>
  );
}

export function Payroll() {
  const [activeTab, setActiveTab] = useState<PayrollTab>('Payroll Overview');
  const [roleView, setRoleView] = useState<RoleView>('HR / Admin');

  const [structures, setStructures] = useState<SalaryStructure[]>(INITIAL_STRUCTURES);
  const [empRefs] = useState<PayrollEmployeeRef[]>(INITIAL_EMP_REFS);
  const [records, setRecords] = useState<PayrollRecord[]>(INITIAL_PAYROLL_RECORDS);

  // Period & Filters
  const [selectedMonth, setSelectedMonth] = useState(12);
  const [selectedYear, setSelectedYear] = useState(2026);
  const [deptFilter, setDeptFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<'All' | PaymentStatus>('All');
  const [selectedProcessingIds, setSelectedProcessingIds] = useState<string[]>([]);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Salary Structure Form states
  const [structureView, setStructureView] = useState<'list' | 'form'>('list');
  const [editingStructureId, setEditingStructureId] = useState<string | null>(null);
  const [sName, setSName] = useState('');
  const [sCode, setSCode] = useState('');
  const [sDept, setSDept] = useState('IT');
  const [sDesig, setSDesig] = useState('Software Developer');
  const [sEffFrom, setSEffFrom] = useState(todayISO());
  const [sStatus, setSStatus] = useState<'Active' | 'Inactive'>('Active');
  const [sDesc, setSDesc] = useState('');
  const [sEarnings, setSEarnings] = useState<EarningComponent[]>([]);
  const [sDeductions, setSDeductions] = useState<DeductionComponent[]>([]);
  const [viewingStructure, setViewingStructure] = useState<SalaryStructure | null>(null);

  // Modals
  const [breakdownRecord, setBreakdownRecord] = useState<PayrollRecord | null>(null);
  const [payslipRecord, setPayslipRecord] = useState<PayrollRecord | null>(null);
  const [branding, setBranding] = useState<PayslipBranding>(loadBranding);
  const [paymentDetailRecord, setPaymentDetailRecord] = useState<PayrollRecord | null>(null);
  const [updatePaymentRecord, setUpdatePaymentRecord] = useState<PayrollRecord | null>(null);
  const [pStatus, setPStatus] = useState<PaymentStatus>('Paid');
  const [pDate, setPDate] = useState(todayISO());
  const [pMethod, setPMethod] = useState('Bank Transfer');
  const [pRef, setPRef] = useState('');
  const [pNotes, setPNotes] = useState('');

  // Approval / Finalize Dialogs
  const [approvalModal, setApprovalModal] = useState<{
    rec: PayrollRecord;
    action: 'Approve' | 'Reject';
  } | null>(null);
  const [approvalComment, setApprovalComment] = useState('');
  const [finalizeConfirmRec, setFinalizeConfirmRec] = useState<PayrollRecord | null>(null);

  // Toast
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const notify = (text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 2600);
  };

  // Payslip template / logo / address
  const updateBranding = (patch: Partial<PayslipBranding>) => {
    setBranding((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* storage full / unavailable — still applies for this session */
      }
      return next;
    });
  };

  const handleLogoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please select an image file (PNG / JPG / SVG).', 'error');
      return;
    }
    if (file.size > 1024 * 1024) {
      notify('Logo size 1 MB se kam honi chahiye.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateBranding({ logo: reader.result });
        notify('Logo updated.');
      }
    };
    reader.onerror = () => notify('Logo read nahi ho paya.', 'error');
    reader.readAsDataURL(file);
  };

  const updateRecordExtra = (id: string, patch: Partial<PayrollRecord>) =>
    setRecords((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  // Period-filtered records
  const periodRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (roleView === 'Employee' && r.employeeId !== 'PX-1001') return false;
      if (r.month !== selectedMonth || r.year !== selectedYear) return false;
      if (deptFilter !== 'All' && r.department !== deptFilter) return false;
      if (
        q &&
        !r.employeeName.toLowerCase().includes(q) &&
        !r.employeeId.toLowerCase().includes(q) &&
        !r.department.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [records, roleView, selectedMonth, selectedYear, deptFilter, searchQuery]);

  const overviewSummary = useMemo(() => {
    const totalEmployees = periodRecords.length;
    const totalGross = periodRecords.reduce((s, r) => s + r.grossSalary, 0);
    const totalDeductions = periodRecords.reduce((s, r) => s + r.totalDeductions, 0);
    const totalNet = periodRecords.reduce((s, r) => s + r.netSalary, 0);
    const pendingPayments = periodRecords.filter((r) => r.paymentStatus !== 'Paid').length;
    return { totalEmployees, totalGross, totalDeductions, totalNet, pendingPayments };
  }, [periodRecords]);

  // Calculate Payroll for selected employees
  const handleCalculatePayroll = () => {
    const targets =
      selectedProcessingIds.length > 0
        ? empRefs.filter((e) => selectedProcessingIds.includes(e.employeeId))
        : empRefs;

    let added = 0;
    let updated = 0;
    const newRecords = [...records];

    targets.forEach((emp) => {
      const existingIdx = newRecords.findIndex(
        (r) =>
          r.employeeId === emp.employeeId &&
          r.month === selectedMonth &&
          r.year === selectedYear,
      );
      if (existingIdx !== -1 && newRecords[existingIdx].status === 'Finalized') {
        return; // Do not modify finalized payroll
      }

      const str =
        structures.find((s) => s.id === emp.structureId) ?? structures[0];
      const totals = computeStructureTotals(str);
      const workingDays = 22;
      const overtimePay = emp.overtimeHours * 500;
      const grossSalary = totals.gross + overtimePay;
      const unpaidLeaveDeduction = Math.round(
        (grossSalary / workingDays) * emp.unpaidLeaveDays,
      );
      const totalDeductions = totals.deductions + unpaidLeaveDeduction;
      const netSalary = Math.max(0, grossSalary - totalDeductions);

      const dedAmount = (d: DeductionComponent) =>
        d.calcType === 'Fixed Amount'
          ? d.value
          : ((d.base === 'Basic Salary' ? totals.basic : totals.gross) * d.value) / 100;
      const pfAmount = Math.round(
        str.deductions
          .filter((d) => /provident|\bpf\b/i.test(d.name))
          .reduce((s, d) => s + dedAmount(d), 0),
      );
      const ptAmount = Math.round(
        str.deductions
          .filter((d) => /professional/i.test(d.name))
          .reduce((s, d) => s + dedAmount(d), 0),
      );
      const otherAmount = Math.max(0, Math.round(totals.deductions) - pfAmount - ptAmount);

      const recObj: PayrollRecord = {
        id: existingIdx !== -1 ? newRecords[existingIdx].id : `pay-${Date.now()}-${emp.employeeId}`,
        employeeId: emp.employeeId,
        employeeName: emp.employeeName,
        department: emp.department,
        designation: emp.designation,
        joiningDate: emp.joiningDate,
        month: selectedMonth,
        year: selectedYear,
        structureName: str.name,
        basicSalary: totals.basic,
        allowances: totals.allowances,
        overtimePay,
        grossSalary,
        pfDeduction: pfAmount,
        ptDeduction: ptAmount,
        unpaidLeaveDeduction,
        otherDeductions: otherAmount,
        totalDeductions,
        netSalary,
        workingDays,
        presentDays: emp.presentDays,
        paidLeaveDays: emp.paidLeaveDays,
        unpaidLeaveDays: emp.unpaidLeaveDays,
        status: 'Calculated',
        calculatedAt: todayISO(),
        paymentStatus: 'Pending',
      };

      if (existingIdx !== -1) {
        newRecords[existingIdx] = { ...newRecords[existingIdx], ...recObj };
        updated += 1;
      } else {
        newRecords.unshift(recObj);
        added += 1;
      }
    });

    setRecords(newRecords);
    setSelectedProcessingIds([]);
    notify(
      `Payroll calculated (${added} new, ${updated} recalculated). Status set to Calculated.`,
    );
  };

  // Salary Structure Form handlers
  const openAddStructure = () => {
    setEditingStructureId(null);
    setSName('');
    setSCode(`STR-00${structures.length + 1}`);
    setSDept('IT');
    setSDesig('Software Developer');
    setSEffFrom(todayISO());
    setSStatus('Active');
    setSDesc('');
    setSEarnings([
      { id: `e-${Date.now()}-1`, name: 'Basic Salary', calcType: 'Fixed Amount', value: 20000, base: 'Basic Salary' },
      { id: `e-${Date.now()}-2`, name: 'HRA', calcType: 'Percentage', value: 40, base: 'Basic Salary' },
    ]);
    setSDeductions([
      { id: `d-${Date.now()}-1`, name: 'Professional Tax', calcType: 'Fixed Amount', value: 200, base: 'Basic Salary', applicability: 'All' },
    ]);
    setStructureView('form');
  };

  const handleSaveStructure = (e: FormEvent) => {
    e.preventDefault();
    if (!sName.trim()) {
      notify('Structure Name is required.', 'error');
      return;
    }
    if (editingStructureId) {
      setStructures((prev) =>
        prev.map((s) =>
          s.id === editingStructureId
            ? {
              ...s,
              name: sName.trim(),
              department: sDept,
              designation: sDesig,
              effectiveFrom: sEffFrom,
              status: sStatus,
              description: sDesc,
              earnings: sEarnings,
              deductions: sDeductions,
            }
            : s,
        ),
      );
      notify('Salary structure updated.');
    } else {
      setStructures((prev) => [
        {
          id: `str-${Date.now()}`,
          structureId: sCode,
          name: sName.trim(),
          department: sDept,
          designation: sDesig,
          effectiveFrom: sEffFrom,
          status: sStatus,
          description: sDesc,
          earnings: sEarnings,
          deductions: sDeductions,
        },
        ...prev,
      ]);
      notify('Salary structure created.');
    }
    setStructureView('list');
  };

  // Finalized records for Payslips & Payments
  const finalizedRecords = useMemo(
    () => periodRecords.filter((r) => r.status === 'Finalized'),
    [periodRecords],
  );

  // Payslip modal always reads the latest record (so edits show instantly)
  const livePayslip = payslipRecord
    ? records.find((r) => r.id === payslipRecord.id) ?? payslipRecord
    : null;
  const slipData = livePayslip
    ? buildPayslipData(livePayslip, structures, branding.templateId)
    : null;

  const paymentRecords = useMemo(
    () =>
      finalizedRecords.filter(
        (r) => paymentStatusFilter === 'All' || r.paymentStatus === paymentStatusFilter,
      ),
    [finalizedRecords, paymentStatusFilter],
  );

  const ovSort = useListSort(periodRecords, [
    { id: 'employeeId', label: 'Employee ID', get: (r) => r.employeeId },
    { id: 'employeeName', label: 'Employee Name', get: (r) => r.employeeName },
    { id: 'department', label: 'Department', get: (r) => r.department },
    { id: 'grossSalary', label: 'Gross Salary', get: (r) => r.grossSalary },
    { id: 'totalDeductions', label: 'Total Deductions', get: (r) => r.totalDeductions },
    { id: 'netSalary', label: 'Net Salary', get: (r) => r.netSalary },
    { id: 'status', label: 'Payroll Status', get: (r) => r.status },
  ]);
  const procSort = useListSort(periodRecords, [
    { id: 'employeeId', label: 'Employee ID', get: (r) => r.employeeId },
    { id: 'employeeName', label: 'Employee Name', get: (r) => r.employeeName },
    { id: 'department', label: 'Department', get: (r) => r.department },
    { id: 'basicSalary', label: 'Basic Salary', get: (r) => r.basicSalary },
    { id: 'allowances', label: 'Allowances', get: (r) => r.allowances },
    { id: 'grossSalary', label: 'Gross Salary', get: (r) => r.grossSalary },
    { id: 'totalDeductions', label: 'Deductions', get: (r) => r.totalDeductions },
    { id: 'netSalary', label: 'Net Salary', get: (r) => r.netSalary },
    { id: 'status', label: 'Status', get: (r) => r.status },
  ]);
  const slipSort = useListSort(finalizedRecords, [
    { id: 'employeeId', label: 'Employee ID', get: (r) => r.employeeId },
    { id: 'employeeName', label: 'Employee Name', get: (r) => r.employeeName },
    { id: 'department', label: 'Department', get: (r) => r.department },
    { id: 'grossSalary', label: 'Gross Salary', get: (r) => r.grossSalary },
    { id: 'totalDeductions', label: 'Deductions', get: (r) => r.totalDeductions },
    { id: 'netSalary', label: 'Net Salary', get: (r) => r.netSalary },
  ]);
  const paySort = useListSort(paymentRecords, [
    { id: 'employeeId', label: 'Employee ID', get: (r) => r.employeeId },
    { id: 'employeeName', label: 'Employee Name', get: (r) => r.employeeName },
    { id: 'department', label: 'Department', get: (r) => r.department },
    { id: 'netSalary', label: 'Net Salary', get: (r) => r.netSalary },
    { id: 'paymentDate', label: 'Payment Date', get: (r) => r.paymentDate ?? '' },
    { id: 'paymentMethod', label: 'Payment Method', get: (r) => r.paymentMethod ?? '' },
    { id: 'paymentStatus', label: 'Payment Status', get: (r) => r.paymentStatus },
  ]);
  const [structSearch, setStructSearch] = useState('');
  const [structStatus, setStructStatus] = useState<'All' | 'Active' | 'Inactive'>('All');
  const structFiltered = useMemo(() => {
    const q = structSearch.trim().toLowerCase();
    return structures.filter((st) => {
      if (structStatus !== 'All' && st.status !== structStatus) return false;
      if (
        q &&
        !st.name.toLowerCase().includes(q) &&
        !st.structureId.toLowerCase().includes(q) &&
        !st.department.toLowerCase().includes(q) &&
        !st.designation.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [structures, structSearch, structStatus]);
  const structSort = useListSort(structFiltered, [
    { id: 'structureId', label: 'Structure ID', get: (r) => r.structureId },
    { id: 'name', label: 'Structure Name', get: (r) => r.name },
    { id: 'department', label: 'Department', get: (r) => r.department },
    { id: 'designation', label: 'Designation', get: (r) => r.designation },
    { id: 'gross', label: 'Total Earnings', get: (r) => computeStructureTotals(r).gross },
    { id: 'effectiveFrom', label: 'Effective From', get: (r) => r.effectiveFrom },
    { id: 'status', label: 'Status', get: (r) => r.status },
  ]);

  const paymentSummary = useMemo(() => {
    const total = finalizedRecords.reduce((s, r) => s + r.netSalary, 0);
    const paid = finalizedRecords
      .filter((r) => r.paymentStatus === 'Paid')
      .reduce((s, r) => s + r.netSalary, 0);
    const pending = finalizedRecords
      .filter((r) => r.paymentStatus !== 'Paid')
      .reduce((s, r) => s + r.netSalary, 0);
    const failed = finalizedRecords.filter((r) => r.paymentStatus === 'Failed').length;
    return { total, paid, pending, failed };
  }, [finalizedRecords]);

  const TABS: PayrollTab[] = [
    'Payroll Overview',
    'Salary Structures',
    'Payroll Processing',
    'Payslips',
    'Payments',
  ];

  // Live summary inside Salary Structure form
  const formTotals = useMemo(
    () =>
      computeStructureTotals({
        id: '',
        structureId: '',
        name: sName,
        department: sDept,
        designation: sDesig,
        effectiveFrom: sEffFrom,
        status: sStatus,
        description: sDesc,
        earnings: sEarnings,
        deductions: sDeductions,
      }),
    [sName, sDept, sDesig, sEffFrom, sStatus, sDesc, sEarnings, sDeductions],
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <IndianRupee className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Payroll</h1>
            <p className="text-xs text-[#5C5C5C]">
              {MONTHS[selectedMonth - 1]} {selectedYear} &bull; Lifecycle: Calculated → Approved → Finalized → Paid
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-[#D4D4D4] bg-white p-1 text-xs">
            {(['HR / Admin', 'Approver', 'Employee'] as RoleView[]).map((r) => (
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
          </div>

          {roleView === 'HR / Admin' && (
            <button
              type="button"
              onClick={() => setActiveTab('Payroll Processing')}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Process Payroll
            </button>
          )}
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
              onClick={() => {
                setActiveTab(tab);
                setStructureView('list');
              }}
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

      {/* Period Filter Bar (Overview, Processing, Payslips, Payments) */}
      {activeTab !== 'Salary Structures' && (
        <div className={`${TB_BAR} text-xs`}>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <div className={TB_SEARCH_WRAP}>
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search employee name or ID..."
                className={TB_SEARCH_INPUT}
              />
            </div>

            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985]"
            >
              {MONTHS.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985]"
            >
              {[2025, 2026, 2027].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>



            {activeTab === 'Payments' && (
              <select
                value={paymentStatusFilter}
                onChange={(e) =>
                  setPaymentStatusFilter(e.target.value as 'All' | PaymentStatus)
                }
                className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985]"
              >
                <option value="All">All Payment Status</option>
                {(['Pending', 'Processing', 'Paid', 'Failed', 'On Hold'] as PaymentStatus[]).map(
                  (s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ),
                )}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ToolbarActions
              table={
                activeTab === 'Payroll Processing'
                  ? 'Payroll-Processing'
                  : activeTab === 'Payslips'
                    ? 'Payroll-2'
                    : activeTab === 'Payments'
                      ? 'Payroll-3'
                      : 'Payroll-0'
              }
              onRefresh={() => {
                setSearchQuery('');
                setDeptFilter('All');
                setPaymentStatusFilter('All');
                notify('Payroll data refreshed.');
              }}
              sort={
                activeTab === 'Payroll Processing'
                  ? procSort.sort
                  : activeTab === 'Payslips'
                    ? slipSort.sort
                    : activeTab === 'Payments'
                      ? paySort.sort
                      : ovSort.sort
              }
              filters={<>{roleView !== 'Employee' && (
                <select
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985]"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d === 'All' ? 'All Departments' : d}
                    </option>
                  ))}
                </select>
              )}</>}
              onClear={() => setDeptFilter('All')}
              filterActive={deptFilter !== 'All'}
              onDelete={(ids, table) => { if (table === 'Payroll-0' || table === 'Payroll-2' || table === 'Payroll-3') setRecords((prev) => prev.filter((r) => !ids.includes(String(r.id)))); }}
            />
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: PAYROLL OVERVIEW                                           */}
      {/* ================================================================= */}
      {activeTab === 'Payroll Overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: 'Total Employees', value: String(overviewSummary.totalEmployees), bg: '#E6F1FB', fg: '#0C447C', Icon: Users },
              { label: 'Total Gross Salary', value: formatINR(overviewSummary.totalGross), bg: '#EEF0FB', fg: '#3730A3', Icon: IndianRupee },
              { label: 'Total Deductions', value: formatINR(overviewSummary.totalDeductions), bg: '#FEE2E2', fg: '#991B1B', Icon: FileText },
              { label: 'Total Net Salary', value: formatINR(overviewSummary.totalNet), bg: '#E1F5EE', fg: '#085041', Icon: UserCheck },
              { label: 'Pending Payments', value: String(overviewSummary.pendingPayments), bg: '#FDEBDD', fg: '#9A3F10', Icon: CreditCard },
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

          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table data-bulk="Payroll-0" className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]"><th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label="Select all rows" onChange={(e) => { const on = e.currentTarget.checked; e.currentTarget.closest('table')?.querySelectorAll<HTMLInputElement>('input[data-row]').forEach((box) => { box.checked = on; }); }} /></th>
                  <th className="w-14 px-3 py-2.5">Sr. No.</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee ID</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee Name</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Department</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Gross Salary</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Total Deductions</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Net Salary</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Payroll Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {ovSort.rows.map((rec, idx) => (
                  <tr
                    key={rec.id}
                    onClick={() => setBreakdownRecord(rec)}
                    className="cursor-pointer transition hover:bg-[#F4F6F9]/80"
                  ><td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" data-row value={rec.id} aria-label="Select row" /></td>
                    <td className="px-3 py-2.5 text-black">{idx + 1}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">
                      {rec.employeeId}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-black">
                      {rec.employeeName}
                    </td>
                    <td className="px-3 py-2.5 text-black">{rec.department}</td>
                    <td className="px-3 py-2.5 font-semibold text-black">
                      {formatINR(rec.grossSalary)}
                    </td>
                    <td className="px-3 py-2.5 text-black">
                      {formatINR(rec.totalDeductions)}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-black">
                      {formatINR(rec.netSalary)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${LIFECYCLE_BADGE[rec.status]}`}
                      >
                        {rec.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {periodRecords.length === 0 && (
              <div className="flex flex-col items-center justify-center bg-white py-10 text-center">
                <EmptyBoxIllustration />
                <p className="mt-2 text-sm font-bold text-[#003985]">
                  No payroll records for {MONTHS[selectedMonth - 1]} {selectedYear}.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: SALARY STRUCTURES                                          */}
      {/* ================================================================= */}
      {activeTab === 'Salary Structures' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4D4D4] bg-white px-4 py-3 text-xs shadow-sm">
            <h2 className="text-sm font-bold text-[#003985]">Salary Structures</h2>
            {roleView === 'HR / Admin' && (
              <button
                type="button"
                onClick={openAddStructure}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 font-semibold text-white hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Salary Structure
              </button>
            )}
          </div>

          <div className={TB_BAR}>
            <div className={TB_SEARCH_WRAP}>
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={structSearch}
                onChange={(e) => setStructSearch(e.target.value)}
                placeholder="Search structure, department, designation..."
                className={TB_SEARCH_INPUT}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToolbarActions
                table="Payroll-1"
                onRefresh={() => {
                  setStructSearch('');
                  setStructStatus('All');
                }}
                sort={structSort.sort}
                filters={
                  <select
                    value={structStatus}
                    onChange={(e) => setStructStatus(e.target.value as 'All' | 'Active' | 'Inactive')}
                    className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985]"
                  >
                    <option value="All">All Status</option>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                }
                onClear={() => setStructStatus('All')}
                filterActive={structStatus !== 'All'}
                onDelete={(ids, table) => { if (table === 'Payroll-1') setStructures((prev) => prev.filter((r) => !ids.includes(String(r.id)))); }}
              />
            </div>
          </div>
          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table data-bulk="Payroll-1" className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]"><th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label="Select all rows" onChange={(e) => { const on = e.currentTarget.checked; e.currentTarget.closest('table')?.querySelectorAll<HTMLInputElement>('input[data-row]').forEach((box) => { box.checked = on; }); }} /></th>
                  <th className="w-14 px-3 py-2.5">Sr. No.</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Structure ID</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Structure Name</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Department</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Designation</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Total Earnings</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Effective From</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Status</th>
                  <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {structSort.rows.map((s, idx) => {
                  const t = computeStructureTotals(s);
                  return (
                    <tr
                      key={s.id}
                      onClick={() => setViewingStructure(s)}
                      className="cursor-pointer hover:bg-[#F4F6F9]/80"
                    ><td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" data-row value={s.id} aria-label="Select row" /></td>
                      <td className="px-3 py-2.5 text-black">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">
                        {s.structureId}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-black">
                        {s.name}
                      </td>
                      <td className="px-3 py-2.5 text-black">{s.department}</td>
                      <td className="px-3 py-2.5 text-black">{s.designation}</td>
                      <td className="px-3 py-2.5 font-bold text-black">
                        {formatINR(t.gross)}
                      </td>
                      <td className="px-3 py-2.5 text-black">{s.effectiveFrom}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${s.status === 'Active'
                            ? 'bg-[#E1F5EE] text-[#085041]'
                            : 'bg-slate-100 text-slate-600'
                            }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td
                        className="relative px-2 py-2.5 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuId((p) => (p === s.id ? null : s.id))
                          }
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C5C5C] hover:bg-[#F3F3F3] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                        {openMenuId === s.id && (
                          <div className="absolute right-8 top-2 z-40 w-44 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 text-left shadow-xl">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setViewingStructure(s);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View Structure
                            </button>
                            {roleView === 'HR / Admin' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setEditingStructureId(s.id);
                                  setSName(s.name);
                                  setSCode(s.structureId);
                                  setSDept(s.department);
                                  setSDesig(s.designation);
                                  setSEffFrom(s.effectiveFrom);
                                  setSStatus(s.status);
                                  setSDesc(s.description);
                                  setSEarnings([...s.earnings]);
                                  setSDeductions([...s.deductions]);
                                  setStructureView('form');
                                }}
                                className="flex w-full items-center gap-2 border-t border-[#F1F1F1] px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                              >
                                <PencilLine className="h-3.5 w-3.5" />
                                Edit Structure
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
          </div>
        </div>
      )}

      {/* Add / Edit Salary Structure Form (popup) */}
      {activeTab === 'Salary Structures' && structureView === 'form' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
              <h2 className="text-lg font-bold text-[#003985]">
                {editingStructureId ? 'Edit Salary Structure' : 'Add Salary Structure'}
              </h2>
              <button
                type="button"
                onClick={() => setStructureView('list')}
                aria-label="Close modal"
                className="rounded-full p-1 text-slate-400 transition-all duration-200 hover:bg-slate-100 hover:text-[#003985] active:scale-95"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveStructure} className="bg-white">
              <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">Structure Details</div>

              <div className="grid grid-cols-1 gap-4 px-6 py-5 text-xs sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">Structure Name *</label>
                  <input
                    type="text"
                    value={sName}
                    onChange={(e) => setSName(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 outline-none focus:border-[#003985] text-[#003985]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">Structure ID</label>
                  <input
                    type="text"
                    readOnly
                    value={sCode}
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-[#F3F3F3] px-3 font-mono outline-none focus:border-[#003985] text-[#003985]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">Department</label>
                  <select
                    value={sDept}
                    onChange={(e) => setSDept(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 outline-none focus:border-[#003985] text-[#003985]"
                  >
                    {DEPARTMENTS.filter((d) => d !== 'All').map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">Designation</label>
                  <input
                    type="text"
                    value={sDesig}
                    onChange={(e) => setSDesig(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 outline-none focus:border-[#003985] text-[#003985]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">Effective From</label>
                  <input
                    type="date"
                    value={sEffFrom}
                    onChange={(e) => setSEffFrom(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 outline-none focus:border-[#003985] text-[#003985]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">Status</label>
                  <select
                    value={sStatus}
                    onChange={(e) => setSStatus(e.target.value as 'Active' | 'Inactive')}
                    className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 outline-none focus:border-[#003985] text-[#003985]"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Earnings Components */}
              <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">Earnings Components</div>
              <div className="px-6 py-5 text-xs">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[11px] text-[#5C5C5C]">Components that make up the gross salary.</p>
                  <button
                    type="button"
                    onClick={() =>
                      setSEarnings((prev) => [
                        ...prev,
                        {
                          id: `e-${Date.now()}`,
                          name: 'Special Allowance',
                          calcType: 'Fixed Amount',
                          value: 0,
                          base: 'Basic Salary',
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded bg-[#003985] px-3 py-1.5 font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Component
                  </button>
                </div>
                <div className="space-y-2">
                  {sEarnings.map((comp, i) => (
                    <div key={comp.id} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                      <input
                        type="text"
                        value={comp.name}
                        onChange={(e) => {
                          const next = [...sEarnings];
                          next[i].name = e.target.value;
                          setSEarnings(next);
                        }}
                        className="h-8 rounded-lg border border-[#DDDBDA] px-2.5 outline-none focus:border-[#003985] text-[#003985]"
                      />
                      <select
                        value={comp.calcType}
                        onChange={(e) => {
                          const next = [...sEarnings];
                          next[i].calcType = e.target.value as CalcType;
                          setSEarnings(next);
                        }}
                        className="h-8 rounded-lg border border-[#DDDBDA] bg-white px-2.5 outline-none focus:border-[#003985] text-[#003985]"
                      >
                        <option value="Fixed Amount">Fixed Amount</option>
                        <option value="Percentage">Percentage</option>
                      </select>
                      <input
                        type="number"
                        value={comp.value}
                        onChange={(e) => {
                          const next = [...sEarnings];
                          next[i].value = Number(e.target.value);
                          setSEarnings(next);
                        }}
                        className="h-8 rounded-lg border border-[#DDDBDA] px-2.5 outline-none focus:border-[#003985] text-[#003985]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setSEarnings((prev) => prev.filter((x) => x.id !== comp.id))
                        }
                        className="h-8 rounded-lg border border-red-200 px-2.5 text-red-600 hover:bg-red-50 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                      >
                        <Trash2 className="inline h-3.5 w-3.5" /> Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Deductions Components */}
              <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">Deductions Components</div>
              <div className="px-6 py-5 text-xs">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[11px] text-[#5C5C5C]">Statutory and other deductions applied to this structure.</p>
                  <button
                    type="button"
                    onClick={() =>
                      setSDeductions((prev) => [
                        ...prev,
                        {
                          id: `d-${Date.now()}`,
                          name: 'Provident Fund (PF)',
                          calcType: 'Percentage',
                          value: 12,
                          base: 'Basic Salary',
                          applicability: 'All Permanent Staff',
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded bg-[#003985] px-3 py-1.5 font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Deduction
                  </button>
                </div>
                {sDeductions.length === 0 && (
                  <p className="text-[11px] text-[#5C5C5C]">No deductions added yet.</p>
                )}
                <div className="space-y-2">
                  {sDeductions.map((comp) => {
                    const update = (patch: Partial<DeductionComponent>) =>
                      setSDeductions((prev) =>
                        prev.map((x) => (x.id === comp.id ? { ...x, ...patch } : x)),
                      );
                    return (
                      <div key={comp.id} className="grid grid-cols-1 gap-2 sm:grid-cols-6">
                        <input
                          type="text"
                          value={comp.name}
                          onChange={(e) => update({ name: e.target.value })}
                          placeholder="Deduction name"
                          className="h-8 rounded-lg border border-[#DDDBDA] px-2.5 outline-none focus:border-[#003985] text-[#003985]"
                        />
                        <select
                          value={comp.calcType}
                          onChange={(e) => update({ calcType: e.target.value as CalcType })}
                          className="h-8 rounded-lg border border-[#DDDBDA] bg-white px-2.5 outline-none focus:border-[#003985] text-[#003985]"
                        >
                          <option value="Fixed Amount">Fixed Amount</option>
                          <option value="Percentage">Percentage</option>
                        </select>
                        <input
                          type="number"
                          value={comp.value}
                          onChange={(e) => update({ value: Number(e.target.value) })}
                          className="h-8 rounded-lg border border-[#DDDBDA] px-2.5 outline-none focus:border-[#003985] text-[#003985]"
                        />
                        <select
                          value={comp.base}
                          onChange={(e) =>
                            update({ base: e.target.value as DeductionComponent['base'] })
                          }
                          className="h-8 rounded-lg border border-[#DDDBDA] bg-white px-2.5 outline-none focus:border-[#003985] text-[#003985]"
                        >
                          <option value="Basic Salary">On Basic Salary</option>
                          <option value="Gross Salary">On Gross Salary</option>
                        </select>
                        <input
                          type="text"
                          value={comp.applicability}
                          onChange={(e) => update({ applicability: e.target.value })}
                          placeholder="Applicability"
                          className="h-8 rounded-lg border border-[#DDDBDA] px-2.5 outline-none focus:border-[#003985] text-[#003985]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setSDeductions((prev) => prev.filter((x) => x.id !== comp.id))
                          }
                          className="h-8 rounded-lg border border-red-200 px-2.5 text-red-600 hover:bg-red-50 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                        >
                          <Trash2 className="inline h-3.5 w-3.5" /> Remove
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">Salary Summary</div>
              {/* Live Summary */}
              <div className="border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4 text-xs">
                <div className="flex flex-wrap gap-6 font-semibold text-[#003985]">
                  <span>Basic: {formatINR(formTotals.basic)}</span>
                  <span>Allowances: {formatINR(formTotals.allowances)}</span>
                  <span>Gross: {formatINR(formTotals.gross)}</span>
                  <span className="text-red-600">
                    Est. Deductions: {formatINR(formTotals.deductions)}
                  </span>
                  <span className="text-[#085041]">
                    Est. Net Salary: {formatINR(formTotals.net)}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4 text-xs">
                <button
                  type="button"
                  onClick={() => setStructureView('list')}
                  className="rounded-lg border border-[#DDDBDA] px-4 py-2 font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#ED691D] px-5 py-2 font-semibold text-white hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
                >
                  Save Structure
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: PAYROLL PROCESSING                                         */}
      {/* ================================================================= */}
      {activeTab === 'Payroll Processing' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4D4D4] bg-white px-4 py-3 text-xs shadow-sm">
            <div>
              <h2 className="text-sm font-bold text-[#003985]">
                Payroll Processing — {MONTHS[selectedMonth - 1]} {selectedYear}
              </h2>
              <p className="text-[11px] text-[#5C5C5C]">
                Mandatory Lifecycle: Calculated → Approved → Finalized → Paid
              </p>
            </div>
            {roleView === 'HR / Admin' && (
              <button
                type="button"
                onClick={handleCalculatePayroll}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 font-semibold text-white hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                Calculate Payroll
              </button>
            )}
          </div>

          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table data-cols="Payroll-Processing" className="w-full min-w-[920px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="w-10 px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={
                        periodRecords.length > 0 &&
                        selectedProcessingIds.length === periodRecords.length
                      }
                      onChange={(e) =>
                        setSelectedProcessingIds(
                          e.target.checked
                            ? periodRecords.map((r) => r.employeeId)
                            : [],
                        )
                      }
                      className="accent-[#ED691D]"
                    />
                  </th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee ID</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee Name</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Department</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Basic Salary</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Allowances</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Gross Salary</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Deductions</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Net Salary</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Status</th>
                  <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {procSort.rows.map((rec) => (
                  <tr
                    key={rec.id}
                    onClick={() => setBreakdownRecord(rec)}
                    className="cursor-pointer hover:bg-[#F4F6F9]/80"
                  >
                    <td
                      className="px-3 py-2.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={selectedProcessingIds.includes(rec.employeeId)}
                        onChange={() =>
                          setSelectedProcessingIds((prev) =>
                            prev.includes(rec.employeeId)
                              ? prev.filter((x) => x !== rec.employeeId)
                              : [...prev, rec.employeeId],
                          )
                        }
                        className="accent-[#ED691D]"
                      />
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">
                      {rec.employeeId}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-black">
                      {rec.employeeName}
                    </td>
                    <td className="px-3 py-2.5 text-black">{rec.department}</td>
                    <td className="px-3 py-2.5 text-black">
                      {formatINR(rec.basicSalary)}
                    </td>
                    <td className="px-3 py-2.5 text-black">
                      {formatINR(rec.allowances)}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-black">
                      {formatINR(rec.grossSalary)}
                    </td>
                    <td className="px-3 py-2.5 text-black">
                      {formatINR(rec.totalDeductions)}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-black">
                      {formatINR(rec.netSalary)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${LIFECYCLE_BADGE[rec.status]}`}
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
                          setOpenMenuId((p) => (p === rec.id ? null : rec.id))
                        }
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C5C5C] hover:bg-[#F3F3F3] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                      {openMenuId === rec.id && (
                        <div className="absolute right-8 top-2 z-40 w-48 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 text-left shadow-xl">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              setBreakdownRecord(rec);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View Breakdown
                          </button>

                          {roleView === 'HR / Admin' && rec.status === 'Calculated' && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setRecords((prev) =>
                                  prev.map((r) =>
                                    r.id === rec.id
                                      ? { ...r, status: 'Pending Approval' }
                                      : r,
                                  ),
                                );
                                notify(
                                  `Submitted ${rec.employeeName} for approval.`,
                                );
                              }}
                              className="flex w-full items-center gap-2 border-t border-[#F1F1F1] px-3 py-1.5 text-xs font-medium text-[#ED691D] hover:bg-[#FFF1E8]"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Submit for Approval
                            </button>
                          )}

                          {(roleView === 'Approver' || roleView === 'HR / Admin') &&
                            (rec.status === 'Calculated' ||
                              rec.status === 'Pending Approval') && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setApprovalComment('');
                                    setApprovalModal({ rec, action: 'Approve' });
                                  }}
                                  className="flex w-full items-center gap-2 border-t border-[#F1F1F1] px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Approve Payroll
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setApprovalComment('');
                                    setApprovalModal({ rec, action: 'Reject' });
                                  }}
                                  className="flex w-full items-center gap-2 border-t border-[#F1F1F1] px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Reject Payroll
                                </button>
                              </>
                            )}

                          {roleView === 'HR / Admin' && rec.status === 'Approved' && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setFinalizeConfirmRec(rec);
                              }}
                              className="flex w-full items-center gap-2 border-t border-[#F1F1F1] px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#E6F1FB]"
                            >
                              <Lock className="h-3.5 w-3.5" />
                              Finalize Payroll
                            </button>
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
      {/* TAB 4: PAYSLIPS (FINALIZED ONLY)                                  */}
      {/* ================================================================= */}
      {activeTab === 'Payslips' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4D4D4] bg-white px-4 py-3 text-xs shadow-sm">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#003985]" />
              <span className="font-semibold text-[#003985]">Payslip Template</span>
              <select
                value={branding.templateId}
                onChange={(e) => updateBranding({ templateId: e.target.value as PayslipTemplateId })}
                className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985]"
              >
                {PAYSLIP_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} — {t.id === 'modern' ? 'Orange header' : 'Classic bordered'}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-[11px] text-[#5C5C5C]">
              Payslip open karke logo, company name &amp; address change kar sakte ho.
            </p>
          </div>
          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table data-bulk="Payroll-2" className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]"><th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label="Select all rows" onChange={(e) => { const on = e.currentTarget.checked; e.currentTarget.closest('table')?.querySelectorAll<HTMLInputElement>('input[data-row]').forEach((box) => { box.checked = on; }); }} /></th>
                  <th className="w-14 px-3 py-2.5">Sr. No.</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Payslip ID</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee ID</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee Name</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Department</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Payroll Month</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Gross Salary</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Deductions</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Net Salary</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Generated Date</th>
                  <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {slipSort.rows.map((rec, idx) => (
                  <tr
                    key={rec.id}
                    onClick={() => setPayslipRecord(rec)}
                    className="cursor-pointer hover:bg-[#F4F6F9]/80"
                  ><td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" data-row value={rec.id} aria-label="Select row" /></td>
                    <td className="px-3 py-2.5 text-black">{idx + 1}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">
                      {rec.payslipId ?? `PS-${rec.year}${String(rec.month).padStart(2, '0')}-${rec.employeeId.replace(/\D/g, '')}`}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-black">
                      {rec.employeeId}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-black">
                      {rec.employeeName}
                    </td>
                    <td className="px-3 py-2.5 text-black">{rec.department}</td>
                    <td className="px-3 py-2.5 text-black">
                      {MONTHS[rec.month - 1]} {rec.year}
                    </td>
                    <td className="px-3 py-2.5 text-black">{formatINR(rec.grossSalary)}</td>
                    <td className="px-3 py-2.5 text-black">{formatINR(rec.totalDeductions)}</td>
                    <td className="px-3 py-2.5 font-bold text-black">
                      {formatINR(rec.netSalary)}
                    </td>
                    <td className="px-3 py-2.5 text-black">
                      {rec.generatedDate ?? rec.finalizedAt ?? '—'}
                    </td>
                    <td
                      className="relative px-2 py-2.5 text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setPayslipRecord(rec)}
                        title="View Payslip"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#003985] hover:bg-[#E6F1FB] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {finalizedRecords.length === 0 && (
              <div className="flex flex-col items-center justify-center bg-white py-10 text-center">
                <EmptyBoxIllustration />
                <p className="mt-2 text-sm font-bold text-[#003985]">
                  No finalized payslips available for {MONTHS[selectedMonth - 1]} {selectedYear}.
                </p>
                <p className="mt-1 text-xs text-[#5C5C5C]">
                  Only Finalized payroll records appear here for official payslip generation.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: PAYMENTS (FINALIZED ONLY)                                  */}
      {/* ================================================================= */}
      {activeTab === 'Payments' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total Payroll Amount', value: formatINR(paymentSummary.total), bg: '#E6F1FB', fg: '#0C447C', Icon: IndianRupee },
              { label: 'Paid Amount', value: formatINR(paymentSummary.paid), bg: '#E1F5EE', fg: '#085041', Icon: CheckCircle2 },
              { label: 'Pending Amount', value: formatINR(paymentSummary.pending), bg: '#FDEBDD', fg: '#9A3F10', Icon: CreditCard },
              { label: 'Failed Payments', value: String(paymentSummary.failed), bg: '#FEE2E2', fg: '#991B1B', Icon: XCircle },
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

          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table data-bulk="Payroll-3" className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]"><th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label="Select all rows" onChange={(e) => { const on = e.currentTarget.checked; e.currentTarget.closest('table')?.querySelectorAll<HTMLInputElement>('input[data-row]').forEach((box) => { box.checked = on; }); }} /></th>
                  <th className="w-14 px-3 py-2.5">Sr. No.</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee ID</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee Name</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Department</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Payroll Month</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Net Salary</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Payment Date</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Payment Method</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Payment Status</th>
                  <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {paySort.rows.map((rec, idx) => (
                  <tr
                    key={rec.id}
                    onClick={() => setPaymentDetailRecord(rec)}
                    className="cursor-pointer hover:bg-[#F4F6F9]/80"
                  ><td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" data-row value={rec.id} aria-label="Select row" /></td>
                    <td className="px-3 py-2.5 text-black">{idx + 1}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">
                      {rec.employeeId}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-black">
                      {rec.employeeName}
                    </td>
                    <td className="px-3 py-2.5 text-black">{rec.department}</td>
                    <td className="px-3 py-2.5 text-black">
                      {MONTHS[rec.month - 1]} {rec.year}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-black">
                      {formatINR(rec.netSalary)}
                    </td>
                    <td className="px-3 py-2.5 text-black">
                      {rec.paymentDate ?? '—'}
                    </td>
                    <td className="px-3 py-2.5 text-black">
                      {rec.paymentMethod ?? '—'}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${PAYMENT_BADGE[rec.paymentStatus]}`}
                      >
                        {rec.paymentStatus}
                      </span>
                    </td>
                    <td
                      className="relative px-2 py-2.5 text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {roleView === 'HR / Admin' && (
                        <button
                          type="button"
                          onClick={() => {
                            setUpdatePaymentRecord(rec);
                            setPStatus(rec.paymentStatus);
                            setPDate(rec.paymentDate ?? todayISO());
                            setPMethod(rec.paymentMethod ?? 'Bank Transfer');
                            setPRef(rec.transactionRef ?? '');
                            setPNotes(rec.paymentNotes ?? '');
                          }}
                          title="Update Payment Status"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#003985] hover:bg-[#E6F1FB] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
                        >
                          <PencilLine className="h-3.5 w-3.5" />
                        </button>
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
      {/* Individual Salary Breakdown Modal */}
      {breakdownRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F1F1F1] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#003985]">
                  Salary Breakdown — {breakdownRecord.employeeName}
                </h3>
                <p className="text-[11px] text-[#5C5C5C]">
                  {breakdownRecord.employeeId} &bull; {breakdownRecord.department} &bull;{' '}
                  {MONTHS[breakdownRecord.month - 1]} {breakdownRecord.year}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBreakdownRecord(null)}
                className="text-slate-400 hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
              <div className="rounded-lg border border-[#E5E7EB] p-3">
                <p className="mb-2 font-bold text-[#003985]">Earnings</p>
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span>Basic Salary</span>
                    <strong>{formatINR(breakdownRecord.basicSalary)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Allowances</span>
                    <strong>{formatINR(breakdownRecord.allowances)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Overtime Pay</span>
                    <strong>{formatINR(breakdownRecord.overtimePay)}</strong>
                  </div>
                  <div className="flex justify-between border-t pt-1 font-bold text-[#003985]">
                    <span>Gross Salary</span>
                    <span>{formatINR(breakdownRecord.grossSalary)}</span>
                  </div>
                </div>
              </div>
              <div className="rounded-lg border border-[#E5E7EB] p-3">
                <p className="mb-2 font-bold text-red-700">Deductions</p>
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span>Provident Fund</span>
                    <strong>{formatINR(breakdownRecord.pfDeduction)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Professional Tax</span>
                    <strong>{formatINR(breakdownRecord.ptDeduction)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Unpaid Leave</span>
                    <strong>{formatINR(breakdownRecord.unpaidLeaveDeduction)}</strong>
                  </div>
                  <div className="flex justify-between border-t pt-1 font-bold text-red-700">
                    <span>Total Deductions</span>
                    <span>{formatINR(breakdownRecord.totalDeductions)}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-lg bg-[#E1F5EE] px-4 py-3 text-sm font-bold text-[#085041]">
              <span>Net Salary Payable</span>
              <span>{formatINR(breakdownRecord.netSalary)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Approve / Reject Payroll Modal */}
      {approvalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-[#003985]">
              {approvalModal.action} Payroll for {approvalModal.rec.employeeName}?
            </h3>
            <p className="mt-1 text-xs text-[#5C5C5C]">
              Net Salary: {formatINR(approvalModal.rec.netSalary)}
            </p>
            <textarea
              rows={3}
              value={approvalComment}
              onChange={(e) => setApprovalComment(e.target.value)}
              placeholder={
                approvalModal.action === 'Reject'
                  ? 'Rejection reason (Required)...'
                  : 'Approval comments (Optional)...'
              }
              className="mt-3 w-full rounded-md border border-[#D4D4D4] p-2.5 text-xs"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApprovalModal(null)}
                className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (approvalModal.action === 'Reject' && !approvalComment.trim()) {
                    notify('Rejection reason is required.', 'error');
                    return;
                  }
                  setRecords((prev) =>
                    prev.map((r) =>
                      r.id === approvalModal.rec.id
                        ? {
                          ...r,
                          status:
                            approvalModal.action === 'Approve'
                              ? 'Approved'
                              : 'Calculated',
                          approvedBy: 'Vikram Deshmukh',
                          approvedAt: todayISO(),
                          approvalComments: approvalComment.trim() || undefined,
                        }
                        : r,
                    ),
                  );
                  notify(
                    approvalModal.action === 'Approve'
                      ? 'Payroll approved.'
                      : 'Payroll returned for recalculation.',
                  );
                  setApprovalModal(null);
                }}
                className={`rounded-md px-4 py-1.5 text-xs font-semibold text-white ${approvalModal.action === 'Approve'
                  ? 'bg-emerald-600'
                  : 'bg-red-600'
                  } transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100`}
              >
                Confirm {approvalModal.action}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Finalize Payroll Confirmation */}
      {finalizeConfirmRec && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-[#003985]">Finalize Payroll?</h3>
            <p className="mt-1.5 text-xs text-[#5C5C5C]">
              Finalizing locks payroll for{' '}
              <strong>{finalizeConfirmRec.employeeName}</strong> and makes it
              available in Payslips and Payment Tracking. Payment status remains{' '}
              <strong>Pending</strong> until confirmed.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFinalizeConfirmRec(null)}
                className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecords((prev) =>
                    prev.map((r) =>
                      r.id === finalizeConfirmRec.id
                        ? {
                          ...r,
                          status: 'Finalized',
                          finalizedBy: 'Priya Patel',
                          finalizedAt: todayISO(),
                          payslipId: `PS-${r.year}${String(r.month).padStart(2, '0')}-${r.employeeId.replace(/\D/g, '')}`,
                          generatedDate: todayISO(),
                        }
                        : r,
                    ),
                  );
                  notify('Payroll finalized and locked.');
                  setFinalizeConfirmRec(null);
                }}
                className="rounded-md bg-[#003985] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Finalize
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payslip Document Preview Modal (template + logo/address customiser) */}
      {payslipRecord && livePayslip && (
        <>
          <style>{`
            #payslip-print-root { display: none; }
            @media print {
              body > *:not(#payslip-print-root) { display: none !important; }
              #payslip-print-root { display: block !important; }
              #payslip-print-root * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
              @page { size: A4; margin: 8mm; }
            }
          `}</style>

          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4">
            <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#D4D4D4] bg-[#003985] px-5 py-3 text-white">
                <div>
                  <h3 className="text-sm font-bold">
                    Payslip — {livePayslip.employeeName} ({livePayslip.employeeId})
                  </h3>
                  <p className="text-[11px] text-white/80">
                    {MONTHS[livePayslip.month - 1]} {livePayslip.year} &bull; Template, logo &amp; address niche customise karo
                  </p>
                </div>
                <button type="button" onClick={() => setPayslipRecord(null)} aria-label="Close payslip">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[320px_1fr]">
                {/* ---------- Controls ---------- */}
                <div className="space-y-5 overflow-y-auto border-b border-[#D4D4D4] bg-[#F8FAFC] p-4 text-xs lg:border-b-0 lg:border-r">
                  <section>
                    <p className="mb-2 font-bold uppercase tracking-wide text-[#003985]">1. Select Template</p>
                    <div className="grid grid-cols-2 gap-2">
                      {PAYSLIP_TEMPLATES.map((t) => {
                        const active = branding.templateId === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => updateBranding({ templateId: t.id })}
                            className={`rounded-lg border p-2 text-left transition ${active
                              ? 'border-[#ED691D] bg-white ring-2 ring-[#ED691D]/30'
                              : 'border-[#D4D4D4] bg-white hover:border-[#003985]'
                              }`}
                          >
                            <TemplateThumb id={t.id} />
                            <p className="mt-1.5 flex items-center gap-1 font-bold text-[#003985]">
                              {active && <CheckCircle2 className="h-3.5 w-3.5 text-[#ED691D]" />}
                              {t.name}
                            </p>
                            <p className="text-[10px] leading-tight text-[#5C5C5C]">{t.desc}</p>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="space-y-2">
                    <p className="font-bold uppercase tracking-wide text-[#003985]">2. Company Logo &amp; Address</p>
                    <div>
                      <label className="mb-1 block font-semibold text-[#003985]">Company Name</label>
                      <input
                        type="text"
                        value={branding.companyName}
                        onChange={(e) => updateBranding({ companyName: e.target.value })}
                        className="h-8 w-full rounded-md border border-[#D4D4D4] bg-white px-2.5 text-[#003985] outline-none focus:border-[#003985]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-[#003985]">Address</label>
                      <textarea
                        rows={3}
                        value={branding.address}
                        onChange={(e) => updateBranding({ address: e.target.value })}
                        className="w-full rounded-md border border-[#D4D4D4] bg-white p-2.5 text-[#003985] outline-none focus:border-[#003985]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-[#003985]">Logo</label>
                      <div className="flex items-center gap-2">
                        <div className="flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-dashed border-[#B8B8B8] bg-white">
                          {branding.logo ? (
                            <img src={branding.logo} alt="Logo preview" className="max-h-full max-w-full object-contain" />
                          ) : (
                            <span className="text-[10px] text-slate-400">No logo</span>
                          )}
                        </div>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#003985] px-3 py-1.5 font-semibold text-white hover:bg-[#002f6e]">
                          <Upload className="h-3.5 w-3.5" />
                          Upload
                          <input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" className="hidden" onChange={handleLogoUpload} />
                        </label>
                        {branding.logo && (
                          <button
                            type="button"
                            onClick={() => updateBranding({ logo: '' })}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1.5 font-semibold text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-[10px] text-[#5C5C5C]">PNG / JPG / SVG, max 1 MB. Saved in this browser.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBranding(DEFAULT_BRANDING);
                        try {
                          localStorage.removeItem(BRANDING_STORAGE_KEY);
                        } catch {
                          /* ignore */
                        }
                        notify('Payslip branding reset to default.');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5C5C5C] hover:text-[#003985]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset to default
                    </button>
                  </section>

                  <section>
                    <p className="mb-2 font-bold uppercase tracking-wide text-[#003985]">3. Employee Details (payslip)</p>
                    <div className="grid grid-cols-2 gap-2">
                      {EXTRA_FIELDS.map((f) => (
                        <div key={f.key} className={f.key === 'fatherName' ? 'col-span-2' : ''}>
                          <label className="mb-0.5 block text-[10px] font-semibold text-[#003985]">{f.label}</label>
                          <input
                            type="text"
                            value={livePayslip[f.key] ?? ''}
                            onChange={(e) => updateRecordExtra(livePayslip.id, { [f.key]: e.target.value })}
                            className="h-7 w-full rounded-md border border-[#D4D4D4] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]"
                          />
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                {/* ---------- Live preview ---------- */}
                <div className="min-h-0 overflow-auto bg-slate-200 p-4">
                  <div className="mx-auto w-full max-w-[794px] bg-white shadow-lg">
                    <PayslipDocument rec={livePayslip} branding={branding} data={slipData!} />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[#D4D4D4] bg-[#F8FAFC] px-5 py-3 text-xs">
                <span className="hidden text-[11px] text-[#5C5C5C] sm:block">
                  Template: <strong className="text-[#003985]">{PAYSLIP_TEMPLATES.find((t) => t.id === branding.templateId)?.name}</strong>
                </span>
                <div className="ml-auto flex gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#003985] px-4 py-1.5 font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      notify('Print dialog me "Save as PDF" select karo.');
                      window.print();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-1.5 font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PDF
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Print-only copy (portaled to <body> so nothing clips it) */}
          {createPortal(
            <div id="payslip-print-root">
              <PayslipDocument rec={livePayslip} branding={branding} data={slipData!} />
            </div>,
            document.body,
          )}
        </>
      )}

      {/* Update Payment Status Modal */}
      {updatePaymentRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-[#003985]">
              Update Payment — {updatePaymentRecord.employeeName}
            </h3>
            <p className="mt-0.5 text-xs text-[#5C5C5C]">
              Net Payable: {formatINR(updatePaymentRecord.netSalary)}
            </p>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Payment Status
                </label>
                <select
                  value={pStatus}
                  onChange={(e) => setPStatus(e.target.value as PaymentStatus)}
                  className="h-9 w-full rounded-md border border-[#D4D4D4] bg-white px-3"
                >
                  {(['Pending', 'Processing', 'Paid', 'Failed', 'On Hold'] as PaymentStatus[]).map(
                    (s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ),
                  )}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Payment Date
                </label>
                <input
                  type="date"
                  value={pDate}
                  onChange={(e) => setPDate(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#D4D4D4] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Payment Method
                </label>
                <input
                  type="text"
                  value={pMethod}
                  onChange={(e) => setPMethod(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#D4D4D4] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Transaction / Reference Number
                </label>
                <input
                  type="text"
                  value={pRef}
                  onChange={(e) => setPRef(e.target.value)}
                  placeholder="e.g., NEFT-99881234"
                  className="h-9 w-full rounded-md border border-[#D4D4D4] px-3"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUpdatePaymentRecord(null)}
                className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecords((prev) =>
                    prev.map((r) =>
                      r.id === updatePaymentRecord.id
                        ? {
                          ...r,
                          paymentStatus: pStatus,
                          paymentDate: pDate,
                          paymentMethod: pMethod,
                          transactionRef: pRef,
                          paymentNotes: pNotes,
                        }
                        : r,
                    ),
                  );
                  notify(`Payment status updated to ${pStatus}.`);
                  setUpdatePaymentRecord(null);
                }}
                className="rounded-md bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Save Payment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Details Modal */}
      {paymentDetailRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-[#003985]">
              Payment Details — {paymentDetailRecord.employeeName}
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[11px] text-[#5C5C5C]">Net Salary</span>
                <p className="font-bold text-[#085041]">
                  {formatINR(paymentDetailRecord.netSalary)}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-[#5C5C5C]">Payment Status</span>
                <p className="font-semibold text-[#003985]">
                  {paymentDetailRecord.paymentStatus}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-[#5C5C5C]">Payment Date</span>
                <p className="font-semibold text-[#003985]">
                  {paymentDetailRecord.paymentDate ?? '—'}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-[#5C5C5C]">Transaction Ref</span>
                <p className="font-mono font-semibold text-[#003985]">
                  {paymentDetailRecord.transactionRef ?? '—'}
                </p>
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setPaymentDetailRecord(null)}
                className="rounded-md bg-[#003985] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Salary Structure Detail Modal */}
      {viewingStructure && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F1F1F1] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#003985]">
                  {viewingStructure.name} ({viewingStructure.structureId})
                </h3>
                <p className="text-[11px] text-[#5C5C5C]">
                  {viewingStructure.department} &bull; {viewingStructure.designation}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingStructure(null)}
                className="text-slate-400 hover:text-[#003985] transition-all duration-200 active:scale-95 motion-reduce:transition-none disabled:active:scale-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {(() => {
              const t = computeStructureTotals(viewingStructure);
              return (
                <div className="mt-4 space-y-3 text-xs">
                  <div className="flex justify-between rounded-lg bg-[#F8FAFC] p-3 font-semibold text-[#003985]">
                    <span>Total Earnings: {formatINR(t.gross)}</span>
                    <span className="text-red-600">
                      Deductions: {formatINR(t.deductions)}
                    </span>
                    <span className="text-[#085041]">Net: {formatINR(t.net)}</span>
                  </div>
                </div>
              );
            })()}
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

export default Payroll;