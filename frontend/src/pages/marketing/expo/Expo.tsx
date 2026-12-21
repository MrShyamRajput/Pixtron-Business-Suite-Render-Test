import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import {
  Columns3,
  Check,
  ChevronDown,
  LayoutGrid,
  List,
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  Building2,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Eye,
  Filter,
  History,
  MapPin,
  MoreVertical,
  Package,
  Pencil,
  Play,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import { useProductsStore } from '../../inventory/products/productsStore';

/* -------------------------------------------------------------------------- */
/*  Types & data                                                              */
/* -------------------------------------------------------------------------- */

type ExpoType = 'Industrial' | 'Pharmaceutical' | 'Packaging' | 'Automation' | 'Manufacturing' | 'Technology' | 'Other';
type ExpoStatus = 'Planned' | 'Upcoming' | 'Ongoing' | 'Completed' | 'Cancelled';
type LeadStatus = 'New' | 'Contacted' | 'Interested' | 'Qualified' | 'Disqualified' | 'Follow-up Required' | 'Converted';
type DetailTab =
  | 'Overview'
  | 'Assigned Team'
  | 'Products Displayed'
  | 'Visitors & Leads'
  | 'Expenses'
  | 'Performance'
  | 'Activity History';

type SortField = 'name' | 'type' | 'organizer' | 'venue' | 'startDate' | 'boothNumber' | 'leads' | 'budget' | 'status';

interface VisitorLead {
  id: string;
  visitorName: string;
  companyName: string;
  designation: string;
  email: string;
  mobile: string;
  industry: string;
  interestedProduct: string;
  assignedEmployee: string;
  status: LeadStatus;
  followUpDate: string;
  crmLeadRef?: string;
}

interface ExpoExpense {
  id: string;
  title: string;
  category: string;
  date: string;
  vendor: string;
  paidBy: string;
  amount: number;
}

interface ExpoRecord {
  id: string;
  name: string;
  type: ExpoType;
  organizer: string;
  description: string;
  venue: string;
  address: string;
  city: string;
  state: string;
  country: string;
  startDate: string;
  endDate: string;
  boothNumber: string;
  hallNumber: string;
  assignedTeam: string[];
  teamLead: string;
  budget: number;
  status: ExpoStatus;
  createdBy: string;
  products: string[];
  visitors: VisitorLead[];
  expenses: ExpoExpense[];
  activities: { id: string; action: string; by: string; date: string }[];
}

const EXPO_TYPES: ExpoType[] = ['Industrial', 'Pharmaceutical', 'Packaging', 'Automation', 'Manufacturing', 'Technology', 'Other'];
const EXPO_STATUSES: ExpoStatus[] = ['Planned', 'Upcoming', 'Ongoing', 'Completed', 'Cancelled'];
const EMPLOYEES = ['Sujal Naik', 'Aarav Sharma', 'Priya Patel', 'Rohan Verma'];
const EXPENSE_CATEGORIES = ['Stall Booking', 'Stall Design / Decoration', 'Travel', 'Accommodation', 'Transportation', 'Marketing Materials', 'Product Transportation', 'Other'];
const DETAIL_TABS: DetailTab[] = [
  'Overview',
  'Assigned Team',
  'Products Displayed',
  'Visitors & Leads',
  'Expenses',
  'Performance',
  'Activity History',
];

const STATUS_BADGE: Record<ExpoStatus, string> = {
  Planned: 'bg-slate-200 text-slate-700',
  Upcoming: 'bg-sky-100 text-sky-700',
  Ongoing: 'bg-emerald-100 text-emerald-700',
  Completed: 'bg-[#E6F1FB] text-[#003985]',
  Cancelled: 'bg-red-100 text-red-700',
};

const LEAD_BADGE: Record<LeadStatus, string> = {
  New: 'bg-sky-100 text-sky-700',
  Contacted: 'bg-slate-200 text-slate-700',
  Interested: 'bg-amber-100 text-amber-800',
  Qualified: 'bg-emerald-100 text-emerald-700',
  Disqualified: 'bg-red-100 text-red-700',
  'Follow-up Required': 'bg-[#FDEBDD] text-[#9A3F10]',
  Converted: 'bg-[#E6F1FB] text-[#003985]',
};

const COLUMNS: { label: string; field: SortField | null; align?: 'right' }[] = [
  { label: 'Expo Name', field: 'name' },
  { label: 'Expo Type', field: 'type' },
  { label: 'Organizer', field: 'organizer' },
  { label: 'Venue & City', field: 'venue' },
  { label: 'Dates', field: 'startDate' },
  { label: 'Booth', field: 'boothNumber' },
  { label: 'Assigned Team', field: null },
  { label: 'Leads', field: 'leads', align: 'right' },
  { label: 'Budget', field: 'budget', align: 'right' },
  { label: 'Status', field: 'status' },
];

const INITIAL_EXPOS: ExpoRecord[] = [
  {
    id: 'exp-1',
    name: 'India Pharma Expo 2026',
    type: 'Pharmaceutical',
    organizer: 'Informa Markets',
    description: 'Flagship pharmaceutical packaging & machine vision exhibition.',
    venue: 'Bombay Exhibition Centre',
    address: 'Goregaon East',
    city: 'Mumbai',
    state: 'Maharashtra',
    country: 'India',
    startDate: '2026-12-18',
    endDate: '2026-12-20',
    boothNumber: 'B-104',
    hallNumber: 'Hall 2',
    assignedTeam: ['Sujal Naik', 'Aarav Sharma'],
    teamLead: 'Sujal Naik',
    budget: 350000,
    status: 'Upcoming',
    createdBy: 'Sujal Naik',
    products: ['Pixtron CIJ Industrial Printer P400', 'Inspectra'],
    visitors: [
      {
        id: 'v-1',
        visitorName: 'Vikram Joshi',
        companyName: 'Cipla Packaging Div',
        designation: 'Head of QA',
        email: 'vikram.j@cipla.com',
        mobile: '+91 98200 11223',
        industry: 'Pharmaceuticals',
        interestedProduct: 'Inspectra',
        assignedEmployee: 'Sujal Naik',
        status: 'Qualified',
        followUpDate: '2026-12-24',
        crmLeadRef: 'LD-2026-081',
      },
    ],
    expenses: [
      { id: 'ex-1', title: 'Stall Booking Advance', category: 'Stall Booking', date: '2026-11-15', vendor: 'Informa Markets', paidBy: 'Sujal Naik', amount: 180000 },
    ],
    activities: [
      { id: 'ea-1', action: 'Expo Created', by: 'Sujal Naik', date: '2026-11-10' },
      { id: 'ea-2', action: 'Stall Booking Expense Added', by: 'Sujal Naik', date: '2026-11-15' },
    ],
  },
  {
    id: 'exp-2',
    name: 'Pune Automation & Robotics Show',
    type: 'Automation',
    organizer: 'MCCIA Pune',
    description: 'Industrial automation, sensors, and inspection systems.',
    venue: 'Auto Cluster Exhibition Center',
    address: 'Chinchwad',
    city: 'Pune',
    state: 'Maharashtra',
    country: 'India',
    startDate: '2026-11-10',
    endDate: '2026-11-12',
    boothNumber: 'A-12',
    hallNumber: 'Hall 1',
    assignedTeam: ['Priya Patel', 'Rohan Verma'],
    teamLead: 'Priya Patel',
    budget: 220000,
    status: 'Completed',
    createdBy: 'Priya Patel',
    products: ['Industrial Optical Proximity Sensor', 'Codex'],
    visitors: [
      {
        id: 'v-2',
        visitorName: 'Neha Kulkarni',
        companyName: 'Bharat Precision Gears Ltd',
        designation: 'Plant Manager',
        email: 'neha@bharatgears.in',
        mobile: '+91 97654 22334',
        industry: 'Manufacturing',
        interestedProduct: 'Industrial Optical Proximity Sensor',
        assignedEmployee: 'Priya Patel',
        status: 'Converted',
        followUpDate: '2026-11-18',
        crmLeadRef: 'LD-2026-064',
      },
    ],
    expenses: [
      { id: 'ex-2', title: 'Stall Fabrication', category: 'Stall Design / Decoration', date: '2026-11-05', vendor: 'Apex Events', paidBy: 'Priya Patel', amount: 95000 },
    ],
    activities: [
      { id: 'ea-3', action: 'Expo Completed', by: 'Priya Patel', date: '2026-11-12' },
    ],
  },
];

/* -------------------------------------------------------------------------- */
/*  Shared design tokens (CRM palette: navy #003985 · teal #005e85 · orange   */
/*  #ED691D) — mirrors the Employees screen                                    */
/* -------------------------------------------------------------------------- */

const ANIM_CSS = `
@keyframes crm-rise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes crm-pop{from{opacity:0;transform:scale(.96) translateY(8px)}to{opacity:1;transform:none}}
@keyframes crm-fade{from{opacity:0}to{opacity:1}}
@keyframes crm-slide{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:none}}
@keyframes crm-grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.crm-rise{animation:crm-rise .5s cubic-bezier(.22,1,.36,1) both}
.crm-pop{animation:crm-pop .22s cubic-bezier(.22,1,.36,1) both}
.crm-fade{animation:crm-fade .2s ease-out both}
.crm-slide{animation:crm-slide .3s cubic-bezier(.22,1,.36,1) both}
.crm-grow{transform-origin:left center;animation:crm-grow .9s cubic-bezier(.22,1,.36,1) both}
@media (prefers-reduced-motion: reduce){
  .crm-rise,.crm-pop,.crm-fade,.crm-slide,.crm-grow{animation:none!important}
}
`;

const MOTION =
  'transition-all duration-200 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100';
const LIFT =
  'hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 motion-reduce:hover:translate-y-0';

const btnPrimary = `inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d85b14] ${MOTION} ${LIFT}`;
const btnOutline = `inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D4] bg-white px-3.5 py-2 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3] ${MOTION} ${LIFT}`;
const menuItem =
  'flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium text-[#003985] transition-colors hover:bg-[#F4F6F9]';

const inputCls =
  'w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-2 text-xs text-slate-800 outline-none transition-colors placeholder:text-slate-400 hover:border-[#9DB4D6] focus:border-[#003985] focus:ring-2 focus:ring-[#003985]/15';

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

const formatDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

const sortValue = (e: ExpoRecord, f: SortField): string | number => {
  switch (f) {
    case 'leads':
      return e.visitors.length;
    case 'venue':
      return `${e.venue} ${e.city}`;
    default:
      return e[f];
  }
};

/* -------------------------------------------------------------------------- */
/*  Small presentational components                                           */
/* -------------------------------------------------------------------------- */

interface KpiDef {
  label: string;
  value: string | number;
  bg: string;
  fg: string;
  Icon: LucideIcon;
  onClick?: () => void;
  active?: boolean;
}

/** Tinted KPI card — same look & motion as the Employees summary cards. */
function KpiCard({ def, index, compact }: { def: KpiDef; index: number; compact?: boolean }) {
  const { label, value, bg, fg, Icon, onClick, active } = def;
  const cls = `crm-rise group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-[14px] border-2 p-5 text-left shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${onClick ? 'cursor-pointer active:scale-[0.98]' : ''
    }`;
  const style = {
    background: bg,
    color: fg,
    borderColor: active ? fg : 'transparent',
    animationDelay: `${index * 70}ms`,
  };
  const inner = (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-3 -right-2 opacity-15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-30 motion-reduce:transition-none"
      >
        <Icon className="h-20 w-20" />
      </span>
      <div
        className={`truncate font-bold leading-tight tabular-nums ${compact ? 'text-2xl' : 'text-3xl'}`}
      >
        {value}
      </div>
      <div className="mt-2 text-xs font-semibold">{label}</div>
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} style={style} className={cls} aria-pressed={active}>
      {inner}
    </button>
  ) : (
    <div style={style} className={cls}>
      {inner}
    </div>
  );
}

function StatusBadge({ status }: { status: ExpoStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full bg-current ${status === 'Ongoing' ? 'animate-pulse' : ''}`} />
      {status}
    </span>
  );
}

function LeadBadge({ status }: { status: LeadStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${LEAD_BADGE[status]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

function TypeChip({ type }: { type: ExpoType }) {
  return (
    <span className="inline-flex items-center rounded-md bg-[#E6F1FB] px-2 py-1 text-[11px] font-semibold text-[#0C447C]">
      {type}
    </span>
  );
}

function Avatar({ name, size = 'sm' }: { name: string; size?: 'sm' | 'lg' }) {
  return (
    <span
      title={name}
      className={`flex shrink-0 items-center justify-center rounded-full bg-[#003985] font-bold text-white ${size === 'lg' ? 'h-9 w-9 text-xs' : 'h-6 w-6 border-2 border-white text-[9px]'
        }`}
    >
      {initials(name)}
    </span>
  );
}

function AvatarStack({ names }: { names: string[] }) {
  return (
    <div className="flex items-center">
      <div className="flex -space-x-2">
        {names.slice(0, 3).map((n) => (
          <Avatar key={n} name={n} />
        ))}
      </div>
      <span className="ml-2 truncate text-slate-600">{names.join(', ')}</span>
    </div>
  );
}

function SectionCard({
  title,
  Icon,
  children,
  className = '',
}: {
  title: string;
  Icon?: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`crm-rise rounded-xl border border-[#D4D4D4] bg-white p-4 text-xs shadow-xs transition-shadow duration-300 hover:shadow-md ${className}`}
    >
      <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#003985]">
        <span className="h-4 w-1 rounded-full bg-[#ED691D]" />
        {Icon && <Icon className="h-4 w-4 text-[#005e85]" />}
        {title}
      </h3>
      {children}
    </div>
  );
}

function InfoRow({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'col-span-2 sm:col-span-3' : ''}>
      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</div>
      <div className="mt-0.5 text-xs font-semibold text-slate-800">{children}</div>
    </div>
  );
}

function ProgressRow({
  label,
  value,
  pct,
  color,
  delay = 0,
}: {
  label: string;
  value: string;
  pct: number;
  color: string;
  delay?: number;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-600">{label}</span>
        <span className="font-bold tabular-nums text-[#003985]">
          {value} <span className="font-medium text-slate-400">· {Math.round(pct)}%</span>
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-[#F3F3F3]">
        <div
          className="crm-grow h-full rounded-full"
          style={{ width: `${Math.max(2, Math.min(100, pct))}%`, background: color, animationDelay: `${delay}ms` }}
        />
      </div>
    </div>
  );
}

function TabBar({ tabs, value, onChange }: { tabs: DetailTab[]; value: DetailTab; onChange: (t: DetailTab) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-[#D4D4D4] px-1">
      {tabs.map((t) => {
        const active = value === t;
        return (
          <button
            key={t}
            type="button"
            onClick={() => onChange(t)}
            className={`relative whitespace-nowrap pb-2.5 text-xs font-semibold sm:text-sm ${MOTION} ${active ? 'text-[#003985]' : 'text-slate-500 hover:text-[#003985]'
              }`}
          >
            {t}
            <span
              className={`absolute bottom-0 left-0 h-0.5 w-full rounded-full bg-[#ED691D] transition-all duration-300 ease-in-out ${active ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                }`}
            />
          </button>
        );
      })}
    </div>
  );
}

function Field({
  label,
  required,
  className = '',
  children,
}: {
  label: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label className="mb-1 block text-[11px] font-semibold text-[#003985]">
        {label}
        {required && <span className="ml-0.5 text-[#ED691D]">*</span>}
      </label>
      {children}
    </div>
  );
}

function DataTable({ children, minWidth = 640 }: { children: ReactNode; minWidth?: number }) {
  return (
    <div className="crm-rise overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
      <table className="w-full text-left text-xs" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

const thead = 'border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]';

function ModalShell({
  title,
  subtitle,
  Icon,
  submitLabel,
  maxW = 'max-w-2xl',
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  subtitle: string;
  Icon: LucideIcon;
  submitLabel: string;
  maxW?: string;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="crm-fade fixed inset-0 z-50 flex items-center justify-center bg-[#001a40]/50 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={onSubmit}
        className={`crm-pop flex max-h-[90vh] w-full ${maxW} flex-col overflow-hidden rounded-2xl bg-white shadow-2xl`}
      >
        <div
          className="flex items-center justify-between px-5 py-3.5 text-white"
          style={{ background: 'linear-gradient(120deg,#003985 0%,#005e85 100%)' }}
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
              <Icon className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="text-sm font-bold leading-tight">{title}</h2>
              <p className="text-[11px] text-white/75">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`rounded-full p-1.5 text-white/80 hover:bg-white/15 hover:text-white ${MOTION}`}
          >
            <X size={16} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3.5 overflow-y-auto bg-[#F4F6F9]/60 p-5 sm:grid-cols-2">{children}</div>

        <div className="flex justify-end gap-2 border-t border-[#D4D4D4] bg-white px-5 py-3">
          <button type="button" onClick={onClose} className={btnOutline}>
            Cancel
          </button>
          <button type="submit" className={btnPrimary}>
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Main screen                                                               */
/* -------------------------------------------------------------------------- */

const COLUMN_LABELS = COLUMNS.map((col) => col.label);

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

export default function Expo() {
  const store = useProductsStore();
  const [expos, setExpos] = useState<ExpoRecord[]>(INITIAL_EXPOS);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  };

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | ExpoType>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | ExpoStatus>('All');
  const [cityFilter, setCityFilter] = useState('All');
  const [sortField, setSortField] = useState<SortField>('startDate');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [openMenu, setOpenMenu] = useState<'sort' | 'filter' | 'more' | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // Column visibility (Edit Columns menu)
  const [visibleCols, setVisibleCols] = useState<string[]>([...COLUMN_LABELS]);
  const showCol = (label: string) => visibleCols.includes(label);
  const toggleColumn = (label: string) =>
    setVisibleCols((prev) => {
      if (prev.includes(label)) return prev.length > 1 ? prev.filter((c) => c !== label) : prev;
      return COLUMN_LABELS.filter((c) => c === label || prev.includes(c));
    });
  const [rowMenu, setRowMenu] = useState<{ id: string; top: number; left: number } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExpoRecord | null>(null);
  const [detailExpo, setDetailExpo] = useState<ExpoRecord | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('Overview');
  const [visitorModalOpen, setVisitorModalOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);

  const closeMenus = () => {
    setOpenMenu(null);
    setRowMenu(null);
  };

  // Close floating menus on Escape / scroll / resize
  useEffect(() => {
    if (!openMenu && !rowMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setRowMenu(null);
      }
    };
    const onMove = () => setRowMenu(null);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [openMenu, rowMenu]);

  const cities = useMemo(() => Array.from(new Set(expos.map((e) => e.city).filter(Boolean))), [expos]);

  const kpi = useMemo(() => {
    const total = expos.length;
    const upcoming = expos.filter((e) => e.status === 'Upcoming').length;
    const ongoing = expos.filter((e) => e.status === 'Ongoing').length;
    const completed = expos.filter((e) => e.status === 'Completed').length;
    const totalLeads = expos.reduce((s, e) => s + e.visitors.length, 0);
    const totalExpenses = expos.reduce((s, e) => s + e.expenses.reduce((es, x) => es + x.amount, 0), 0);
    return { total, upcoming, ongoing, completed, totalLeads, totalExpenses };
  }, [expos]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expos
      .filter((e) => {
        if (typeFilter !== 'All' && e.type !== typeFilter) return false;
        if (statusFilter !== 'All' && e.status !== statusFilter) return false;
        if (cityFilter !== 'All' && e.city !== cityFilter) return false;
        if (q && !e.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const av = sortValue(a, sortField);
        const bv = sortValue(b, sortField);
        const r =
          typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv));
        return sortAsc ? r : -r;
      });
  }, [expos, search, typeFilter, statusFilter, cityFilter, sortField, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * perPage, safePage * perPage);
  const pageIds = pageRows.map((r) => r.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
  const activeFilterCount = [typeFilter, statusFilter, cityFilter].filter((v) => v !== 'All').length;
  const sortLabel = COLUMNS.find((c) => c.field === sortField)?.label ?? 'Dates';

  const handleSort = (field: SortField) => {
    if (field === sortField) setSortAsc((v) => !v);
    else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const renderSortIcon = (field: SortField | null) => {
    if (!field) return null;
    if (field !== sortField) return <ArrowUpDown className="h-3 w-3 opacity-40" />;
    return sortAsc ? (
      <ArrowUp className="h-3 w-3 text-[#ED691D]" />
    ) : (
      <ArrowDown className="h-3 w-3 text-[#ED691D]" />
    );
  };

  const toggleAll = () => {
    setSelectedIds(
      allOnPage ? selectedIds.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...selectedIds, ...pageIds])),
    );
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    setExpos((prev) => prev.filter((e) => !selectedIds.includes(e.id)));
    notify(`${selectedIds.length} expo(s) deleted.`);
    setSelectedIds([]);
  };

  const resetFilters = () => {
    setSearch('');
    setTypeFilter('All');
    setStatusFilter('All');
    setCityFilter('All');
    setPage(1);
  };

  const handleRefresh = () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setTimeout(() => {
      resetFilters();
      closeMenus();
      notify('Expo list refreshed.');
      setIsRefreshing(false);
    }, 700);
  };

  const updateStatus = (id: string, status: ExpoStatus) => {
    setExpos((prev) => prev.map((e) => (e.id === id ? { ...e, status } : e)));
    notify(`Expo marked as ${status}.`);
  };

  const openRowMenu = (e: ReactMouseEvent<HTMLButtonElement>, id: string) => {
    if (rowMenu?.id === id) {
      setRowMenu(null);
      return;
    }
    setOpenMenu(null);
    const r = e.currentTarget.getBoundingClientRect();
    const menuH = 200;
    const top = r.bottom + 6 + menuH > window.innerHeight ? Math.max(8, r.top - menuH - 6) : r.bottom + 6;
    setRowMenu({ id, top, left: Math.max(8, r.right - 176) });
  };

  const openDetail = (e: ExpoRecord) => {
    setDetailExpo(e);
    setDetailTab('Overview');
    closeMenus();
  };

  const toastEl = toast && (
    <div
      key={toast}
      className="crm-slide fixed bottom-5 right-5 z-[60] flex items-center gap-2.5 rounded-xl border-l-4 border-[#ED691D] bg-[#003985] px-4 py-3 text-xs font-semibold text-white shadow-xl"
    >
      <CheckCircle2 size={16} className="text-[#ED691D]" />
      <span>{toast}</span>
    </div>
  );

  /* ------------------------------ Detail page ------------------------------ */
  if (detailExpo) {
    const current = expos.find((e) => e.id === detailExpo.id) ?? detailExpo;
    const totalActual = current.expenses.reduce((s, x) => s + x.amount, 0);
    const remaining = current.budget - totalActual;
    const qualifiedCount = current.visitors.filter((v) => v.status === 'Qualified' || v.status === 'Converted').length;
    const costPerLead = current.visitors.length > 0 ? Math.round(totalActual / current.visitors.length) : 0;
    const usedPct = current.budget > 0 ? (totalActual / current.budget) * 100 : 0;
    const qualPct = current.visitors.length > 0 ? (qualifiedCount / current.visitors.length) * 100 : 0;
    const budgetColor = usedPct > 100 ? '#DC2626' : usedPct > 80 ? '#F59E0B' : '#10B981';

    const overviewKpis: KpiDef[] = [
      { label: 'Total Visitors / Leads', value: current.visitors.length, bg: '#E6F1FB', fg: '#0C447C', Icon: Users },
      { label: 'Qualified / Converted', value: qualifiedCount, bg: '#E1F5EE', fg: '#085041', Icon: UserCheck },
      { label: 'Planned Budget', value: inr(current.budget), bg: '#E0F0F5', fg: '#005e85', Icon: Wallet },
      { label: 'Actual Expenses', value: inr(totalActual), bg: '#FDEBDD', fg: '#9A3F10', Icon: Receipt },
    ];

    return (
      <div className="space-y-4">
        <style>{ANIM_CSS}</style>
        {toastEl}

        {/* Hero banner */}
        <div
          className="crm-rise relative overflow-hidden rounded-2xl p-5 text-white shadow-md"
          style={{ background: 'linear-gradient(120deg,#003985 0%,#005e85 100%)' }}
        >
          <MapPin
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-8 right-6 h-40 w-40 -rotate-12 opacity-10"
          />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => setDetailExpo(null)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/15 px-3 text-xs font-semibold text-white hover:bg-white/25 ${MOTION}`}
              >
                <ArrowLeft size={14} /> Back
              </button>
              <div>
                <h1 className="text-xl font-bold leading-tight">{current.name}</h1>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-white/85">
                  <TypeChip type={current.type} />
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {current.venue}, {current.city}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5" />
                    Booth {current.boothNumber} ({current.hallNumber})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {formatDate(current.startDate)} → {formatDate(current.endDate)}
                  </span>
                </div>
              </div>
            </div>
            <StatusBadge status={current.status} />
          </div>
        </div>

        <TabBar tabs={DETAIL_TABS} value={detailTab} onChange={setDetailTab} />

        {detailTab === 'Overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {overviewKpis.map((d, i) => (
                <KpiCard key={d.label} def={d} index={i} />
              ))}
            </div>

            <SectionCard title="Event & Venue Information" Icon={MapPin}>
              <div className="grid grid-cols-2 gap-x-4 gap-y-3.5 sm:grid-cols-3">
                <InfoRow label="Organizer">{current.organizer}</InfoRow>
                <InfoRow label="Dates">
                  {formatDate(current.startDate)} to {formatDate(current.endDate)}
                </InfoRow>
                <InfoRow label="Team Lead">{current.teamLead}</InfoRow>
                <InfoRow label="Address" wide>
                  {current.venue}, {current.address}, {current.city}, {current.state}, {current.country}
                </InfoRow>
                <InfoRow label="Description" wide>
                  <span className="font-medium text-slate-600">{current.description}</span>
                </InfoRow>
              </div>
            </SectionCard>
          </div>
        )}

        {detailTab === 'Assigned Team' && (
          <SectionCard title={`Assigned Team (${current.assignedTeam.length})`} Icon={Users}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {current.assignedTeam.map((emp, i) => (
                <div
                  key={emp}
                  style={{ animationDelay: `${i * 70}ms` }}
                  className={`crm-rise flex items-center gap-3 rounded-xl border border-[#D4D4D4] bg-[#F9FAFB] px-3.5 py-3 transition duration-300 hover:-translate-y-0.5 hover:border-[#003985]/40 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0`}
                >
                  <Avatar name={emp} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-[#003985]">{emp}</div>
                    <div className="text-[11px] text-slate-500">Booth &amp; Lead Collection</div>
                  </div>
                  {emp === current.teamLead && (
                    <span className="rounded-full bg-[#FDEBDD] px-2 py-0.5 text-[10px] font-bold text-[#9A3F10]">
                      Team Lead
                    </span>
                  )}
                </div>
              ))}
            </div>
          </SectionCard>
        )}

        {detailTab === 'Products Displayed' && (
          <SectionCard title={`Products Showcased (${current.products.length})`} Icon={Package}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {current.products.map((prod, i) => (
                <div
                  key={prod}
                  style={{ animationDelay: `${i * 70}ms` }}
                  className="crm-rise group flex items-center gap-3 rounded-xl border border-[#D4D4D4] bg-[#F9FAFB] px-3.5 py-3 transition duration-300 hover:-translate-y-0.5 hover:border-[#003985]/40 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E6F1FB] text-[#003985] transition duration-300 group-hover:-rotate-6 group-hover:scale-110 motion-reduce:transition-none">
                    <Package className="h-4 w-4" />
                  </span>
                  <span className="font-semibold text-[#003985]">{prod}</span>
                </div>
              ))}
            </div>
          </SectionCard>
        )}

        {detailTab === 'Visitors & Leads' && (
          <div className="space-y-3">
            <div className="flex justify-end">
              <button type="button" onClick={() => setVisitorModalOpen(true)} className={btnPrimary}>
                <Plus size={14} /> Add Visitor / Lead
              </button>
            </div>
            <DataTable minWidth={900}>
              <thead className={thead}>
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2.5">Visitor Name</th>
                  <th className="px-3 py-2.5">Company</th>
                  <th className="px-3 py-2.5">Mobile</th>
                  <th className="px-3 py-2.5">Interested Product</th>
                  <th className="px-3 py-2.5">Assigned To</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">CRM Lead</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-white">
                {current.visitors.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-3 py-10 text-center text-slate-500">
                      No visitors captured yet. Use “Add Visitor / Lead” to record one.
                    </td>
                  </tr>
                )}
                {current.visitors.map((v) => (
                  <tr key={v.id} className="transition-colors hover:bg-[#F4F6F9]/80">
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={v.visitorName} size="lg" />
                        <div>
                          <div className="font-semibold text-[#003985]">{v.visitorName}</div>
                          {v.designation && <div className="text-[11px] text-slate-500">{v.designation}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">{v.companyName}</td>
                    <td className="px-3 py-2.5 text-slate-700">{v.mobile}</td>
                    <td className="px-3 py-2.5 text-slate-700">{v.interestedProduct}</td>
                    <td className="px-3 py-2.5 text-slate-700">{v.assignedEmployee}</td>
                    <td className="px-3 py-2.5">
                      <LeadBadge status={v.status} />
                    </td>
                    <td className="px-3 py-2.5">
                      {v.crmLeadRef ? (
                        <span className="rounded-md bg-[#E6F1FB] px-2 py-1 font-mono text-[11px] font-semibold text-[#003985]">
                          {v.crmLeadRef}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const ref = `LD-2026-${Math.floor(Math.random() * 900) + 100}`;
                            setExpos((prev) =>
                              prev.map((e) =>
                                e.id === current.id
                                  ? {
                                    ...e,
                                    visitors: e.visitors.map((x) =>
                                      x.id === v.id ? { ...x, crmLeadRef: ref, status: 'Converted' } : x,
                                    ),
                                  }
                                  : e,
                              ),
                            );
                            notify(`CRM Lead ${ref} created (Source: Expo).`);
                          }}
                          className={`inline-flex items-center gap-1 rounded-md border border-[#ED691D] px-2 py-1 text-[11px] font-semibold text-[#ED691D] hover:bg-[#FDEBDD] ${MOTION}`}
                        >
                          <UserPlus className="h-3 w-3" /> Create CRM Lead
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        )}

        {detailTab === 'Expenses' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <KpiCard
                index={0}
                compact
                def={{ label: 'Planned Budget', value: inr(current.budget), bg: '#E0F0F5', fg: '#005e85', Icon: Wallet }}
              />
              <KpiCard
                index={1}
                compact
                def={{ label: 'Actual Expenses', value: inr(totalActual), bg: '#FDEBDD', fg: '#9A3F10', Icon: Receipt }}
              />
              <KpiCard
                index={2}
                compact
                def={{
                  label: 'Remaining',
                  value: inr(remaining),
                  bg: remaining < 0 ? '#FEE2E2' : '#E1F5EE',
                  fg: remaining < 0 ? '#991B1B' : '#085041',
                  Icon: CircleDollarSign,
                }}
              />
            </div>

            <div className="crm-rise flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4D4D4] bg-white p-3.5">
              <div className="min-w-[220px] flex-1">
                <ProgressRow
                  label="Budget Used"
                  value={`${inr(totalActual)} of ${inr(current.budget)}`}
                  pct={usedPct}
                  color={budgetColor}
                />
              </div>
              <button type="button" onClick={() => setExpenseModalOpen(true)} className={btnPrimary}>
                <Plus size={14} /> Add Expense
              </button>
            </div>

            <DataTable minWidth={720}>
              <thead className={thead}>
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2.5">Expense Title</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Vendor</th>
                  <th className="px-3 py-2.5">Paid By</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-white">
                {current.expenses.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-10 text-center text-slate-500">
                      No expenses recorded yet.
                    </td>
                  </tr>
                )}
                {current.expenses.map((ex) => (
                  <tr key={ex.id} className="transition-colors hover:bg-[#F4F6F9]/80">
                    <td className="px-3 py-2.5 font-semibold text-[#003985]">{ex.title}</td>
                    <td className="px-3 py-2.5">
                      <span className="rounded-md bg-[#F3F3F3] px-2 py-1 text-[11px] font-semibold text-slate-600">
                        {ex.category}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">{formatDate(ex.date)}</td>
                    <td className="px-3 py-2.5 text-slate-700">{ex.vendor || '—'}</td>
                    <td className="px-3 py-2.5 text-slate-700">{ex.paidBy}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-bold text-slate-900">{inr(ex.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        )}

        {detailTab === 'Performance' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard index={0} def={{ label: 'Total Leads', value: current.visitors.length, bg: '#E6F1FB', fg: '#0C447C', Icon: Users }} />
              <KpiCard index={1} def={{ label: 'Qualified Leads', value: qualifiedCount, bg: '#E1F5EE', fg: '#085041', Icon: UserCheck }} />
              <KpiCard index={2} compact def={{ label: 'Total Expenses', value: inr(totalActual), bg: '#FDEBDD', fg: '#9A3F10', Icon: Receipt }} />
              <KpiCard index={3} compact def={{ label: 'Cost per Lead', value: inr(costPerLead), bg: '#E0F0F5', fg: '#005e85', Icon: TrendingUp }} />
            </div>
            <SectionCard title="Expo Performance Summary" Icon={BarChart3}>
              <div className="space-y-4">
                <ProgressRow
                  label="Budget Utilisation"
                  value={`${inr(totalActual)} of ${inr(current.budget)}`}
                  pct={usedPct}
                  color={budgetColor}
                />
                <ProgressRow
                  label="Lead Qualification Rate"
                  value={`${qualifiedCount} of ${current.visitors.length}`}
                  pct={qualPct}
                  color="#003985"
                  delay={150}
                />
              </div>
            </SectionCard>
          </div>
        )}

        {detailTab === 'Activity History' && (
          <SectionCard title="Activity History" Icon={History}>
            <div className="relative space-y-4 pl-5 before:absolute before:bottom-1 before:left-[5px] before:top-1 before:w-px before:bg-[#D4D4D4]">
              {current.activities.map((a, i) => (
                <div key={a.id} style={{ animationDelay: `${i * 60}ms` }} className="crm-rise relative">
                  <span className="absolute -left-5 top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#ED691D] ring-2 ring-[#ED691D]/30" />
                  <p className="font-semibold text-slate-800">{a.action}</p>
                  <p className="text-slate-500">
                    {formatDate(a.date)} · {a.by}
                  </p>
                </div>
              ))}
            </div>
          </SectionCard>
        )}

        {visitorModalOpen && (
          <AddVisitorModal
            products={[...store.hardware.map((h) => h.productName), ...store.software.map((s) => s.softwareName)]}
            onClose={() => setVisitorModalOpen(false)}
            onAdd={(v) => {
              setExpos((prev) =>
                prev.map((e) =>
                  e.id === current.id
                    ? {
                      ...e,
                      visitors: [v, ...e.visitors],
                      activities: [
                        { id: `ea-${Date.now()}`, action: `Visitor Added: ${v.visitorName}`, by: 'Sujal Naik', date: new Date().toISOString().slice(0, 10) },
                        ...e.activities,
                      ],
                    }
                    : e,
                ),
              );
              notify(`Visitor ${v.visitorName} added.`);
              setVisitorModalOpen(false);
            }}
          />
        )}

        {expenseModalOpen && (
          <AddExpenseModal
            onClose={() => setExpenseModalOpen(false)}
            onAdd={(ex) => {
              setExpos((prev) =>
                prev.map((e) =>
                  e.id === current.id
                    ? {
                      ...e,
                      expenses: [ex, ...e.expenses],
                      activities: [
                        { id: `ea-${Date.now()}`, action: `Expense Added: ${ex.title}`, by: 'Sujal Naik', date: ex.date },
                        ...e.activities,
                      ],
                    }
                    : e,
                ),
              );
              notify(`Expense "${ex.title}" added.`);
              setExpenseModalOpen(false);
            }}
          />
        )}
      </div>
    );
  }

  /* -------------------------------- List page ------------------------------- */

  const toggleStatusFilter = (s: ExpoStatus) => () => {
    setStatusFilter(statusFilter === s ? 'All' : s);
    setPage(1);
  };

  const summaryCards: KpiDef[] = [
    {
      label: 'Total Expos',
      value: kpi.total,
      bg: '#E6F1FB',
      fg: '#0C447C',
      Icon: MapPin,
      active: false,
      onClick: () => {
        setStatusFilter('All');
        setPage(1);
      },
    },
    {
      label: 'Upcoming Expos',
      value: kpi.upcoming,
      bg: '#FDEBDD',
      fg: '#9A3F10',
      Icon: CalendarClock,
      active: statusFilter === 'Upcoming',
      onClick: toggleStatusFilter('Upcoming'),
    },
    {
      label: 'Ongoing Expos',
      value: kpi.ongoing,
      bg: '#E1F5EE',
      fg: '#085041',
      Icon: Activity,
      active: statusFilter === 'Ongoing',
      onClick: toggleStatusFilter('Ongoing'),
    },
    {
      label: 'Completed Expos',
      value: kpi.completed,
      bg: '#F3F4F6',
      fg: '#374151',
      Icon: CheckCircle2,
      active: statusFilter === 'Completed',
      onClick: toggleStatusFilter('Completed'),
    },
    { label: 'Leads Collected', value: kpi.totalLeads, bg: '#E0F0F5', fg: '#005e85', Icon: Users },
    { label: 'Total Expenses', value: inr(kpi.totalExpenses), bg: '#E8EDF7', fg: '#003985', Icon: Receipt },
  ];

  const rowMenuExpo = rowMenu ? expos.find((e) => e.id === rowMenu.id) : undefined;

  return (
    <div className="space-y-4">
      <style>{ANIM_CSS}</style>
      {toastEl}

      {/* Click-away layer for every floating menu */}
      {(openMenu || rowMenu) && <div className="fixed inset-0 z-30" onClick={closeMenus} aria-hidden="true" />}

      {/* Header */}
      <div className="crm-rise flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white shadow-sm">
            <MapPin className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Expo &amp; Exhibitions</h1>
            <p className="text-xs text-[#5C5C5C]">
              Manage trade shows, booth teams, showcased products, visitors, and expo budgets
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className={btnPrimary}
        >
          <Plus size={14} /> Create Expo
        </button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {summaryCards.map((d, i) => (
          <KpiCard key={d.label} def={d} index={i} compact />
        ))}
      </div>

      {/* Sub-info */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#5C5C5C]">
        <p>
          {filtered.length} items &bull; Sorted by {sortLabel} ({sortAsc ? 'A–Z' : 'Z–A'}) &bull; Filtered by{' '}
          {statusFilter}
        </p>
        {selectedIds.length > 0 && (
          <div className="crm-pop inline-flex items-center gap-2 rounded-full border border-[#003985]/20 bg-[#E6F1FB] py-1 pl-3 pr-1 font-semibold text-[#003985]">
            {selectedIds.length} selected
            <button
              type="button"
              onClick={handleBulkDelete}
              className={`inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700 ${MOTION}`}
            >
              <Trash2 size={11} /> Delete
            </button>
          </div>
        )}
      </div>

      {/* Toolbar */}
      <div className="relative flex flex-col gap-3 rounded-lg border border-[#D4D4D4] bg-white px-3 py-3 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4">
        <div className="relative w-full min-w-0 sm:min-w-[220px] sm:max-w-md sm:flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by Expo Name..."
            className="w-full rounded-md border border-[#D4D4D4] bg-white py-2 pl-9 pr-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#003985] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setPage(1);
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-[#003985]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            onClick={handleRefresh}
            title="Refresh"
            className={`group inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F3F3F3] ${ANIM}`}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>

          <ColumnsMenu columns={COLUMN_LABELS} visible={visibleCols} onToggle={toggleColumn} />

          {/* Sort (opens on hover) */}
          <div
            className="relative"
            onMouseEnter={() => {
              setShowSortMenu(true);
              setOpenMenu(null);
              setRowMenu(null);
            }}
            onMouseLeave={() => setShowSortMenu(false)}
          >
            <button
              type="button"
              onClick={() => setShowSortMenu(true)}
              title="Sort"
              className={`inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F3F3F3] ${ANIM}`}
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              Sort
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            {showSortMenu && (
              <div className="absolute right-0 top-full z-40 mt-1.5 w-56 rounded-lg border border-[#D4D4D4] bg-white py-1 shadow-lg before:absolute before:-top-2 before:left-0 before:h-2 before:w-full before:content-['']">
                {COLUMNS.filter((c) => c.field).map((col) => {
                  const active = sortField === col.field;
                  return (
                    <button
                      key={col.label}
                      type="button"
                      onClick={() => {
                        handleSort(col.field as SortField);
                        setShowSortMenu(false);
                      }}
                      className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs ${active ? 'bg-[#003985]/10 font-semibold text-[#003985]' : 'text-slate-700 hover:bg-[#F3F3F3]'
                        }`}
                    >
                      <span>{col.label}</span>
                      {active && (
                        <span className="flex items-center gap-1 text-[10px]">
                          {sortAsc ? '↑' : '↓'}
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* More options (Delete / Filter) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowSortMenu(false);
                setRowMenu(null);
                setOpenMenu(openMenu === 'more' ? null : 'more');
              }}
              title="More options"
              aria-label="More options"
              className={`inline-flex items-center justify-center rounded-md border px-2.5 py-2 text-xs font-medium ${ANIM} ${activeFilterCount > 0 || selectedIds.length > 0
                ? 'border-[#003985] bg-[#003985]/5 text-[#003985]'
                : 'border-[#D4D4D4] bg-white text-slate-700 hover:bg-[#F3F3F3]'
                }`}
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {openMenu === 'more' && (
              <div className="crm-pop absolute right-0 top-10 z-40 w-48 origin-top-right overflow-hidden rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] py-1 shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    closeMenus();
                    handleBulkDelete();
                  }}
                  className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium ${selectedIds.length > 0 ? 'text-red-600 hover:bg-red-50' : 'text-slate-400 hover:bg-[#F4F6F9]'
                    }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOpenMenu('filter')}
                  className="flex w-full items-center gap-2.5 border-t border-[#F1F1F1] px-3.5 py-2 text-left text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                >
                  <Filter className="h-3.5 w-3.5" />
                  <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
                </button>
              </div>
            )}

            {openMenu === 'filter' && (
              <div className="crm-pop absolute right-0 top-10 z-40 w-64 origin-top-right rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-3 shadow-xl">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#003985]/70">Filter by Status</p>
                  <button
                    type="button"
                    onClick={() => setOpenMenu(null)}
                    aria-label="Close filters"
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex flex-col gap-1">
                  {(['All', ...EXPO_STATUSES] as const).map((st) => {
                    const isActive = statusFilter === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          setStatusFilter(st);
                          setPage(1);
                        }}
                        className={`rounded-lg px-3 py-1.5 text-left text-xs font-medium transition ${isActive ? 'bg-[#ED691D] text-white' : 'text-[#003985] hover:bg-[#F4F6F9]'
                          }`}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 space-y-3 border-t border-[#F1F1F1] pt-3">
                  <Field label="Expo Type">
                    <select
                      value={typeFilter}
                      onChange={(e) => {
                        setTypeFilter(e.target.value as 'All' | ExpoType);
                        setPage(1);
                      }}
                      className={inputCls}
                    >
                      <option value="All">All Types</option>
                      {EXPO_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="City">
                    <select
                      value={cityFilter}
                      onChange={(e) => {
                        setCityFilter(e.target.value);
                        setPage(1);
                      }}
                      className={inputCls}
                    >
                      <option value="All">All Cities</option>
                      {cities.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <div className="flex justify-end">
                    <button type="button" onClick={resetFilters} className="text-xs font-semibold text-[#ED691D] hover:underline">
                      Clear Filters
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Table / Kanban */}
      <div key={viewMode} style={{ animation: 'viewFade 320ms cubic-bezier(0.4, 0, 0.2, 1)' }}>
        <style>{`
        @keyframes viewFade { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @media (prefers-reduced-motion: reduce) { [style*="viewFade"] { animation: none !important; } }
      `}</style>
        {viewMode === 'list' ? (
          <div className="crm-rise overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 text-center">
                <EmptyBoxIllustration size={84} />
                <p className="mt-2 text-sm font-semibold text-[#003985]">No expos found</p>
                <p className="mt-1 text-xs text-[#5C5C5C]">Try adjusting your search or filters.</p>
                <button type="button" onClick={resetFilters} className={`${btnPrimary} mt-3`}>
                  Clear Filters
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1150px] text-left text-xs">
                  <thead className={thead}>
                    <tr className="divide-x divide-[#D4D4D4]">
                      <th className="w-20 px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={allOnPage}
                          onChange={toggleAll}
                          aria-label="Select all"
                          className="h-3.5 w-3.5 cursor-pointer accent-[#003985]"
                        />
                      </th>
                      {COLUMNS.filter((col) => showCol(col.label)).map((col) => (
                        <th
                          key={col.label}
                          onClick={col.field ? () => handleSort(col.field as SortField) : undefined}
                          className={`px-3 py-2.5 ${col.align === 'right' ? 'text-right' : 'text-left'} ${col.field ? 'cursor-pointer select-none transition-colors hover:bg-slate-200/60' : ''
                            }`}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            {col.label}
                            {renderSortIcon(col.field)}
                          </span>
                        </th>
                      ))}
                      <th className="w-10 px-3 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] bg-white">
                    {pageRows.map((e, i) => {
                      const isSel = selectedIds.includes(e.id);
                      return (
                        <tr
                          key={e.id}
                          style={{ animationDelay: `${i * 40}ms` }}
                          className={`crm-rise transition-colors ${isSel ? 'bg-[#003985]/5' : 'hover:bg-[#F4F6F9]/80'}`}
                        >
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={isSel}
                                onChange={() => toggleOne(e.id)}
                                aria-label={`Select ${e.name}`}
                                className="h-3.5 w-3.5 cursor-pointer accent-[#003985]"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setEditing(e);
                                  setModalOpen(true);
                                }}
                                title="Edit Expo"
                                className={`rounded p-1 text-slate-400 hover:bg-[#E6F1FB] hover:text-[#003985] ${MOTION}`}
                              >
                                <Pencil size={13} />
                              </button>
                            </div>
                          </td>
                          {showCol('Expo Name') && (
                            <td className="px-3 py-2.5">
                              <button
                                type="button"
                                onClick={() => openDetail(e)}
                                className="text-left font-semibold text-[#003985] hover:text-[#ED691D] hover:underline"
                              >
                                {e.name}
                              </button>
                            </td>
                          )}
                          {showCol('Expo Type') && (
                            <td className="px-3 py-2.5">
                              <TypeChip type={e.type} />
                            </td>
                          )}
                          {showCol('Organizer') && <td className="px-3 py-2.5 text-slate-700">{e.organizer}</td>}
                          {showCol('Venue & City') && (
                            <td className="px-3 py-2.5 text-slate-700">
                              <div className="flex items-start gap-1.5">
                                <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-[#005e85]" />
                                <span>
                                  {e.venue}, {e.city}
                                </span>
                              </div>
                            </td>
                          )}
                          {showCol('Dates') && (
                            <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                              {formatDate(e.startDate)} → {formatDate(e.endDate)}
                            </td>
                          )}
                          {showCol('Booth') && (
                            <td className="px-3 py-2.5">
                              <span className="rounded-md bg-[#F3F3F3] px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                {e.boothNumber || '—'}
                              </span>
                            </td>
                          )}
                          {showCol('Assigned Team') && (
                            <td className="px-3 py-2.5">
                              <AvatarStack names={e.assignedTeam} />
                            </td>
                          )}
                          {showCol('Leads') && (
                            <td className="px-3 py-2.5 text-right">
                              <span
                                className={`inline-block min-w-[2rem] rounded-md px-2 py-0.5 text-center font-bold tabular-nums ${e.visitors.length > 0 ? 'bg-[#E6F1FB] text-[#003985]' : 'bg-[#F3F3F3] text-slate-500'
                                  }`}
                              >
                                {e.visitors.length}
                              </span>
                            </td>
                          )}
                          {showCol('Budget') && (
                            <td className="whitespace-nowrap px-3 py-2.5 text-right font-medium text-slate-800">
                              {inr(e.budget)}
                            </td>
                          )}
                          {showCol('Status') && (
                            <td className="px-3 py-2.5">
                              <StatusBadge status={e.status} />
                            </td>
                          )}
                          <td className="px-2 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={(ev) => openRowMenu(ev, e.id)}
                              aria-label={`Actions for ${e.name}`}
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C5C5C] hover:bg-[#F3F3F3] hover:text-[#003985] ${MOTION}`}
                            >
                              <MoreVertical size={15} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D4D4D4] bg-[#F9FAFB] px-4 py-2.5 text-xs text-[#5C5C5C]">
              <span>
                Showing {filtered.length === 0 ? 0 : (safePage - 1) * perPage + 1}–
                {Math.min(safePage * perPage, filtered.length)} of {filtered.length} expos
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={perPage}
                  onChange={(e) => {
                    setPerPage(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Records per page"
                  className="rounded-lg border border-[#D4D4D4] bg-white px-2 py-1 text-xs text-[#003985] outline-none focus:border-[#003985]"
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
                  className={`flex items-center gap-1 rounded-lg border border-[#D4D4D4] bg-white px-2.5 py-1 text-[#003985] disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100 ${MOTION} ${LIFT}`}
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
                  className={`flex items-center gap-1 rounded-lg border border-[#D4D4D4] bg-white px-2.5 py-1 text-[#003985] disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100 ${MOTION} ${LIFT}`}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

        ) : (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {EXPO_STATUSES.map((st) => {
              const stageItems = filtered.filter((x) => x.status === st);
              const topBar =
                st === 'Ongoing'
                  ? 'border-t-emerald-600'
                  : st === 'Cancelled'
                    ? 'border-t-red-500'
                    : st === 'Upcoming'
                      ? 'border-t-[#ED691D]'
                      : st === 'Planned'
                        ? 'border-t-[#FBBB0D]'
                        : 'border-t-[#005e85]';
              return (
                <div
                  key={st}
                  className={`flex min-h-[340px] min-w-[220px] flex-1 flex-col rounded-xl border border-[#DDDBDA] border-t-4 ${topBar} bg-[#F4F6F9] p-3 shadow-xs`}
                >
                  <div className="mb-2.5 flex items-center justify-between px-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#003985]">{st}</span>
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FFFFFF] px-1.5 text-[11px] font-bold text-[#003985] shadow-xs">
                      {stageItems.length}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col gap-2">
                    {stageItems.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#D4D4D4] bg-[#FFFFFF]/50 py-6 text-center text-xs text-slate-400">
                        No expos
                      </div>
                    ) : (
                      stageItems.map((x) => (
                        <div
                          key={x.id}
                          className="rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#005e85]/40 hover:shadow-md"
                        >
                          <button
                            type="button"
                            onClick={() => openDetail(x)}
                            className="text-left text-sm font-semibold text-[#003985] hover:text-[#ED691D] hover:underline"
                          >
                            {x.name}
                          </button>
                          <p className="mt-0.5 text-[11px] text-[#5C5C5C]">{x.venue}, {x.city}</p>
                          <p className="mt-1.5 inline-block rounded-md bg-[#ED691D]/10 px-2 py-0.5 text-xs font-semibold text-[#ED691D]">
                            {inr(x.budget)}
                          </p>
                          <select
                            value={x.status}
                            onChange={(ev) => updateStatus(x.id, ev.target.value as ExpoStatus)}
                            className="mt-2.5 w-full rounded-lg border border-[#DDDBDA] bg-[#F4F6F9] px-2 py-1 text-xs font-medium text-[#003985] outline-none focus:border-[#005e85]"
                          >
                            {EXPO_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Row action menu (fixed so the table never clips it) */}
      {rowMenu && rowMenuExpo && (
        <div
          style={{ top: rowMenu.top, left: rowMenu.left }}
          className="crm-pop fixed z-40 w-44 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 shadow-xl"
        >
          <button type="button" onClick={() => openDetail(rowMenuExpo)} className={menuItem}>
            <Eye className="h-3.5 w-3.5" /> View Expo
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(rowMenuExpo);
              setModalOpen(true);
              closeMenus();
            }}
            className={menuItem}
          >
            <Pencil className="h-3.5 w-3.5" /> Edit Expo
          </button>
          <div className="my-1 border-t border-[#E2E8F0]" />
          <button
            type="button"
            onClick={() => {
              updateStatus(rowMenuExpo.id, 'Ongoing');
              closeMenus();
            }}
            className={`${menuItem} !text-emerald-700`}
          >
            <Play className="h-3.5 w-3.5" /> Start Expo
          </button>
          <button
            type="button"
            onClick={() => {
              updateStatus(rowMenuExpo.id, 'Completed');
              closeMenus();
            }}
            className={menuItem}
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> Mark as Completed
          </button>
          <button
            type="button"
            onClick={() => {
              updateStatus(rowMenuExpo.id, 'Cancelled');
              closeMenus();
            }}
            className={`${menuItem} !text-red-600 hover:!bg-red-50`}
          >
            <XCircle className="h-3.5 w-3.5" /> Cancel Expo
          </button>
        </div>
      )}

      {/* Create / Edit modal */}
      {modalOpen && (
        <ExpoFormModal
          initial={editing}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          onSave={(data) => {
            if (editing) {
              setExpos((prev) => prev.map((e) => (e.id === editing.id ? { ...e, ...data } : e)));
              notify('Expo updated.');
            } else {
              const newExpo: ExpoRecord = {
                ...data,
                id: `exp-${Date.now()}`,
                createdBy: 'Sujal Naik',
                visitors: [],
                expenses: [],
                activities: [{ id: `ea-${Date.now()}`, action: 'Expo Created', by: 'Sujal Naik', date: new Date().toISOString().slice(0, 10) }],
              };
              setExpos((prev) => [newExpo, ...prev]);
              notify('Expo created.');
            }
            setModalOpen(false);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Modals                                                                    */
/* -------------------------------------------------------------------------- */

function ExpoFormModal({
  initial,
  onClose,
  onSave,
}: {
  initial: ExpoRecord | null;
  onClose: () => void;
  onSave: (data: Omit<ExpoRecord, 'id' | 'createdBy' | 'visitors' | 'expenses' | 'activities'>) => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [type, setType] = useState<ExpoType>(initial?.type ?? 'Industrial');
  const [organizer, setOrganizer] = useState(initial?.organizer ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [venue, setVenue] = useState(initial?.venue ?? '');
  const address = initial?.address ?? '';
  const [city, setCity] = useState(initial?.city ?? '');
  const state = initial?.state ?? 'Maharashtra';
  const country = initial?.country ?? 'India';
  const [startDate, setStartDate] = useState(initial?.startDate ?? new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(initial?.endDate ?? new Date().toISOString().slice(0, 10));
  const [boothNumber, setBoothNumber] = useState(initial?.boothNumber ?? '');
  const [hallNumber, setHallNumber] = useState(initial?.hallNumber ?? '');
  const [teamLead, setTeamLead] = useState(initial?.teamLead ?? EMPLOYEES[0]);
  const [budget, setBudget] = useState(String(initial?.budget ?? 150000));
  const [status, setStatus] = useState<ExpoStatus>(initial?.status ?? 'Planned');

  return (
    <ModalShell
      title={initial ? 'Edit Expo' : 'Create Expo'}
      subtitle={initial ? 'Update the expo details below' : 'Plan a new trade show or exhibition'}
      Icon={MapPin}
      submitLabel="Save Expo"
      onClose={onClose}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (!name.trim() || !venue.trim() || !city.trim()) return;
        onSave({
          name: name.trim(),
          type,
          organizer: organizer.trim(),
          description: description.trim(),
          venue: venue.trim(),
          address: address.trim(),
          city: city.trim(),
          state: state.trim(),
          country: country.trim(),
          startDate,
          endDate,
          boothNumber: boothNumber.trim(),
          hallNumber: hallNumber.trim(),
          assignedTeam: [teamLead],
          teamLead,
          budget: Number(budget) || 0,
          status,
          products: initial?.products ?? ['Pixtron CIJ Industrial Printer P400', 'Inspectra'],
        });
      }}
    >
      <Field label="Expo Name" required>
        <input required value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Expo Type" required>
        <select value={type} onChange={(e) => setType(e.target.value as ExpoType)} className={inputCls}>
          {EXPO_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Organizer Name">
        <input value={organizer} onChange={(e) => setOrganizer(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Status">
        <select value={status} onChange={(e) => setStatus(e.target.value as ExpoStatus)} className={inputCls}>
          {EXPO_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Start Date" required>
        <input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
      </Field>
      <Field label="End Date" required>
        <input type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Venue Name" required>
        <input required value={venue} onChange={(e) => setVenue(e.target.value)} className={inputCls} />
      </Field>
      <Field label="City" required>
        <input required value={city} onChange={(e) => setCity(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Booth Number">
        <input value={boothNumber} onChange={(e) => setBoothNumber(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Hall Number">
        <input value={hallNumber} onChange={(e) => setHallNumber(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Team Lead">
        <select value={teamLead} onChange={(e) => setTeamLead(e.target.value)} className={inputCls}>
          {EMPLOYEES.map((emp) => (
            <option key={emp} value={emp}>
              {emp}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Planned Budget (₹)">
        <input type="number" min="0" value={budget} onChange={(e) => setBudget(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Description" className="sm:col-span-2">
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
      </Field>
    </ModalShell>
  );
}

function AddVisitorModal({
  products,
  onClose,
  onAdd,
}: {
  products: string[];
  onClose: () => void;
  onAdd: (v: VisitorLead) => void;
}) {
  const [visitorName, setVisitorName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [designation, setDesignation] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [industry, setIndustry] = useState('Manufacturing');
  const [interestedProduct, setInterestedProduct] = useState(products[0] ?? 'Inspectra');
  const [assignedEmployee, setAssignedEmployee] = useState(EMPLOYEES[0]);
  const [followUpDate, setFollowUpDate] = useState(new Date().toISOString().slice(0, 10));

  return (
    <ModalShell
      title="Add Visitor / Lead"
      subtitle="Capture a booth visitor and assign a follow-up"
      Icon={UserPlus}
      submitLabel="Save Visitor"
      maxW="max-w-lg"
      onClose={onClose}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (!visitorName.trim() || !companyName.trim() || !mobile.trim()) return;
        onAdd({
          id: `v-${Date.now()}`,
          visitorName: visitorName.trim(),
          companyName: companyName.trim(),
          designation: designation.trim(),
          email: email.trim(),
          mobile: mobile.trim(),
          industry,
          interestedProduct,
          assignedEmployee,
          status: 'New',
          followUpDate,
        });
      }}
    >
      <Field label="Visitor Name" required>
        <input required value={visitorName} onChange={(e) => setVisitorName(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Company Name" required>
        <input required value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Designation">
        <input value={designation} onChange={(e) => setDesignation(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Mobile Number" required>
        <input required value={mobile} onChange={(e) => setMobile(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Email">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Industry">
        <input value={industry} onChange={(e) => setIndustry(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Interested Product">
        <select value={interestedProduct} onChange={(e) => setInterestedProduct(e.target.value)} className={inputCls}>
          {products.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Assigned Employee" required>
        <select value={assignedEmployee} onChange={(e) => setAssignedEmployee(e.target.value)} className={inputCls}>
          {EMPLOYEES.map((emp) => (
            <option key={emp} value={emp}>
              {emp}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Follow-up Date" className="sm:col-span-2">
        <input type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} className={inputCls} />
      </Field>
    </ModalShell>
  );
}

function AddExpenseModal({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: (ex: ExpoExpense) => void;
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('10000');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [vendor, setVendor] = useState('');
  const [paidBy, setPaidBy] = useState(EMPLOYEES[0]);

  return (
    <ModalShell
      title="Add Expo Expense"
      subtitle="Record spend against this expo's budget"
      Icon={Receipt}
      submitLabel="Save Expense"
      maxW="max-w-md"
      onClose={onClose}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (!title.trim()) return;
        onAdd({
          id: `ex-${Date.now()}`,
          title: title.trim(),
          category,
          date,
          vendor: vendor.trim(),
          paidBy,
          amount: Number(amount) || 0,
        });
      }}
    >
      <Field label="Expense Title" required className="sm:col-span-2">
        <input required value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Expense Category" required className="sm:col-span-2">
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Amount (₹)" required>
        <input type="number" min="0" required value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Expense Date" required>
        <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Vendor / Supplier">
        <input value={vendor} onChange={(e) => setVendor(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Paid By">
        <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)} className={inputCls}>
          {EMPLOYEES.map((emp) => (
            <option key={emp} value={emp}>
              {emp}
            </option>
          ))}
        </select>
      </Field>
    </ModalShell>
  );
}