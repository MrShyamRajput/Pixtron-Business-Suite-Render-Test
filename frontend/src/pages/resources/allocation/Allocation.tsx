import { useMemo, useState, type FormEvent, useEffect, useRef, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Columns3,
  Filter,
  LayoutGrid,
  List,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  X,
  Check,
} from 'lucide-react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import { listAllocations as listApiAllocations, listResources as listApiResources, issueAllocation as issueApiAllocation, returnAllocation as returnApiAllocation, reallocateResource as reallocateApiResource, transferAllocation as transferApiAllocation, type ApiAllocation, type ApiResource } from '../../../api/resources';
import { listHrDepartments, listHrEmployees, type HrEmployee } from '../../../api/hrDirectory';
import { apiRequest } from '../../../api/http';

type AllocationType = 'Employee' | 'Team' | 'Project';
type AllocationStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Pending Issue'
  | 'Allocated'
  | 'Return Requested'
  | 'Returned'
  | 'Reallocated'
  | 'Overdue'
  | 'Cancelled';

type SortField = 'id' | 'resource' | 'allocDate' | 'expectedReturn';
type SortDir = 'asc' | 'desc';

interface AllocationRecord {
  id: string;
  allocationId: string;
  resourceName: string;
  resourceId: string;
  resourceCategory: string;
  allocationType: AllocationType;
  allocatedTo: string;
  department: string;
  allocationDate: string;
  issueDate: string;
  expectedReturnDate: string;
  actualReturnDate?: string;
  status: AllocationStatus;
  purpose: string;
  assignedBy: string;
  conditionAtIssue: string;
  accessories: string;
  reallocatedFrom?: string;
  returnCondition?: string;
  returnRemarks?: string;
  activities: { id: string; action: string; by: string; date: string }[];
}

const ALLOCATION_TYPES: AllocationType[] = ['Employee', 'Team', 'Project'];
const ALLOCATION_STATUSES: AllocationStatus[] = [
  'Draft',
  'Pending Approval',
  'Pending Issue',
  'Allocated',
  'Return Requested',
  'Returned',
  'Reallocated',
  'Overdue',
  'Cancelled',
];

const EMPLOYEES = ['Sujal Naik', 'Aarav Sharma', 'Priya Patel', 'Rohan Verma'];
const TEAMS = ['Engineering Team', 'Inspection Team', 'Training Team', 'Projects Team'];
const PROJECTS = ['Pharma Packaging Line Vision (PRJ-1042)', 'Industrial Printer Installation (PRJ-1045)'];
const DEPARTMENTS = ['Engineering', 'Projects', 'IT', 'Operations', 'Sales'];
const AVAILABLE_RESOURCES = [
  { id: 'RES-002', name: 'GigE Vision Inspection Camera Rig', category: 'Machines & Equipment' },
  { id: 'RES-005', name: 'HP ProDesk 400 Desktop', category: 'IT Assets' },
  { id: 'RES-006', name: 'Digital Vernier Caliper Set', category: 'Tools' },
  { id: 'RES-007', name: 'Epson EB-X51 Projector', category: 'Office Assets' },
];

const KANBAN_TOP_BAR: Record<AllocationStatus, string> = {
  Draft: 'border-t-slate-400',
  'Pending Approval': 'border-t-purple-500',
  'Pending Issue': 'border-t-[#005e85]',
  Allocated: 'border-t-emerald-600',
  'Return Requested': 'border-t-[#FBBB0D]',
  Overdue: 'border-t-red-500',
  Reallocated: 'border-t-slate-500',
  Returned: 'border-t-[#003985]',
  Cancelled: 'border-t-slate-500',
};

const STATUS_BADGE: Record<AllocationStatus, string> = {
  Draft: 'bg-slate-200 text-slate-700',
  'Pending Approval': 'bg-purple-100 text-purple-700',
  'Pending Issue': 'bg-sky-100 text-sky-700',
  Allocated: 'bg-emerald-100 text-emerald-700',
  'Return Requested': 'bg-amber-100 text-amber-800',
  Reallocated: 'bg-slate-100 text-slate-700',
  Returned: 'bg-[#E6F1FB] text-[#003985]',
  Overdue: 'bg-red-100 text-red-700',
  Cancelled: 'bg-slate-300 text-slate-700',
};

const INITIAL_ALLOCATIONS: AllocationRecord[] = [
  {
    id: 'al-1',
    allocationId: 'ALC-001',
    resourceName: 'Dell Latitude 5540 Laptop',
    resourceId: 'RES-001',
    resourceCategory: 'IT Assets',
    allocationType: 'Employee',
    allocatedTo: 'Aarav Sharma',
    department: 'Engineering',
    allocationDate: '2026-11-01',
    issueDate: '2026-11-02',
    expectedReturnDate: '2027-05-01',
    status: 'Allocated',
    purpose: 'Vision software development',
    assignedBy: 'Sujal Naik',
    conditionAtIssue: 'New',
    accessories: 'Charger, Mouse, Bag',
    activities: [
      { id: 'aa-1', action: 'Allocation Created', by: 'Sujal Naik', date: '2026-11-01' },
      { id: 'aa-2', action: 'Resource Issued to Aarav Sharma', by: 'Sujal Naik', date: '2026-11-02' },
    ],
  },
  {
    id: 'al-2',
    allocationId: 'ALC-002',
    resourceName: 'GigE Vision Inspection Camera Rig',
    resourceId: 'RES-002',
    resourceCategory: 'Machines & Equipment',
    allocationType: 'Project',
    allocatedTo: 'Pharma Packaging Line Vision (PRJ-1042)',
    department: 'Projects',
    allocationDate: '2026-12-10',
    issueDate: '2026-12-12',
    expectedReturnDate: '2026-12-28',
    status: 'Pending Issue',
    purpose: 'Customer site camera evaluation',
    assignedBy: 'Priya Patel',
    conditionAtIssue: 'Good',
    accessories: 'PoE Injector, Ethernet Cable',
    activities: [{ id: 'aa-3', action: 'Allocation Created (Pending Issue)', by: 'Priya Patel', date: '2026-12-10' }],
  },
  {
    id: 'al-3',
    allocationId: 'ALC-003',
    resourceName: 'Industrial Fluke Multimeter Kit',
    resourceId: 'RES-004',
    resourceCategory: 'Tools',
    allocationType: 'Team',
    allocatedTo: 'Engineering Team',
    department: 'Operations',
    allocationDate: '2026-11-15',
    issueDate: '2026-11-15',
    expectedReturnDate: '2026-12-05',
    status: 'Overdue',
    purpose: 'Field commissioning',
    assignedBy: 'Rohan Verma',
    conditionAtIssue: 'Good',
    accessories: 'Test Leads, Carry Case',
    activities: [{ id: 'aa-4', action: 'Resource Issued to Engineering Team', by: 'Rohan Verma', date: '2026-11-15' }],
  },
];

const inputCls =
  'w-full rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs text-[#003985] outline-none focus:border-[#003985] focus:ring-2 focus:ring-[#003985]/15';
const labelCls = 'mb-1 block text-[11px] font-semibold text-[#003985]';

/* ── Shared toolbar animation + Columns dropdown (same as Invoices) ── */
type Opt = { id: string; label: string };

const ANIM =
  'transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100';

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

/** Dropdown panel shared by every filter pill AND the column picker: search box + checkbox list + footer. */
function CheckPanel({
  open, label, options, selected, onToggle, footer, pos,
}: {
  open: boolean; label: string; options: Opt[]; selected: string[];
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

const COL_BASE = 'inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium';
const COL_IDLE = 'border-[#D4D4D4] bg-white text-slate-700 hover:bg-[#F3F3F3]';

/** Columns button (icon + "Columns" label) + the same animated searchable checkbox dropdown used in Invoices. */
function ColumnsMenu({
  columns, visible, onToggle, baseClass = COL_BASE, idleClass = COL_IDLE,
}: {
  columns: string[]; visible: string[]; onToggle: (label: string) => void; baseClass?: string; idleClass?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const hidden = visible.length < columns.length;
  const options: Opt[] = columns.map((c) => ({ id: c, label: c }));
  const toggle = (id: string) => {
    if (visible.includes(id) && visible.length === 1) return; // keep at least one column
    onToggle(id);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        title="Columns"
        aria-label="Columns"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`${baseClass} ${ANIM} ${open || hidden ? 'border-[#003985] bg-[#E6F1FB] text-[#003985]' : idleClass}`}
      >
        <Columns3 className="h-3.5 w-3.5" />
        Columns
      </button>
      <CheckPanel
        open={open}
        label="Columns"
        options={options}
        selected={visible}
        onToggle={toggle}
        pos="right-0 top-full mt-1.5 origin-top-right"
        footer={
          <>
            <span className="text-slate-500">{visible.length} of {columns.length} shown</span>
            {hidden && (
              <button type="button" onClick={() => columns.filter((c) => !visible.includes(c)).forEach(onToggle)} className="font-semibold text-[#0176D3] hover:underline">
                Show all
              </button>
            )}
          </>
        }
      />
    </div>
  );
}

const ALLOCATION_COLUMNS = [
  'Allocation ID',
  'Resource Name',
  'Resource ID',
  'Allocation Type',
  'Allocated To',
  'Department',
  'Issue Date',
  'Expected Return',
  'Actual Return',
  'Status',
];

export default function Allocation({ apiMode = false }: { apiMode?: boolean }) {
  const [allocations, setAllocations] = useState<AllocationRecord[]>(apiMode ? [] : INITIAL_ALLOCATIONS);
  const [apiResources, setApiResources] = useState<ApiResource[]>([]);
  const [apiEmployees, setApiEmployees] = useState<HrEmployee[]>([]);
  const [apiCanIssue, setApiCanIssue] = useState(false);
  const [apiCanReturn, setApiCanReturn] = useState(false);
  const [apiCanTransfer, setApiCanTransfer] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [apiCanReallocate, setApiCanReallocate] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const reloadApiData = async () => {
    const [rows, resources, employees, permissions, departments] = await Promise.all([
      listApiAllocations(), listApiResources(), listHrEmployees().catch(() => []), apiRequest<Array<{ module: string; feature: string; action: string; scope: string | null }>>('/settings/me/permissions'), listHrDepartments().catch(() => []),
    ]);
    setApiResources(resources.filter((row) => !row.archivedAt && row.status === 'Available'));
    setApiEmployees(employees.filter((row) => row.employmentStatus === 'Active' && !row.archived));
    setApiCanIssue(permissions.some((row) => row.module === 'resources' && row.feature === 'allocation' && row.action === 'issue' && row.scope !== null));
    setApiCanReturn(permissions.some((row) => row.module === 'resources' && row.feature === 'allocation' && row.action === 'return' && row.scope !== null));
    setApiCanTransfer(permissions.some((row) => row.module === 'resources' && row.feature === 'allocation' && row.action === 'transfer' && row.scope !== null));
    setApiCanReallocate(permissions.some((row) => row.module === 'resources' && row.feature === 'allocation' && row.action === 'reallocate' && row.scope !== null));
    const resourceById = new Map(resources.map((row) => [row.id, row]));
    const departmentNames = new Map(departments.map((row) => [row.id, row.name]));
    const departmentByEmployee = new Map(employees.map((row) => [row.id, departmentNames.get(row.departmentId ?? "") ?? ""]));
    const employeeById = new Map(employees.map((row) => [row.id, `${row.firstName} ${row.lastName}`]));
    setAllocations(rows.map((row: ApiAllocation): AllocationRecord => {
      const resource = resourceById.get(row.resourceId);
      return {
        id: row.id, allocationId: row.id, resourceName: resource?.name ?? row.resourceId,
        resourceId: row.resourceId, resourceCategory: resource?.category ?? '',
        allocationType: row.assigneeType, allocatedTo: employeeById.get(row.assigneeId) ?? row.assigneeId,
        department: row.assigneeType === 'Employee' ? departmentByEmployee.get(row.assigneeId) ?? '' : '', allocationDate: row.issuedAt.slice(0, 10), issueDate: row.issuedAt.slice(0, 10),
        expectedReturnDate: row.expectedReturnAt?.slice(0, 10) ?? '', actualReturnDate: row.returnedAt?.slice(0, 10),
        status: row.status === 'Active' ? 'Allocated' : row.status === 'Reallocated' ? 'Reallocated' : 'Returned', purpose: row.notes ?? '',
        assignedBy: '', conditionAtIssue: '', accessories: '',
        activities: row.events.map((event, index) => ({
          id: String(event.id ?? `${row.id}-${index}`), action: String(event.action ?? 'Allocation event'),
          by: '', date: String(event.occurredAt ?? row.issuedAt).slice(0, 10),
        })),
      };
    }));
  };

  useEffect(() => {
    if (!apiMode) return;
    void reloadApiData().catch((cause) => notify(cause instanceof Error ? cause.message : 'Unable to load allocations'));
  }, [apiMode]);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | AllocationType>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | AllocationStatus>('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [sortField, setSortField] = useState<SortField>('id');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [perPage, setPerPage] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState<string[]>([...ALLOCATION_COLUMNS]);
  const toggleColumn = (label: string) =>
    setVisibleCols((prev) => {
      if (prev.includes(label)) return prev.length > 1 ? prev.filter((c) => c !== label) : prev;
      return ALLOCATION_COLUMNS.filter((c) => c === label || prev.includes(c));
    });
  const showCol = (label: string) => visibleCols.includes(label);
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);
  const [rowMenuPos, setRowMenuPos] = useState<{ top: number; left: number; up: boolean }>({ top: 0, left: 0, up: false });
  const openRowMenu = (e: { currentTarget: HTMLElement }, id: string) => {
    if (rowMenuId === id) {
      setRowMenuId(null);
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    const up = window.innerHeight - r.bottom < 230;
    setRowMenuPos({ top: up ? r.top - 4 : r.bottom + 4, left: Math.max(8, r.right - 176), up });
    setRowMenuId(id);
  };
  useEffect(() => {
    if (!rowMenuId) return;
    const close = () => setRowMenuId(null);
    const onDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('[data-row-menu]')) close();
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    document.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      document.removeEventListener('mousedown', onDown);
    };
  }, [rowMenuId]);

  const [createOpen, setCreateOpen] = useState(false);
  const [detailAlloc, setDetailAlloc] = useState<AllocationRecord | null>(null);
  const [returnTarget, setReturnTarget] = useState<AllocationRecord | null>(null);
  const [reallocTarget, setReallocTarget] = useState<AllocationRecord | null>(null);
  const [extendTarget, setExtendTarget] = useState<AllocationRecord | null>(null);

  const kpi = useMemo(() => {
    const total = allocations.length;
    const active = allocations.filter((a) => a.status === 'Allocated').length;
    const pendingIssue = allocations.filter((a) => a.status === 'Pending Issue').length;
    const pendingReturn = allocations.filter((a) => a.status === 'Return Requested').length;
    const overdue = allocations.filter((a) => a.status === 'Overdue').length;
    const reallocated = allocations.filter((a) => a.status === 'Reallocated' || Boolean(a.reallocatedFrom)).length;
    return { total, active, pendingIssue, pendingReturn, overdue, reallocated };
  }, [allocations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allocations
      .filter((a) => {
        if (typeFilter !== 'All' && a.allocationType !== typeFilter) return false;
        if (statusFilter !== 'All' && a.status !== statusFilter) return false;
        if (deptFilter !== 'All' && a.department !== deptFilter) return false;
        if (
          q &&
          !a.allocationId.toLowerCase().includes(q) &&
          !a.resourceName.toLowerCase().includes(q) &&
          !a.resourceId.toLowerCase().includes(q) &&
          !a.allocatedTo.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        if (sortField === 'resource') return a.resourceName.localeCompare(b.resourceName) * dir;
        if (sortField === 'allocDate') return a.allocationDate.localeCompare(b.allocationDate) * dir;
        if (sortField === 'expectedReturn') return a.expectedReturnDate.localeCompare(b.expectedReturnDate) * dir;
        return a.allocationId.localeCompare(b.allocationId) * dir;
      });
  }, [allocations, search, typeFilter, statusFilter, deptFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * perPage, safePage * perPage);
  const pageIds = pageRows.map((r) => r.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleAll = () => {
    setSelectedIds(
      allOnPage ? selectedIds.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...selectedIds, ...pageIds]))
    );
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const resetFilters = () => {
    setSearch('');
    setTypeFilter('All');
    setStatusFilter('All');
    setDeptFilter('All');
    setPage(1);
  };

  const issueResource = (a: AllocationRecord) => {
    const today = new Date().toISOString().slice(0, 10);
    setAllocations((prev) =>
      prev.map((x) =>
        x.id === a.id
          ? {
            ...x,
            status: 'Allocated',
            issueDate: today,
            activities: [{ id: `aa-${Date.now()}`, action: `Resource Issued to ${a.allocatedTo}`, by: 'Sujal Naik', date: today }, ...x.activities],
          }
          : x
      )
    );
    notify(`${a.allocationId} issued to ${a.allocatedTo}.`);
  };

  // Dedicated Allocation Details Page
  if (detailAlloc) {
    const current = allocations.find((a) => a.id === detailAlloc.id) ?? detailAlloc;
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDetailAlloc(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-slate-50"
            >
              <ArrowLeft size={14} /> Back
            </button>
            <div>
              <h1 className="text-lg font-bold text-[#003985]">
                {current.allocationId} — {current.resourceName}
              </h1>
              <p className="text-xs text-slate-500">
                {current.resourceId} · {current.allocationType} Allocation to {current.allocatedTo}
              </p>
            </div>
          </div>

          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_BADGE[current.status]}`}>
            {current.status}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-xs">
            <h3 className="mb-3 font-bold text-[#003985]">Allocation &amp; Handover Overview</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div><span className="text-slate-500">Allocated To:</span> <strong>{current.allocatedTo}</strong></div>
              <div><span className="text-slate-500">Department:</span> <strong>{current.department}</strong></div>
              <div><span className="text-slate-500">Issue Date:</span> <strong>{current.issueDate}</strong></div>
              <div><span className="text-slate-500">Expected Return:</span> <strong>{current.expectedReturnDate}</strong></div>
              <div><span className="text-slate-500">Condition at Issue:</span> <strong>{current.conditionAtIssue}</strong></div>
              <div><span className="text-slate-500">Accessories:</span> <strong>{current.accessories || '—'}</strong></div>
              <div className="col-span-2"><span className="text-slate-500">Purpose:</span> <strong>{current.purpose}</strong></div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-xs">
            <h3 className="mb-3 font-bold text-[#003985]">Activity History</h3>
            <div className="space-y-2">
              {current.activities.map((act) => (
                <div key={act.id} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0">
                  <span>{act.action}</span>
                  <span className="text-slate-500">{act.date} · {act.by}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg bg-[#003985] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          <CheckCircle2 size={15} className="text-[#ED691D]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#005e85] text-white">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Resource Allocation</h1>
            <p className="text-xs text-slate-500">
              Assign, issue, return, extend, and reallocate company resources across employees, teams &amp; projects
            </p>
          </div>
        </div>

        {!apiMode || apiCanIssue ? <button
          type="button"
          onClick={() => {
            if (!apiMode) {
              setCreateOpen(true);
              return;
            }
            void listApiResources()
              .then((resources) => {
                setApiResources(resources.filter((row) => !row.archivedAt && row.status === 'Available'));
                setCreateOpen(true);
              })
              .catch((error) => notify(error instanceof Error ? error.message : 'Unable to load available assets'));
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#d85a12]"
        >
          <Plus size={14} /> Create Allocation
        </button> : null}
      </div>

      {/* Summary KPI Cards (Employees style) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {[
          {
            label: 'Total Allocations',
            value: kpi.total,
            bg: '#E6F1FB',
            fg: '#0C447C',
            Icon: ClipboardList,
            active: false,
            onClick: undefined,
          },
          {
            label: 'Active Allocations',
            value: kpi.active,
            bg: '#E1F5EE',
            fg: '#085041',
            Icon: UserCheck,
            active: statusFilter === 'Allocated',
            onClick: () => { setStatusFilter(statusFilter === 'Allocated' ? 'All' : 'Allocated'); setPage(1); },
          },
          {
            label: 'Pending Issues',
            value: kpi.pendingIssue,
            bg: '#E0F2FE',
            fg: '#075985',
            Icon: Clock,
            active: statusFilter === 'Pending Issue',
            onClick: () => { setStatusFilter(statusFilter === 'Pending Issue' ? 'All' : 'Pending Issue'); setPage(1); },
          },
          {
            label: 'Pending Returns',
            value: kpi.pendingReturn,
            bg: '#FEF3C7',
            fg: '#92400E',
            Icon: ArrowLeft,
            active: statusFilter === 'Return Requested',
            onClick: () => { setStatusFilter(statusFilter === 'Return Requested' ? 'All' : 'Return Requested'); setPage(1); },
          },
          {
            label: 'Overdue Returns',
            value: kpi.overdue,
            bg: '#FEE2E2',
            fg: '#991B1B',
            Icon: AlertTriangle,
            active: statusFilter === 'Overdue',
            onClick: () => { setStatusFilter(statusFilter === 'Overdue' ? 'All' : 'Overdue'); setPage(1); },
          },
          {
            label: 'Reallocated',
            value: kpi.reallocated,
            bg: '#FDEBDD',
            fg: '#9A3F10',
            Icon: RefreshCw,
            active: false,
            onClick: undefined,
          },
        ].map(({ label, value, bg, fg, Icon, active, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            disabled={!onClick}
            style={{
              background: bg,
              color: fg,
              borderColor: active ? fg : 'transparent',
            }}
            className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-[14px] border-2 p-5 text-left shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg disabled:cursor-default disabled:hover:translate-y-0 disabled:hover:shadow-xs motion-reduce:transition-none motion-reduce:hover:translate-y-0"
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
        ))}
      </div>

      {/* CRM-style Toolbar */}
      <div className="relative rounded-xl border border-[#DDDBDA] bg-white p-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative w-full sm:w-80">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by Allocation ID, Resource, or Recipient..."
              className="w-full rounded-md border border-[#D4D4D4] bg-white py-2 pl-8 pr-3 text-xs text-slate-800 outline-none focus:border-[#003985]"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="relative inline-flex rounded-md border border-[#D4D4D4] bg-white p-0.5">
              <span
                aria-hidden="true"
                className={`absolute left-0.5 top-0.5 h-[calc(100%-4px)] w-[calc(50%-2px)] rounded-[4px] bg-[#003985] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${viewMode === 'kanban' ? 'translate-x-full' : 'translate-x-0'}`}
              />
              <button
                type="button"
                onClick={() => setViewMode('list')}
                title="List View"
                aria-pressed={viewMode === 'list'}
                className={`relative z-10 inline-flex w-[88px] items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors duration-300 ${viewMode === 'list' ? 'text-white' : 'text-[#003985] hover:text-[#005e85]'}`}
              >
                <List size={14} />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                title="Kanban View"
                aria-pressed={viewMode === 'kanban'}
                className={`relative z-10 inline-flex w-[88px] items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors duration-300 ${viewMode === 'kanban' ? 'text-white' : 'text-[#003985] hover:text-[#005e85]'}`}
              >
                <LayoutGrid size={14} />
                Kanban
              </button>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className={`inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-[#003985] hover:bg-[#F3F3F3] ${ANIM}`}
            >
              <RefreshCw size={14} />
              <span>Refresh</span>
            </button>

            <ColumnsMenu
              columns={ALLOCATION_COLUMNS}
              visible={visibleCols}
              onToggle={toggleColumn}
              idleClass="border-[#D4D4D4] bg-white text-[#003985] hover:bg-[#F3F3F3]"
            />

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setSortOpen((v) => !v);
                  setMenuOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-[#003985] hover:bg-[#F3F3F3] ${ANIM}`}
              >
                <ArrowUpDown size={14} />
                <span>Sort</span>
                <ChevronDown size={13} />
              </button>

              {sortOpen && (
                <div className="absolute right-0 top-10 z-40 w-44 rounded-xl border border-[#DDDBDA] bg-white py-1 text-xs shadow-xl">
                  {[
                    { key: 'id' as SortField, label: 'Allocation ID' },
                    { key: 'resource' as SortField, label: 'Resource Name' },
                    { key: 'allocDate' as SortField, label: 'Allocation Date' },
                    { key: 'expectedReturn' as SortField, label: 'Expected Return' },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        if (sortField === opt.key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                        else {
                          setSortField(opt.key);
                          setSortDir('asc');
                        }
                        setSortOpen(false);
                      }}
                      className={`flex w-full items-center justify-between px-3 py-2 text-left hover:bg-[#F3F3F3] ${sortField === opt.key ? 'font-semibold text-[#003985]' : 'text-slate-700'
                        }`}
                    >
                      <span>{opt.label}</span>
                      {sortField === opt.key && (
                        <span className="text-[10px] uppercase text-[#ED691D]">{sortDir}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen((v) => !v);
                  setSortOpen(false);
                }}
                aria-label="More actions"
                className={`inline-flex items-center justify-center rounded-md border border-[#D4D4D4] bg-white p-2 text-[#003985] hover:bg-[#F3F3F3] ${ANIM}`}
              >
                <MoreVertical size={15} />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-10 z-40 w-44 rounded-xl border border-[#DDDBDA] bg-white py-1 text-xs shadow-xl">
                  <button
                    type="button"
                    disabled={apiMode ? !apiCanReturn || selectedIds.length !== 1 || !allocations.some((row) => row.id === selectedIds[0] && row.status === 'Allocated') : selectedIds.length === 0}
                    onClick={() => {
                      setMenuOpen(false);
                      if (apiMode) {
                        const selected = allocations.find((row) => row.id === selectedIds[0]);
                        if (selected?.status === 'Allocated' && apiCanReturn) {
                          setReturnTarget(selected);
                          setSelectedIds([]);
                        }
                        return;
                      }
                      setAllocations((prev) => prev.filter((a) => !selectedIds.includes(a.id)));
                      notify(`${selectedIds.length} allocation(s) removed.`);
                      setSelectedIds([]);
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:text-slate-400"
                  >
                    <Trash2 size={14} />
                    <span>{apiMode ? "Return selected asset" : "Delete"}</span>
                  </button>
                  <button
                    type="button"
                    onMouseEnter={() => setFilterOpen(true)}
                    onClick={() => {
                      setMenuOpen(false);
                      setFilterOpen((v) => !v);
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left font-medium text-[#003985] hover:bg-[#F3F3F3]"
                  >
                    <Filter size={14} />
                    <span>Filter</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {filterOpen && (
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-xs">
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as 'All' | AllocationType);
                setPage(1);
              }}
              className="rounded-md border border-[#D4D4D4] bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="All">All Types</option>
              {ALLOCATION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'All' | AllocationStatus);
                setPage(1);
              }}
              className="rounded-md border border-[#D4D4D4] bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="All">All Statuses</option>
              {ALLOCATION_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select
              value={deptFilter}
              onChange={(e) => {
                setDeptFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-[#D4D4D4] bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="All">All Departments</option>
              {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <button type="button" onClick={resetFilters} className="text-xs font-semibold text-[#ED691D] hover:underline">
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Allocation Table */}
      <div
        key={viewMode}
        style={{ animation: 'viewFade 320ms cubic-bezier(0.4, 0, 0.2, 1)' }}
        className={viewMode === 'kanban' && filtered.length > 0 ? '' : 'overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs'}
      >
        <style>{`
          @keyframes viewFade { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
          @media (prefers-reduced-motion: reduce) { [style*="viewFade"] { animation: none !important; } }
        `}</style>
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <EmptyBoxIllustration size={84} />
            <p className="mt-2 text-sm font-semibold text-[#003985]">No allocations found</p>
            <p className="mt-1 text-xs text-slate-500">Try adjusting your search or filters.</p>
          </div>
        ) : viewMode === 'kanban' ? (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {((['Draft', 'Pending Approval', 'Pending Issue', 'Allocated', 'Return Requested', 'Overdue', 'Returned', 'Reallocated', 'Cancelled']) as AllocationStatus[]).map((colStatus) => {
              const colItems = filtered.filter((a) => a.status === colStatus);
              const topBar = KANBAN_TOP_BAR[colStatus];
              return (
                <div
                  key={colStatus}
                  className={`flex min-h-[340px] min-w-[220px] flex-1 flex-col rounded-xl border border-[#DDDBDA] border-t-4 ${topBar} bg-[#F4F6F9] p-3 shadow-xs`}
                >
                  <div className="mb-2.5 flex items-center justify-between px-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#003985]">
                      {colStatus}
                    </span>
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FFFFFF] px-1.5 text-[11px] font-bold text-[#003985] shadow-xs">
                      {colItems.length}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col gap-2">
                    {colItems.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#D4D4D4] bg-[#FFFFFF]/50 py-6 text-center text-xs text-slate-400">
                        No allocations
                      </div>
                    ) : (
                      colItems.map((a) => (
                        <div
                          key={a.id}
                          onClick={() => setDetailAlloc(a)}
                          className="cursor-pointer rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#005e85]/40 hover:shadow-md"
                        >
                          <p className="text-sm font-semibold text-[#003985]">
                            {a.resourceName}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#5C5C5C]">
                            {`${a.allocationId} · ${a.allocationType}`}
                          </p>
                          <p className="mt-1.5 inline-block rounded-md bg-[#ED691D]/10 px-2 py-0.5 text-xs font-semibold text-[#ED691D]">
                            {a.allocatedTo}
                          </p>
                          <p className="mt-2 text-[11px] text-[#5C5C5C]">
                            {`Return by ${a.expectedReturnDate}`}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="w-16 px-3 py-2.5 text-left">
                    <input type="checkbox" checked={allOnPage} onChange={toggleAll} aria-label="Select all" />
                  </th>
                  {showCol('Allocation ID') && <th className="px-3 py-2.5 text-left">Allocation ID</th>}
                  {showCol('Resource Name') && <th className="px-3 py-2.5 text-left">Resource Name</th>}
                  {showCol('Resource ID') && <th className="px-3 py-2.5 text-left">Resource ID</th>}
                  {showCol('Allocation Type') && <th className="px-3 py-2.5 text-left">Allocation Type</th>}
                  {showCol('Allocated To') && <th className="px-3 py-2.5 text-left">Allocated To</th>}
                  {showCol('Department') && <th className="px-3 py-2.5 text-left">Department</th>}
                  {showCol('Issue Date') && <th className="px-3 py-2.5 text-left">Issue Date</th>}
                  {showCol('Expected Return') && <th className="px-3 py-2.5 text-left">Expected Return</th>}
                  {showCol('Actual Return') && <th className="px-3 py-2.5 text-left">Actual Return</th>}
                  {showCol('Status') && <th className="px-3 py-2.5 text-left">Status</th>}
                  <th className="w-10 px-3 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {pageRows.map((a) => {
                  const isSel = selectedIds.includes(a.id);
                  return (
                    <tr key={a.id} className={isSel ? 'bg-[#003985]/5' : 'hover:bg-[#F8FAFC]'}>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <input type="checkbox" checked={isSel} onChange={() => toggleOne(a.id)} aria-label={`Select ${a.allocationId}`} />
                          <button
                            type="button"
                            onClick={() => setDetailAlloc(a)}
                            title="View Allocation"
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                          >
                            <Pencil size={13} />
                          </button>
                        </div>
                      </td>
                      {showCol('Allocation ID') && (
                        <td className="px-3 py-2.5">
                          <button type="button" onClick={() => setDetailAlloc(a)} className="font-semibold text-[#003985] hover:underline">
                            {a.allocationId}
                          </button>
                        </td>
                      )}
                      {showCol('Resource Name') && <td className="px-3 py-2.5 font-medium text-slate-800">{a.resourceName}</td>}
                      {showCol('Resource ID') && <td className="px-3 py-2.5 text-slate-600">{a.resourceId}</td>}
                      {showCol('Allocation Type') && <td className="px-3 py-2.5 text-slate-600">{a.allocationType}</td>}
                      {showCol('Allocated To') && <td className="px-3 py-2.5 font-medium text-[#003985]">{a.allocatedTo}</td>}
                      {showCol('Department') && <td className="px-3 py-2.5 text-slate-600">{a.department}</td>}
                      {showCol('Issue Date') && <td className="px-3 py-2.5 text-slate-600">{a.issueDate}</td>}
                      {showCol('Expected Return') && <td className="px-3 py-2.5 text-slate-600">{a.expectedReturnDate}</td>}
                      {showCol('Actual Return') && <td className="px-3 py-2.5 text-slate-600">{a.actualReturnDate || '—'}</td>}
                      {showCol('Status') && (
                        <td className="px-3 py-2.5">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[a.status]}`}>
                            {a.status}
                          </span>
                        </td>
                      )}
                      <td className="relative px-3 py-2.5 text-right">
                        <button
                          type="button"
                          data-row-menu
                          onClick={(e) => openRowMenu(e, a.id)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                        >
                          <MoreVertical size={14} />
                        </button>
                        {rowMenuId === a.id && (
                          <div
                            data-row-menu
                            style={{ top: rowMenuPos.top, left: rowMenuPos.left, transform: rowMenuPos.up ? 'translateY(-100%)' : undefined }}
                            className="fixed z-50 w-44 rounded-lg border border-slate-200 bg-white py-1 text-left text-xs shadow-lg"
                          >
                            <button type="button" onClick={() => { setDetailAlloc(a); setRowMenuId(null); }} className="block w-full px-3 py-1.5 hover:bg-slate-50">
                              View Details
                            </button>
                            {a.status === 'Pending Issue' && (
                              <button type="button" onClick={() => { issueResource(a); setRowMenuId(null); }} className="block w-full px-3 py-1.5 font-semibold text-emerald-700 hover:bg-slate-50">
                                Issue Resource
                              </button>
                            )}
                            {(a.status === 'Allocated' || a.status === 'Overdue') && (
                              <>
                                {(!apiMode || apiCanReturn) && <button type="button" onClick={() => { setReturnTarget(a); setRowMenuId(null); }} className="block w-full px-3 py-1.5 text-[#003985] hover:bg-slate-50">
                                  Return Resource
                                </button>}
                                {apiMode && apiCanTransfer && <button type="button" onClick={() => { setTransferring(true); setReallocTarget(a); setRowMenuId(null); }} className="block w-full px-3 py-1.5 text-[#003985] hover:bg-slate-50">Transfer</button>}
                                {(!apiMode || apiCanReallocate) && <button type="button" onClick={() => { setTransferring(false); setReallocTarget(a); setRowMenuId(null); }} className="block w-full px-3 py-1.5 text-[#ED691D] hover:bg-slate-50">
                                  Reallocate
                                </button>}
                                {!apiMode && <button type="button" onClick={() => { setExtendTarget(a); setRowMenuId(null); }} className="block w-full px-3 py-1.5 hover:bg-slate-50">
                                  Extend Allocation
                                </button>}
                              </>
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
        )}

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-2.5 text-xs text-slate-600">
          <span>
            Showing {filtered.length === 0 ? 0 : (safePage - 1) * perPage + 1}–{Math.min(safePage * perPage, filtered.length)} of {filtered.length} allocations
          </span>
          <div className="flex items-center gap-2">
            <select
              value={perPage}
              onChange={(e) => {
                setPerPage(Number(e.target.value));
                setPage(1);
              }}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            >
              {[5, 10, 25, 50].map((n) => <option key={n} value={n}>{n} / page</option>)}
            </select>
            <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded border border-slate-300 p-1 disabled:opacity-40">
              <ChevronLeft size={14} />
            </button>
            <span>Page {safePage} of {totalPages}</span>
            <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="rounded border border-slate-300 p-1 disabled:opacity-40">
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Centered Create Allocation Modal */}
      {createOpen && (
        <CreateAllocationModal
          nextId={`ALC-${String(allocations.length + 1).padStart(3, '0')}`}
          apiMode={apiMode}
          apiResources={apiResources.filter((row) => row.status === 'Available' && !row.archivedAt)}
          apiEmployees={apiEmployees}
          onClose={() => setCreateOpen(false)}
          onSave={(rec) => {
            if (apiMode) {
              void issueApiAllocation(rec.resourceId, {
                assigneeType: 'Employee', assigneeId: rec.allocatedTo,
                issuedAt: new Date(`${rec.issueDate}T09:00:00Z`).toISOString(),
                ...(rec.expectedReturnDate ? { expectedReturnAt: new Date(`${rec.expectedReturnDate}T18:00:00Z`).toISOString() } : {}),
                notes: rec.purpose,
              }).then(reloadApiData).then(() => notify('Resource issued.')).catch((cause) => notify(cause instanceof Error ? cause.message : 'Allocation failed'));
              setCreateOpen(false);
              return;
            }
            setAllocations((prev) => [rec, ...prev]);
            notify(`Allocation ${rec.allocationId} created.`);
            setCreateOpen(false);
          }}
        />
      )}

      {/* Centered Return Resource Modal */}
      {returnTarget && (
        <ReturnResourceModal
          target={returnTarget} apiMode={apiMode}
          onClose={() => setReturnTarget(null)}
          onConfirm={(cond, remarks, returnedAt) => {
            if (apiMode) {
              const notes = [cond, remarks.trim()].filter(Boolean).join(': ');
              void returnApiAllocation(returnTarget.id, { returnedAt, notes }).then(reloadApiData).then(() => notify('Resource returned.')).catch((cause) => notify(cause instanceof Error ? cause.message : 'Return failed'));
              setReturnTarget(null);
              return;
            }
            const today = new Date().toISOString().slice(0, 10);
            setAllocations((prev) =>
              prev.map((x) =>
                x.id === returnTarget.id
                  ? {
                    ...x,
                    status: 'Returned',
                    actualReturnDate: today,
                    returnCondition: cond,
                    returnRemarks: remarks,
                    activities: [{ id: `aa-${Date.now()}`, action: `Resource Returned (${cond})`, by: 'Sujal Naik', date: today }, ...x.activities],
                  }
                  : x
              )
            );
            notify(`${returnTarget.allocationId} marked Returned (${cond}).`);
            setReturnTarget(null);
          }}
        />
      )}

      {/* Centered Reallocate Modal */}
      {reallocTarget && (
        <ReallocateModal
          target={reallocTarget} transferring={transferring}
          nextId={`ALC-${String(allocations.length + 1).padStart(3, '0')}`}
          apiMode={apiMode}
          apiEmployees={apiEmployees}
          onClose={() => setReallocTarget(null)}
          onConfirm={(newType, newRecipient, newDept, reason) => {
            if (apiMode) {
              void (transferring ? transferApiAllocation : reallocateApiResource)(reallocTarget.id, {
                assigneeType: 'Employee', assigneeId: newRecipient,
                notes: reason,
              }).then(reloadApiData).then(() => notify(transferring ? 'Resource transferred.' : 'Resource reallocated.')).catch((cause) => notify(cause instanceof Error ? cause.message : 'Reallocation failed'));
              setReallocTarget(null);
              return;
            }
            const today = new Date().toISOString().slice(0, 10);
            const newId = `ALC-${String(allocations.length + 1).padStart(3, '0')}`;
            setAllocations((prev) => [
              {
                ...reallocTarget,
                id: `al-${Date.now()}`,
                allocationId: newId,
                allocationType: newType,
                allocatedTo: newRecipient,
                department: newDept,
                allocationDate: today,
                issueDate: today,
                status: 'Allocated',
                reallocatedFrom: reallocTarget.allocationId,
                activities: [{ id: `aa-${Date.now()}`, action: `Reallocated from ${reallocTarget.allocationId} (${reason})`, by: 'Sujal Naik', date: today }],
              },
              ...prev.map((x) =>
                x.id === reallocTarget.id
                  ? {
                    ...x,
                    status: 'Returned' as AllocationStatus,
                    actualReturnDate: today,
                    activities: [{ id: `aa-${Date.now()}-old`, action: `Closed via Reallocation to ${newId}`, by: 'Sujal Naik', date: today }, ...x.activities],
                  }
                  : x
              ),
            ]);
            notify(`Reallocated ${reallocTarget.resourceId} to ${newRecipient} (${newId}).`);
            setReallocTarget(null);
          }}
        />
      )}

      {/* Centered Extend Allocation Modal */}
      {!apiMode && extendTarget && (
        <ExtendModal
          target={extendTarget}
          onClose={() => setExtendTarget(null)}
          onConfirm={(newDate, reason) => {
            const today = new Date().toISOString().slice(0, 10);
            setAllocations((prev) =>
              prev.map((x) =>
                x.id === extendTarget.id
                  ? {
                    ...x,
                    expectedReturnDate: newDate,
                    status: 'Allocated',
                    activities: [{ id: `aa-${Date.now()}`, action: `Extended to ${newDate} (${reason})`, by: 'Sujal Naik', date: today }, ...x.activities],
                  }
                  : x
              )
            );
            notify(`${extendTarget.allocationId} extended to ${newDate}.`);
            setExtendTarget(null);
          }}
        />
      )}
    </div>
  );
}

function CreateAllocationModal({
  nextId,
  apiMode = false,
  apiResources = [],
  apiEmployees = [],
  onClose,
  onSave,
}: {
  nextId: string;
  apiMode?: boolean;
  apiResources?: ApiResource[];
  apiEmployees?: HrEmployee[];
  onClose: () => void;
  onSave: (rec: AllocationRecord) => void;
}) {
  const resourceOptions = apiMode ? apiResources.map((row) => ({ id: row.id, name: row.name, category: row.category })) : AVAILABLE_RESOURCES;
  const employeeOptions = apiMode ? apiEmployees.map((row) => ({ id: row.id, label: `${row.firstName} ${row.lastName} · ${row.employeeCode}` })) : EMPLOYEES.map((name) => ({ id: name, label: name }));
  const [resId, setResId] = useState(resourceOptions[0]?.id ?? '');
  const [allocType, setAllocType] = useState<AllocationType>('Employee');
  const [recipient, setRecipient] = useState(employeeOptions[0]?.id ?? '');
  const [dept, setDept] = useState(DEPARTMENTS[0]);
  const [allocDate, setAllocDate] = useState(new Date().toISOString().slice(0, 10));
  const [expectedReturn, setExpectedReturn] = useState(new Date().toISOString().slice(0, 10));
  const [purpose, setPurpose] = useState('');
  const [condition, setCondition] = useState('Good');
  const [accessories, setAccessories] = useState('');

  const handleTypeChange = (t: AllocationType) => {
    setAllocType(t);
    setRecipient(t === 'Employee' ? employeeOptions[0]?.id ?? '' : t === 'Team' ? TEAMS[0] : PROJECTS[0]);
  };

  const res = resourceOptions.find((r) => r.id === resId) ?? resourceOptions[0] ?? { id: '', name: '', category: '' };

  const submit = (asDraft: boolean) => {
    if (apiMode && (!resourceOptions.some((row) => row.id === resId) || !employeeOptions.some((row) => row.id === recipient))) return;
    if (!purpose.trim()) return;
    onSave({
      id: `al-${Date.now()}`,
      allocationId: nextId,
      resourceName: res.name,
      resourceId: res.id,
      resourceCategory: res.category,
      allocationType: allocType,
      allocatedTo: recipient,
      department: dept,
      allocationDate: allocDate,
      issueDate: allocDate,
      expectedReturnDate: expectedReturn,
      status: asDraft ? 'Draft' : 'Pending Issue',
      purpose: purpose.trim(),
      assignedBy: 'Sujal Naik',
      conditionAtIssue: condition,
      accessories: accessories.trim(),
      activities: [{ id: `aa-${Date.now()}`, action: asDraft ? 'Saved as Draft' : 'Allocation Created (Pending Issue)', by: 'Sujal Naik', date: allocDate }],
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          submit(false);
        }}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between bg-[#003985] px-5 py-3.5 text-white">
          <h2 className="text-sm font-bold">Create Allocation ({nextId})</h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-white/80 hover:bg-white/10 hover:text-white">
            <X size={16} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 overflow-y-auto bg-[#F4F6F9] p-5 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Resource *</label>
            <select value={resId} onChange={(e) => setResId(e.target.value)} className={inputCls}>
              {resourceOptions.map((r) => <option key={r.id} value={r.id}>{r.name} ({apiMode ? apiResources.find((asset) => asset.id === r.id)?.assetTag : r.id})</option>)}
            </select>
          </div>
          {!apiMode && <div>
            <label className={labelCls}>Allocation Type *</label>
            <select value={allocType} onChange={(e) => handleTypeChange(e.target.value as AllocationType)} className={inputCls}>
              {ALLOCATION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>}
          <div>
            <label className={labelCls}>{allocType} *</label>
            <select value={recipient} onChange={(e) => setRecipient(e.target.value)} className={inputCls}>
              {apiMode ? employeeOptions.map((employee) => <option key={employee.id} value={employee.id}>{employee.label}</option>) : (allocType === 'Employee' ? EMPLOYEES : allocType === 'Team' ? TEAMS : PROJECTS).map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </div>
          {!apiMode && <div>
            <label className={labelCls}>Department</label>
            <select value={dept} onChange={(e) => setDept(e.target.value)} className={inputCls}>
              {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>}
          {!apiMode && <div>
            <label className={labelCls}>Allocation Date *</label>
            <input type="date" required value={allocDate} onChange={(e) => setAllocDate(e.target.value)} className={inputCls} />
          </div>}
          {!apiMode && <div>
            <label className={labelCls}>Expected Return Date</label>
            <input type="date" min={allocDate} value={expectedReturn} onChange={(e) => setExpectedReturn(e.target.value)} className={inputCls} />
          </div>}
          <div>
            <label className={labelCls}>Condition at Issue</label>
            <select value={condition} onChange={(e) => setCondition(e.target.value)} className={inputCls}>
              {['New', 'Good', 'Used', 'Needs Inspection'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Accessories Provided</label>
            <input placeholder="Charger, Mouse, Cables..." value={accessories} onChange={(e) => setAccessories(e.target.value)} className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Allocation Purpose *</label>
            <input required value={purpose} onChange={(e) => setPurpose(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700">
            Cancel
          </button>
          {!apiMode && <button type="button" onClick={() => submit(true)} className="rounded-lg border border-[#003985] px-3.5 py-2 text-xs font-semibold text-[#003985]">
            Save as Draft
          </button>}
          <button type="submit" disabled={apiMode && (!resourceOptions.length || !employeeOptions.length)} className="rounded-lg bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40">
            Create Allocation
          </button>
        </div>
      </form>
    </div>
  );
}

function ReturnResourceModal({ apiMode = false,
  target,
  onClose,
  onConfirm,
}: {
  target: AllocationRecord;
  onClose: () => void;
  apiMode?: boolean;
  onConfirm: (condition: string, remarks: string, returnedAt?: string) => void;
}) {
  const [condition, setCondition] = useState('Good');
  const [remarks, setRemarks] = useState('');
  const [returnedAt, setReturnedAt] = useState('');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          onConfirm(condition, remarks, returnedAt ? new Date(returnedAt).toISOString() : undefined);
        }}
        className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between bg-[#003985] px-5 py-3.5 text-white">
          <h2 className="text-sm font-bold">Return Resource ({target.allocationId})</h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-white/80 hover:bg-white/10">
            <X size={16} />
          </button>
        </div>
        <div className="space-y-3 bg-[#F4F6F9] p-5">
          <div>
            <label className={labelCls}>Resource Condition *</label>
            <select value={condition} onChange={(e) => setCondition(e.target.value)} className={inputCls}>
              {['Good', 'Damaged', 'Needs Inspection', 'Incomplete Accessories'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            {apiMode && <label className={labelCls}>Actual return (defaults to now)
              <input type="datetime-local" value={returnedAt} onChange={(e) => setReturnedAt(e.target.value)} className={inputCls} />
            </label>}
            <label className={labelCls}>Return Remarks</label>
            <textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700">Cancel</button>
          <button type="submit" className="rounded-lg bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white">Confirm Return</button>
        </div>
      </form>
    </div>
  );
}

function ReallocateModal({ transferring = false,
  target,
  nextId,
  apiMode = false,
  apiEmployees = [],
  onClose,
  onConfirm,
}: {
  target: AllocationRecord;
  transferring?: boolean;
  nextId: string;
  apiMode?: boolean;
  apiEmployees?: HrEmployee[];
  onClose: () => void;
  onConfirm: (newType: AllocationType, newRecipient: string, newDept: string, reason: string) => void;
}) {
  const [newType, setNewType] = useState<AllocationType>('Employee');
  const employeeOptions = apiMode ? apiEmployees.map((row) => ({ id: row.id, label: `${row.firstName} ${row.lastName} · ${row.employeeCode}` })) : EMPLOYEES.map((name) => ({ id: name, label: name }));
  const [newRecipient, setNewRecipient] = useState(employeeOptions[0]?.id ?? '');
  const [newDept, setNewDept] = useState(DEPARTMENTS[0]);
  const [reason, setReason] = useState('');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (!reason.trim()) return;
          onConfirm(newType, newRecipient, newDept, reason.trim());
        }}
        className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between bg-[#003985] px-5 py-3.5 text-white">
          <h2 className="text-sm font-bold">{transferring ? 'Transfer' : 'Reallocate'} {target.resourceId} → {nextId}</h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-white/80 hover:bg-white/10">
            <X size={16} />
          </button>
        </div>
        <div className="space-y-3 bg-[#F4F6F9] p-5">
          {!apiMode && <div>
            <label className={labelCls}>New Allocation Type</label>
            <select
              value={newType}
              onChange={(e) => {
                const t = e.target.value as AllocationType;
                setNewType(t);
                setNewRecipient(t === 'Employee' ? EMPLOYEES[0] : t === 'Team' ? TEAMS[0] : PROJECTS[0]);
              }}
              className={inputCls}
            >
              {ALLOCATION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>}
          <div>
            <label className={labelCls}>New {newType} *</label>
            <select value={newRecipient} onChange={(e) => setNewRecipient(e.target.value)} className={inputCls}>
              {apiMode ? employeeOptions.map((employee) => <option key={employee.id} value={employee.id}>{employee.label}</option>) : (newType === 'Employee' ? EMPLOYEES : newType === 'Team' ? TEAMS : PROJECTS).map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </div>
          {!apiMode && <div>
            <label className={labelCls}>New Department</label>
            <select value={newDept} onChange={(e) => setNewDept(e.target.value)} className={inputCls}>
              {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>}
          <div>
            <label className={labelCls}>Reallocation Reason *</label>
            <input required value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700">Cancel</button>
          <button type="submit" className="rounded-lg bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white">Confirm Reallocation</button>
        </div>
      </form>
    </div>
  );
}

function ExtendModal({
  target,
  onClose,
  onConfirm,
}: {
  target: AllocationRecord;
  onClose: () => void;
  onConfirm: (newDate: string, reason: string) => void;
}) {
  const [newDate, setNewDate] = useState(target.expectedReturnDate);
  const [reason, setReason] = useState('');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (!reason.trim()) return;
          onConfirm(newDate, reason.trim());
        }}
        className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between bg-[#003985] px-5 py-3.5 text-white">
          <h2 className="text-sm font-bold">Extend Allocation ({target.allocationId})</h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-white/80 hover:bg-white/10">
            <X size={16} />
          </button>
        </div>
        <div className="space-y-3 bg-[#F4F6F9] p-5">
          <div>
            <label className={labelCls}>New Expected Return Date *</label>
            <input type="date" required value={newDate} onChange={(e) => setNewDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Extension Reason *</label>
            <input required value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700">Cancel</button>
          <button type="submit" className="rounded-lg bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white">Save Extension</button>
        </div>
      </form>
    </div>
  );
}
