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
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Filter,
  History,
  Mail,
  Megaphone,
  MessageCircle,
  MessageSquare,
  MoreVertical,
  Pause,
  Pencil,
  Phone,
  Play,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Target,
  Trash2,
  TrendingUp,
  User,
  Users,
  Wallet,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';

/* -------------------------------------------------------------------------- */
/*  Types & data                                                              */
/* -------------------------------------------------------------------------- */

type CampaignType =
  | 'Email Campaign'
  | 'Telecalling Campaign'
  | 'SMS Campaign'
  | 'WhatsApp Campaign'
  | 'Social Media Campaign';

type CampaignStatus = 'Draft' | 'Scheduled' | 'Active' | 'Paused' | 'Completed' | 'Cancelled';
type DetailTab = 'Overview' | 'Target Audience' | 'Performance' | 'Activities' | 'Generated Leads';

type SortField =
  | 'name'
  | 'type'
  | 'startDate'
  | 'endDate'
  | 'targetAudience'
  | 'budget'
  | 'leadsGenerated'
  | 'status'
  | 'createdBy'
  | 'dateCreated';

interface CampaignRecord {
  id: string;
  name: string;
  type: CampaignType;
  objective: string;
  description: string;
  startDate: string;
  endDate: string;
  assignedEmployees: string[];
  owner: string;
  targetAudience: string;
  recipientCount: number;
  budget: number;
  leadsGenerated: number;
  status: CampaignStatus;
  createdBy: string;
  dateCreated: string;
  // Type-specific fields
  subject?: string;
  messageContent?: string;
  platform?: string;
}

const CAMPAIGN_TYPES: CampaignType[] = [
  'Email Campaign',
  'Telecalling Campaign',
  'SMS Campaign',
  'WhatsApp Campaign',
  'Social Media Campaign',
];

const CAMPAIGN_STATUSES: CampaignStatus[] = ['Draft', 'Scheduled', 'Active', 'Paused', 'Completed', 'Cancelled'];
const EMPLOYEES = ['Sujal Naik', 'Aarav Sharma', 'Priya Patel', 'Rohan Verma'];
const DETAIL_TABS: DetailTab[] = ['Overview', 'Target Audience', 'Performance', 'Activities', 'Generated Leads'];

const STATUS_BADGE: Record<CampaignStatus, string> = {
  Draft: 'bg-slate-200 text-slate-700',
  Scheduled: 'bg-sky-100 text-sky-700',
  Active: 'bg-emerald-100 text-emerald-700',
  Paused: 'bg-amber-100 text-amber-800',
  Completed: 'bg-[#E6F1FB] text-[#003985]',
  Cancelled: 'bg-red-100 text-red-700',
};

const TYPE_META: Record<CampaignType, { Icon: LucideIcon; bg: string; fg: string }> = {
  'Email Campaign': { Icon: Mail, bg: '#E6F1FB', fg: '#0C447C' },
  'Telecalling Campaign': { Icon: Phone, bg: '#E1F5EE', fg: '#085041' },
  'SMS Campaign': { Icon: MessageSquare, bg: '#FDEBDD', fg: '#9A3F10' },
  'WhatsApp Campaign': { Icon: MessageCircle, bg: '#E1F5EE', fg: '#085041' },
  'Social Media Campaign': { Icon: Share2, bg: '#E8EDF7', fg: '#003985' },
};

const COLUMNS: { label: string; field: SortField | null; align?: 'right' }[] = [
  { label: 'Campaign Name', field: 'name' },
  { label: 'Campaign Type', field: 'type' },
  { label: 'Start Date', field: 'startDate' },
  { label: 'End Date', field: 'endDate' },
  { label: 'Assigned Employees', field: null },
  { label: 'Target Audience', field: 'targetAudience' },
  { label: 'Budget', field: 'budget', align: 'right' },
  { label: 'Leads Generated', field: 'leadsGenerated', align: 'right' },
  { label: 'Campaign Status', field: 'status' },
  { label: 'Created By', field: 'createdBy' },
  { label: 'Date Created', field: 'dateCreated' },
];

const INITIAL_CAMPAIGNS: CampaignRecord[] = [
  {
    id: 'cmp-1',
    name: 'Pharma Vision Q4 Outreach',
    type: 'Email Campaign',
    objective: 'Promote Inspectra v4.2 & CIJ Printers',
    description: 'Targeted email campaign to pharmaceutical packaging heads.',
    startDate: '2026-12-01',
    endDate: '2026-12-31',
    assignedEmployees: ['Sujal Naik', 'Aarav Sharma'],
    owner: 'Sujal Naik',
    targetAudience: 'Existing Customers & Leads',
    recipientCount: 420,
    budget: 85000,
    leadsGenerated: 24,
    status: 'Active',
    createdBy: 'Sujal Naik',
    dateCreated: '2026-11-28',
    subject: 'Upgrade Your Packaging Line with Pixtron Inspectra',
    messageContent: 'Discover high-speed OCR/OCV inspection for zero-defect packaging.',
  },
  {
    id: 'cmp-2',
    name: 'Industrial Printer Telecalling Drive',
    type: 'Telecalling Campaign',
    objective: 'Book live product demos',
    description: 'Outbound calling to manufacturing leads in Pune & Mumbai.',
    startDate: '2026-12-05',
    endDate: '2026-12-20',
    assignedEmployees: ['Priya Patel', 'Rohan Verma'],
    owner: 'Priya Patel',
    targetAudience: 'CRM Leads',
    recipientCount: 150,
    budget: 35000,
    leadsGenerated: 18,
    status: 'Active',
    createdBy: 'Priya Patel',
    dateCreated: '2026-12-02',
  },
  {
    id: 'cmp-3',
    name: 'Year-End AMC Renewal WhatsApp',
    type: 'WhatsApp Campaign',
    objective: 'AMC & Spare Parts renewal',
    description: 'WhatsApp broadcast with product brochure PDF.',
    startDate: '2026-12-18',
    endDate: '2026-12-30',
    assignedEmployees: ['Aarav Sharma'],
    owner: 'Aarav Sharma',
    targetAudience: 'Existing Customers',
    recipientCount: 280,
    budget: 15000,
    leadsGenerated: 0,
    status: 'Scheduled',
    createdBy: 'Aarav Sharma',
    dateCreated: '2026-12-10',
    messageContent: 'Renew your Pixtron Annual Maintenance Contract before 31 Dec!',
  },
  {
    id: 'cmp-4',
    name: 'LinkedIn Codex Barcode Launch',
    type: 'Social Media Campaign',
    objective: 'Brand awareness & inbound leads',
    description: 'LinkedIn sponsored posts showcasing Codex ISO barcode verification.',
    startDate: '2026-11-01',
    endDate: '2026-11-30',
    assignedEmployees: ['Sujal Naik'],
    owner: 'Sujal Naik',
    targetAudience: 'Quality & Automation Managers',
    recipientCount: 12000,
    budget: 120000,
    leadsGenerated: 31,
    status: 'Completed',
    createdBy: 'Sujal Naik',
    dateCreated: '2026-10-25',
    platform: 'LinkedIn',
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

function StatusBadge({ status }: { status: CampaignStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full bg-current ${status === 'Active' ? 'animate-pulse' : ''}`} />
      {status}
    </span>
  );
}

function TypeChip({ type }: { type: CampaignType }) {
  const { Icon, bg, fg } = TYPE_META[type];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-semibold"
      style={{ background: bg, color: fg }}
    >
      <Icon className="h-3 w-3" />
      {type.replace(' Campaign', '')}
    </span>
  );
}

function AvatarStack({ names }: { names: string[] }) {
  return (
    <div className="flex items-center">
      <div className="flex -space-x-2">
        {names.slice(0, 3).map((n) => (
          <span
            key={n}
            title={n}
            className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#003985] text-[9px] font-bold text-white"
          >
            {initials(n)}
          </span>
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
    <div className={wide ? 'col-span-2' : ''}>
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
  delay,
}: {
  label: string;
  value: string | number;
  pct: number;
  color: string;
  delay: number;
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
    <div className="flex flex-wrap items-center gap-6 border-b border-[#D4D4D4] px-1">
      {tabs.map((t) => {
        const active = value === t;
        return (
          <button
            key={t}
            type="button"
            onClick={() => onChange(t)}
            className={`relative pb-2.5 text-xs font-semibold sm:text-sm ${MOTION} ${active ? 'text-[#003985]' : 'text-slate-500 hover:text-[#003985]'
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

function ModalShell({
  title,
  subtitle,
  Icon,
  submitLabel,
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  subtitle: string;
  Icon: LucideIcon;
  submitLabel: string;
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
        className="crm-pop flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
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

export default function Campaign() {
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>(INITIAL_CAMPAIGNS);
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
  const [typeFilter, setTypeFilter] = useState<'All' | CampaignType>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | CampaignStatus>('All');
  const [empFilter, setEmpFilter] = useState('All');
  const [sortField, setSortField] = useState<SortField>('dateCreated');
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
  const [editing, setEditing] = useState<CampaignRecord | null>(null);
  const [detailCampaign, setDetailCampaign] = useState<CampaignRecord | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('Overview');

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

  const kpi = useMemo(() => {
    const total = campaigns.length;
    const active = campaigns.filter((c) => c.status === 'Active').length;
    const scheduled = campaigns.filter((c) => c.status === 'Scheduled').length;
    const completed = campaigns.filter((c) => c.status === 'Completed').length;
    const leads = campaigns.reduce((s, c) => s + c.leadsGenerated, 0);
    return { total, active, scheduled, completed, leads };
  }, [campaigns]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return campaigns
      .filter((c) => {
        if (typeFilter !== 'All' && c.type !== typeFilter) return false;
        if (statusFilter !== 'All' && c.status !== statusFilter) return false;
        if (empFilter !== 'All' && !c.assignedEmployees.includes(empFilter)) return false;
        if (q && !c.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const av = a[sortField];
        const bv = b[sortField];
        const r =
          typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv));
        return sortAsc ? r : -r;
      });
  }, [campaigns, search, typeFilter, statusFilter, empFilter, sortField, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * perPage, safePage * perPage);
  const pageIds = pageRows.map((r) => r.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
  const activeFilterCount = [typeFilter, statusFilter, empFilter].filter((v) => v !== 'All').length;
  const sortLabel = COLUMNS.find((c) => c.field === sortField)?.label ?? 'Date Created';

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
    setCampaigns((prev) => prev.filter((c) => !selectedIds.includes(c.id)));
    notify(`${selectedIds.length} campaign(s) deleted.`);
    setSelectedIds([]);
  };

  const resetFilters = () => {
    setSearch('');
    setTypeFilter('All');
    setStatusFilter('All');
    setEmpFilter('All');
    setPage(1);
  };

  const handleRefresh = () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setTimeout(() => {
      resetFilters();
      closeMenus();
      notify('Campaigns list refreshed.');
      setIsRefreshing(false);
    }, 700);
  };

  const updateStatus = (id: string, status: CampaignStatus, message?: string) => {
    setCampaigns((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c)));
    notify(message ?? `Campaign marked as ${status}.`);
  };

  const openRowMenu = (e: ReactMouseEvent<HTMLButtonElement>, id: string) => {
    if (rowMenu?.id === id) {
      setRowMenu(null);
      return;
    }
    setOpenMenu(null);
    const r = e.currentTarget.getBoundingClientRect();
    const menuH = 260;
    const top = r.bottom + 6 + menuH > window.innerHeight ? Math.max(8, r.top - menuH - 6) : r.bottom + 6;
    setRowMenu({ id, top, left: Math.max(8, r.right - 192) });
  };

  const openDetail = (c: CampaignRecord) => {
    setDetailCampaign(c);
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
  if (detailCampaign) {
    const current = campaigns.find((c) => c.id === detailCampaign.id) ?? detailCampaign;
    const costPerLead = current.leadsGenerated > 0 ? Math.round(current.budget / current.leadsGenerated) : 0;
    const delivered = Math.round(current.recipientCount * 0.94);
    const opened = Math.round(current.recipientCount * 0.58);
    const responses = Math.round(current.recipientCount * 0.14);
    const leadPct = current.recipientCount > 0 ? (current.leadsGenerated / current.recipientCount) * 100 : 0;

    const detailKpis: KpiDef[] = [
      { label: 'Target Recipients', value: current.recipientCount.toLocaleString('en-IN'), bg: '#E6F1FB', fg: '#0C447C', Icon: Users },
      { label: 'Leads Generated', value: current.leadsGenerated, bg: '#E1F5EE', fg: '#085041', Icon: Target },
      { label: 'Campaign Budget', value: inr(current.budget), bg: '#FDEBDD', fg: '#9A3F10', Icon: Wallet },
      { label: 'Cost per Lead', value: inr(costPerLead), bg: '#E0F0F5', fg: '#005e85', Icon: TrendingUp },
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
          <Megaphone
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-8 right-6 h-40 w-40 -rotate-12 opacity-10"
          />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => setDetailCampaign(null)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/15 px-3 text-xs font-semibold text-white hover:bg-white/25 ${MOTION}`}
              >
                <ArrowLeft size={14} /> Back
              </button>
              <div>
                <h1 className="text-xl font-bold leading-tight">{current.name}</h1>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-white/85">
                  <TypeChip type={current.type} />
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {formatDate(current.startDate)} → {formatDate(current.endDate)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5" />
                    Owner: {current.owner}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <StatusBadge status={current.status} />
              <button
                type="button"
                onClick={() => updateStatus(current.id, 'Active', `Simulated execution started for ${current.name}.`)}
                className={btnPrimary}
              >
                <Play className="h-3.5 w-3.5" /> Simulate Execution
              </button>
            </div>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {detailKpis.map((d, i) => (
            <KpiCard key={d.label} def={d} index={i} />
          ))}
        </div>

        <TabBar tabs={DETAIL_TABS} value={detailTab} onChange={setDetailTab} />

        {detailTab === 'Overview' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SectionCard title="Campaign Details" Icon={Megaphone}>
              <div className="grid grid-cols-2 gap-x-4 gap-y-3.5">
                <InfoRow label="Type">{current.type}</InfoRow>
                <InfoRow label="Budget">{inr(current.budget)}</InfoRow>
                <InfoRow label="Objective" wide>
                  {current.objective}
                </InfoRow>
                <InfoRow label="Assigned" wide>
                  <AvatarStack names={current.assignedEmployees} />
                </InfoRow>
                <InfoRow label="Description" wide>
                  <span className="font-medium text-slate-600">{current.description}</span>
                </InfoRow>
              </div>
            </SectionCard>

            <SectionCard title="Campaign Content" Icon={Mail}>
              {current.subject || current.messageContent || current.platform ? (
                <div className="space-y-3.5">
                  {current.platform && <InfoRow label="Platform">{current.platform}</InfoRow>}
                  {current.subject && <InfoRow label="Email Subject">{current.subject}</InfoRow>}
                  {current.messageContent && (
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Message</div>
                      <p className="mt-1 rounded-lg border-l-4 border-[#ED691D] bg-[#F4F6F9] p-3 text-xs font-medium text-slate-700">
                        {current.messageContent}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-slate-500">No message content added for this campaign.</p>
              )}
            </SectionCard>
          </div>
        )}

        {detailTab === 'Target Audience' && (
          <SectionCard title="Target Audience" Icon={Users}>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <InfoRow label="Segment">{current.targetAudience}</InfoRow>
              <InfoRow label="Total Recipients">{current.recipientCount.toLocaleString('en-IN')}</InfoRow>
              <InfoRow label="Owner">{current.owner}</InfoRow>
            </div>
          </SectionCard>
        )}

        {detailTab === 'Performance' && (
          <SectionCard title="Performance Metrics (Simulated Sample Data)" Icon={BarChart3}>
            <div className="space-y-4">
              <ProgressRow label="Delivered" value={delivered} pct={94} color="#003985" delay={0} />
              <ProgressRow label="Opened / Read" value={opened} pct={58} color="#005e85" delay={120} />
              <ProgressRow label="Responses" value={responses} pct={14} color="#10B981" delay={240} />
              <ProgressRow label="Leads Generated" value={current.leadsGenerated} pct={leadPct} color="#ED691D" delay={360} />
            </div>
          </SectionCard>
        )}

        {detailTab === 'Activities' && (
          <SectionCard title="Campaign Activities" Icon={History}>
            <div className="relative space-y-4 pl-5 before:absolute before:bottom-1 before:left-[5px] before:top-1 before:w-px before:bg-[#D4D4D4]">
              <div className="relative">
                <span className="absolute -left-5 top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#ED691D] ring-2 ring-[#ED691D]/30" />
                <p className="font-semibold text-slate-800">Campaign created</p>
                <p className="text-slate-500">
                  by {current.createdBy} on {formatDate(current.dateCreated)}
                </p>
              </div>
            </div>
          </SectionCard>
        )}

        {detailTab === 'Generated Leads' && (
          <div className="crm-rise overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
            <table className="w-full min-w-[640px] text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2.5 text-left">Lead Name</th>
                  <th className="px-3 py-2.5 text-left">Company</th>
                  <th className="px-3 py-2.5 text-left">Lead Source</th>
                  <th className="px-3 py-2.5 text-left">Assigned Employee</th>
                  <th className="px-3 py-2.5 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                <tr className="transition-colors hover:bg-[#F4F6F9]/80">
                  <td className="px-3 py-2.5 font-semibold text-[#003985]">Vanguard Pharma Packaging Inquiry</td>
                  <td className="px-3 py-2.5 text-slate-700">Vanguard Pharma Exports</td>
                  <td className="px-3 py-2.5 text-slate-700">Campaign ({current.name})</td>
                  <td className="px-3 py-2.5 text-slate-700">{current.owner}</td>
                  <td className="px-3 py-2.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      Qualified
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  /* -------------------------------- List page ------------------------------- */

  const summaryCards: KpiDef[] = [
    {
      label: 'Total Campaigns',
      value: kpi.total,
      bg: '#E6F1FB',
      fg: '#0C447C',
      Icon: Megaphone,
      active: false,
      onClick: () => {
        setStatusFilter('All');
        setPage(1);
      },
    },
    {
      label: 'Active Campaigns',
      value: kpi.active,
      bg: '#E1F5EE',
      fg: '#085041',
      Icon: Play,
      active: statusFilter === 'Active',
      onClick: () => {
        setStatusFilter(statusFilter === 'Active' ? 'All' : 'Active');
        setPage(1);
      },
    },
    {
      label: 'Scheduled Campaigns',
      value: kpi.scheduled,
      bg: '#FDEBDD',
      fg: '#9A3F10',
      Icon: CalendarClock,
      active: statusFilter === 'Scheduled',
      onClick: () => {
        setStatusFilter(statusFilter === 'Scheduled' ? 'All' : 'Scheduled');
        setPage(1);
      },
    },
    {
      label: 'Completed Campaigns',
      value: kpi.completed,
      bg: '#F3F4F6',
      fg: '#374151',
      Icon: CheckCircle2,
      active: statusFilter === 'Completed',
      onClick: () => {
        setStatusFilter(statusFilter === 'Completed' ? 'All' : 'Completed');
        setPage(1);
      },
    },
    { label: 'Total Leads Generated', value: kpi.leads, bg: '#E0F0F5', fg: '#005e85', Icon: Target },
  ];

  const rowMenuCampaign = rowMenu ? campaigns.find((c) => c.id === rowMenu.id) : undefined;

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
            <Megaphone className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Campaigns</h1>
            <p className="text-xs text-[#5C5C5C]">
              Plan, execute, and track Email, Telecalling, SMS, WhatsApp &amp; Social Media campaigns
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
          <Plus size={14} /> Create Campaign
        </button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {summaryCards.map((d, i) => (
          <KpiCard key={d.label} def={d} index={i} />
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
            placeholder="Search by Campaign Name..."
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
                  {(['All', ...CAMPAIGN_STATUSES] as const).map((st) => {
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
                  <Field label="Campaign Type">
                    <select
                      value={typeFilter}
                      onChange={(e) => {
                        setTypeFilter(e.target.value as 'All' | CampaignType);
                        setPage(1);
                      }}
                      className={inputCls}
                    >
                      <option value="All">All Types</option>
                      {CAMPAIGN_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Assigned Employee">
                    <select
                      value={empFilter}
                      onChange={(e) => {
                        setEmpFilter(e.target.value);
                        setPage(1);
                      }}
                      className={inputCls}
                    >
                      <option value="All">All Employees</option>
                      {EMPLOYEES.map((emp) => (
                        <option key={emp} value={emp}>
                          {emp}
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
                <p className="mt-2 text-sm font-semibold text-[#003985]">No campaigns found</p>
                <p className="mt-1 text-xs text-[#5C5C5C]">Try adjusting your search or filters.</p>
                <button type="button" onClick={resetFilters} className={`${btnPrimary} mt-3`}>
                  Clear Filters
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1200px] text-left text-xs">
                  <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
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
                    {pageRows.map((c, i) => {
                      const isSel = selectedIds.includes(c.id);
                      return (
                        <tr
                          key={c.id}
                          style={{ animationDelay: `${i * 40}ms` }}
                          className={`crm-rise transition-colors ${isSel ? 'bg-[#003985]/5' : 'hover:bg-[#F4F6F9]/80'}`}
                        >
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={isSel}
                                onChange={() => toggleOne(c.id)}
                                aria-label={`Select ${c.name}`}
                                className="h-3.5 w-3.5 cursor-pointer accent-[#003985]"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setEditing(c);
                                  setModalOpen(true);
                                }}
                                title="Edit Campaign"
                                className={`rounded p-1 text-slate-400 hover:bg-[#E6F1FB] hover:text-[#003985] ${MOTION}`}
                              >
                                <Pencil size={13} />
                              </button>
                            </div>
                          </td>
                          {showCol('Campaign Name') && (
                            <td className="px-3 py-2.5">
                              <button
                                type="button"
                                onClick={() => openDetail(c)}
                                className="text-left font-semibold text-[#003985] hover:text-[#ED691D] hover:underline"
                              >
                                {c.name}
                              </button>
                            </td>
                          )}
                          {showCol('Campaign Type') && (
                            <td className="px-3 py-2.5">
                              <TypeChip type={c.type} />
                            </td>
                          )}
                          {showCol('Start Date') && <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">{formatDate(c.startDate)}</td>}
                          {showCol('End Date') && <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">{formatDate(c.endDate)}</td>}
                          {showCol('Assigned Employees') && (
                            <td className="px-3 py-2.5">
                              <AvatarStack names={c.assignedEmployees} />
                            </td>
                          )}
                          {showCol('Target Audience') && <td className="px-3 py-2.5 text-slate-700">{c.targetAudience}</td>}
                          {showCol('Budget') && (
                            <td className="whitespace-nowrap px-3 py-2.5 text-right font-medium text-slate-800">
                              {inr(c.budget)}
                            </td>
                          )}
                          {showCol('Leads Generated') && (
                            <td className="px-3 py-2.5 text-right">
                              <span
                                className={`inline-block min-w-[2rem] rounded-md px-2 py-0.5 text-center font-bold tabular-nums ${c.leadsGenerated > 0 ? 'bg-[#E6F1FB] text-[#003985]' : 'bg-[#F3F3F3] text-slate-500'
                                  }`}
                              >
                                {c.leadsGenerated}
                              </span>
                            </td>
                          )}
                          {showCol('Campaign Status') && (
                            <td className="px-3 py-2.5">
                              <StatusBadge status={c.status} />
                            </td>
                          )}
                          {showCol('Created By') && <td className="px-3 py-2.5 text-slate-700">{c.createdBy}</td>}
                          {showCol('Date Created') && <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">{formatDate(c.dateCreated)}</td>}
                          <td className="px-2 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={(e) => openRowMenu(e, c.id)}
                              aria-label={`Actions for ${c.name}`}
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
                {Math.min(safePage * perPage, filtered.length)} of {filtered.length} campaigns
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
            {CAMPAIGN_STATUSES.map((st) => {
              const stageItems = filtered.filter((c) => c.status === st);
              const topBar =
                st === 'Active'
                  ? 'border-t-emerald-600'
                  : st === 'Cancelled'
                    ? 'border-t-red-500'
                    : st === 'Paused'
                      ? 'border-t-[#ED691D]'
                      : st === 'Scheduled'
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
                        No campaigns
                      </div>
                    ) : (
                      stageItems.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#005e85]/40 hover:shadow-md"
                        >
                          <button
                            type="button"
                            onClick={() => openDetail(c)}
                            className="text-left text-sm font-semibold text-[#003985] hover:text-[#ED691D] hover:underline"
                          >
                            {c.name}
                          </button>
                          <p className="mt-0.5 text-[11px] text-[#5C5C5C]">{c.type} · {c.targetAudience}</p>
                          <p className="mt-1.5 inline-block rounded-md bg-[#ED691D]/10 px-2 py-0.5 text-xs font-semibold text-[#ED691D]">
                            {inr(c.budget)}
                          </p>
                          <select
                            value={c.status}
                            onChange={(ev) => updateStatus(c.id, ev.target.value as CampaignStatus)}
                            className="mt-2.5 w-full rounded-lg border border-[#DDDBDA] bg-[#F4F6F9] px-2 py-1 text-xs font-medium text-[#003985] outline-none focus:border-[#005e85]"
                          >
                            {CAMPAIGN_STATUSES.map((s) => (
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
      {rowMenu && rowMenuCampaign && (
        <div
          style={{ top: rowMenu.top, left: rowMenu.left }}
          className="crm-pop fixed z-40 w-48 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 shadow-xl"
        >
          <button type="button" onClick={() => openDetail(rowMenuCampaign)} className={menuItem}>
            <Eye className="h-3.5 w-3.5" /> View Campaign
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(rowMenuCampaign);
              setModalOpen(true);
              closeMenus();
            }}
            className={menuItem}
          >
            <Pencil className="h-3.5 w-3.5" /> Edit Campaign
          </button>
          <button
            type="button"
            onClick={() => {
              const dup: CampaignRecord = {
                ...rowMenuCampaign,
                id: `cmp-${Date.now()}`,
                name: `${rowMenuCampaign.name} (Copy)`,
                status: 'Draft',
                dateCreated: new Date().toISOString().slice(0, 10),
              };
              setCampaigns((prev) => [dup, ...prev]);
              notify('Campaign duplicated.');
              closeMenus();
            }}
            className={menuItem}
          >
            <Copy className="h-3.5 w-3.5" /> Duplicate Campaign
          </button>
          <div className="my-1 border-t border-[#E2E8F0]" />
          {rowMenuCampaign.status === 'Active' && (
            <button
              type="button"
              onClick={() => {
                updateStatus(rowMenuCampaign.id, 'Paused');
                closeMenus();
              }}
              className={`${menuItem} !text-amber-700`}
            >
              <Pause className="h-3.5 w-3.5" /> Pause Campaign
            </button>
          )}
          {rowMenuCampaign.status === 'Paused' && (
            <button
              type="button"
              onClick={() => {
                updateStatus(rowMenuCampaign.id, 'Active');
                closeMenus();
              }}
              className={`${menuItem} !text-emerald-700`}
            >
              <Play className="h-3.5 w-3.5" /> Resume Campaign
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              updateStatus(rowMenuCampaign.id, 'Completed');
              closeMenus();
            }}
            className={menuItem}
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> Mark as Completed
          </button>
          <button
            type="button"
            onClick={() => {
              updateStatus(rowMenuCampaign.id, 'Cancelled');
              closeMenus();
            }}
            className={`${menuItem} !text-red-600 hover:!bg-red-50`}
          >
            <XCircle className="h-3.5 w-3.5" /> Cancel Campaign
          </button>
        </div>
      )}

      {/* Create / Edit modal */}
      {modalOpen && (
        <CampaignFormModal
          initial={editing}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          onSave={(data) => {
            if (editing) {
              setCampaigns((prev) => prev.map((c) => (c.id === editing.id ? { ...c, ...data } : c)));
              notify('Campaign updated.');
            } else {
              const newCmp: CampaignRecord = {
                ...data,
                id: `cmp-${Date.now()}`,
                leadsGenerated: 0,
                createdBy: 'Sujal Naik',
                dateCreated: new Date().toISOString().slice(0, 10),
              };
              setCampaigns((prev) => [newCmp, ...prev]);
              notify('Campaign created.');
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
/*  Create / Edit modal                                                       */
/* -------------------------------------------------------------------------- */

function CampaignFormModal({
  initial,
  onClose,
  onSave,
}: {
  initial: CampaignRecord | null;
  onClose: () => void;
  onSave: (data: Omit<CampaignRecord, 'id' | 'leadsGenerated' | 'createdBy' | 'dateCreated'>) => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [type, setType] = useState<CampaignType>(initial?.type ?? 'Email Campaign');
  const [objective, setObjective] = useState(initial?.objective ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [startDate, setStartDate] = useState(initial?.startDate ?? new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(initial?.endDate ?? new Date().toISOString().slice(0, 10));
  const [budget, setBudget] = useState(String(initial?.budget ?? 50000));
  const [owner, setOwner] = useState(initial?.owner ?? EMPLOYEES[0]);
  const [targetAudience, setTargetAudience] = useState(initial?.targetAudience ?? 'Existing Customers & Leads');
  const [status, setStatus] = useState<CampaignStatus>(initial?.status ?? 'Draft');
  const [subject, setSubject] = useState(initial?.subject ?? '');
  const [messageContent, setMessageContent] = useState(initial?.messageContent ?? '');
  const [platform, setPlatform] = useState(initial?.platform ?? 'LinkedIn');

  return (
    <ModalShell
      title={initial ? 'Edit Campaign' : 'Create Campaign'}
      subtitle={initial ? 'Update the campaign details below' : 'Set up a new outreach campaign'}
      Icon={Megaphone}
      submitLabel="Save Campaign"
      onClose={onClose}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (!name.trim() || !objective.trim()) return;
        onSave({
          name: name.trim(),
          type,
          objective: objective.trim(),
          description: description.trim(),
          startDate,
          endDate,
          assignedEmployees: [owner],
          owner,
          targetAudience,
          recipientCount: 200,
          budget: Number(budget) || 0,
          status,
          subject,
          messageContent,
          platform,
        });
      }}
    >
      <Field label="Campaign Name" required>
        <input required value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Campaign Type" required>
        <select value={type} onChange={(e) => setType(e.target.value as CampaignType)} className={inputCls}>
          {CAMPAIGN_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Campaign Objective" required className="sm:col-span-2">
        <input required value={objective} onChange={(e) => setObjective(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Start Date" required>
        <input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
      </Field>
      <Field label="End Date" required>
        <input type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Campaign Budget (₹)">
        <input type="number" min="0" value={budget} onChange={(e) => setBudget(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Campaign Owner">
        <select value={owner} onChange={(e) => setOwner(e.target.value)} className={inputCls}>
          {EMPLOYEES.map((emp) => (
            <option key={emp} value={emp}>
              {emp}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Target Audience">
        <select value={targetAudience} onChange={(e) => setTargetAudience(e.target.value)} className={inputCls}>
          <option>Existing Customers</option>
          <option>CRM Leads</option>
          <option>Contacts</option>
          <option>Existing Customers &amp; Leads</option>
          <option>Custom Recipient List</option>
        </select>
      </Field>
      <Field label="Status">
        <select value={status} onChange={(e) => setStatus(e.target.value as CampaignStatus)} className={inputCls}>
          {CAMPAIGN_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </Field>

      {type === 'Email Campaign' && (
        <Field label="Email Subject" required className="sm:col-span-2">
          <input value={subject} onChange={(e) => setSubject(e.target.value)} className={inputCls} />
        </Field>
      )}

      {type === 'Social Media Campaign' && (
        <Field label="Social Media Platform" className="sm:col-span-2">
          <select value={platform} onChange={(e) => setPlatform(e.target.value)} className={inputCls}>
            <option>LinkedIn</option>
            <option>Facebook</option>
            <option>Instagram</option>
            <option>Other</option>
          </select>
        </Field>
      )}

      {(type === 'Email Campaign' ||
        type === 'SMS Campaign' ||
        type === 'WhatsApp Campaign' ||
        type === 'Social Media Campaign') && (
          <Field label="Message / Content" className="sm:col-span-2">
            <textarea rows={3} value={messageContent} onChange={(e) => setMessageContent(e.target.value)} className={inputCls} />
          </Field>
        )}

      <Field label="Description" className="sm:col-span-2">
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
      </Field>
    </ModalShell>
  );
}