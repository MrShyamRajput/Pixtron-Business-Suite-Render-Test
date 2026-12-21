import { useMemo, useState, type FormEvent, useEffect, useRef, type ChangeEvent, type ReactNode } from 'react';
import { listResources as listApiResources, changeAvailability as changeApiAvailability, getAvailabilityHistory as getApiAvailabilityHistory, type ApiResource } from '../../../api/resources';
import { apiRequest } from '../../../api/http';
import {
  AlertTriangle,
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
  History,
  Key,
  Layers,
  LayoutGrid,
  List,
  MapPin,
  Monitor,
  MoreVertical,
  Package,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  UserCheck,
  Wrench,
  X,
  Check,
  type LucideIcon,
} from 'lucide-react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';

type AvailabilityStatus = 'Available' | 'Allocated' | 'Under Maintenance' | 'Unavailable';
type StatusTab = 'All' | AvailabilityStatus;
type SortField = 'id' | 'name' | 'updated';
type SortDir = 'asc' | 'desc';
type DetailTab = 'Overview' | 'Status Timeline' | 'Allocation & Maintenance';

interface AvailabilityItem {
  id: string;
  resourceId: string;
  name: string;
  category: string;
  type: string;
  status: AvailabilityStatus;
  allocatedTo: string;
  allocationType: string;
  location: string;
  lastUpdated: string;
  expectedAvailableDate: string;
  // Optional details
  allocationId?: string;
  maintenanceRef?: string;
  unavailabilityReason?: string;
  seatsInfo?: string;
  image?: string;
  history: { id: string; prev: string; next: string; date: string; reason: string; by: string }[];
}

const DETAIL_TABS: DetailTab[] = ['Overview', 'Status Timeline', 'Allocation & Maintenance'];

const CATEGORY_ICON: Record<string, LucideIcon> = {
  'IT Assets': Monitor,
  'Machines & Equipment': Cog,
  'Software Licenses': Key,
  Tools: Wrench,
  'Office Assets': Briefcase,
};

const CATEGORY_TONE: Record<string, string> = {
  'IT Assets': 'from-[#E6F1FB] to-[#C9E0F7] text-[#003985]',
  'Machines & Equipment': 'from-[#FDEBDD] to-[#F9D3B6] text-[#9A3F10]',
  'Software Licenses': 'from-[#EEEDFE] to-[#D9D6FA] text-[#3C3489]',
  Tools: 'from-[#FFF4D6] to-[#FBE2A0] text-[#9A6200]',
  'Office Assets': 'from-[#E1F5EE] to-[#BFE8D8] text-[#085041]',
};
const DEFAULT_TONE = 'from-[#F3F4F6] to-[#E2E5EA] text-[#374151]';

const KANBAN_TOP_BAR: Record<AvailabilityStatus, string> = {
  Available: 'border-t-emerald-600',
  Allocated: 'border-t-[#005e85]',
  'Under Maintenance': 'border-t-[#FBBB0D]',
  Unavailable: 'border-t-red-500',
};

const STATUS_BADGE: Record<AvailabilityStatus, string> = {
  Available: 'bg-emerald-100 text-emerald-700',
  Allocated: 'bg-[#E6F1FB] text-[#003985]',
  'Under Maintenance': 'bg-amber-100 text-amber-800',
  Unavailable: 'bg-red-100 text-red-700',
};

const INITIAL_AVAILABILITY: AvailabilityItem[] = [
  {
    id: 'av-1',
    resourceId: 'RES-001',
    name: 'Dell Latitude 5540 Laptop',
    category: 'IT Assets',
    type: 'Laptops',
    status: 'Allocated',
    allocatedTo: 'Aarav Sharma',
    allocationType: 'Employee',
    location: 'Pune HQ',
    lastUpdated: '2026-11-02',
    expectedAvailableDate: '2027-05-01',
    allocationId: 'ALC-001',
    history: [{ id: 'h-1', prev: 'Available', next: 'Allocated', date: '2026-11-02', reason: 'Issued to Aarav Sharma', by: 'Sujal Naik' }],
  },
  {
    id: 'av-2',
    resourceId: 'RES-002',
    name: 'GigE Vision Inspection Camera Rig',
    category: 'Machines & Equipment',
    type: 'Cameras',
    status: 'Available',
    allocatedTo: 'Not Assigned',
    allocationType: '—',
    location: 'Pune HQ (Vision Lab 1)',
    lastUpdated: '2026-12-01',
    expectedAvailableDate: 'Immediate',
    history: [{ id: 'h-2', prev: 'Allocated', next: 'Available', date: '2026-12-01', reason: 'Returned in Good condition', by: 'Priya Patel' }],
  },
  {
    id: 'av-3',
    resourceId: 'RES-003',
    name: 'Inspectra Vision Suite License',
    category: 'Software Licenses',
    type: 'Inspection Software',
    status: 'Allocated',
    allocatedTo: '6 / 10 Seats Used',
    allocationType: 'License Seats',
    location: 'License Server',
    lastUpdated: '2026-11-18',
    expectedAvailableDate: '4 Seats Available',
    seatsInfo: 'Purchased: 10 · Allocated: 6 · Available: 4',
    history: [{ id: 'h-3', prev: 'Available', next: 'Allocated', date: '2026-11-18', reason: 'Assigned 6 seats', by: 'Sujal Naik' }],
  },
  {
    id: 'av-4',
    resourceId: 'RES-004',
    name: 'Industrial Fluke Multimeter Kit',
    category: 'Tools',
    type: 'Testing Tools',
    status: 'Under Maintenance',
    allocatedTo: 'MNT-2026-014 (Fluke Service)',
    allocationType: 'Maintenance',
    location: 'Mumbai Branch',
    lastUpdated: '2026-12-05',
    expectedAvailableDate: '2026-12-22',
    maintenanceRef: 'MNT-2026-014',
    history: [{ id: 'h-4', prev: 'Allocated', next: 'Under Maintenance', date: '2026-12-05', reason: 'Calibration & probe repair', by: 'Rohan Verma' }],
  },
  {
    id: 'av-5',
    resourceId: 'RES-005',
    name: 'HP ProDesk 400 Desktop',
    category: 'IT Assets',
    type: 'Desktop Computers',
    status: 'Unavailable',
    allocatedTo: 'Damaged (Power Supply)',
    allocationType: 'Unavailable',
    location: 'Pune HQ',
    lastUpdated: '2026-12-09',
    expectedAvailableDate: '2026-12-28',
    unavailabilityReason: 'Damaged',
    history: [{ id: 'h-5', prev: 'Available', next: 'Unavailable', date: '2026-12-09', reason: 'Power supply fault reported', by: 'Aarav Sharma' }],
  },
];

const inputCls =
  'h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]';
const labelCls = 'mb-1 block font-semibold text-[#003985]';

/* ---------- Helpers ---------- */

function formatDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Resource image, or a category-based illustration when no photo is uploaded. */
function ResourceThumb({
  item,
  size = 'sm',
}: {
  item: Pick<AvailabilityItem, 'image' | 'category' | 'name'>;
  size?: 'xs' | 'sm' | 'lg';
}) {
  const Icon = CATEGORY_ICON[item.category] ?? Package;
  const box = size === 'lg' ? 'h-20 w-20 rounded-2xl' : size === 'sm' ? 'h-11 w-11 rounded-lg' : 'h-7 w-7 rounded-md';
  const icon = size === 'lg' ? 'h-9 w-9' : size === 'sm' ? 'h-5 w-5' : 'h-3.5 w-3.5';
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br ${CATEGORY_TONE[item.category] ?? DEFAULT_TONE} ${box}`}
    >
      {item.image ? (
        <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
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

const AVAILABILITY_COLUMNS = [
  'Resource ID',
  'Resource Name',
  'Category',
  'Resource Type',
  'Current Status',
  'Allocated To / Info',
  'Allocation Type',
  'Location',
  'Last Updated',
  'Expected Available',
];

export default function Availability({ apiMode = false }: { apiMode?: boolean }) {
  const [items, setItems] = useState<AvailabilityItem[]>(apiMode ? [] : INITIAL_AVAILABILITY);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const reloadApiItems = async () => {
    const [resources, permissions] = await Promise.all([
      listApiResources(),
      apiRequest<Array<{ module: string; feature: string; action: string; scope: string | null }>>('/settings/me/permissions'),
    ]);
    const canReadHistory = permissions.some((permission) => permission.module === 'resources' && permission.feature === 'availability' && permission.action === 'history' && permission.scope !== null);
    const rows = await Promise.all(resources.filter((row) => !row.archivedAt).map(async (row: ApiResource) => {
      const events = canReadHistory ? await getApiAvailabilityHistory(row.id) : [];
      return {
        id: row.id, resourceId: row.assetTag, name: row.name,
        category: row.category === 'Software License' ? 'Software Licenses' : row.category === 'Machine' ? 'Machines & Equipment' : row.category === 'Tool' ? 'Tools' : 'IT Assets',
        type: row.category, status: row.status, allocatedTo: row.status === 'Allocated' ? 'See Allocation' : 'Not Assigned',
        allocationType: row.status === 'Allocated' ? 'Employee' : '—', location: row.location ?? '',
        lastUpdated: row.updatedAt.slice(0, 10), expectedAvailableDate: row.status === 'Available' ? 'Immediate' : 'Not specified',
        history: events.map((event) => ({ id: event.id, prev: event.previousStatus, next: event.status, date: event.changedAt.slice(0, 10), reason: event.reason ?? '', by: '' })),
      } as AvailabilityItem;
    }));
    setItems(rows);
  };

  useEffect(() => {
    if (!apiMode) return;
    void reloadApiItems().catch((cause) => notify(cause instanceof Error ? cause.message : 'Unable to load availability'));
  }, [apiMode]);

  const [statusTab, setStatusTab] = useState<StatusTab>('All');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [locFilter, setLocFilter] = useState('All');
  const [sortField, setSortField] = useState<SortField>('id');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [perPage, setPerPage] = useState(10);
  const [sortOpen, setSortOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState<string[]>([...AVAILABILITY_COLUMNS]);
  const toggleColumn = (label: string) =>
    setVisibleCols((prev) => {
      if (prev.includes(label)) return prev.length > 1 ? prev.filter((c) => c !== label) : prev;
      return AVAILABILITY_COLUMNS.filter((c) => c === label || prev.includes(c));
    });
  const showCol = (label: string) => visibleCols.includes(label);
  const [menuOpen, setMenuOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);
  const [rowMenuPos, setRowMenuPos] = useState<{ top: number; left: number; up: boolean }>({ top: 0, left: 0, up: false });
  const openRowMenu = (e: { currentTarget: HTMLElement }, id: string) => {
    if (rowMenuId === id) {
      setRowMenuId(null);
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    const up = window.innerHeight - r.bottom < 200;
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

  const [detailItem, setDetailItem] = useState<AvailabilityItem | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('Overview');
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [unavailTarget, setUnavailTarget] = useState<AvailabilityItem | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<AvailabilityItem | null>(null);

  const categories = useMemo(() => Array.from(new Set(items.map((i) => i.category))), [items]);
  const locations = useMemo(() => Array.from(new Set(items.map((i) => i.location))), [items]);

  const openDetail = (i: AvailabilityItem) => {
    setDetailItem(i);
    setDetailTab('Overview');
  };

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>, itemId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please choose an image file.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setItems((prev) => prev.map((x) => (x.id === itemId ? { ...x, image: String(reader.result) } : x)));
      notify('Resource photo updated.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const kpi = useMemo(() => {
    const total = items.length;
    const available = items.filter((i) => i.status === 'Available').length;
    const allocated = items.filter((i) => i.status === 'Allocated').length;
    const maintenance = items.filter((i) => i.status === 'Under Maintenance').length;
    const unavailable = items.filter((i) => i.status === 'Unavailable').length;
    return { total, available, allocated, maintenance, unavailable };
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((i) => {
        if (statusTab !== 'All' && i.status !== statusTab) return false;
        if (catFilter !== 'All' && i.category !== catFilter) return false;
        if (locFilter !== 'All' && i.location !== locFilter) return false;
        if (
          q &&
          !i.resourceId.toLowerCase().includes(q) &&
          !i.name.toLowerCase().includes(q) &&
          !i.allocatedTo.toLowerCase().includes(q) &&
          !i.category.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        if (sortField === 'name') return a.name.localeCompare(b.name) * dir;
        if (sortField === 'updated') return a.lastUpdated.localeCompare(b.lastUpdated) * dir;
        return a.resourceId.localeCompare(b.resourceId) * dir;
      });
  }, [items, statusTab, search, catFilter, locFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  const resetFilters = () => {
    setSearch('');
    setCatFilter('All');
    setLocFilter('All');
    setStatusTab('All');
    setPage(1);
  };

  const toastEl = toast && (
    <div className="fixed bottom-5 right-5 z-[60] flex items-center gap-2 rounded-lg bg-[#003985] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
      <CheckCircle2 size={15} className="text-[#ED691D]" />
      <span>{toast}</span>
    </div>
  );

  const modals = (
    <>
      {/* Centered Mark as Unavailable Modal */}
      {unavailTarget && (
        <MarkUnavailableModal
          target={unavailTarget} apiMode={apiMode}
          onClose={() => setUnavailTarget(null)}
          onConfirm={(reason, expectedDate, status) => {
            const today = new Date().toISOString().slice(0, 10);
            if (apiMode) {
              void changeApiAvailability(unavailTarget.id, status, reason).then(reloadApiItems).then(() => notify('Availability updated.')).catch((cause) => notify(cause instanceof Error ? cause.message : 'Availability update failed'));
              setUnavailTarget(null);
              return;
            }
            setItems((prev) =>
              prev.map((x) =>
                x.id === unavailTarget.id
                  ? {
                    ...x,
                    status: 'Unavailable',
                    allocatedTo: reason,
                    allocationType: 'Unavailable',
                    unavailabilityReason: reason,
                    lastUpdated: today,
                    expectedAvailableDate: expectedDate || 'TBD',
                    history: [{ id: `h-${Date.now()}`, prev: x.status, next: 'Unavailable', date: today, reason, by: 'Sujal Naik' }, ...x.history],
                  }
                  : x
              )
            );
            notify(`${unavailTarget.resourceId} marked Unavailable.`);
            setUnavailTarget(null);
          }}
        />
      )}

      {/* Centered Restore Availability Modal */}
      {restoreTarget && (
        <RestoreAvailabilityModal
          target={restoreTarget}
          onClose={() => setRestoreTarget(null)}
          onConfirm={(reason) => {
            const today = new Date().toISOString().slice(0, 10);
            if (apiMode) {
              void changeApiAvailability(restoreTarget.id, 'Available', reason).then(reloadApiItems).then(() => notify('Availability updated.')).catch((cause) => notify(cause instanceof Error ? cause.message : 'Availability update failed'));
              setRestoreTarget(null);
              return;
            }
            setItems((prev) =>
              prev.map((x) =>
                x.id === restoreTarget.id
                  ? {
                    ...x,
                    status: 'Available',
                    allocatedTo: 'Not Assigned',
                    allocationType: '—',
                    unavailabilityReason: undefined,
                    lastUpdated: today,
                    expectedAvailableDate: 'Immediate',
                    history: [{ id: `h-${Date.now()}`, prev: x.status, next: 'Available', date: today, reason, by: 'Sujal Naik' }, ...x.history],
                  }
                  : x
              )
            );
            notify(`${restoreTarget.resourceId} restored to Available.`);
            setRestoreTarget(null);
          }}
        />
      )}
    </>
  );

  // ==========================
  // AVAILABILITY DETAILS VIEW
  // ==========================
  if (detailItem) {
    const r = items.find((i) => i.id === detailItem.id) ?? detailItem;

    return (
      <div className="min-h-full space-y-4 bg-[#F3F3F3] p-4 font-['Ubuntu',sans-serif] text-[#1E293B] sm:p-6">
        {toastEl}

        <button
          type="button"
          onClick={() => setDetailItem(null)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C5C5C] transition hover:text-[#003985]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Availability
        </button>

        {/* Profile header */}
        <div className="rounded-2xl border border-[#DDDBDA] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <ResourceThumb item={r} size="lg" />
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
                    {r.location}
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
                        setItems((prev) => prev.map((x) => (x.id === r.id ? { ...x, image: undefined } : x)));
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
              {r.status === 'Available' && (
                <button
                  type="button"
                  onClick={() => setUnavailTarget(r)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Mark as Unavailable
                </button>
              )}
              {(r.status === 'Unavailable' || r.status === 'Under Maintenance') && (
                <button
                  type="button"
                  onClick={() => setRestoreTarget(r)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#d65b15]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Restore Availability
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* Sidebar */}
          <aside className="space-y-4">
            <div className="rounded-2xl border border-[#DDDBDA] bg-white p-4 shadow-xs">
              <h2 className="mb-1 text-sm font-bold text-[#003985]">Resource information</h2>
              <div className="divide-y divide-[#EEF0F3]">
                <InfoRow icon={Hash} label="Resource ID" value={r.resourceId} />
                <InfoRow icon={Layers} label="Category" value={r.category} />
                <InfoRow icon={Tag} label="Resource type" value={r.type} />
                <InfoRow icon={MapPin} label="Location" value={r.location} />
              </div>
            </div>

            <div className="rounded-2xl border border-[#DDDBDA] bg-white p-4 shadow-xs">
              <h2 className="mb-1 text-sm font-bold text-[#003985]">Availability</h2>
              <div className="divide-y divide-[#EEF0F3]">
                <InfoRow icon={UserCheck} label="Allocated to / info" value={r.allocatedTo} />
                <InfoRow icon={Briefcase} label="Allocation type" value={r.allocationType} />
                <InfoRow icon={Clock} label="Expected available" value={formatDate(r.expectedAvailableDate) === '—' ? r.expectedAvailableDate : r.expectedAvailableDate.match(/^\d{4}-/) ? formatDate(r.expectedAvailableDate) : r.expectedAvailableDate} />
                <InfoRow icon={Clock} label="Last updated" value={formatDate(r.lastUpdated)} />
              </div>
            </div>
          </aside>

          {/* Main */}
          <div className="min-w-0 space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  { label: 'Current status', value: r.status, Icon: Layers, tone: 'bg-[#E6F1FB] text-[#003985]' },
                  { label: 'Allocated to', value: r.allocatedTo, Icon: UserCheck, tone: 'bg-[#FFF4D6] text-[#9A6200]' },
                  { label: 'Available from', value: r.expectedAvailableDate.match(/^\d{4}-/) ? formatDate(r.expectedAvailableDate) : r.expectedAvailableDate, Icon: Clock, tone: 'bg-[#E1F5EE] text-[#085041]' },
                  { label: 'Status changes', value: String(r.history.length), Icon: History, tone: 'bg-[#FDEBDD] text-[#ED691D]' },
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
                {DETAIL_TABS.map((t) => {
                  const active = detailTab === t;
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
                {detailTab === 'Overview' && (
                  <div className="space-y-5">
                    <section>
                      <h3 className="mb-3 text-sm font-bold text-[#003985]">Availability overview</h3>
                      <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                        <Field label="Resource name" value={r.name} />
                        <Field label="Resource ID" value={r.resourceId} />
                        <Field label="Category" value={r.category} />
                        <Field label="Resource type" value={r.type} />
                        <Field label="Location" value={r.location} />
                        <Field label="Last updated" value={formatDate(r.lastUpdated)} />
                      </div>
                    </section>
                    {(r.status === 'Unavailable' || r.status === 'Under Maintenance') && (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-amber-900">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#ED691D]" />
                        <p className="text-[13px] leading-relaxed">
                          {r.status === 'Unavailable'
                            ? `Unavailable: ${r.unavailabilityReason || 'Reason not specified'}.`
                            : `Under maintenance (${r.maintenanceRef || 'no reference'}).`}{' '}
                          Expected back: <strong>{r.expectedAvailableDate}</strong>.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {detailTab === 'Status Timeline' && (
                  <ol>
                    {r.history.map((h, idx) => {
                      const d = new Date(h.date);
                      const valid = !Number.isNaN(d.getTime());
                      return (
                        <li key={h.id} className="flex gap-4">
                          <div className="w-12 shrink-0 pt-0.5 text-center">
                            <p className="text-lg font-bold leading-none text-[#003985]">{valid ? d.getDate() : '—'}</p>
                            <p className="mt-1 text-[10px] font-semibold uppercase text-[#5C5C5C]">
                              {valid ? d.toLocaleDateString('en-IN', { month: 'short' }) : ''}
                            </p>
                          </div>
                          <div
                            className={`min-w-0 flex-1 border-l-2 border-[#EEF0F3] pl-4 ${idx === r.history.length - 1 ? 'pb-0' : 'pb-5'}`}
                          >
                            <p className="text-[13px] font-semibold text-[#003985]">
                              {h.prev} → {h.next}
                            </p>
                            <p className="mt-0.5 text-[12px] text-[#444444]">{h.reason}</p>
                            <p className="mt-0.5 text-[11px] text-[#5C5C5C]">{h.by}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}

                {detailTab === 'Allocation & Maintenance' && (
                  <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                    <Field label="Allocated to / info" value={r.allocatedTo} />
                    <Field label="Allocation type" value={r.allocationType} />
                    <Field label="Allocation ID" value={r.allocationId ?? ''} />
                    <Field label="Maintenance ref" value={r.maintenanceRef ?? ''} />
                    <Field label="Unavailability reason" value={r.unavailabilityReason ?? ''} />
                    <Field label="License seats" value={r.seatsInfo ?? ''} />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {modals}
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
            <h1 className="text-lg font-bold text-[#003985]">Resource Availability</h1>
            <p className="text-xs text-slate-500">
              Monitor real-time resource availability, allocations, maintenance, and status history
            </p>
          </div>
        </div>
      </div>

      {/* Summary KPI Cards (Employees style) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {[
          {
            label: 'Total Resources',
            value: kpi.total,
            bg: '#E6F1FB',
            fg: '#0C447C',
            Icon: Layers,
            active: false,
            onClick: undefined,
          },
          {
            label: 'Available',
            value: kpi.available,
            bg: '#E1F5EE',
            fg: '#085041',
            Icon: CheckCircle2,
            active: statusTab === 'Available',
            onClick: () => { setStatusTab(statusTab === 'Available' ? 'All' : 'Available'); setPage(1); },
          },
          {
            label: 'Allocated',
            value: kpi.allocated,
            bg: '#E0F2FE',
            fg: '#075985',
            Icon: UserCheck,
            active: statusTab === 'Allocated',
            onClick: () => { setStatusTab(statusTab === 'Allocated' ? 'All' : 'Allocated'); setPage(1); },
          },
          {
            label: 'Under Maintenance',
            value: kpi.maintenance,
            bg: '#FDEBDD',
            fg: '#9A3F10',
            Icon: Wrench,
            active: statusTab === 'Under Maintenance',
            onClick: () => { setStatusTab(statusTab === 'Under Maintenance' ? 'All' : 'Under Maintenance'); setPage(1); },
          },
          {
            label: 'Unavailable',
            value: kpi.unavailable,
            bg: '#FEE2E2',
            fg: '#991B1B',
            Icon: AlertTriangle,
            active: statusTab === 'Unavailable',
            onClick: () => { setStatusTab(statusTab === 'Unavailable' ? 'All' : 'Unavailable'); setPage(1); },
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

      {/* Alerts Strip */}
      {(kpi.maintenance > 0 || kpi.unavailable > 0) && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900">
          <AlertTriangle size={14} className="text-[#ED691D]" />
          <span>
            <strong>Alerts:</strong> {kpi.maintenance} resource(s) under maintenance · {kpi.unavailable} resource(s) unavailable.
          </span>
        </div>
      )}

      {/* Status Tabs */}
      <div className="flex flex-wrap items-center gap-5 border-b border-slate-200 px-1">
        {(['All', 'Available', 'Allocated', 'Under Maintenance', 'Unavailable'] as StatusTab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setStatusTab(t);
              setPage(1);
            }}
            className={`relative pb-2.5 text-xs font-semibold transition-colors ${statusTab === t ? 'text-[#003985]' : 'text-slate-500 hover:text-[#003985]'
              }`}
          >
            {t}
            {statusTab === t && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#ED691D]" />
            )}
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
              placeholder="Search by Resource ID, Name, Category, or Assignee..."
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
              columns={AVAILABILITY_COLUMNS}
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
                    { key: 'updated' as SortField, label: 'Last Status Update' },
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
                    disabled
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left font-medium text-red-600 disabled:cursor-not-allowed disabled:text-slate-400"
                  >
                    <Trash2 size={14} />
                    <span>Delete</span>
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
                setCatFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-[#D4D4D4] bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="All">All Categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select
              value={locFilter}
              onChange={(e) => {
                setLocFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-[#D4D4D4] bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="All">All Locations</option>
              {locations.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            <button type="button" onClick={resetFilters} className="text-xs font-semibold text-[#ED691D] hover:underline">
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Unified Availability Table */}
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
            {(['Available', 'Allocated', 'Under Maintenance', 'Unavailable'] as AvailabilityStatus[]).map((colStatus) => {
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
                            <ResourceThumb item={r} size="sm" />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold leading-snug text-[#003985]">{r.name}</p>
                              <p className="mt-0.5 text-[11px] text-[#5C5C5C]">{`${r.resourceId} · ${r.category}`}</p>
                            </div>
                          </div>
                          <p className="mt-2 inline-block rounded-md bg-[#ED691D]/10 px-2 py-0.5 text-xs font-semibold text-[#ED691D]">
                            {r.allocatedTo || r.location}
                          </p>
                          <p className="mt-2 text-[11px] text-[#5C5C5C]">
                            {`Updated ${r.lastUpdated}`}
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
            <table className="w-full min-w-[1050px] text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  {showCol('Resource ID') && <th className="px-3 py-2.5 text-left">Resource ID</th>}
                  {showCol('Resource Name') && <th className="px-3 py-2.5 text-left">Resource Name</th>}
                  {showCol('Category') && <th className="px-3 py-2.5 text-left">Category</th>}
                  {showCol('Resource Type') && <th className="px-3 py-2.5 text-left">Resource Type</th>}
                  {showCol('Current Status') && <th className="px-3 py-2.5 text-left">Current Status</th>}
                  {showCol('Allocated To / Info') && <th className="px-3 py-2.5 text-left">Allocated To / Info</th>}
                  {showCol('Allocation Type') && <th className="px-3 py-2.5 text-left">Allocation Type</th>}
                  {showCol('Location') && <th className="px-3 py-2.5 text-left">Location</th>}
                  {showCol('Last Updated') && <th className="px-3 py-2.5 text-left">Last Updated</th>}
                  {showCol('Expected Available') && <th className="px-3 py-2.5 text-left">Expected Available</th>}
                  <th className="w-10 px-3 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {pageRows.map((i) => (
                  <tr key={i.id} className="hover:bg-[#F8FAFC]">
                    {showCol('Resource ID') && <td className="px-3 py-2.5 font-semibold text-[#003985]">{i.resourceId}</td>}
                    {showCol('Resource Name') && (
                      <td className="px-3 py-2.5">
                        <button type="button" onClick={() => openDetail(i)} className="group flex items-center gap-2.5 text-left">
                          <ResourceThumb item={i} size="xs" />
                          <span className="font-semibold text-[#003985] group-hover:underline">{i.name}</span>
                        </button>
                      </td>
                    )}
                    {showCol('Category') && <td className="px-3 py-2.5 text-slate-600">{i.category}</td>}
                    {showCol('Resource Type') && <td className="px-3 py-2.5 text-slate-600">{i.type}</td>}
                    {showCol('Current Status') && (
                      <td className="px-3 py-2.5">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[i.status]}`}>
                          {i.status}
                        </span>
                      </td>
                    )}
                    {showCol('Allocated To / Info') && <td className="px-3 py-2.5 text-slate-700">{i.allocatedTo}</td>}
                    {showCol('Allocation Type') && <td className="px-3 py-2.5 text-slate-600">{i.allocationType}</td>}
                    {showCol('Location') && <td className="px-3 py-2.5 text-slate-600">{i.location}</td>}
                    {showCol('Last Updated') && <td className="px-3 py-2.5 text-slate-600">{i.lastUpdated}</td>}
                    {showCol('Expected Available') && <td className="px-3 py-2.5 text-slate-600">{i.expectedAvailableDate}</td>}
                    <td className="relative px-3 py-2.5 text-right">
                      <button
                        type="button"
                        data-row-menu
                        onClick={(e) => openRowMenu(e, i.id)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                      >
                        <MoreVertical size={14} />
                      </button>
                      {rowMenuId === i.id && (
                        <div
                          data-row-menu
                          style={{ top: rowMenuPos.top, left: rowMenuPos.left, transform: rowMenuPos.up ? 'translateY(-100%)' : undefined }}
                          className="fixed z-50 w-44 rounded-lg border border-slate-200 bg-white py-1 text-left text-xs shadow-lg"
                        >
                          <button type="button" onClick={() => { openDetail(i); setRowMenuId(null); }} className="block w-full px-3 py-1.5 hover:bg-slate-50">
                            View Details
                          </button>
                          {i.status === 'Available' && (
                            <button type="button" onClick={() => { setUnavailTarget(i); setRowMenuId(null); }} className="block w-full px-3 py-1.5 text-red-600 hover:bg-slate-50">
                              Mark as Unavailable
                            </button>
                          )}
                          {(i.status === 'Unavailable' || i.status === 'Under Maintenance') && (
                            <button type="button" onClick={() => { setRestoreTarget(i); setRowMenuId(null); }} className="block w-full px-3 py-1.5 font-semibold text-emerald-700 hover:bg-slate-50">
                              Restore Availability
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

      {modals}
    </div>
  );
}

/* ==========================================================
   MODALS (Accounts-style)
   ========================================================== */
function ModalShell({
  title,
  onClose,
  onSubmit,
  submitLabel,
  children,
}: {
  title: string;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
  submitLabel: string;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
          <h2 className="text-lg font-bold text-[#003985]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={onSubmit}>
          <div className="space-y-4 px-6 py-5 text-xs">{children}</div>
          <div className="flex justify-end gap-2.5 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4 text-xs">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-[#ED691D] px-5 py-2 font-semibold text-white shadow-sm hover:bg-[#d65b15]">
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function MarkUnavailableModal({ apiMode = false,
  target,
  onClose,
  onConfirm,
}: {
  target: AvailabilityItem;
  onClose: () => void;
  apiMode?: boolean;
  onConfirm: (reason: string, expectedDate: string, status: 'Unavailable' | 'Under Maintenance') => void;
}) {
  const [status, setStatus] = useState<'Unavailable' | 'Under Maintenance'>('Unavailable');
  const [reason, setReason] = useState('Damaged');
  const [expectedDate, setExpectedDate] = useState('');

  return (
    <ModalShell
      title={`Mark Unavailable (${target.resourceId})`}
      onClose={onClose}
      submitLabel="Confirm"
      onSubmit={(e) => {
        e.preventDefault();
        onConfirm(reason, expectedDate, status);
      }}
    >
      <div>
        {apiMode && <label className={labelCls}>New status
          <select className={inputCls} value={status} onChange={(event) => setStatus(event.target.value === 'Under Maintenance' ? 'Under Maintenance' : 'Unavailable')}>
            <option>Unavailable</option>
            <option>Under Maintenance</option>
          </select>
        </label>}
        <label className={labelCls}>Reason *</label>
        <select value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls}>
          {['Damaged', 'Missing', 'Lost', 'Inspection Pending', 'Temporarily Blocked', 'Other'].map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelCls}>Expected Availability Date</label>
        <input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} className={inputCls} />
      </div>
    </ModalShell>
  );
}

function RestoreAvailabilityModal({
  target,
  onClose,
  onConfirm,
}: {
  target: AvailabilityItem;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('Inspection passed & ready for use');

  return (
    <ModalShell
      title={`Restore Availability (${target.resourceId})`}
      onClose={onClose}
      submitLabel="Restore Available"
      onSubmit={(e) => {
        e.preventDefault();
        if (!reason.trim()) return;
        onConfirm(reason.trim());
      }}
    >
      <div>
        <label className={labelCls}>Restoration Reason / Inspection Result *</label>
        <input required value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} />
      </div>
    </ModalShell>
  );
}
