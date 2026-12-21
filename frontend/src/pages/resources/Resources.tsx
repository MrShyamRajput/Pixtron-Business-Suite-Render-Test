import { useMemo, useState, type FormEvent, useEffect, useRef, type ChangeEvent, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Briefcase,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cog,
  Columns3,
  Filter,
  Hash,
  IndianRupee,
  Key,
  Layers,
  LayoutGrid,
  List,
  MapPin,
  Monitor,
  MoreVertical,
  Package,
  Pencil,
  PencilLine,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  UserCheck,
  Wrench,
  X,
  Check,
  type LucideIcon,
} from 'lucide-react';
import EmptyBoxIllustration from '../../components/EmptyBoxIllustration';
import { listHrDepartments, listHrEmployees } from '../../api/hrDirectory';
import { listAllocations as listApiAllocations, listResources as listApiResources, createResource as createApiResource, updateResource as updateApiResource, archiveResource as archiveApiResource, type ApiResource } from '../../api/resources';

type ResourceCategory =
  | 'IT Assets'
  | 'Machines & Equipment'
  | 'Software Licenses'
  | 'Tools'
  | 'Office Assets'
  | 'Other';

type ResourceStatus = 'Draft' | 'Available' | 'Allocated' | 'Under Maintenance' | 'Unavailable' | 'Retired';
type SortField = 'name' | 'id' | 'purchaseDate' | 'createdDate';
type SortDir = 'asc' | 'desc';
type DetailTab = 'Overview' | 'Purchase & Warranty' | 'Assignment' | 'License';

const TYPES_BY_CATEGORY: Record<ResourceCategory, string[]> = {
  'IT Assets': ['Laptops', 'Desktop Computers', 'Monitors', 'Printers', 'Servers', 'Networking Equipment'],
  'Machines & Equipment': ['Inspection Machines', 'Testing Equipment', 'Industrial Equipment', 'Cameras', 'Sensors'],
  'Software Licenses': ['Development Software', 'Design Software', 'Operating System Licenses', 'Business Software', 'Inspection Software', 'Other Software'],
  Tools: ['Installation Tools', 'Testing Tools', 'Measuring Instruments', 'Maintenance Tools'],
  'Office Assets': ['Furniture', 'Projectors', 'Office Equipment', 'Other Assets'],
  Other: ['General Asset'],
};

const CATEGORY_ICON: Record<ResourceCategory, LucideIcon> = {
  'IT Assets': Monitor,
  'Machines & Equipment': Cog,
  'Software Licenses': Key,
  Tools: Wrench,
  'Office Assets': Briefcase,
  Other: Package,
};

const CATEGORY_TONE: Record<ResourceCategory, string> = {
  'IT Assets': 'from-[#E6F1FB] to-[#C9E0F7] text-[#003985]',
  'Machines & Equipment': 'from-[#FDEBDD] to-[#F9D3B6] text-[#9A3F10]',
  'Software Licenses': 'from-[#EEEDFE] to-[#D9D6FA] text-[#3C3489]',
  Tools: 'from-[#FFF4D6] to-[#FBE2A0] text-[#9A6200]',
  'Office Assets': 'from-[#E1F5EE] to-[#BFE8D8] text-[#085041]',
  Other: 'from-[#F3F4F6] to-[#E2E5EA] text-[#374151]',
};

const DETAIL_TABS: DetailTab[] = ['Overview', 'Purchase & Warranty', 'Assignment', 'License'];

const RESOURCE_STATUSES: ResourceStatus[] = ['Draft', 'Available', 'Allocated', 'Under Maintenance', 'Unavailable', 'Retired'];
const BRANCHES = ['Pune HQ', 'Mumbai Branch', 'Goa Branch'];
const DEPARTMENTS = ['IT', 'Engineering', 'Projects', 'Sales', 'HR', 'Operations'];

const KANBAN_TOP_BAR: Record<ResourceStatus, string> = {
  Draft: 'border-t-slate-400',
  Available: 'border-t-emerald-600',
  Allocated: 'border-t-[#005e85]',
  'Under Maintenance': 'border-t-[#FBBB0D]',
  Unavailable: 'border-t-red-500',
  Retired: 'border-t-slate-500',
};

const STATUS_BADGE: Record<ResourceStatus, string> = {
  Draft: 'bg-slate-200 text-slate-700',
  Available: 'bg-emerald-100 text-emerald-700',
  Allocated: 'bg-[#E6F1FB] text-[#003985]',
  'Under Maintenance': 'bg-amber-100 text-amber-800',
  Unavailable: 'bg-red-100 text-red-700',
  Retired: 'bg-slate-300 text-slate-700',
};

interface ResourceRecord {
  id: string;
  resourceId: string;
  name: string;
  category: ResourceCategory;
  type: string;
  brand: string;
  model: string;
  manufacturer: string;
  description: string;
  status: ResourceStatus;
  serialNumber: string;
  assetTag: string;
  purchaseDate: string;
  purchaseCost: number;
  supplier: string;
  poRef: string;
  invoiceNo: string;
  warrantyApplicable: boolean;
  warrantyProvider: string;
  warrantyStart: string;
  warrantyExpiry: string;
  branch: string;
  department: string;
  location: string;
  // Software License fields
  softwareName?: string;
  licenseType?: string;
  licenseRef?: string;
  purchasedSeats?: number;
  assignedSeats?: number;
  owner: string;
  createdBy: string;
  createdDate: string;
  assignedTo?: string;
  linkedProject?: string;
  image?: string;
}

function mapApiResource(row: ApiResource): ResourceRecord {
  const category: ResourceCategory = row.category === 'Laptop' || row.category === 'Computer' ? 'IT Assets'
    : row.category === 'Machine' ? 'Machines & Equipment' : row.category === 'Software License' ? 'Software Licenses'
      : row.category === 'Tool' ? 'Tools' : 'Other';
  return { id: row.id, resourceId: row.assetTag, name: row.name, category, type: row.category,
    brand: row.manufacturer ?? '', manufacturer: row.manufacturer ?? '', model: row.model ?? '',
    description: row.description ?? '', status: row.status, serialNumber: row.serialNumber ?? '', assetTag: row.assetTag,
    purchaseDate: row.purchaseDate ?? '', purchaseCost: Number(row.purchaseCost ?? 0), supplier: '', poRef: '', invoiceNo: '',
    warrantyApplicable: Boolean(row.warrantyEndDate), warrantyProvider: '', warrantyStart: row.purchaseDate ?? '',
    warrantyExpiry: row.warrantyEndDate ?? '', branch: '', department: '', location: row.location ?? '', owner: '',
    createdBy: '', createdDate: row.createdAt.slice(0, 10), softwareName: '', licenseType: '', licenseRef: '',
    purchasedSeats: 0, assignedSeats: 0 };
}

const INITIAL_RESOURCES: ResourceRecord[] = [
  {
    id: 'r-1',
    resourceId: 'RES-001',
    name: 'Dell Latitude 5540 Laptop',
    category: 'IT Assets',
    type: 'Laptops',
    brand: 'Dell',
    model: 'Latitude 5540',
    manufacturer: 'Dell Technologies',
    description: 'Engineering workstation laptop for vision software development.',
    status: 'Allocated',
    serialNumber: 'DL-5540-9821',
    assetTag: 'PX-IT-001',
    purchaseDate: '2025-06-15',
    purchaseCost: 92000,
    supplier: 'Apex IT Solutions',
    poRef: 'PO-2025-112',
    invoiceNo: 'INV-IT-884',
    warrantyApplicable: true,
    warrantyProvider: 'Dell ProSupport',
    warrantyStart: '2025-06-15',
    warrantyExpiry: '2028-06-14',
    branch: 'Pune HQ',
    department: 'Engineering',
    location: 'Floor 2, Desk 14',
    owner: 'Sujal Naik',
    createdBy: 'Sujal Naik',
    createdDate: '2025-06-16',
    assignedTo: 'Aarav Sharma',
    linkedProject: 'Pharma Packaging Line Vision',
  },
  {
    id: 'r-2',
    resourceId: 'RES-002',
    name: 'GigE Vision Inspection Camera Rig',
    category: 'Machines & Equipment',
    type: 'Cameras',
    brand: 'Basler',
    model: 'acA2500-14gm',
    manufacturer: 'Basler AG',
    description: '5MP area scan camera rig for lab testing and customer demos.',
    status: 'Available',
    serialNumber: 'BSL-2500-4410',
    assetTag: 'PX-ME-002',
    purchaseDate: '2026-01-10',
    purchaseCost: 58000,
    supplier: 'Optics India',
    poRef: 'PO-2026-009',
    invoiceNo: 'INV-OPT-210',
    warrantyApplicable: true,
    warrantyProvider: 'Basler India',
    warrantyStart: '2026-01-10',
    warrantyExpiry: '2026-12-25',
    branch: 'Pune HQ',
    department: 'Projects',
    location: 'Vision Lab 1',
    owner: 'Priya Patel',
    createdBy: 'Priya Patel',
    createdDate: '2026-01-11',
  },
  {
    id: 'r-3',
    resourceId: 'RES-003',
    name: 'Inspectra Vision Suite License',
    category: 'Software Licenses',
    type: 'Inspection Software',
    brand: 'Pixtron',
    model: 'v4.2 Enterprise',
    manufacturer: 'Pixtron Systems',
    description: 'Multi-seat OCR/OCV inspection software license.',
    status: 'Allocated',
    serialNumber: '',
    assetTag: '',
    purchaseDate: '2026-03-01',
    purchaseCost: 250000,
    supplier: 'Pixtron Internal',
    poRef: 'PO-2026-034',
    invoiceNo: 'INV-SW-019',
    warrantyApplicable: false,
    warrantyProvider: '',
    warrantyStart: '',
    warrantyExpiry: '',
    branch: 'Pune HQ',
    department: 'IT',
    location: 'License Server',
    softwareName: 'Inspectra',
    licenseType: 'Multi User',
    licenseRef: 'LIC-INSP-2026',
    purchasedSeats: 10,
    assignedSeats: 6,
    owner: 'Sujal Naik',
    createdBy: 'Sujal Naik',
    createdDate: '2026-03-01',
  },
  {
    id: 'r-4',
    resourceId: 'RES-004',
    name: 'Industrial Fluke Multimeter Kit',
    category: 'Tools',
    type: 'Testing Tools',
    brand: 'Fluke',
    model: '87V MAX',
    manufacturer: 'Fluke Corporation',
    description: 'Field commissioning electrical testing toolkit.',
    status: 'Under Maintenance',
    serialNumber: 'FLK-87V-7712',
    assetTag: 'PX-TL-004',
    purchaseDate: '2025-09-20',
    purchaseCost: 34000,
    supplier: 'Industrial Tools Co',
    poRef: 'PO-2025-198',
    invoiceNo: 'INV-TL-551',
    warrantyApplicable: true,
    warrantyProvider: 'Fluke Service',
    warrantyStart: '2025-09-20',
    warrantyExpiry: '2027-09-19',
    branch: 'Mumbai Branch',
    department: 'Operations',
    location: 'Service Bay',
    owner: 'Rohan Verma',
    createdBy: 'Rohan Verma',
    createdDate: '2025-09-21',
  },
];

const inputCls =
  'h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985] disabled:bg-[#F3F3F3] disabled:text-slate-500';
const labelCls = 'mb-1 block font-semibold text-[#003985]';

/* ---------- Helpers ---------- */

function formatINR(value: number): string {
  if (!value && value !== 0) return '—';
  return `₹${value.toLocaleString('en-IN')}`;
}

function formatDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getWarranty(r: ResourceRecord): { label: string; tone: string } {
  if (!r.warrantyApplicable) return { label: 'Not Applicable', tone: 'bg-slate-100 text-slate-700' };
  if (!r.warrantyExpiry) return { label: 'Not Set', tone: 'bg-slate-100 text-slate-700' };
  const exp = new Date(r.warrantyExpiry).getTime();
  if (Number.isNaN(exp)) return { label: 'Not Set', tone: 'bg-slate-100 text-slate-700' };
  const days = Math.ceil((exp - Date.now()) / 86400000);
  if (days < 0) return { label: 'Expired', tone: 'bg-red-100 text-red-700' };
  if (days <= 90) return { label: `Expiring in ${days}d`, tone: 'bg-amber-100 text-amber-800' };
  return { label: 'Active', tone: 'bg-emerald-100 text-emerald-700' };
}

function getAge(purchaseDate: string): string {
  const t = new Date(purchaseDate).getTime();
  if (Number.isNaN(t)) return '—';
  const months = Math.max(0, Math.floor((Date.now() - t) / (86400000 * 30.4)));
  if (months < 1) return 'New';
  if (months < 12) return `${months} mo`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m ? `${y}y ${m}m` : `${y}y`;
}

/** Resource image, or a category-based illustration when no photo is uploaded. */
function ResourceThumb({
  resource,
  size = 'sm',
}: {
  resource: Pick<ResourceRecord, 'image' | 'category' | 'name'>;
  size?: 'xs' | 'sm' | 'lg';
}) {
  const Icon = CATEGORY_ICON[resource.category];
  const box = size === 'lg' ? 'h-20 w-20 rounded-2xl' : size === 'sm' ? 'h-11 w-11 rounded-lg' : 'h-7 w-7 rounded-md';
  const icon = size === 'lg' ? 'h-9 w-9' : size === 'sm' ? 'h-5 w-5' : 'h-3.5 w-3.5';
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br ${CATEGORY_TONE[resource.category]} ${box}`}
    >
      {resource.image ? (
        <img src={resource.image} alt={resource.name} className="h-full w-full object-cover" />
      ) : (
        <Icon className={icon} />
      )}
    </div>
  );
}

function InfoRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  const empty = !value || value === '—';
  return (
    <div className="flex items-start gap-3 py-2.5">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E6F1FB] text-[#003985]">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-[#5C5C5C]">{label}</p>
        <p className={`break-words text-[13px] font-semibold ${empty ? 'text-slate-400' : 'text-[#003985]'}`}>
          {empty ? 'Not added' : value}
        </p>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-[#EEF0F3] pb-2.5">
      <p className="text-[11px] font-medium text-[#5C5C5C]">{label}</p>
      <p className="mt-0.5 text-[13px] font-semibold text-[#003985]">{value || '—'}</p>
    </div>
  );
}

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

const RESOURCE_COLUMNS = [
  'Resource ID',
  'Resource Name',
  'Category',
  'Resource Type',
  'Brand / Model',
  'Serial / License Ref',
  'Purchase Date',
  'Location',
  'Status',
];

export default function Resources({ apiMode = false }: { apiMode?: boolean }) {
  const [resources, setResources] = useState<ResourceRecord[]>(apiMode ? [] : INITIAL_RESOURCES);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    if (!apiMode) return;
    let active = true;
    Promise.all([listApiResources(), listApiAllocations().catch(() => []), listHrEmployees().catch(() => []), listHrDepartments().catch(() => [])])
      .then(([rows, allocations, employees, departments]) => {
        const departmentNames = new Map(departments.map((row) => [row.id, row.name]));
        const employeeDepartments = new Map(employees.map((row) => [row.id, departmentNames.get(row.departmentId ?? "") ?? ""]));
        const employeeNames = new Map(employees.map((row) => [row.id, [row.firstName, row.lastName].join(" ")])); 
        const byResource = new Map(allocations.filter((row) => row.status === 'Active' && row.assigneeType === 'Employee').map((row) => [row.resourceId, row.assigneeId]));
        if (active) setResources(rows.filter((row) => !row.archivedAt).map((row) => ({
          ...mapApiResource(row),
          department: employeeDepartments.get(byResource.get(row.id) ?? "") ?? "",
          assignedTo: employeeNames.get(byResource.get(row.id) ?? "") ?? byResource.get(row.id) ?? (row.status === 'Allocated' ? 'Allocation details unavailable' : undefined),
        })));
      })
      .catch((cause) => { if (active) notify(cause instanceof Error ? cause.message : 'Unable to load resources'); });
    return () => { active = false; };
  }, [apiMode]);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'All' | ResourceCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | ResourceStatus>('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [branchFilter, setBranchFilter] = useState('All');
  const [sortField, setSortField] = useState<SortField>('id');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [perPage, setPerPage] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState<string[]>([...RESOURCE_COLUMNS]);
  const toggleColumn = (label: string) =>
    setVisibleCols((prev) => {
      if (prev.includes(label)) return prev.length > 1 ? prev.filter((c) => c !== label) : prev;
      return RESOURCE_COLUMNS.filter((c) => c === label || prev.includes(c));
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

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ResourceRecord | null>(null);
  const [detailRes, setDetailRes] = useState<ResourceRecord | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('Overview');
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>, resId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please choose an image file.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setResources((prev) => prev.map((r) => (r.id === resId ? { ...r, image: String(reader.result) } : r)));
      notify('Resource photo updated.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const kpi = useMemo(() => {
    const total = resources.length;
    const software = resources.filter((r) => r.category === 'Software Licenses').length;
    const physical = total - software;
    const available = resources.filter((r) => r.status === 'Available').length;
    const allocated = resources.filter((r) => r.status === 'Allocated').length;
    const maintenance = resources.filter((r) => r.status === 'Under Maintenance').length;
    return { total, physical, software, available, allocated, maintenance };
  }, [resources]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return resources
      .filter((r) => {
        if (catFilter !== 'All' && r.category !== catFilter) return false;
        if (statusFilter !== 'All' && r.status !== statusFilter) return false;
        if (deptFilter !== 'All' && r.department !== deptFilter) return false;
        if (branchFilter !== 'All' && r.branch !== branchFilter) return false;
        if (
          q &&
          !r.name.toLowerCase().includes(q) &&
          !r.resourceId.toLowerCase().includes(q) &&
          !r.serialNumber.toLowerCase().includes(q) &&
          !r.assetTag.toLowerCase().includes(q) &&
          !r.brand.toLowerCase().includes(q) &&
          !(r.softwareName ?? '').toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        if (sortField === 'name') return a.name.localeCompare(b.name) * dir;
        if (sortField === 'purchaseDate') return a.purchaseDate.localeCompare(b.purchaseDate) * dir;
        if (sortField === 'createdDate') return a.createdDate.localeCompare(b.createdDate) * dir;
        return a.resourceId.localeCompare(b.resourceId) * dir;
      });
  }, [resources, search, catFilter, statusFilter, deptFilter, branchFilter, sortField, sortDir]);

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
    setCatFilter('All');
    setStatusFilter('All');
    setDeptFilter('All');
    setBranchFilter('All');
    setPage(1);
  };

  const handleRetire = (r: ResourceRecord) => {
    if (apiMode) {
      if (r.status === 'Allocated') { notify('Return the active allocation before retiring this asset.'); return; }
      if (!window.confirm(`Retire ${r.assetTag}?`)) return;
      void archiveApiResource(r.id).then(() => { setResources((prev) => prev.filter((x) => x.id !== r.id)); notify(`${r.assetTag} archived.`); })
        .catch((cause) => notify(cause instanceof Error ? cause.message : 'Unable to archive resource'));
      return;
    }
    if (r.status === 'Allocated') {
      notify(`Cannot retire ${r.resourceId}: resolve active allocation first.`);
      return;
    }
    setResources((prev) => prev.map((x) => (x.id === r.id ? { ...x, status: 'Retired' } : x)));
    notify(`${r.resourceId} marked as Retired.`);
  };

  const openDetail = (r: ResourceRecord) => {
    setDetailRes(r);
    setDetailTab('Overview');
  };

  const handleSave = async (data: Omit<ResourceRecord, 'id' | 'createdBy' | 'createdDate'>, asDraft: boolean) => {
    if (apiMode) {
      const category = data.category === 'IT Assets' ? (/computer/i.test(data.type) ? 'Computer' : 'Laptop')
        : data.category === 'Machines & Equipment' ? 'Machine' : data.category === 'Software Licenses' ? 'Software License'
          : data.category === 'Tools' ? 'Tool' : 'Other';
      const body = { assetTag: data.assetTag.trim(), name: data.name.trim(), category,
        description: data.description.trim() || null, manufacturer: data.manufacturer.trim() || null,
        model: data.model.trim() || null, serialNumber: data.serialNumber.trim() || null,
        purchaseDate: data.purchaseDate || null, warrantyEndDate: data.warrantyExpiry || null,
        purchaseCost: data.purchaseCost, currency: 'INR', location: data.location.trim() || null };
      try {
        const row = editing ? await updateApiResource(editing.id, body) : await createApiResource({ ...body,
          initialStatus: data.status === 'Unavailable' || data.status === 'Under Maintenance' ? data.status : 'Available' });
        const mapped = mapApiResource(row);
        setResources((prev) => editing ? prev.map((item) => item.id === mapped.id ? { ...mapped, assignedTo: item.assignedTo, department: item.department } : item) : [mapped, ...prev]);
        notify(editing ? 'Resource updated.' : 'Resource registered.'); setModalOpen(false); setEditing(null);
      } catch (cause) { notify(cause instanceof Error ? cause.message : 'Unable to save resource'); }
      return;
    }
    const status: ResourceStatus = asDraft ? 'Draft' : data.status;
    if (editing) {
      setResources((prev) => prev.map((r) => (r.id === editing.id ? { ...r, ...data, status } : r)));
      notify('Resource updated.');
    } else {
      const newRes: ResourceRecord = {
        ...data,
        status,
        id: `r-${Date.now()}`,
        createdBy: 'Sujal Naik',
        createdDate: new Date().toISOString().slice(0, 10),
      };
      setResources((prev) => [newRes, ...prev]);
      notify(`Resource ${newRes.resourceId} added.`);
    }
    setModalOpen(false);
    setEditing(null);
  };

  const formModal = modalOpen && (
    <ResourceFormModal
      initial={editing}
      nextResourceId={`RES-${String(resources.length + 1).padStart(3, '0')}`}
      onClose={() => {
        setModalOpen(false);
        setEditing(null);
      }}
      onSave={handleSave}
      apiMode={apiMode}
    />
  );

  const toastEl = toast && (
    <div className="fixed bottom-5 right-5 z-[60] flex items-center gap-2 rounded-lg bg-[#003985] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
      <CheckCircle2 size={15} className="text-[#ED691D]" />
      <span>{toast}</span>
    </div>
  );

  // ==========================
  // RESOURCE DETAILS VIEW
  // ==========================
  if (detailRes) {
    const r = resources.find((x) => x.id === detailRes.id) ?? detailRes;
    const isLicense = r.category === 'Software Licenses';
    const warranty = getWarranty(r);
    const tabs = DETAIL_TABS.filter((t) => t !== 'License' || isLicense);
    const activeTab = tabs.includes(detailTab) ? detailTab : 'Overview';
    const seatsFree = (r.purchasedSeats ?? 0) - (r.assignedSeats ?? 0);

    return (
      <div className="min-h-full space-y-4 bg-[#F3F3F3] p-4 font-['Ubuntu',sans-serif] text-[#1E293B] sm:p-6">
        {toastEl}

        <button
          type="button"
          onClick={() => setDetailRes(null)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C5C5C] transition hover:text-[#003985]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Resources
        </button>

        {/* Profile header */}
        <div className="rounded-2xl border border-[#DDDBDA] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <ResourceThumb resource={r} size="lg" />
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  title="Choose photo"
                  aria-label="Choose photo"
                  className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#ED691D] text-white shadow ring-2 ring-white transition hover:bg-[#d65b15]"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePhotoChange(e, r.id)}
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-xl font-bold text-[#003985]">{r.name}</h1>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[r.status]}`}>
                    {r.status}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C5C5C]">
                  <span className="inline-flex items-center gap-1">
                    <Hash className="h-3.5 w-3.5" />
                    {r.resourceId}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Tag className="h-3.5 w-3.5" />
                    {r.category} · {r.type}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {r.branch}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-3 text-[11px] font-semibold">
                  <button type="button" onClick={() => photoInputRef.current?.click()} className="text-[#0176D3] hover:underline">
                    {r.image ? 'Change photo' : 'Choose photo'}
                  </button>
                  {r.image && (
                    <button
                      type="button"
                      onClick={() => {
                        setResources((prev) => prev.map((x) => (x.id === r.id ? { ...x, image: undefined } : x)));
                        notify('Photo removed.');
                      }}
                      className="text-red-600 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(r);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#d65b15]"
              >
                <PencilLine className="h-3.5 w-3.5" />
                Edit Resource
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* Sidebar */}
          <aside className="space-y-4">
            <div className="rounded-2xl border border-[#DDDBDA] bg-white p-4 shadow-xs">
              <h2 className="mb-1 text-sm font-bold text-[#003985]">Resource information</h2>
              <div className="divide-y divide-[#EEF0F3]">
                <InfoRow icon={Package} label="Brand / Model" value={`${r.brand} ${r.model}`.trim()} />
                <InfoRow icon={Hash} label={isLicense ? 'License reference' : 'Serial number'} value={isLicense ? r.licenseRef ?? '' : r.serialNumber} />
                {!isLicense && <InfoRow icon={Tag} label="Asset tag" value={r.assetTag} />}
                <InfoRow icon={Layers} label="Manufacturer" value={r.manufacturer} />
              </div>
            </div>

            <div className="rounded-2xl border border-[#DDDBDA] bg-white p-4 shadow-xs">
              <h2 className="mb-1 text-sm font-bold text-[#003985]">Location</h2>
              <div className="divide-y divide-[#EEF0F3]">
                <InfoRow icon={MapPin} label="Branch" value={r.branch} />
                <InfoRow icon={Briefcase} label="Department" value={r.department} />
                <InfoRow icon={MapPin} label="Room / Location" value={r.location} />
              </div>
            </div>

            <div className="rounded-2xl border border-[#DDDBDA] bg-white p-4 shadow-xs">
              <h2 className="mb-1 text-sm font-bold text-[#003985]">Record</h2>
              <div className="divide-y divide-[#EEF0F3]">
                <InfoRow icon={UserCheck} label="Created by" value={r.createdBy} />
                <InfoRow icon={Clock} label="Created" value={formatDate(r.createdDate)} />
              </div>
            </div>
          </aside>

          {/* Main */}
          <div className="min-w-0 space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  { label: 'Purchase cost', value: formatINR(r.purchaseCost), Icon: IndianRupee, tone: 'bg-[#FDEBDD] text-[#ED691D]' },
                  { label: 'Warranty', value: warranty.label, Icon: ShieldCheck, tone: 'bg-[#E1F5EE] text-[#085041]' },
                  { label: 'Age', value: getAge(r.purchaseDate), Icon: Clock, tone: 'bg-[#E6F1FB] text-[#003985]' },
                  isLicense
                    ? { label: 'Seats free', value: `${seatsFree} / ${r.purchasedSeats ?? 0}`, Icon: Key, tone: 'bg-[#EEEDFE] text-[#3C3489]' }
                    : { label: 'Assigned to', value: r.assignedTo || 'Unassigned', Icon: UserCheck, tone: 'bg-[#FFF4D6] text-[#9A6200]' },
                ] as { label: string; value: string; Icon: LucideIcon; tone: string }[]
              ).map(({ label, value, Icon, tone }) => (
                <div key={label} className="flex items-center gap-3 rounded-2xl border border-[#DDDBDA] bg-white p-4 shadow-xs">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold leading-none text-[#003985]">{value}</span>
                    <span className="mt-1 block text-[11px] font-medium text-[#5C5C5C]">{label}</span>
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-[#DDDBDA] bg-white shadow-xs">
              <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-[#DDDBDA] px-3">
                {tabs.map((t) => {
                  const active = activeTab === t;
                  return (
                    <button
                      key={t}
                      role="tab"
                      aria-selected={active}
                      type="button"
                      onClick={() => setDetailTab(t)}
                      className={`shrink-0 border-b-2 px-3 py-3 text-xs font-semibold transition ${active
                        ? 'border-[#ED691D] text-[#003985]'
                        : 'border-transparent text-[#5C5C5C] hover:text-[#003985]'
                        }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>

              <div className="p-5 text-xs">
                {activeTab === 'Overview' && (
                  <div className="space-y-5">
                    <section>
                      <h3 className="mb-3 text-sm font-bold text-[#003985]">Resource profile</h3>
                      <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                        <Field label="Resource name" value={r.name} />
                        <Field label="Resource ID" value={r.resourceId} />
                        <Field label="Category" value={r.category} />
                        <Field label="Resource type" value={r.type} />
                        <Field label="Status" value={r.status} />
                        <Field label="Owner" value={r.owner} />
                      </div>
                    </section>
                    <section>
                      <h3 className="mb-2 text-sm font-bold text-[#003985]">Description</h3>
                      <p className="whitespace-pre-line rounded-xl bg-[#F8FAFC] p-3.5 text-[13px] leading-relaxed text-[#444444] ring-1 ring-[#EEF0F3]">
                        {r.description || 'No description added.'}
                      </p>
                    </section>
                  </div>
                )}

                {activeTab === 'Purchase & Warranty' && (
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <section>
                      <h3 className="mb-3 text-sm font-bold text-[#003985]">Purchase</h3>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="Purchase date" value={formatDate(r.purchaseDate)} />
                        <Field label="Purchase cost" value={formatINR(r.purchaseCost)} />
                        <Field label="Supplier" value={r.supplier} />
                        <Field label="PO reference" value={r.poRef} />
                        <Field label="Invoice no." value={r.invoiceNo} />
                      </div>
                    </section>
                    <section>
                      <div className="mb-3 flex items-center gap-2">
                        <h3 className="text-sm font-bold text-[#003985]">Warranty</h3>
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${warranty.tone}`}>
                          {warranty.label}
                        </span>
                      </div>
                      {r.warrantyApplicable ? (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <Field label="Provider" value={r.warrantyProvider} />
                          <Field label="Start" value={formatDate(r.warrantyStart)} />
                          <Field label="Expiry" value={formatDate(r.warrantyExpiry)} />
                        </div>
                      ) : (
                        <p className="rounded-xl border border-dashed border-[#D4D4D4] bg-[#F8FAFC] p-4 text-center text-[#5C5C5C]">
                          Warranty is not applicable for this resource.
                        </p>
                      )}
                    </section>
                  </div>
                )}

                {activeTab === 'Assignment' && (
                  <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                    <Field label="Assigned to" value={r.assignedTo || 'Not assigned'} />
                    <Field label="Linked project" value={r.linkedProject || 'None'} />
                    <Field label="Department" value={r.department} />
                    <Field label="Current status" value={r.status} />
                  </div>
                )}

                {activeTab === 'License' && isLicense && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                      <Field label="Software" value={r.softwareName ?? ''} />
                      <Field label="License type" value={r.licenseType ?? ''} />
                      <Field label="License reference" value={r.licenseRef ?? ''} />
                      <Field label="Seats (free / total)" value={`${seatsFree} / ${r.purchasedSeats ?? 0}`} />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-[11px] font-medium text-[#5C5C5C]">
                        <span>{r.assignedSeats ?? 0} seats in use</span>
                        <span>{r.purchasedSeats ?? 0} purchased</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#EEF0F3]">
                        <div
                          className="h-full rounded-full bg-[#ED691D]"
                          style={{
                            width: `${Math.min(100, ((r.assignedSeats ?? 0) / Math.max(1, r.purchasedSeats ?? 1)) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {formModal}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {toastEl}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#005e85] text-white">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Resources</h1>
            <p className="text-xs text-slate-500">
              Centralized register for IT assets, machines, tools, office equipment, and software licenses
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#d85a12]"
        >
          <Plus size={14} /> Add Resource
        </button>
      </div>

      {/* Summary KPI Cards (Employees style) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {[
          {
            label: 'Total Resources',
            value: kpi.total,
            bg: '#E6F1FB',
            fg: '#0C447C',
            Icon: Package,
            active: false,
            onClick: undefined,
          },
          {
            label: 'Physical Assets',
            value: kpi.physical,
            bg: '#F3F4F6',
            fg: '#374151',
            Icon: Monitor,
            active: false,
            onClick: undefined,
          },
          {
            label: 'Software Licenses',
            value: kpi.software,
            bg: '#EEEDFE',
            fg: '#3C3489',
            Icon: Key,
            active: catFilter === 'Software Licenses',
            onClick: () => { setCatFilter(catFilter === 'Software Licenses' ? 'All' : 'Software Licenses'); setPage(1); },
          },
          {
            label: 'Available',
            value: kpi.available,
            bg: '#E1F5EE',
            fg: '#085041',
            Icon: CheckCircle2,
            active: statusFilter === 'Available',
            onClick: () => { setStatusFilter(statusFilter === 'Available' ? 'All' : 'Available'); setPage(1); },
          },
          {
            label: 'Allocated',
            value: kpi.allocated,
            bg: '#E0F2FE',
            fg: '#075985',
            Icon: UserCheck,
            active: statusFilter === 'Allocated',
            onClick: () => { setStatusFilter(statusFilter === 'Allocated' ? 'All' : 'Allocated'); setPage(1); },
          },
          {
            label: 'Under Maintenance',
            value: kpi.maintenance,
            bg: '#FDEBDD',
            fg: '#9A3F10',
            Icon: Wrench,
            active: statusFilter === 'Under Maintenance',
            onClick: () => { setStatusFilter(statusFilter === 'Under Maintenance' ? 'All' : 'Under Maintenance'); setPage(1); },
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
              placeholder="Search by Name, ID, Serial, Asset Tag, Brand..."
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
              columns={RESOURCE_COLUMNS}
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
                    { key: 'id' as SortField, label: 'Resource ID' },
                    { key: 'name' as SortField, label: 'Resource Name' },
                    { key: 'purchaseDate' as SortField, label: 'Purchase Date' },
                    { key: 'createdDate' as SortField, label: 'Created Date' },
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
                    disabled={apiMode ? selectedIds.length !== 1 : selectedIds.length === 0}
                    onClick={() => {
                      setMenuOpen(false);
                      if (apiMode) {
                        const selected = resources.find((row) => row.id === selectedIds[0]);
                        if (selected) handleRetire(selected);
                        setSelectedIds([]);
                        return;
                      }
                      setResources((prev) => prev.filter((r) => !selectedIds.includes(r.id)));
                      notify(`${selectedIds.length} resource(s) removed.`);
                      setSelectedIds([]);
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:text-slate-400"
                  >
                    <Trash2 size={14} />
                    <span>{apiMode ? "Retire selected asset" : "Delete"}</span>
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
              value={catFilter}
              onChange={(e) => {
                setCatFilter(e.target.value as 'All' | ResourceCategory);
                setPage(1);
              }}
              className="rounded-md border border-[#D4D4D4] bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="All">All Categories</option>
              {(Object.keys(TYPES_BY_CATEGORY) as ResourceCategory[]).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'All' | ResourceStatus);
                setPage(1);
              }}
              className="rounded-md border border-[#D4D4D4] bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="All">All Statuses</option>
              {RESOURCE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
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
              {(apiMode ? Array.from(new Set(resources.flatMap((row) => row.department ? [row.department] : []))).sort() : DEPARTMENTS).map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <select
              value={branchFilter}
              onChange={(e) => {
                setBranchFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-[#D4D4D4] bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="All">All Branches</option>
              {BRANCHES.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
            <button type="button" onClick={resetFilters} className="text-xs font-semibold text-[#ED691D] hover:underline">
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Resource Listing Table */}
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
            <p className="mt-2 text-sm font-semibold text-[#003985]">No resources found</p>
            <p className="mt-1 text-xs text-slate-500">Try adjusting your search or filters.</p>
          </div>
        ) : viewMode === 'kanban' ? (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {((['Draft', 'Available', 'Allocated', 'Under Maintenance', 'Unavailable', 'Retired']) as ResourceStatus[]).map((colStatus) => {
              const colItems = filtered.filter((r) => r.status === colStatus);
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
                        No resources
                      </div>
                    ) : (
                      colItems.map((r) => (
                        <div
                          key={r.id}
                          onClick={() => openDetail(r)}
                          className="cursor-pointer rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#005e85]/40 hover:shadow-md"
                        >
                          <div className="flex items-start gap-2.5">
                            <ResourceThumb resource={r} size="sm" />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold leading-snug text-[#003985]">{r.name}</p>
                              <p className="mt-0.5 text-[11px] text-[#5C5C5C]">{`${r.resourceId} · ${r.category}`}</p>
                            </div>
                          </div>
                          <p className="mt-2 inline-block rounded-md bg-[#ED691D]/10 px-2 py-0.5 text-xs font-semibold text-[#ED691D]">
                            {r.brand}
                          </p>
                          <p className="mt-2 text-[11px] text-[#5C5C5C]">{r.branch}</p>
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
                  {showCol('Resource ID') && <th className="px-3 py-2.5 text-left">Resource ID</th>}
                  {showCol('Resource Name') && <th className="px-3 py-2.5 text-left">Resource Name</th>}
                  {showCol('Category') && <th className="px-3 py-2.5 text-left">Category</th>}
                  {showCol('Resource Type') && <th className="px-3 py-2.5 text-left">Resource Type</th>}
                  {showCol('Brand / Model') && <th className="px-3 py-2.5 text-left">Brand / Model</th>}
                  {showCol('Serial / License Ref') && <th className="px-3 py-2.5 text-left">Serial / License Ref</th>}
                  {showCol('Purchase Date') && <th className="px-3 py-2.5 text-left">Purchase Date</th>}
                  {showCol('Location') && <th className="px-3 py-2.5 text-left">Location</th>}
                  {showCol('Status') && <th className="px-3 py-2.5 text-left">Status</th>}
                  <th className="w-10 px-3 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {pageRows.map((r) => {
                  const isSel = selectedIds.includes(r.id);
                  return (
                    <tr key={r.id} className={isSel ? 'bg-[#003985]/5' : 'hover:bg-[#F8FAFC]'}>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <input type="checkbox" checked={isSel} onChange={() => toggleOne(r.id)} aria-label={`Select ${r.name}`} />
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(r);
                              setModalOpen(true);
                            }}
                            title="Edit Resource"
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                          >
                            <Pencil size={13} />
                          </button>
                        </div>
                      </td>
                      {showCol('Resource ID') && <td className="px-3 py-2.5 font-semibold text-[#003985]">{r.resourceId}</td>}
                      {showCol('Resource Name') && (
                        <td className="px-3 py-2.5">
                          <button type="button" onClick={() => openDetail(r)} className="group flex items-center gap-2.5 text-left">
                            <ResourceThumb resource={r} size="xs" />
                            <span className="font-semibold text-[#003985] group-hover:underline">{r.name}</span>
                          </button>
                        </td>
                      )}
                      {showCol('Category') && <td className="px-3 py-2.5 text-slate-600">{r.category}</td>}
                      {showCol('Resource Type') && <td className="px-3 py-2.5 text-slate-600">{r.type}</td>}
                      {showCol('Brand / Model') && <td className="px-3 py-2.5 text-slate-600">{r.brand} {r.model}</td>}
                      {showCol('Serial / License Ref') && (
                        <td className="px-3 py-2.5 text-slate-600">
                          {r.category === 'Software Licenses' ? r.licenseRef || '—' : r.serialNumber || '—'}
                        </td>
                      )}
                      {showCol('Purchase Date') && <td className="px-3 py-2.5 text-slate-600">{r.purchaseDate}</td>}
                      {showCol('Location') && <td className="px-3 py-2.5 text-slate-600">{r.branch}</td>}
                      {showCol('Status') && (
                        <td className="px-3 py-2.5">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[r.status]}`}>
                            {r.status}
                          </span>
                        </td>
                      )}
                      <td className="relative px-3 py-2.5 text-right">
                        <button
                          type="button"
                          data-row-menu
                          onClick={(e) => openRowMenu(e, r.id)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                        >
                          <MoreVertical size={14} />
                        </button>
                        {rowMenuId === r.id && (
                          <div
                            data-row-menu
                            style={{ top: rowMenuPos.top, left: rowMenuPos.left, transform: rowMenuPos.up ? 'translateY(-100%)' : undefined }}
                            className="fixed z-50 w-44 rounded-lg border border-slate-200 bg-white py-1 text-left text-xs shadow-lg"
                          >
                            <button type="button" onClick={() => { openDetail(r); setRowMenuId(null); }} className="block w-full px-3 py-1.5 hover:bg-slate-50">
                              View Details
                            </button>
                            <button type="button" onClick={() => { setEditing(r); setModalOpen(true); setRowMenuId(null); }} className="block w-full px-3 py-1.5 hover:bg-slate-50">
                              Edit Resource
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const nextId = `RES-${String(resources.length + 1).padStart(3, '0')}`;
                                setResources((prev) => [{ ...r, id: `r-${Date.now()}`, resourceId: nextId, name: `${r.name} (Copy)`, status: 'Available' }, ...prev]);
                                notify(`Duplicated as ${nextId}.`);
                                setRowMenuId(null);
                              }}
                              className="block w-full px-3 py-1.5 hover:bg-slate-50"
                            >
                              Duplicate Resource
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setResources((prev) => prev.map((x) => (x.id === r.id ? { ...x, status: 'Unavailable' } : x)));
                                notify(`${r.resourceId} marked Unavailable.`);
                                setRowMenuId(null);
                              }}
                              className="block w-full px-3 py-1.5 text-amber-700 hover:bg-slate-50"
                            >
                              Mark as Unavailable
                            </button>
                            <button type="button" onClick={() => { handleRetire(r); setRowMenuId(null); }} className="block w-full px-3 py-1.5 text-red-600 hover:bg-slate-50">
                              Retire Resource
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
        )}

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-2.5 text-xs text-slate-600">
          <span>
            Showing {filtered.length === 0 ? 0 : (safePage - 1) * perPage + 1}–{Math.min(safePage * perPage, filtered.length)} of {filtered.length} resources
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

      {formModal}
    </div>
  );
}

/* ==========================================================
   ADD / EDIT RESOURCE MODAL  (Accounts-style form)
   ========================================================== */
function ResourceFormModal({
  initial,
  nextResourceId,
  apiMode = false,
  onClose,
  onSave,
}: {
  initial: ResourceRecord | null;
  nextResourceId: string;
  apiMode?: boolean;
  onClose: () => void;
  onSave: (data: Omit<ResourceRecord, 'id' | 'createdBy' | 'createdDate'>, asDraft: boolean) => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [resourceId] = useState(initial?.resourceId ?? nextResourceId);
  const [category, setCategory] = useState<ResourceCategory>(initial?.category ?? 'IT Assets');
  const [type, setType] = useState(initial?.type ?? TYPES_BY_CATEGORY['IT Assets'][0]);
  const [brand, setBrand] = useState(initial?.brand ?? '');
  const [model, setModel] = useState(initial?.model ?? '');
  const [serialNumber, setSerialNumber] = useState(initial?.serialNumber ?? '');
  const [assetTag, setAssetTag] = useState(initial?.assetTag ?? '');
  const [purchaseDate, setPurchaseDate] = useState(initial?.purchaseDate ?? new Date().toISOString().slice(0, 10));
  const [purchaseCost, setPurchaseCost] = useState(String(initial?.purchaseCost ?? 0));
  const [supplier, setSupplier] = useState(initial?.supplier ?? '');
  const [warrantyApplicable, setWarrantyApplicable] = useState(initial?.warrantyApplicable ?? true);
  const [warrantyProvider, setWarrantyProvider] = useState(initial?.warrantyProvider ?? '');
  const [warrantyExpiry, setWarrantyExpiry] = useState(initial?.warrantyExpiry ?? '');
  const [branch, setBranch] = useState(initial?.branch ?? BRANCHES[0]);
  const [department, setDepartment] = useState(initial?.department ?? DEPARTMENTS[0]);
  const [location, setLocation] = useState(initial?.location ?? '');
  const [softwareName, setSoftwareName] = useState(initial?.softwareName ?? '');
  const [licenseType, setLicenseType] = useState(initial?.licenseType ?? 'Multi User');
  const [licenseRef, setLicenseRef] = useState(initial?.licenseRef ?? '');
  const [purchasedSeats, setPurchasedSeats] = useState(String(initial?.purchasedSeats ?? 1));
  const [assignedSeats, setAssignedSeats] = useState(String(initial?.assignedSeats ?? 0));
  const [status, setStatus] = useState<ResourceStatus>(initial?.status ?? 'Available');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [image, setImage] = useState<string | undefined>(initial?.image);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const imgInputRef = useRef<HTMLInputElement | null>(null);

  const handleCatChange = (c: ResourceCategory) => {
    setCategory(c);
    setType(TYPES_BY_CATEGORY[c][0] ?? 'Other');
  };

  const handleImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrors((p) => ({ ...p, image: 'Please choose an image file.' }));
      e.target.value = '';
      return;
    }
    setErrors((p) => {
      const { image: _omit, ...rest } = p;
      return rest;
    });
    const reader = new FileReader();
    reader.onload = () => setImage(String(reader.result));
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Resource Name is required.';
    if (purchaseCost.trim() && !/^\d+(\.\d+)?$/.test(purchaseCost.trim())) errs.purchaseCost = 'Purchase Cost must be a number.';
    if (category === 'Software Licenses') {
      if (!softwareName.trim()) errs.softwareName = 'Software Name is required.';
      if (Number(assignedSeats) > Number(purchasedSeats)) errs.assignedSeats = 'Assigned seats cannot exceed purchased seats.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const submit = (asDraft: boolean) => {
    if (!validate()) return;
    onSave(
      {
        resourceId,
        name: name.trim(),
        category,
        type,
        brand: brand.trim(),
        model: model.trim(),
        manufacturer: brand.trim(),
        description: description.trim(),
        status,
        serialNumber: serialNumber.trim(),
        assetTag: assetTag.trim(),
        purchaseDate,
        purchaseCost: Number(purchaseCost) || 0,
        supplier: supplier.trim(),
        poRef: initial?.poRef ?? '',
        invoiceNo: initial?.invoiceNo ?? '',
        warrantyApplicable,
        warrantyProvider: warrantyProvider.trim(),
        warrantyStart: purchaseDate,
        warrantyExpiry,
        branch,
        department,
        location: location.trim(),
        softwareName: softwareName.trim(),
        licenseType,
        licenseRef: licenseRef.trim(),
        purchasedSeats: Number(purchasedSeats) || 0,
        assignedSeats: Number(assignedSeats) || 0,
        owner: initial?.owner ?? 'Sujal Naik',
        assignedTo: initial?.assignedTo,
        linkedProject: initial?.linkedProject,
        image,
      },
      asDraft
    );
  };

  const SectionBar = ({ children }: { children: ReactNode }) => (
    <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">{children}</div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
          <h2 className="text-lg font-bold text-[#003985]">{initial ? 'Edit Resource' : 'New Resource'}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            submit(false);
          }}
        >
          {/* RESOURCE DETAILS */}
          <SectionBar>Resource Details</SectionBar>
          <div className="space-y-4 px-6 py-5 text-xs">
            {!apiMode && <div className="flex items-center gap-4 rounded-lg bg-[#F8FAFC] p-3">
              <div className="relative shrink-0">
                <ResourceThumb resource={{ image, category, name: name || 'Resource' }} size="lg" />
                <button
                  type="button"
                  onClick={() => imgInputRef.current?.click()}
                  aria-label="Choose photo"
                  className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#ED691D] text-white shadow ring-2 ring-white hover:bg-[#d65b15]"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
                <input ref={imgInputRef} type="file" accept="image/*" className="hidden" onChange={handleImage} />
              </div>
              <div>
                <p className="font-semibold text-[#003985]">Resource Photo</p>
                <p className="mt-0.5 text-[11px] text-[#5C5C5C]">Upload a clear photo of the asset (optional).</p>
                <div className="mt-1.5 flex items-center gap-3 font-semibold">
                  <button type="button" onClick={() => imgInputRef.current?.click()} className="text-[#0176D3] hover:underline">
                    {image ? 'Change photo' : 'Choose photo'}
                  </button>
                  {image && (
                    <button type="button" onClick={() => setImage(undefined)} className="text-red-600 hover:underline">
                      Remove
                    </button>
                  )}
                </div>
                {errors.image && <p className="mt-1 text-[11px] text-red-600">{errors.image}</p>}
              </div>
            </div>}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Resource Name *</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Dell Latitude 5540 Laptop"
                  className={inputCls}
                />
                {errors.name && <p className="mt-1 text-[11px] text-red-600">{errors.name}</p>}
              </div>
              <div>
                <label className={labelCls}>Resource ID</label>
                <input disabled value={resourceId} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Category *</label>
                <select value={category} onChange={(e) => handleCatChange(e.target.value as ResourceCategory)} className={inputCls}>
                  {(Object.keys(TYPES_BY_CATEGORY) as ResourceCategory[]).map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Type *</label>
                <select value={type} onChange={(e) => setType(e.target.value)} className={inputCls}>
                  {TYPES_BY_CATEGORY[category].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Brand</label>
                <input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Brand" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Model</label>
                <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="Model" className={inputCls} />
              </div>

              {category === 'Software Licenses' ? (
                <>
                  <div>
                    <label className={labelCls}>Software Name *</label>
                    <input value={softwareName} onChange={(e) => setSoftwareName(e.target.value)} className={inputCls} />
                    {errors.softwareName && <p className="mt-1 text-[11px] text-red-600">{errors.softwareName}</p>}
                  </div>
                  <div>
                    <label className={labelCls}>License Type *</label>
                    <select value={licenseType} onChange={(e) => setLicenseType(e.target.value)} className={inputCls}>
                      {['Single User', 'Multi User', 'Enterprise', 'Subscription', 'Perpetual', 'Other'].map((lt) => (
                        <option key={lt} value={lt}>{lt}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>License Reference</label>
                    <input value={licenseRef} onChange={(e) => setLicenseRef(e.target.value)} className={inputCls} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={labelCls}>Purchased Seats *</label>
                      <input type="number" min="1" value={purchasedSeats} onChange={(e) => setPurchasedSeats(e.target.value)} className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Assigned Seats</label>
                      <input type="number" min="0" value={assignedSeats} onChange={(e) => setAssignedSeats(e.target.value)} className={inputCls} />
                    </div>
                    {errors.assignedSeats && <p className="col-span-2 text-[11px] text-red-600">{errors.assignedSeats}</p>}
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className={labelCls}>Serial Number</label>
                    <input value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Asset Tag Number</label>
                    <input value={assetTag} onChange={(e) => setAssetTag(e.target.value)} className={inputCls} />
                  </div>
                </>
              )}

              <div className="sm:col-span-2">
                <label className={labelCls}>Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Resource description / notes..."
                  className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs text-[#003985] outline-none focus:border-[#003985]"
                />
              </div>
            </div>
          </div>

          {/* PURCHASE & WARRANTY */}
          <SectionBar>Purchase &amp; Warranty</SectionBar>
          <div className="grid grid-cols-1 gap-4 px-6 py-5 text-xs sm:grid-cols-2">
            <div>
              <label className={labelCls}>Purchase Date</label>
              <input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Purchase Cost (₹)</label>
              <input
                type="text"
                inputMode="numeric"
                value={purchaseCost}
                onChange={(e) => setPurchaseCost(e.target.value)}
                className={inputCls}
              />
              {errors.purchaseCost && <p className="mt-1 text-[11px] text-red-600">{errors.purchaseCost}</p>}
            </div>
            {!apiMode && <div>
              <label className={labelCls}>Supplier / Vendor</label>
              <input value={supplier} onChange={(e) => setSupplier(e.target.value)} className={inputCls} />
            </div>}
            {!apiMode && <div>
              <label className={labelCls}>Warranty Applicable</label>
              <select
                value={warrantyApplicable ? 'Yes' : 'No'}
                onChange={(e) => setWarrantyApplicable(e.target.value === 'Yes')}
                className={inputCls}
              >
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </select>
            </div>}
            {!apiMode && warrantyApplicable && (
              <>
                <div>
                  <label className={labelCls}>Warranty Provider</label>
                  <input value={warrantyProvider} onChange={(e) => setWarrantyProvider(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Warranty Expiry Date</label>
                  <input type="date" value={warrantyExpiry} onChange={(e) => setWarrantyExpiry(e.target.value)} className={inputCls} />
                </div>
              </>
            )}
          </div>

          {/* LOCATION & STATUS */}
          <SectionBar>Location &amp; Status</SectionBar>
          <div className="grid grid-cols-1 gap-4 px-6 py-5 text-xs sm:grid-cols-2">
            {!apiMode && <div>
              <label className={labelCls}>Branch</label>
              <select value={branch} onChange={(e) => setBranch(e.target.value)} className={inputCls}>
                {BRANCHES.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>}
            {!apiMode && <div>
              <label className={labelCls}>Department</label>
              <select value={department} onChange={(e) => setDepartment(e.target.value)} className={inputCls}>
                {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>}
            <div>
              <label className={labelCls}>Room / Location</label>
              <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Floor 2, Desk 14" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select disabled={apiMode && Boolean(initial)} value={status} onChange={(e) => setStatus(e.target.value as ResourceStatus)} className={inputCls}>
                {(apiMode ? (initial ? [initial.status] : ['Available', 'Under Maintenance', 'Unavailable']) : RESOURCE_STATUSES).map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              {apiMode && initial && <p className="mt-1 text-[11px] text-slate-500">Change status from the Availability screen.</p>}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4 text-xs">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100">
              Cancel
            </button>
            {!apiMode && <button
              type="button"
              onClick={() => submit(true)}
              className="rounded-lg border border-[#003985] px-4 py-2 font-semibold text-[#003985] hover:bg-[#003985]/5"
            >
              Save as Draft
            </button>}
            <button
              type="submit"
              className="rounded-lg bg-[#ED691D] px-5 py-2 font-semibold text-white shadow-sm hover:bg-[#d65b15]"
            >
              {initial ? 'Save Changes' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
