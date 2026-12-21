import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import { crmFetch, type CrmResponse } from '../../../api/crmClient';
import { createCrmRecord, deleteCrmRecord, listAllCrmRecords, listCrmRecords, updateCrmRecord } from '../../../api/crmRecords';
import { isValidAmount, isValidMobile, sanitizeAmount, sanitizeCompanyName, sanitizeMobile, sanitizePersonName } from '../fieldValidation';
import {
  Search,
  Plus,
  Upload,
  Download,
  X,
  UserCheck,
  CalendarPlus,
  Repeat,
  Pencil,
  Columns3,
  LayoutGrid,
  List,
  ArrowUpDown,
  Filter,
  RefreshCw,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  CheckCircle2,
  Info,
  MoreVertical,
  Trash2,
  ArrowLeft,
  Camera,
  Building2,
  Briefcase,
  Clock,
  Globe,
  IndianRupee,
  Mail,
  MapPin,
  MessageCircle,
  MessagesSquare,
  NotebookPen,
  Phone,
  PencilLine,
  type LucideIcon,
} from 'lucide-react';

type LeadStatus =
  | 'New'
  | 'Contacted'
  | 'Qualified'
  | 'Unqualified'
  | 'Nurture'
  | 'Converted';

type LeadSource =
  | 'Website'
  | 'Trade Show'
  | 'Referral'
  | 'Cold Call'
  | 'LinkedIn'
  | 'Email Campaign'
  | 'Partner';

type SortOption =
  | 'Newest First'
  | 'Oldest First'
  | 'Customer Name'
  | 'Estimated Value';

type DetailTab =
  | 'Overview'
  | 'Activities'
  | 'Follow-ups'
  | 'Notes'
  | 'Documents'
  | 'Quotation'
  | 'History';

interface LeadFollowUp {
  id: string;
  type: 'Call' | 'Email' | 'Meeting' | 'WhatsApp' | 'Other';
  date: string;
  time: string;
  assignedTo: string;
  notes: string;
  status: 'Upcoming' | 'Completed' | 'Overdue';
}

interface LeadEmailEntry {
  address: string;
  primary: boolean;
  optedOut: boolean;
  invalid: boolean;
}

interface LeadItem {
  id: string;
  recordNo: string;
  customerName: string;
  salutation?: string;
  firstName?: string;
  lastName?: string;
  department?: string;
  company: string;
  email: string;
  emails?: LeadEmailEntry[];
  phone: string;
  mobile?: string;
  website?: string;
  primaryAddress?: string;
  primaryCity?: string;
  primaryState?: string;
  primaryPostalCode?: string;
  country: string;
  otherAddress?: string;
  otherCity?: string;
  otherState?: string;
  otherPostalCode?: string;
  otherCountry?: string;
  source: LeadSource;
  sourceDescription?: string;
  status: LeadStatus;
  usedStatuses?: LeadStatus[];
  statusDescription?: string;
  estimatedValue: number;
  referredBy?: string;
  assignedTo: string;
  salesAssigneeId?: string;
  technicalAssigneeId?: string;
  referredByEmployeeId?: string;
  followUpDate: string;
  notes: string;
  createdAt: string;
  activities: { id: string; text: string; when: string }[];
  followUps: LeadFollowUp[];
  noteList: { id: string; text: string; when: string }[];
  documents: { id: string; name: string; uploadedAt: string }[];
  history: { id: string; text: string; when: string }[];
}

interface ApiLead {
  id: string;
  leadCode: string;
  firstName: string;
  lastName: string;
  salutation?: string | null;
  department?: string | null;
  accountName?: string | null;
  emails: { email: string; primary: boolean; optedOut: boolean; invalid: boolean }[];
  mobile?: string | null;
  website?: string | null;
  primaryAddress?: { street?: string | null; city?: string | null; state?: string | null; postalCode?: string | null; country?: string | null } | null;
  otherAddress?: { street?: string | null; city?: string | null; state?: string | null; postalCode?: string | null; country?: string | null } | null;
  source?: string | null;
  sourceDescription?: string | null;
  status: string;
  statusDescription?: string | null;
  opportunityAmount?: number | string | null;
  referredBy?: string | null;
  assignedTo?: string | null;
  salesAssigneeId?: string | null;
  technicalAssigneeId?: string | null;
  referredByEmployeeId?: string | null;
  externalReferral?: string | null;
  followUpAt?: string | null;
  notes?: string | null;
  createdAt: string;
  activities?: { id: string; subject: string; occurredAt: string }[];
  noteEntries?: { id: string; text: string; createdAt: string }[];
}

interface ApiLeadHistory {
  id: string; action: string; details: string; occurredAt: string;
}

function toLeadItem(lead: ApiLead): LeadItem {
  const primaryEmail = lead.emails.find((entry) => entry.primary) ?? lead.emails[0];
  return {
    id: lead.id,
    recordNo: lead.leadCode,
    customerName: `${lead.firstName} ${lead.lastName}`.trim(),
    firstName: lead.firstName,
    lastName: lead.lastName,
    salutation: lead.salutation ?? '',
    department: lead.department ?? '',
    company: lead.accountName ?? '',
    email: primaryEmail?.email ?? '',
    emails: lead.emails.map((entry) => ({ address: entry.email, primary: entry.primary, optedOut: entry.optedOut, invalid: entry.invalid })),
    phone: lead.mobile ?? '',
    mobile: lead.mobile ?? '',
    website: lead.website ?? '',
    primaryAddress: lead.primaryAddress?.street ?? '',
    primaryCity: lead.primaryAddress?.city ?? '',
    primaryState: lead.primaryAddress?.state ?? '',
    primaryPostalCode: lead.primaryAddress?.postalCode ?? '',
    country: lead.primaryAddress?.country ?? '',
    otherAddress: lead.otherAddress?.street ?? '',
    otherCity: lead.otherAddress?.city ?? '',
    otherState: lead.otherAddress?.state ?? '',
    otherPostalCode: lead.otherAddress?.postalCode ?? '',
    otherCountry: lead.otherAddress?.country ?? '',
    source: (lead.source || 'Website') as LeadSource,
    sourceDescription: lead.sourceDescription ?? '',
    status: lead.status as LeadStatus,
    statusDescription: lead.statusDescription ?? '',
    estimatedValue: Number(lead.opportunityAmount ?? 0),
    referredBy: lead.externalReferral ?? lead.referredBy ?? '',
    assignedTo: lead.assignedTo ?? '',
    salesAssigneeId: lead.salesAssigneeId ?? undefined,
    technicalAssigneeId: lead.technicalAssigneeId ?? undefined,
    referredByEmployeeId: lead.referredByEmployeeId ?? undefined,
    followUpDate: lead.followUpAt?.slice(0, 10) ?? '',
    notes: lead.notes ?? '',
    createdAt: lead.createdAt.slice(0, 10),
    activities: (lead.activities ?? []).map((entry) => ({ id: entry.id, text: entry.subject, when: entry.occurredAt.slice(0, 10) })),
    noteList: (lead.noteEntries ?? []).map((entry) => ({ id: entry.id, text: entry.text, when: entry.createdAt.slice(0, 10) })),
    followUps: [],
    documents: [],
    history: [],
  };
}

const LEAD_SOURCES: LeadSource[] = [
  'Website',
  'Trade Show',
  'Referral',
  'Cold Call',
  'LinkedIn',
  'Email Campaign',
  'Partner',
];

const LEAD_STATUSES: LeadStatus[] = [
  'New',
  'Contacted',
  'Nurture',
  'Qualified',
  'Unqualified',
  'Converted',
];

/** Jo status pehle use ho chuka hai wo dobara dropdown mein nahi aata (current wala dikhta hai). */
const availableStatuses = (current?: LeadStatus, used: LeadStatus[] = []) =>
  LEAD_STATUSES.filter((s) => s === current || !used.includes(s));

const FORM_STATUSES: LeadStatus[] = [
  'New',
  'Contacted',
  'Nurture',
  'Qualified',
  'Unqualified',
];

const COUNTRIES = [
  'India',
  'UAE',
  'USA',
  'UK',
  'Singapore',
  'China',
  'Germany',
  'Japan',
  'Australia',
  'Saudi Arabia',
];

const EMPLOYEES = [
  { name: 'Sujal Naik', designation: 'Sales Manager' },
  { name: 'Aarav Sharma', designation: 'Senior Account Executive' },
  { name: 'Priya Patel', designation: 'Business Development Rep' },
  { name: 'Rohan Verma', designation: 'Enterprise Sales Rep' },
];

const STATUS_BADGE: Record<LeadStatus, string> = {
  New: 'bg-[#0176D3]/15 text-[#0176D3]',
  Contacted: 'bg-[#FBBB0D]/25 text-[#9A6200]',
  Nurture: 'bg-purple-100 text-purple-800',
  Qualified: 'bg-emerald-100 text-emerald-800',
  Unqualified: 'bg-slate-200 text-slate-700',
  Converted: 'bg-[#ED691D]/15 text-[#ED691D]',
};

const DEFAULT_COLUMNS = [
  'Lead ID',
  'Customer Name',
  'Company',
  'Phone',
  'Lead Source',
  'Status',
  'Assigned To',
  'Follow-up Date',
] as const;

const ALL_COLUMNS = [
  ...DEFAULT_COLUMNS,
  'Department',
  'Mobile',
  'Website',
  'City',
  'State/Region',
  'Postal Code',
  'Country',
  'Opportunity Amount',
  'Referred By',
] as const;

const SALUTATIONS = ['', 'Mr.', 'Ms.', 'Mrs.', 'Dr.', 'Prof.'];

type ColumnKey = (typeof ALL_COLUMNS)[number];

const initialsOf = (name: string) =>
  name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

const formatDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

/* ---------- Phone / Email validation helpers ---------- */
const sanitizeEmailInput = (v: string) => v.replace(/\s/g, '').slice(0, 254);
const isValidEmail = (v: string) => {
  const t = v.trim();
  if (!t) return true;
  if (t.length > 254 || t.includes('..')) return false;
  return /^[A-Za-z0-9][A-Za-z0-9._%+-]*@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(t) && !/\.@/.test(t);
};

const waDigits = (phone: string) => {
  const d = phone.replace(/\D/g, '');
  return d.length === 10 ? `91${d}` : d.replace(/^0+/, '');
};
function InfoRow({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  href?: string;
}) {
  const empty = !value || value === '—';
  return (
    <div className="flex items-start gap-3 py-2.5">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E6F1FB] text-[#003985]">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-[#5C5C5C]">{label}</p>
        {href && !empty ? (
          <a
            href={href}
            target={href.startsWith('http') ? '_blank' : undefined}
            rel="noreferrer"
            className="block truncate text-[13px] font-semibold text-[#0176D3] hover:underline"
          >
            {value}
          </a>
        ) : (
          <p
            className={`break-words text-[13px] font-semibold ${empty ? 'text-slate-400' : 'text-[#003985]'
              }`}
          >
            {empty ? 'Not added' : value}
          </p>
        )}
      </div>
    </div>
  );
}

const POPOVER_W = 256;
const POPOVER_H = 190;
const calcPopoverPos = (r: DOMRect) => ({
  left: Math.max(8, Math.min(r.left - POPOVER_W - 8, window.innerWidth - POPOVER_W - 8)),
  top: Math.max(
    8,
    Math.min(r.top + r.height / 2 - POPOVER_H / 2, window.innerHeight - POPOVER_H - 8),
  ),
});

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

export function Leads() {
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const reloadLeads = async () => {
    try {
      const first = await listCrmRecords<ApiLead>('leads', 1, 50);
      const pages = await Promise.all(
        Array.from({ length: Math.max(0, first.data.pages - 1) }, (_, index) =>
          listCrmRecords<ApiLead>('leads', index + 2, 50),
        ),
      );
      const followUps = await listAllCrmRecords<{
        id: string; relatedRecordId?: string | null; type: string; date: string;
        time: string; assignedTo?: string | null; description?: string | null; status: string;
        createdAt?: string;
      }>('follow-ups');
      const leadRecords = [first, ...pages].flatMap((response) => response.data.items);
      const histories = await Promise.all(leadRecords.map((lead) =>
        crmFetch<CrmResponse<ApiLeadHistory[]>>(`/api/v1/leads/${lead.id}/history`)));
      setLeads(leadRecords.map((lead, index) => {
        const relatedFollowUps = followUps.filter((entry) => entry.relatedRecordId === lead.id);
        const nextFollowUp = relatedFollowUps
          .filter((entry) => entry.status === 'Pending')
          .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`))[0];
        return {
        ...toLeadItem(lead),
        followUpDate: nextFollowUp?.date ?? '',
        history: [
          ...histories[index].data.map((entry) => ({
            id: entry.id,
            text: entry.details || entry.action.replace(/_/g, ' '),
            when: entry.occurredAt,
          })),
          ...relatedFollowUps.map((entry) => ({
            id: `follow-up-${entry.id}`,
            text: `Follow-up scheduled for ${entry.date} at ${entry.time.slice(0, 5)}${entry.status !== 'Pending' ? ` (${entry.status})` : ''}`,
            when: entry.createdAt ?? `${entry.date}T${entry.time}`,
          })),
        ].sort((a, b) => b.when.localeCompare(a.when)),
        followUps: relatedFollowUps.map((entry) => ({
          id: entry.id, type: entry.type as LeadFollowUp['type'], date: entry.date,
          time: entry.time.slice(0, 5), assignedTo: entry.assignedTo ?? '',
          notes: entry.description ?? '',
          status: (entry.status === 'Completed' ? 'Completed' : entry.date < new Date().toISOString().slice(0, 10) ? 'Overdue' : 'Upcoming') as LeadFollowUp['status'],
        })),
      };
      }));
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load leads');
    }
  };
  useEffect(() => {
    void reloadLeads();
    const refresh = () => { if (document.visibilityState === 'visible') void reloadLeads(); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const displayAssignees = (lead: LeadItem) => {
    const sales = lead.salesAssigneeId
      ? salesOptions.find((employee) => employee.id === lead.salesAssigneeId)?.name ?? lead.salesAssigneeId
      : '';
    const technical = lead.technicalAssigneeId
      ? technicalOptions.find((employee) => employee.id === lead.technicalAssigneeId)?.name ?? lead.technicalAssigneeId
      : '';
    const labels = [sales && `Sales: ${sales}`, technical && `Technical: ${technical}`].filter(Boolean);
    return labels.join(' · ') || lead.assignedTo || '—';
  };
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('Overview');

  // Search, Filters & Sort
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [statusFilter, setStatusFilter] = useState<LeadStatus[]>([]);
  const [sourceFilter, setSourceFilter] = useState<'All' | LeadSource>('All');
  const [assignedFilter, setAssignedFilter] = useState('All');
  const [followUpFilter, setFollowUpFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('Newest First');

  // Visible columns & pagination
  const [visibleCols, setVisibleCols] = useState<ColumnKey[]>([...DEFAULT_COLUMNS]);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [infoLead, setInfoLead] = useState<LeadItem | null>(null);

  const [infoPos, setInfoPos] = useState<{ top: number; left: number } | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (!infoPos) return;
    const close = () => {
      setInfoPos(null);
      setInfoLead(null);
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [infoPos]);

  const triggerRefresh = (action: () => void) => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setTimeout(() => {
      action();
      setIsRefreshing(false);
    }, 700);
  };
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<LeadItem | null>(null);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [assignSearch, setAssignSearch] = useState('');
  const [assignTargetBulk, setAssignTargetBulk] = useState(false);
  const [isFollowUpOpen, setIsFollowUpOpen] = useState(false);
  const [isConvertOpen, setIsConvertOpen] = useState(false);
  const [convertContact, setConvertContact] = useState(true);
  const [convertAccount, setConvertAccount] = useState(true);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<string[][]>([]);
  const [importPreviewError, setImportPreviewError] = useState('');
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<'CSV' | 'Excel'>('CSV');
  const [exportScope, setExportScope] = useState<'all' | 'selected'>('all');

  // Form fields
  const [salutation, setSalutation] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [department, setDepartment] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [company, setCompany] = useState('');
  const [, setEmail] = useState('');
  const [emails, setEmails] = useState<LeadEmailEntry[]>([
    { address: '', primary: true, optedOut: false, invalid: false },
  ]);
  const [, setPhone] = useState('');
  const [mobile, setMobile] = useState('');
  const [website, setWebsite] = useState('');
  const [primaryAddress, setPrimaryAddress] = useState('');
  const [primaryCity, setPrimaryCity] = useState('');
  const [primaryState, setPrimaryState] = useState('');
  const [primaryPostalCode, setPrimaryPostalCode] = useState('');
  const [country, setCountry] = useState('India');
  const [otherAddress, setOtherAddress] = useState('');
  const [otherCity, setOtherCity] = useState('');
  const [otherState, setOtherState] = useState('');
  const [otherPostalCode, setOtherPostalCode] = useState('');
  const [otherCountry, setOtherCountry] = useState('');
  const [copyAddressFromLeft, setCopyAddressFromLeft] = useState(false);
  const [source, setSource] = useState<LeadSource>('Website');
  const [sourceDescription, setSourceDescription] = useState('');
  const [status, setStatus] = useState<LeadStatus>('New');
  const [statusDescription, setStatusDescription] = useState('');
  const [estimatedValue, setEstimatedValue] = useState('');
  const [referredBy, setReferredBy] = useState('');
  const [assignedTo, setAssignedTo] = useState(EMPLOYEES[0].name);
  const [salesAssigneeId, setSalesAssigneeId] = useState('');
  const [technicalAssigneeId, setTechnicalAssigneeId] = useState('');
  const [importSalesAssigneeId, setImportSalesAssigneeId] = useState('');
  const [importTechnicalAssigneeId, setImportTechnicalAssigneeId] = useState('');
  const [referredByEmployeeId, setReferredByEmployeeId] = useState('');
  const [referralKind, setReferralKind] = useState<'internal' | 'external'>('external');
  const [salesOptions, setSalesOptions] = useState<{id: string; name: string}[]>([]);
  const [technicalOptions, setTechnicalOptions] = useState<{id: string; name: string}[]>([]);
  const [referralOptions, setReferralOptions] = useState<{id: string; name: string}[]>([]);
  useEffect(() => {
    let active = true;
    Promise.all((['sales', 'technical', 'referral'] as const).map(kind =>
      crmFetch<CrmResponse<{id: string; name: string}[]>>(`/api/v1/leads/assignee-options?kind=${kind}`)
    )).then(([sales, technical, referral]) => {
      if (active) { setSalesOptions(sales.data); setTechnicalOptions(technical.data); setReferralOptions(referral.data); }
    }).catch(() => { if (active) { setSalesOptions([]); setTechnicalOptions([]); setReferralOptions([]); } });
    return () => { active = false; };
  }, []);
  const [followUpDate, setFollowUpDate] = useState('');
  const [notes, setNotes] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Follow-up modal fields
  const [fuType, setFuType] = useState<LeadFollowUp['type']>('Call');
  const [fuDate, setFuDate] = useState('');
  const [fuTime, setFuTime] = useState('10:00');
  const [fuEmployee, setFuEmployee] = useState(EMPLOYEES[0].name);
  const [fuNotes, setFuNotes] = useState('');

  // Detail Notes & Documents
  const [newNoteText, setNewNoteText] = useState('');
  const docInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [leadPhotos, setLeadPhotos] = useState<Record<string, string>>({});

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>, leadId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please choose an image file.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setLeadPhotos((p) => ({ ...p, [leadId]: String(reader.result) }));
      notify('Photo updated.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter.length > 0 ||
    sourceFilter !== 'All' ||
    assignedFilter !== 'All' ||
    followUpFilter !== '';

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter([]);
    setSourceFilter('All');
    setAssignedFilter('All');
    setFollowUpFilter('');
    setPage(1);
  };

  const filteredLeads = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return leads
      .filter((l) => {
        if (statusFilter.length > 0 && !statusFilter.includes(l.status)) return false;
        if (sourceFilter !== 'All' && l.source !== sourceFilter) return false;
        if (assignedFilter !== 'All' && l.assignedTo !== assignedFilter)
          return false;
        if (followUpFilter && l.followUpDate !== followUpFilter) return false;
        if (
          q &&
          !l.customerName.toLowerCase().includes(q) &&
          !l.company.toLowerCase().includes(q) &&
          !l.phone.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'Newest First') return b.id.localeCompare(a.id);
        if (sortBy === 'Oldest First') return a.id.localeCompare(b.id);
        if (sortBy === 'Customer Name')
          return a.customerName.localeCompare(b.customerName);
        return b.estimatedValue - a.estimatedValue;
      });
  }, [
    leads,
    searchQuery,
    statusFilter,
    sourceFilter,
    assignedFilter,
    followUpFilter,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / rowsPerPage));
  const paginatedLeads = filteredLeads.slice(
    (page - 1) * rowsPerPage,
    page * rowsPerPage,
  );

  const selectedLead = leads.find((l) => l.id === selectedLeadId) ?? null;

  const openNewLeadForm = () => {
    setEditingLead(null);
    setSalutation('');
    setFirstName('');
    setLastName('');
    setDepartment('');
    setCustomerName('');
    setCompany('');
    setEmail('');
    setEmails([{ address: '', primary: true, optedOut: false, invalid: false }]);
    setPhone('');
    setMobile('');
    setWebsite('');
    setPrimaryAddress('');
    setPrimaryCity('');
    setPrimaryState('');
    setPrimaryPostalCode('');
    setCountry('India');
    setOtherAddress('');
    setOtherCity('');
    setOtherState('');
    setOtherPostalCode('');
    setOtherCountry('');
    setCopyAddressFromLeft(false);
    setSource('Website');
    setSourceDescription('');
    setStatus('New');
    setStatusDescription('');
    setEstimatedValue('');
    setReferredBy('');
    setAssignedTo('');
    setSalesAssigneeId('');
    setTechnicalAssigneeId('');
    setReferredByEmployeeId('');
    setReferralKind('external');
    setFollowUpDate('');
    setNotes('');
    setFormErrors({});
    setIsFormOpen(true);
  };

  const openEditLeadForm = (lead: LeadItem) => {
    const nameParts = lead.customerName.trim().split(/\s+/);
    const derivedFirst = lead.firstName ?? (nameParts.length > 1 ? nameParts.slice(0, -1).join(' ') : '');
    const derivedLast = lead.lastName ?? (nameParts[nameParts.length - 1] || '');
    setEditingLead(lead);
    setSalutation(lead.salutation || '');
    setFirstName(derivedFirst);
    setLastName(derivedLast);
    setDepartment(lead.department || '');
    setCustomerName(lead.customerName);
    setCompany(lead.company);
    setEmail(lead.email);
    setEmails(
      lead.emails && lead.emails.length > 0
        ? lead.emails
        : [{ address: lead.email || '', primary: true, optedOut: false, invalid: false }],
    );
    setPhone(lead.phone);
    setMobile(lead.mobile || lead.phone || '');
    setWebsite(lead.website || '');
    setPrimaryAddress(lead.primaryAddress || '');
    setPrimaryCity(lead.primaryCity || '');
    setPrimaryState(lead.primaryState || '');
    setPrimaryPostalCode(lead.primaryPostalCode || '');
    setCountry(lead.country);
    setOtherAddress(lead.otherAddress || '');
    setOtherCity(lead.otherCity || '');
    setOtherState(lead.otherState || '');
    setOtherPostalCode(lead.otherPostalCode || '');
    setOtherCountry(lead.otherCountry || '');
    setCopyAddressFromLeft(false);
    setSource(lead.source);
    setSourceDescription(lead.sourceDescription || '');
    setStatus(lead.status);
    setStatusDescription(lead.statusDescription || '');
    setEstimatedValue(lead.estimatedValue ? String(lead.estimatedValue) : '');
    setReferredBy(lead.referredBy || '');
    setAssignedTo(lead.assignedTo);
    setSalesAssigneeId(lead.salesAssigneeId || '');
    setTechnicalAssigneeId(lead.technicalAssigneeId || '');
    setReferredByEmployeeId(lead.referredByEmployeeId || '');
    setReferralKind(lead.referredByEmployeeId ? 'internal' : 'external');
    setFollowUpDate(lead.followUpDate);
    setNotes(lead.notes);
    setFormErrors({});
    setIsFormOpen(true);
  };

  const saveLeadRecord = async (keepOpen: boolean) => {
    const errs: Record<string, string> = {};
    if (!lastName.trim() && !customerName.trim()) {
      errs.lastName = 'Last Name is required.';
    }
    const badEmail = emails.find((em) => em.address.trim() && !isValidEmail(em.address));
    if (badEmail) {
      errs.email = `"${badEmail.address.trim()}" is not a valid email address.`;
    }
    if (!isValidMobile(mobile)) {
      errs.mobile = 'Enter exactly 10 digits for mobile.';
    }
    if (estimatedValue.trim() && !isValidAmount(estimatedValue.trim())) {
      errs.estimatedValue = 'Enter an amount with up to 2 decimal places.';
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const payload = {
      salutation: salutation || null,
      firstName: firstName.trim() || customerName.trim().split(' ')[0] || 'Unknown',
      lastName: lastName.trim() || customerName.trim().split(' ').slice(1).join(' ') || 'Unknown',
      department: department.trim() || null,
      accountName: company.trim() || null,
      mobile: mobile.trim() || null,
      website: website.trim() || null,
      emails: emails.filter((entry) => entry.address.trim()).map((entry) => ({
        email: entry.address.trim(), primary: entry.primary,
        optedOut: entry.optedOut, invalid: entry.invalid,
      })),
      primaryAddress: { street: primaryAddress, city: primaryCity, state: primaryState, postalCode: primaryPostalCode, country },
      otherAddress: { street: copyAddressFromLeft ? primaryAddress : otherAddress, city: copyAddressFromLeft ? primaryCity : otherCity, state: copyAddressFromLeft ? primaryState : otherState, postalCode: copyAddressFromLeft ? primaryPostalCode : otherPostalCode, country: copyAddressFromLeft ? country : otherCountry },
      source, sourceDescription, status, statusDescription,
      opportunityAmount: estimatedValue ? Number(estimatedValue) : null,
      referredBy: referredBy.trim() || null,
      assignedTo: salesOptions.find(option => option.id === salesAssigneeId)?.name || (salesAssigneeId ? assignedTo : null),
      salesAssigneeId: salesAssigneeId || null,
      technicalAssigneeId: technicalAssigneeId || null,
      referredByEmployeeId: referralKind === 'internal' ? (referredByEmployeeId || null) : null,
      externalReferral: referralKind === 'external' ? (referredBy.trim() || null) : null,
      followUpAt: followUpDate ? new Date(`${followUpDate}T00:00:00`).toISOString() : null,
      notes: notes.trim() || null,
    };
    try {
      const response = editingLead
        ? await updateCrmRecord<ApiLead>('leads', editingLead.id, payload)
        : await createCrmRecord<ApiLead>('leads', payload);
      const saved = toLeadItem(response.data);
      const relatedFollowUps = (await listAllCrmRecords<{
        id: string; relatedRecordId?: string | null; title: string; date: string;
        status: string;
      }>('follow-ups')).filter((entry) => entry.relatedRecordId === saved.id && entry.status === 'Pending');
      const scheduled = relatedFollowUps.find((entry) =>
        entry.title === 'Lead follow-up' && entry.status === 'Pending');
      if (followUpDate) {
        if (scheduled && scheduled.date !== followUpDate) {
          await updateCrmRecord('follow-ups', scheduled.id, { date: followUpDate });
        } else if (!scheduled && !relatedFollowUps.some((entry) => entry.date === followUpDate)) {
          await createCrmRecord('follow-ups', {
            customerName: `${response.data.firstName} ${response.data.lastName}`.trim(),
            companyName: response.data.accountName ?? null,
            title: 'Lead follow-up', type: 'Call', date: followUpDate, time: '09:00',
            assignedTo: response.data.assignedTo ?? null,
            relatedRecordType: 'Lead', relatedRecordId: saved.id,
          });
        }
      } else if (scheduled) {
        await crmFetch(`/api/v1/follow-ups/${scheduled.id}`, { method: 'DELETE' });
      }
      await reloadLeads();
      notify(editingLead ? 'Lead updated successfully.' : 'Lead created successfully.');
      if (keepOpen) setEditingLead(saved);
      else setIsFormOpen(false);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not save lead');
    }
  };

  const handleSaveLead = (e: FormEvent) => {
    e.preventDefault();
    saveLeadRecord(false);
  };

  const handleAssignEmployee = (empName: string) => {
    const ids = assignTargetBulk ? selectedIds : selectedLead ? [selectedLead.id] : [];
    void Promise.all(ids.map((id) => crmFetch<CrmResponse<ApiLead>>(`/api/v1/leads/${id}/assign`, {
      method: 'PATCH', body: JSON.stringify({ assignedTo: empName }),
    }))).then(async () => {
      await reloadLeads();
      setSelectedIds([]);
      setIsAssignOpen(false);
      setAssignSearch('');
      notify(`Lead assigned to ${empName}.`);
    }).catch((error) => notify(error instanceof Error ? error.message : 'Could not assign lead'));
  };

  const handleAddFollowUp = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !fuDate) return;
    void createCrmRecord('follow-ups', {
      customerName: selectedLead.customerName,
      companyName: selectedLead.company || null,
      title: `${fuType} follow-up`, type: fuType, date: fuDate,
      time: fuTime, assignedTo: fuEmployee || null,
      relatedRecordType: 'Lead', relatedRecordId: selectedLead.id,
      description: fuNotes.trim() || null,
    }).then(async () => {
      await reloadLeads();
      setFuNotes('');
      setIsFollowUpOpen(false);
      notify('Follow-up scheduled successfully.');
    }).catch((error) => notify(error instanceof Error ? error.message : 'Could not schedule follow-up'));
  };

  const handleStatusChange = (leadId: string, nextStatus: LeadStatus) => {
    const current = leads.find((lead) => lead.id === leadId);
    if (nextStatus === 'Converted') {
      setSelectedLeadId(leadId);
      setIsConvertOpen(true);
      return;
    }
    let path = `/api/v1/leads/${leadId}/status`;
    let method = 'PATCH';
    let payload: Record<string, unknown> = { status: nextStatus };
    if (nextStatus === 'Nurture') {
      const reason = window.prompt('Why is this lead not qualified yet?');
      if (!reason?.trim()) return;
      const date = window.prompt('Next follow-up date (YYYY-MM-DD):', current?.followUpDate || '');
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00`))) {
        notify('Enter a valid follow-up date.');
        return;
      }
      path = `/api/v1/leads/${leadId}/nurture`;
      method = 'POST';
      payload = { notQualifiedReason: reason.trim(), followUpAt: new Date(`${date}T00:00:00`).toISOString() };
    } else if (current?.status === 'Nurture' && nextStatus === 'Qualified') {
      path = `/api/v1/leads/${leadId}/requalify`;
      method = 'POST';
      payload = { outcome: 'Qualified', contactedAt: new Date().toISOString() };
    }
    void crmFetch<CrmResponse<ApiLead>>(path, {
      method, body: JSON.stringify(payload),
    }).then(async () => {
      await reloadLeads();
      notify(`Lead status updated to ${nextStatus}.`);
    }).catch((error) => notify(error instanceof Error ? error.message : 'Could not update status'));
  };

  const handleConfirmConvert = () => {
    if (!selectedLead) return;
    void crmFetch<CrmResponse<{ lead: ApiLead; accountId?: string; contactId?: string }>>(`/api/v1/leads/${selectedLead.id}/convert`, {
      method: 'POST',
      body: JSON.stringify({ convertAccount, convertContact }),
    }).then(async () => {
      await reloadLeads();
      setIsConvertOpen(false);
      notify('Lead converted successfully.');
    }).catch((error) => notify(error instanceof Error ? error.message : 'Could not convert lead'));
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFile(null);
    setImportFileName(file.name);
    setImportPreview([]);
    setImportPreviewError('');
    const body = new FormData();
    body.append('file', file);
    void crmFetch<CrmResponse<{ headers: string[]; rows: string[][]; total: number }>>('/api/v1/leads/import/preview', {
      method: 'POST', body,
    }).then((response) => {
      setImportPreview([response.data.headers, ...response.data.rows]);
      setImportFile(file);
    }).catch((error) => {
      setImportPreviewError(error instanceof Error ? error.message : 'Could not read import file');
    });
  };

  const handleConfirmImport = () => {
    if (!importFile || !importSalesAssigneeId || !importTechnicalAssigneeId) return;
    const body = new FormData();
    body.append('file', importFile);
    body.append('salesAssigneeId', importSalesAssigneeId);
    body.append('technicalAssigneeId', importTechnicalAssigneeId);
    void crmFetch<CrmResponse<{ imported: number; skippedDuplicates: number }>>('/api/v1/leads/import', {
      method: 'POST', body,
    }).then(async (response) => {
      await reloadLeads();
      setIsImportOpen(false);
      setImportFile(null);
      setImportFileName('');
      setImportPreview([]);
      notify(`Imported ${response.data.imported} leads; skipped ${response.data.skippedDuplicates} duplicates.`);
    }).catch((error) => notify(error instanceof Error ? error.message : 'Could not import leads'));
  };

  const handleConfirmExport = () => {
    const data =
      exportScope === 'selected' && selectedIds.length > 0
        ? leads.filter((l) => selectedIds.includes(l.id))
        : filteredLeads;
    const headers = ['Lead ID', 'Customer Name', 'Company', 'Phone', 'Lead Source', 'Status', 'Assigned To', 'Follow-up Date'];
    const rows = data.map((l) => [
      l.recordNo,
      l.customerName,
      l.company,
      l.phone,
      l.source,
      l.status,
      l.assignedTo,
      l.followUpDate,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pixtron-leads.${exportFormat === 'Excel' ? 'xls' : 'csv'}`;
    a.click();
    URL.revokeObjectURL(url);
    setIsExportOpen(false);
    notify(`Exported ${data.length} lead(s) as ${exportFormat}.`);
  };

  const formModalEl = (
    <>
      {/* 5. Create / Edit Lead Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-[#FFFFFF] shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-[#FFFFFF] px-6 py-4">
              <h2 className="text-lg font-bold text-[#003985]">
                {editingLead ? 'Edit Lead' : 'New Lead'}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Close modal"
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveLead}>
              {/* Lead & Contact Information */}
              <div>
                <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
                  Lead & Contact Information
                </div>
                <div className="space-y-4 px-6 py-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        First Name
                      </label>
                      <div className="flex gap-2">
                        <select
                          value={salutation}
                          onChange={(e) => setSalutation(e.target.value)}
                          aria-label="Salutation"
                          className="h-9 w-24 shrink-0 rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-2 text-xs text-[#003985] outline-none focus:border-[#003985]"
                        >
                          {SALUTATIONS.map((s) => (
                            <option key={s} value={s}>
                              {s || '—'}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={firstName}
                          onChange={(e) => setFirstName(sanitizePersonName(e.target.value))}
                          placeholder="First Name"
                          className="h-9 min-w-0 flex-1 rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        Last Name *
                      </label>
                      <input
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(sanitizePersonName(e.target.value))}
                        placeholder="Last Name"
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                      {formErrors.lastName && (
                        <p className="mt-1 text-[11px] text-red-600">
                          {formErrors.lastName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        Department
                      </label>
                      <input
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="Department"
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        Mobile
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={mobile}
                        onChange={(e) => setMobile(sanitizeMobile(e.target.value))}
                        placeholder="9876543210"
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                      {formErrors.mobile && (
                        <p className="mt-1 text-[11px] text-red-600">
                          {formErrors.mobile}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        Account Name
                      </label>
                      <input
                        type="text"
                        value={company}
                        onChange={(e) => setCompany(sanitizeCompanyName(e.target.value))}
                        placeholder="Acme Corp"
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        Website
                      </label>
                      <input
                        type="text"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        placeholder="https://"
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                    </div>
                  </div>

                  {/* Primary Address & Other Address */}
                  <div className="grid grid-cols-1 gap-4 border-t border-[#ECEBEA] pt-4 sm:grid-cols-2">
                    <div className="space-y-3 rounded-lg bg-[#F8FAFC] p-3">
                      <div className="text-xs font-bold text-[#003985]">
                        Primary Address
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#003985]">
                          Address
                        </label>
                        <textarea
                          rows={2}
                          value={primaryAddress}
                          onChange={(e) => setPrimaryAddress(e.target.value)}
                          placeholder="Street address"
                          className="w-full rounded-lg border border-[#DDDBDA] bg-white px-3 py-2 text-xs text-[#003985] outline-none focus:border-[#003985]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#003985]">
                            City
                          </label>
                          <input
                            type="text"
                            value={primaryCity}
                            onChange={(e) => setPrimaryCity(e.target.value)}
                            placeholder="City"
                            className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#003985]">
                            State/Region
                          </label>
                          <input
                            type="text"
                            value={primaryState}
                            onChange={(e) => setPrimaryState(e.target.value)}
                            placeholder="State / Region"
                            className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#003985]">
                            Postal Code
                          </label>
                          <input
                            type="text"
                            value={primaryPostalCode}
                            onChange={(e) => setPrimaryPostalCode(e.target.value)}
                            placeholder="Postal Code"
                            className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#003985]">
                            Country
                          </label>
                          <select
                            value={country}
                            onChange={(e) => setCountry(e.target.value)}
                            className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2.5 text-xs text-[#003985] outline-none focus:border-[#003985]"
                          >
                            {COUNTRIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 rounded-lg bg-[#F8FAFC] p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#003985]">
                          Other Address
                        </span>
                        <label className="flex items-center gap-1.5 text-[11px] font-medium text-[#444444]">
                          <input
                            type="checkbox"
                            checked={copyAddressFromLeft}
                            onChange={(e) => setCopyAddressFromLeft(e.target.checked)}
                            className="h-3.5 w-3.5 accent-[#003985]"
                          />
                          Copy from Primary
                        </label>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#003985]">
                          Other Address
                        </label>
                        <textarea
                          rows={2}
                          value={copyAddressFromLeft ? primaryAddress : otherAddress}
                          onChange={(e) => setOtherAddress(e.target.value)}
                          disabled={copyAddressFromLeft}
                          placeholder="Other street address"
                          className="w-full rounded-lg border border-[#DDDBDA] bg-white px-3 py-2 text-xs text-[#003985] outline-none focus:border-[#003985] disabled:bg-[#F3F3F3]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#003985]">
                            City
                          </label>
                          <input
                            type="text"
                            value={copyAddressFromLeft ? primaryCity : otherCity}
                            onChange={(e) => setOtherCity(e.target.value)}
                            disabled={copyAddressFromLeft}
                            placeholder="City"
                            className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985] disabled:bg-[#F3F3F3]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#003985]">
                            State/Region
                          </label>
                          <input
                            type="text"
                            value={copyAddressFromLeft ? primaryState : otherState}
                            onChange={(e) => setOtherState(e.target.value)}
                            disabled={copyAddressFromLeft}
                            placeholder="State / Region"
                            className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985] disabled:bg-[#F3F3F3]"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#003985]">
                            Postal Code
                          </label>
                          <input
                            type="text"
                            value={copyAddressFromLeft ? primaryPostalCode : otherPostalCode}
                            onChange={(e) => setOtherPostalCode(e.target.value)}
                            disabled={copyAddressFromLeft}
                            placeholder="Postal Code"
                            className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985] disabled:bg-[#F3F3F3]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#003985]">
                            Country
                          </label>
                          <select
                            value={copyAddressFromLeft ? country : otherCountry}
                            onChange={(e) => setOtherCountry(e.target.value)}
                            disabled={copyAddressFromLeft}
                            className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2.5 text-xs text-[#003985] outline-none focus:border-[#003985] disabled:bg-[#F3F3F3]"
                          >
                            <option value="">— Select —</option>
                            {COUNTRIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Email Address multi-row */}
                  <div className="border-t border-[#ECEBEA] pt-4">
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#003985]">
                        Email Address
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setEmails((prev) => [
                            ...prev,
                            {
                              address: '',
                              primary: prev.length === 0,
                              optedOut: false,
                              invalid: false,
                            },
                          ])
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0176D3] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#015ba3]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Email
                      </button>
                    </div>
                    <div className="space-y-2">
                      {emails.map((em, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="email"
                            maxLength={254}
                            value={em.address}
                            onChange={(e) =>
                              setEmails((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, address: sanitizeEmailInput(e.target.value) } : row,
                                ),
                              )
                            }
                            placeholder="john@acme.com"
                            className="h-9 min-w-0 flex-1 rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                          />
                          {emails.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setEmails((prev) => {
                                  const next = prev.filter((_, i) => i !== idx);
                                  if (next.length > 0 && !next.some((r) => r.primary)) {
                                    next[0].primary = true;
                                  }
                                  return next;
                                })
                              }
                              title="Remove Email"
                              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DDDBDA] text-[#5C5C5C] hover:bg-red-50 hover:text-red-600"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                      {formErrors.email && (
                        <p className="text-[11px] text-red-600">{formErrors.email}</p>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  <div className="border-t border-[#ECEBEA] pt-4">
                    <label className="mb-1 block text-xs font-semibold text-[#003985]">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Lead description / notes..."
                      className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs text-[#003985] outline-none focus:border-[#003985]"
                    />
                  </div>
                </div>
              </div>

              {/* Qualification & Source Details */}
              <div>
                <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
                  Qualification & Source Details
                </div>
                <div className="grid grid-cols-1 gap-4 px-6 py-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#003985]">
                      Status
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as LeadStatus)}
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                    >
                      {(editingLead ? availableStatuses(editingLead.status, editingLead.usedStatuses).filter((st) => st !== 'Converted' || editingLead.status === 'Converted') : FORM_STATUSES).map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#003985]">
                      Lead Source
                    </label>
                    <select
                      value={source}
                      onChange={(e) => setSource(e.target.value as LeadSource)}
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                    >
                      {LEAD_SOURCES.map((src) => (
                        <option key={src} value={src}>
                          {src}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#003985]">
                      Status Description
                    </label>
                    <textarea
                      rows={2}
                      value={statusDescription}
                      onChange={(e) => setStatusDescription(e.target.value)}
                      placeholder="Status description..."
                      className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs text-[#003985] outline-none focus:border-[#003985]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#003985]">
                      Lead Source Description
                    </label>
                    <textarea
                      rows={2}
                      value={sourceDescription}
                      onChange={(e) => setSourceDescription(e.target.value)}
                      placeholder="Lead source description..."
                      className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs text-[#003985] outline-none focus:border-[#003985]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#003985]">
                      Opportunity Amount (₹)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      pattern="[0-9]+(\.[0-9]{1,2})?"
                      value={estimatedValue}
                      onChange={(e) => setEstimatedValue(sanitizeAmount(e.target.value))}
                      placeholder="500000"
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                    />
                    {formErrors.estimatedValue && (
                      <p className="mt-1 text-[11px] text-red-600">
                        {formErrors.estimatedValue}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#003985]">
                      Referred By
                    </label>
                    <select value={referralKind} onChange={(e) => setReferralKind(e.target.value as 'internal' | 'external')}
                      className="mb-2 h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985]">
                      <option value="internal">Internal employee</option>
                      <option value="external">External referral</option>
                    </select>
                    {referralKind === 'internal' ? (
                      <select value={referredByEmployeeId} onChange={(e) => setReferredByEmployeeId(e.target.value)}
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985]">
                        <option value="">No referral</option>
                        {referralOptions.map(emp => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
                      </select>
                    ) : (
                      <input type="text" value={referredBy} onChange={(e) => setReferredBy(e.target.value)}
                        placeholder="External referral (optional)"
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985]" />
                    )}
                  </div>
                </div>
              </div>

              {/* Ownership & Follow-up */}
              <div>
                <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
                  Ownership & Follow-up
                </div>
                <div className="grid grid-cols-1 gap-4 px-6 py-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#003985]">
                      Sales Assignee (optional; employees load from the HR Sales department)
                    </label>
                    <select
                      value={salesAssigneeId}
                      onChange={(e) => setSalesAssigneeId(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                    >
                      <option value="">Select Sales employee</option>
                      {salesOptions.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name}
                        </option>
                      ))}
                    </select>
                    {formErrors.salesAssigneeId && <p className="text-xs text-red-600">{formErrors.salesAssigneeId}</p>}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#003985]">Technical Assignee (optional; employees load from the HR Technical department)</label>
                    <select value={technicalAssigneeId} onChange={(e) => setTechnicalAssigneeId(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985]">
                      <option value="">Select Technical employee</option>
                      {technicalOptions.map(emp => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
                    </select>
                    {formErrors.technicalAssigneeId && <p className="text-xs text-red-600">{formErrors.technicalAssigneeId}</p>}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#003985]">
                      Follow-up Date
                    </label>
                    <input
                      type="date"
                      value={followUpDate}
                      onChange={(e) => setFollowUpDate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                    />
                  </div>
                </div>
              </div>

              {/* Footer Buttons */}
              <div className="flex flex-wrap justify-end gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#ED691D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#d85b14]"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </>
  );

  const toastEl = (
    <>
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-12 right-5 z-50 flex items-center gap-2 rounded-lg bg-[#003985] px-4 py-2 text-xs font-medium text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-[#FBBB0D]" />
          {toast}
        </div>
      )}
    </>
  );

  /* -------------------- LEAD DETAILS VIEW -------------------- */
  if (selectedLead) {
    const sl = selectedLead;
    const photo = leadPhotos[sl.id];
    const waLink = sl.phone ? `https://wa.me/${waDigits(sl.phone)}` : '';
    const telLink = sl.phone ? `tel:${sl.phone.replace(/\s/g, '')}` : '';
    const siteHref = sl.website
      ? sl.website.startsWith('http')
        ? sl.website
        : `https://${sl.website}`
      : undefined;
    const valueText = sl.estimatedValue
      ? `₹${sl.estimatedValue.toLocaleString('en-IN')}`
      : '—';

    const detailTabs: DetailTab[] = [
      'Overview',
      'Activities',
      'Follow-ups',
      'Notes',
      'Documents',
      'Quotation',
      'History',
    ];

    const tabCount: Partial<Record<DetailTab, number>> = {
      Activities: sl.activities.length,
      'Follow-ups': sl.followUps.length,
      Notes: sl.noteList.length,
      Documents: sl.documents.length,
      History: sl.history.length,
    };

    const statTiles: {
      label: string;
      value: number;
      tab: DetailTab;
      Icon: LucideIcon;
      tone: string;
    }[] = [
        {
          label: 'Activities',
          value: sl.activities.length,
          tab: 'Activities',
          Icon: MessagesSquare,
          tone: 'bg-[#FDEBDD] text-[#ED691D]',
        },
        {
          label: 'Follow-ups',
          value: sl.followUps.length,
          tab: 'Follow-ups',
          Icon: CalendarPlus,
          tone: 'bg-[#E6F1FB] text-[#003985]',
        },
        {
          label: 'Notes',
          value: sl.noteList.length,
          tab: 'Notes',
          Icon: NotebookPen,
          tone: 'bg-[#FFF4D6] text-[#9A6200]',
        },
        {
          label: 'Documents',
          value: sl.documents.length,
          tab: 'Documents',
          Icon: FileText,
          tone: 'bg-[#E1F5EE] text-[#085041]',
        },
      ];

    return (
      <div className="space-y-4">
        {/* Back link */}
        <button
          type="button"
          onClick={() => setSelectedLeadId(null)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C5C5C] transition hover:text-[#003985]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Leads
        </button>

        {/* Profile header */}
        <div className="rounded-2xl border border-[#DDDBDA] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-[#E6F1FB] text-lg font-bold text-[#003985]">
                  {photo ? (
                    <img
                      src={photo}
                      alt={sl.customerName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initialsOf(sl.customerName)
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  title="Choose photo"
                  aria-label="Choose photo"
                  className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#ED691D] text-white shadow ring-2 ring-white transition hover:bg-[#d85b14]"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePhotoChange(e, sl.id)}
                />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-xl font-bold text-[#003985]">
                  {sl.customerName}
                </h1>
                <p className="mt-0.5 font-mono text-[11px] font-semibold text-[#5C5C5C]">{sl.recordNo}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C5C5C]">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[sl.status]}`}
                  >
                    {sl.status}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5" />
                    {sl.company || 'No company'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {sl.country}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-3 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="text-[#0176D3] hover:underline"
                  >
                    {photo ? 'Change photo' : 'Choose photo'}
                  </button>
                  {photo && (
                    <button
                      type="button"
                      onClick={() => {
                        setLeadPhotos((p) => {
                          const next = { ...p };
                          delete next[sl.id];
                          return next;
                        });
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
                onClick={() => openEditLeadForm(sl)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDDBDA] bg-white px-3 py-2 text-xs font-semibold text-[#003985] transition hover:bg-[#F4F6F9]"
              >
                <PencilLine className="h-3.5 w-3.5" />
                Edit Lead
              </button>
              <button
                type="button"
                onClick={() => {
                  setAssignTargetBulk(false);
                  setIsAssignOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDDBDA] bg-white px-3 py-2 text-xs font-semibold text-[#003985] transition hover:bg-[#F4F6F9]"
              >
                <UserCheck className="h-3.5 w-3.5" />
                Assign Lead
              </button>
              <button
                type="button"
                onClick={() => setIsFollowUpOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDDBDA] bg-white px-3 py-2 text-xs font-semibold text-[#003985] transition hover:bg-[#F4F6F9]"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                Add Follow-up
              </button>
              <button
                type="button"
                onClick={() => setIsConvertOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#d85b14]"
              >
                <Repeat className="h-3.5 w-3.5" />
                Convert Lead
              </button>
            </div>
          </div>
        </div>

        {/* Body: sidebar + main */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* Sidebar */}
          <aside className="space-y-4">
            <div className="rounded-2xl border border-[#DDDBDA] bg-white p-4 shadow-xs">
              <h2 className="mb-1 text-sm font-bold text-[#003985]">
                Contact information
              </h2>
              <div className="divide-y divide-[#EEF0F3]">
                <InfoRow
                  icon={Mail}
                  label="Email"
                  value={sl.email}
                  href={sl.email ? `mailto:${sl.email}` : undefined}
                />
                <InfoRow
                  icon={Phone}
                  label="Phone / WhatsApp"
                  value={sl.phone}
                  href={telLink || undefined}
                />
                <InfoRow icon={MapPin} label="Country" value={sl.country} />
                <InfoRow icon={Building2} label="Company" value={sl.company} />
                <InfoRow
                  icon={Globe}
                  label="Website"
                  value={sl.website || ''}
                  href={siteHref}
                />
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#EEF0F3] pt-3">
                <a
                  href={sl.email ? `mailto:${sl.email}` : undefined}
                  aria-disabled={!sl.email}
                  className={`flex flex-col items-center gap-1 rounded-lg border border-[#DDDBDA] py-2 text-[11px] font-semibold transition ${sl.email
                    ? 'text-[#0176D3] hover:bg-[#E8F1FB]'
                    : 'pointer-events-none text-slate-300'
                    }`}
                >
                  <Mail className="h-4 w-4" />
                  Email
                </a>
                <a
                  href={telLink || undefined}
                  aria-disabled={!sl.phone}
                  className={`flex flex-col items-center gap-1 rounded-lg border border-[#DDDBDA] py-2 text-[11px] font-semibold transition ${sl.phone
                    ? 'text-[#003985] hover:bg-[#F4F6F9]'
                    : 'pointer-events-none text-slate-300'
                    }`}
                >
                  <Phone className="h-4 w-4" />
                  Call
                </a>
                <a
                  href={waLink || undefined}
                  target="_blank"
                  rel="noreferrer"
                  aria-disabled={!sl.phone}
                  className={`flex flex-col items-center gap-1 rounded-lg border border-[#DDDBDA] py-2 text-[11px] font-semibold transition ${sl.phone
                    ? 'text-emerald-700 hover:bg-emerald-50'
                    : 'pointer-events-none text-slate-300'
                    }`}
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp
                </a>
              </div>
            </div>

            <div className="rounded-2xl border border-[#DDDBDA] bg-white p-4 shadow-xs">
              <h2 className="mb-1 text-sm font-bold text-[#003985]">Lead details</h2>
              <div className="divide-y divide-[#EEF0F3]">
                <InfoRow icon={Briefcase} label="Lead source" value={sl.source} />
                <InfoRow icon={UserCheck} label="Assigned to" value={displayAssignees(sl)} />
                <InfoRow icon={IndianRupee} label="Estimated value" value={valueText} />
                <InfoRow
                  icon={CalendarPlus}
                  label="Follow-up date"
                  value={sl.followUpDate ? formatDate(sl.followUpDate) : ''}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-[#DDDBDA] bg-white p-4 shadow-xs">
              <h2 className="mb-1 text-sm font-bold text-[#003985]">Record</h2>
              <div className="divide-y divide-[#EEF0F3]">
                <InfoRow icon={FileText} label="Lead ID" value={sl.recordNo} />
                <InfoRow
                  icon={Clock}
                  label="Created"
                  value={formatDate(sl.createdAt)}
                />
              </div>
            </div>
          </aside>

          {/* Main */}
          <div className="min-w-0 space-y-4">
            {/* Stat tiles */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {statTiles.map(({ label, value, tab, Icon, tone }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setDetailTab(tab)}
                  className="flex items-center gap-3 rounded-2xl border border-[#DDDBDA] bg-white p-4 text-left shadow-xs transition hover:border-[#003985]/40"
                >
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-xl font-bold leading-none text-[#003985]">
                      {value}
                    </span>
                    <span className="mt-1 block text-[11px] font-medium text-[#5C5C5C]">
                      {label}
                    </span>
                  </span>
                </button>
              ))}
            </div>

            {/* Tabs card */}
            <div className="rounded-2xl border border-[#DDDBDA] bg-white shadow-xs">
              <div
                role="tablist"
                className="flex gap-1 overflow-x-auto border-b border-[#DDDBDA] px-3"
              >
                {detailTabs.map((t) => {
                  const active = detailTab === t;
                  const count = tabCount[t];
                  return (
                    <button
                      key={t}
                      role="tab"
                      aria-selected={active}
                      type="button"
                      onClick={() => setDetailTab(t)}
                      className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-3 text-xs font-semibold transition ${active
                        ? 'border-[#ED691D] text-[#003985]'
                        : 'border-transparent text-[#5C5C5C] hover:text-[#003985]'
                        }`}
                    >
                      {t}
                      {count !== undefined && count > 0 && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${active
                            ? 'bg-[#ED691D] text-white'
                            : 'bg-[#EEF0F3] text-[#5C5C5C]'
                            }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="p-5 text-xs">
                {detailTab === 'Overview' && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      ['Lead ID', selectedLead.recordNo],
                      ['Customer Name', selectedLead.customerName],
                      ['Company', selectedLead.company || '—'],
                      ['Email', selectedLead.email || '—'],
                      ['Phone', selectedLead.phone || '—'],
                      ['Country', selectedLead.country],
                      ['Lead Source', selectedLead.source],
                      ['Status', selectedLead.status],
                      [
                        'Estimated Value',
                        selectedLead.estimatedValue
                          ? `₹${selectedLead.estimatedValue.toLocaleString('en-IN')}`
                          : '—',
                      ],
                      ['Assigned To', displayAssignees(selectedLead)],
                      ['Follow-up Date', selectedLead.followUpDate || '—'],
                      ['Created Date', selectedLead.createdAt],
                      ['First Name', selectedLead.firstName || '—'],
                      ['Last Name', selectedLead.lastName || '—'],
                      ['Department', selectedLead.department || '—'],
                      ['Mobile', selectedLead.mobile || '—'],
                      ['Website', selectedLead.website || '—'],
                      [
                        'All Emails',
                        (selectedLead.emails ?? [])
                          .map((e) => e.address.trim())
                          .filter(Boolean)
                          .join(', ') || selectedLead.email || '—',
                      ],
                      [
                        'Primary Address',
                        [
                          selectedLead.primaryAddress,
                          selectedLead.primaryCity,
                          selectedLead.primaryState,
                          selectedLead.primaryPostalCode,
                          selectedLead.country,
                        ]
                          .filter(Boolean)
                          .join(', ') || '—',
                      ],
                      [
                        'Other Address',
                        [
                          selectedLead.otherAddress,
                          selectedLead.otherCity,
                          selectedLead.otherState,
                          selectedLead.otherPostalCode,
                          selectedLead.otherCountry,
                        ]
                          .filter(Boolean)
                          .join(', ') || '—',
                      ],
                      ['Referred By', selectedLead.referredBy || '—'],
                      ['Source Description', selectedLead.sourceDescription || '—'],
                      ['Status Description', selectedLead.statusDescription || '—'],
                      ['Notes', selectedLead.notes || '—'],
                    ].map(([label, val]) => (
                      <div
                        key={label}
                        className="rounded-lg border border-[#DDDBDA] bg-[#F4F6F9]/50 p-3"
                      >
                        <p className="text-[11px] text-[#5C5C5C]">{label}</p>
                        <p className="mt-1 font-semibold text-[#003985]">{val}</p>
                      </div>
                    ))}
                  </div>
                )}

                {detailTab === 'Activities' && (
                  <ul className="space-y-2">
                    {selectedLead.activities.map((a) => (
                      <li
                        key={a.id}
                        className="flex items-center justify-between rounded-lg border border-[#DDDBDA] p-3"
                      >
                        <span className="font-medium text-[#003985]">{a.text}</span>
                        <span className="text-[11px] text-[#5C5C5C]">{a.when}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {detailTab === 'Follow-ups' && (
                  <div className="space-y-2">
                    {selectedLead.followUps.length === 0 ? (
                      <p className="text-[#5C5C5C]">No follow-ups scheduled yet.</p>
                    ) : (
                      selectedLead.followUps.map((f) => (
                        <div
                          key={f.id}
                          className="flex items-center justify-between rounded-lg border border-[#DDDBDA] p-3"
                        >
                          <div>
                            <p className="font-semibold text-[#003985]">
                              {f.type} &bull; {f.date} {f.time}
                            </p>
                            <p className="text-[#5C5C5C]">{f.notes || '—'}</p>
                          </div>
                          <span className="rounded-full bg-[#0176D3]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#0176D3]">
                            {f.status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {detailTab === 'Notes' && (
                  <div className="space-y-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newNoteText}
                        onChange={(e) => setNewNoteText(e.target.value)}
                        placeholder="Add a new note..."
                        className="flex-1 rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs outline-none focus:border-[#003985]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newNoteText.trim()) return;
                          void crmFetch<CrmResponse<ApiLead>>(`/api/v1/leads/${selectedLead.id}/notes`, {
                            method: 'POST', body: JSON.stringify({ text: newNoteText.trim() }),
                          }).then(async () => {
                            await reloadLeads();
                            setNewNoteText('');
                            notify('Note added.');
                          }).catch((error) => notify(error instanceof Error ? error.message : 'Could not add note'));
                        }}
                        className="rounded-lg bg-[#003985] px-4 py-2 text-xs font-semibold text-white"
                      >
                        Add Note
                      </button>
                    </div>
                    {selectedLead.noteList.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-lg border border-[#DDDBDA] p-3"
                      >
                        <p className="text-[#003985]">{n.text}</p>
                        <p className="mt-1 text-[10px] text-[#5C5C5C]">{n.when}</p>
                      </div>
                    ))}
                  </div>
                )}

                {detailTab === 'Documents' && (
                  <div className="space-y-3">
                    <input
                      ref={docInputRef}
                      type="file"
                      className="hidden"
                      onChange={(e) => { e.target.value = ''; notify('Documents use the separate Documents module.'); }}
                    />
                    <button
                      type="button"
                      onClick={() => docInputRef.current?.click()}
                      className="flex items-center gap-1.5 rounded-lg border border-[#DDDBDA] px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F4F6F9]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload Document
                    </button>
                    {selectedLead.documents.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between rounded-lg border border-[#DDDBDA] p-3"
                      >
                        <span className="flex items-center gap-2 font-medium text-[#003985]">
                          <FileText className="h-4 w-4 text-[#0176D3]" />
                          {d.name}
                        </span>
                        <span className="text-[11px] text-[#5C5C5C]">
                          {d.uploadedAt}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {detailTab === 'Quotation' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[#003985]">
                          Quotations for {selectedLead.customerName}
                        </h3>
                        <p className="text-[11px] text-[#5C5C5C]">
                          {selectedLead.company || 'Individual Lead'} &bull; Est. Value:{' '}
                          {selectedLead.estimatedValue
                            ? `₹${selectedLead.estimatedValue.toLocaleString('en-IN')}`
                            : '—'}
                        </p>
                      </div>
                    </div>

                    <p className="rounded-lg border border-dashed border-[#DDDBDA] bg-[#F8FAFC] p-6 text-center text-[#5C5C5C]">No quotations created for this lead yet.</p>
                  </div>
                )}

                {detailTab === 'History' && (
                  <ul className="space-y-2">
                    {selectedLead.history.length === 0 && (
                      <li className="rounded-lg border border-dashed border-[#DDDBDA] p-4 text-center text-[#5C5C5C]">
                        No history recorded for this lead yet.
                      </li>
                    )}
                    {selectedLead.history.map((h) => (
                      <li
                        key={h.id}
                        className="flex items-center justify-between rounded-lg border border-[#DDDBDA] p-3"
                      >
                        <span className="text-[#003985]">{h.text}</span>
                        <span className="text-[11px] text-[#5C5C5C]">{new Date(h.when).toLocaleString()}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Modals inside Details */}
        {isAssignOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#FFFFFF] p-5 shadow-xl">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-base font-bold text-[#003985]">
                  Assign Lead
                </h3>
                <button
                  type="button"
                  onClick={() => setIsAssignOpen(false)}
                  className="text-slate-400 hover:text-[#003985]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <input
                type="text"
                value={assignSearch}
                onChange={(e) => setAssignSearch(e.target.value)}
                placeholder="Search employee..."
                className="mb-3 w-full rounded-lg border border-[#DDDBDA] px-3 py-1.5 text-xs outline-none focus:border-[#003985]"
              />
              <div className="space-y-1.5">
                {EMPLOYEES.filter((emp) =>
                  emp.name.toLowerCase().includes(assignSearch.toLowerCase()),
                ).map((emp) => (
                  <button
                    key={emp.name}
                    type="button"
                    onClick={() => handleAssignEmployee(emp.name)}
                    className="flex w-full items-center justify-between rounded-lg border border-[#DDDBDA] px-3 py-2 text-left text-xs hover:bg-[#F4F6F9]"
                  >
                    <div>
                      <p className="font-semibold text-[#003985]">{emp.name}</p>
                      <p className="text-[11px] text-[#5C5C5C]">
                        {emp.designation}
                      </p>
                    </div>
                    <span className="font-semibold text-[#ED691D]">Assign</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {isFollowUpOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-[#FFFFFF] p-5 shadow-xl">
              <h3 className="mb-3 text-base font-bold text-[#003985]">
                Add Follow-up
              </h3>
              <form onSubmit={handleAddFollowUp} className="space-y-3 text-xs">
                <select
                  value={fuType}
                  onChange={(e) =>
                    setFuType(e.target.value as LeadFollowUp['type'])
                  }
                  className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2"
                >
                  {(['Call', 'Email', 'Meeting', 'WhatsApp', 'Other'] as const).map(
                    (t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ),
                  )}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    required
                    value={fuDate}
                    onChange={(e) => setFuDate(e.target.value)}
                    className="rounded-lg border border-[#DDDBDA] px-3 py-2"
                  />
                  <input
                    type="time"
                    value={fuTime}
                    onChange={(e) => setFuTime(e.target.value)}
                    className="rounded-lg border border-[#DDDBDA] px-3 py-2"
                  />
                </div>
                <select
                  value={fuEmployee}
                  onChange={(e) => setFuEmployee(e.target.value)}
                  className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2"
                >
                  {EMPLOYEES.map((emp) => (
                    <option key={emp.name} value={emp.name}>
                      {emp.name}
                    </option>
                  ))}
                </select>
                <textarea
                  rows={3}
                  value={fuNotes}
                  onChange={(e) => setFuNotes(e.target.value)}
                  placeholder="Follow-up notes..."
                  className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsFollowUpOpen(false)}
                    className="rounded-lg px-3 py-1.5 font-semibold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#ED691D] px-4 py-1.5 font-semibold text-white"
                  >
                    Save Follow-up
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {isConvertOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-[#FFFFFF] p-5 shadow-xl">
              <h3 className="mb-2 text-base font-bold text-[#003985]">
                Convert Lead
              </h3>
              <p className="mb-3 text-xs text-[#5C5C5C]">
                Convert <strong>{selectedLead.customerName}</strong> (
                {selectedLead.company || 'No company'}) into:
              </p>
              <div className="mb-4 space-y-2 text-xs">
                <label className="flex items-center gap-2 font-medium text-[#003985]">
                  <input
                    type="checkbox"
                    checked={convertContact}
                    onChange={(e) => setConvertContact(e.target.checked)}
                  />
                  Create Contact ({selectedLead.customerName})
                </label>
                <label className="flex items-center gap-2 font-medium text-[#003985]">
                  <input
                    type="checkbox"
                    checked={convertAccount}
                    onChange={(e) => setConvertAccount(e.target.checked)}
                  />
                  Create Account ({selectedLead.company || selectedLead.customerName})
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsConvertOpen(false)}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmConvert}
                  className="rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white"
                >
                  Confirm Conversion
                </button>
              </div>
            </div>
          </div>
        )}
        {formModalEl}
        {toastEl}
      </div>
    );
  }

  /* -------------------- MAIN LEADS LIST VIEW -------------------- */
  return (
    <div className="space-y-3">
      {/* 1. Page Header */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Leads</h1>
            {loadError && <p className="text-xs text-red-700">Leads: {loadError}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsImportOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border border-[#D4D4D4] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F4F6F9]"
          >
            <Upload className="h-3.5 w-3.5" />
            Import
          </button>
          <button
            type="button"
            onClick={() => setIsExportOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border border-[#D4D4D4] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F4F6F9]"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
          <button
            type="button"
            onClick={openNewLeadForm}
            className="flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#d85b14]"
          >
            <Plus className="h-3.5 w-3.5" />
            New Lead
          </button>
        </div>
      </div>

      {/* 2. Search and Filter Toolbar */}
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
            placeholder="Search by Customer Name, Company, or Phone..."
            className="w-full rounded-md border border-[#D4D4D4] bg-white py-2 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#003985] focus:outline-none"
          />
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
            onClick={() => triggerRefresh(() => {
              clearFilters();
              void reloadLeads().then(() => notify('Leads refreshed.'));
            })}
            title="Refresh"
            className={`group inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F3F3F3] ${ANIM}`}
          >
            <RefreshCw className={`h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <ColumnsMenu
            columns={[...ALL_COLUMNS]}
            visible={visibleCols}
            onToggle={(label) =>
              setVisibleCols((prev) => {
                if (prev.includes(label as ColumnKey))
                  return prev.length > 1 ? prev.filter((c) => c !== label) : prev;
                return ALL_COLUMNS.filter((c) => c === label || prev.includes(c));
              })
            }
          />

          {/* Sort Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => {
              setShowSortMenu(true);
              setShowFilterMenu(false);
              setShowMoreMenu(false);
            }}
            onMouseLeave={() => setShowSortMenu(false)}
          >
            <button
              type="button"
              onClick={() => {
                setShowSortMenu(true);
                setShowFilterMenu(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F3F3F3] ${ANIM}`}
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              Sort
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            {showSortMenu && (
              <div className="absolute right-0 top-full z-40 mt-1.5 w-48 rounded-lg border border-[#D4D4D4] bg-white py-1 shadow-lg before:absolute before:-top-2 before:left-0 before:h-2 before:w-full before:content-['']">
                {(
                  [
                    'Newest First',
                    'Oldest First',
                    'Customer Name',
                    'Estimated Value',
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setSortBy(opt);
                      setShowSortMenu(false);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs ${sortBy === opt
                      ? 'bg-[#003985]/10 font-semibold text-[#003985]'
                      : 'text-slate-700 hover:bg-[#F3F3F3]'
                      }`}
                  >
                    <span>{opt}</span>
                    {sortBy === opt && <Check className="h-3.5 w-3.5" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Three-Dots Menu (Delete, Filter) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowMoreMenu((prev) => !prev);
                setShowSortMenu(false);
                setShowFilterMenu(false);
              }}
              title="More options"
              aria-label="More options"
              className={`inline-flex items-center justify-center rounded-md border px-2.5 py-2 text-xs font-medium ${ANIM} ${hasActiveFilters || selectedIds.length > 0
                ? 'border-[#003985] bg-[#003985]/5 text-[#003985]'
                : 'border-[#D4D4D4] bg-white text-slate-700 hover:bg-[#F3F3F3]'
                }`}
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {showMoreMenu && (
              <div className="absolute right-0 top-10 z-40 w-48 overflow-hidden rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] py-1 shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    if (selectedIds.length === 0) {
                      notify('Select at least one lead to delete.');
                      return;
                    }
                    setShowDeleteConfirm(true);
                  }}
                  className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium ${selectedIds.length > 0
                    ? 'text-red-600 hover:bg-red-50'
                    : 'text-slate-400 hover:bg-[#F4F6F9]'
                    }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>
                    Delete{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowFilterMenu(true);
                  }}
                  className="flex w-full items-center gap-2.5 border-t border-[#F1F1F1] px-3.5 py-2 text-left text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                >
                  <Filter className="h-3.5 w-3.5" />
                  <span>Filter</span>
                </button>
              </div>
            )}

            {showFilterMenu && (
              <div className="absolute right-0 top-10 z-40 w-[min(18rem,calc(100vw-2rem))] rounded-xl border border-[#DDDBDA] bg-white p-4 shadow-xl">
                <div className="mb-3 flex items-center justify-between border-b border-[#DDDBDA] pb-2">
                  <span className="text-xs font-bold text-[#003985]">Filter Leads</span>
                  <button
                    type="button"
                    onClick={() => setShowFilterMenu(false)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">
                      Status <span className="font-normal text-[#5C5C5C]">(select multiple)</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {LEAD_STATUSES.map((s) => {
                        const on = statusFilter.includes(s);
                        return (
                          <button
                            key={s}
                            type="button"
                            aria-pressed={on}
                            onClick={() => {
                              setStatusFilter((prev) =>
                                prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s],
                              );
                              setPage(1);
                            }}
                            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${on ? 'border-[#003985] bg-[#003985] text-white' : 'border-[#D4D4D4] bg-white text-[#003985] hover:bg-[#F4F6F9]'}`}
                          >
                            {s}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">Lead Source</label>
                    <select
                      value={sourceFilter}
                      onChange={(e) => {
                        setSourceFilter(e.target.value as 'All' | LeadSource);
                        setPage(1);
                      }}
                      className="w-full rounded-md border border-[#D4D4D4] px-2.5 py-1.5"
                    >
                      <option value="All">Source: All</option>
                      {LEAD_SOURCES.map((src) => (
                        <option key={src} value={src}>
                          {src}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">Follow-up Date</label>
                    <input
                      type="date"
                      value={followUpFilter}
                      onChange={(e) => {
                        setFollowUpFilter(e.target.value);
                        setPage(1);
                      }}
                      className="w-full rounded-md border border-[#D4D4D4] px-2.5 py-1.5"
                    />
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#DDDBDA] pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      clearFilters();
                      setShowFilterMenu(false);
                    }}
                    className="text-xs font-semibold text-slate-600 hover:text-[#003985]"
                  >
                    Clear Filters
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFilterMenu(false)}
                    className="rounded-md bg-[#ED691D] px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. Leads Table / Kanban View */}
      <div key={viewMode} style={{ animation: 'viewFade 320ms cubic-bezier(0.4, 0, 0.2, 1)' }}>
        <style>{`
        @keyframes viewFade { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @media (prefers-reduced-motion: reduce) { [style*="viewFade"] { animation: none !important; } }
      `}</style>
        {viewMode === 'kanban' ? (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {LEAD_STATUSES.map((st) => {
              const stageLeads = filteredLeads.filter((l) => l.status === st);
              const topBar =
                st === 'Converted'
                  ? 'border-t-emerald-600'
                  : st === 'Unqualified'
                    ? 'border-t-red-500'
                    : st === 'Qualified'
                      ? 'border-t-[#ED691D]'
                      : st === 'Contacted'
                        ? 'border-t-[#FBBB0D]' : st === 'Nurture' ? 'border-t-purple-500'
                          : 'border-t-[#005e85]';
              return (
                <div
                  key={st}
                  className={`flex min-h-[340px] min-w-[220px] flex-1 flex-col rounded-xl border border-[#DDDBDA] border-t-4 ${topBar} bg-[#F4F6F9] p-3 shadow-xs`}
                >
                  <div className="mb-2.5 flex items-center justify-between px-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#003985]">
                      {st}
                    </span>
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FFFFFF] px-1.5 text-[11px] font-bold text-[#003985] shadow-xs">
                      {stageLeads.length}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-2">
                    {stageLeads.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#D4D4D4] bg-[#FFFFFF]/50 py-6 text-center text-xs text-slate-400">
                        No leads
                      </div>
                    ) : (
                      stageLeads.map((lead) => (
                        <div
                          key={lead.id}
                          className="rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#005e85]/40 hover:shadow-md"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedLeadId(lead.id)}
                            className="text-left text-sm font-semibold text-[#003985] hover:underline"
                          >
                            {lead.customerName}
                          </button>
                          <p className="mt-0.5 text-[11px] text-[#5C5C5C]">{lead.company}</p>
                          {lead.estimatedValue > 0 && (
                            <p className="mt-1.5 inline-block rounded-md bg-[#ED691D]/10 px-2 py-0.5 text-xs font-semibold text-[#ED691D]">
                              ₹{lead.estimatedValue.toLocaleString('en-IN')}
                            </p>
                          )}
                          <select
                            value={lead.status}
                            onChange={(e) =>
                              handleStatusChange(lead.id, e.target.value as LeadStatus)
                            }
                            className="mt-2.5 w-full rounded-lg border border-[#DDDBDA] bg-[#F4F6F9] px-2 py-1 text-xs font-medium text-[#003985] outline-none focus:border-[#005e85]"
                          >
                            {availableStatuses(lead.status, lead.usedStatuses).map((s) => (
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
        ) : (
          <>
            <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className="relative w-16 px-3 py-2.5">
                      <div className="flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={
                            paginatedLeads.length > 0 &&
                            paginatedLeads.every((l) => selectedIds.includes(l.id))
                          }
                          onChange={() => {
                            if (
                              paginatedLeads.every((l) => selectedIds.includes(l.id))
                            ) {
                              setSelectedIds([]);
                            } else {
                              setSelectedIds(paginatedLeads.map((l) => l.id));
                            }
                          }}
                          aria-label="Select all visible leads"
                        />
                      </div>
                    </th>
                    {ALL_COLUMNS.filter((c) => visibleCols.includes(c)).map((col) => (
                      <th
                        key={col}
                        className="border-l border-[#D4D4D4] px-3 py-2.5"
                      >
                        {col}
                      </th>
                    ))}
                    <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5 text-center" aria-label="Additional Info" />
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#D4D4D4] bg-[#FFFFFF]">
                  {paginatedLeads.map((lead) => (
                    <tr key={lead.id} className="transition hover:bg-[#F4F6F9]/70">
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(lead.id)}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                prev.includes(lead.id)
                                  ? prev.filter((x) => x !== lead.id)
                                  : [...prev, lead.id],
                              )
                            }
                            aria-label={`Select ${lead.customerName}`}
                          />
                          <button
                            type="button"
                            onClick={() => openEditLeadForm(lead)}
                            title="Edit Lead"
                            aria-label={`Edit ${lead.customerName}`}
                            className="rounded p-1 text-[#5C5C5C] hover:bg-[#E6F1FB] hover:text-[#003985]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      {ALL_COLUMNS.filter((c) => visibleCols.includes(c)).map((col) => {
                        switch (col) {
                          case 'Lead ID':
                            return (
                              <td key={col} className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-black">
                                {lead.recordNo}
                              </td>
                            );
                          case 'Customer Name':
                            return (
                              <td key={col} className="px-3 py-2.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedLeadId(lead.id);
                                    setDetailTab('Overview');
                                  }}
                                  className="font-semibold text-black hover:underline"
                                >
                                  {lead.customerName}
                                </button>
                              </td>
                            );
                          case 'Company':
                            return (
                              <td key={col} className="px-3 py-2.5 text-black">
                                {lead.company || '—'}
                              </td>
                            );
                          case 'Phone':
                            return (
                              <td key={col} className="px-3 py-2.5 text-black">
                                {lead.phone || '—'}
                              </td>
                            );
                          case 'Lead Source':
                            return (
                              <td key={col} className="px-3 py-2.5 text-black">
                                {lead.source}
                              </td>
                            );
                          case 'Status':
                            return (
                              <td key={col} className="px-3 py-2.5">
                                <select
                                  value={lead.status}
                                  onChange={(e) =>
                                    handleStatusChange(lead.id, e.target.value as LeadStatus)
                                  }
                                  className="cursor-pointer rounded-md border border-[#DDDBDA] bg-[#FFFFFF] px-2 py-1 text-xs font-medium text-black outline-none focus:border-[#005e85]"
                                >
                                  {availableStatuses(lead.status, lead.usedStatuses).map((st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            );
                          case 'Assigned To':
                            return (
                              <td key={col} className="px-3 py-2.5 text-black">
                                {displayAssignees(lead)}
                              </td>
                            );
                          case 'Follow-up Date':
                            return (
                              <td key={col} className="px-3 py-2.5 text-black">
                                {lead.followUpDate || '—'}
                              </td>
                            );
                          case 'Department':
                            return (
                              <td key={col} className="px-3 py-2.5 text-black">
                                {lead.department || '—'}
                              </td>
                            );
                          case 'Mobile':
                            return (
                              <td key={col} className="px-3 py-2.5 text-black">
                                {lead.mobile || lead.phone || '—'}
                              </td>
                            );
                          case 'Website':
                            return (
                              <td key={col} className="px-3 py-2.5 text-black">
                                {lead.website || '—'}
                              </td>
                            );
                          case 'City':
                            return (
                              <td key={col} className="px-3 py-2.5 text-black">
                                {lead.primaryCity || '—'}
                              </td>
                            );
                          case 'State/Region':
                            return (
                              <td key={col} className="px-3 py-2.5 text-black">
                                {lead.primaryState || '—'}
                              </td>
                            );
                          case 'Postal Code':
                            return (
                              <td key={col} className="px-3 py-2.5 text-black">
                                {lead.primaryPostalCode || '—'}
                              </td>
                            );
                          case 'Country':
                            return (
                              <td key={col} className="px-3 py-2.5 text-black">
                                {lead.country || '—'}
                              </td>
                            );
                          case 'Opportunity Amount':
                            return (
                              <td key={col} className="px-3 py-2.5 text-black">
                                {lead.estimatedValue
                                  ? `₹${lead.estimatedValue.toLocaleString('en-IN')}`
                                  : '—'}
                              </td>
                            );
                          case 'Referred By':
                            return (
                              <td key={col} className="px-3 py-2.5 text-black">
                                {lead.referredBy || '—'}
                              </td>
                            );
                          default:
                            return null;
                        }
                      })}
                      <td className="relative px-2 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setInfoPos(calcPopoverPos(rect));
                            setInfoLead((prev) => (prev?.id === lead.id ? null : lead));
                          }}
                          title="Additional Details"
                          aria-label={`Additional details for ${lead.customerName}`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-black hover:bg-[#E6F1FB]"
                        >
                          <Info className="h-4 w-4" />
                        </button>

                        {infoLead?.id === lead.id && (
                          <div style={infoPos ? { top: infoPos.top, left: infoPos.left } : undefined}
                            className="fixed z-50 w-64 rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-3.5 text-left text-xs shadow-xl">
                            <div className="mb-2 flex items-center justify-between border-b border-[#ECEBEA] pb-1.5">
                              <span className="font-bold text-black">
                                Additional Details
                              </span>
                              <button
                                type="button"
                                onClick={() => setInfoLead(null)}
                                aria-label="Close additional details"
                                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <div className="space-y-1.5 text-[11px] leading-relaxed text-[#444444]">
                              <div>
                                <span className="font-semibold text-black">
                                  Primary Address:
                                </span>
                                <p>
                                  {[
                                    lead.primaryAddress,
                                    lead.primaryCity,
                                    lead.primaryState,
                                    lead.primaryPostalCode,
                                    lead.country,
                                  ]
                                    .filter(Boolean)
                                    .join(', ') || '—'}
                                </p>
                              </div>
                              {lead.website && (
                                <p>
                                  <a
                                    href={
                                      lead.website.startsWith('http')
                                        ? lead.website
                                        : `https://${lead.website}`
                                    }
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-medium text-[#0176D3] hover:underline"
                                  >
                                    {lead.website}
                                  </a>
                                </p>
                              )}
                              <p>
                                <span className="font-semibold text-black">
                                  Department:{' '}
                                </span>
                                {lead.department || '—'}
                              </p>
                              <p>
                                <span className="font-semibold text-black">
                                  Email:{' '}
                                </span>
                                {lead.email || '—'}
                              </p>
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* 4. Empty States */}
              {filteredLeads.length === 0 && !hasActiveFilters && (
                <div className="flex flex-col items-center justify-center bg-[#F8FAFC] px-4 py-14 text-center">
                  <div className="mb-3">
                    <EmptyBoxIllustration size={88} />
                  </div>
                  <h2 className="text-base font-bold text-[#003985]">
                    Top sellers add their leads first
                  </h2>
                  <p className="mt-1 text-xs text-[#5C5C5C]">
                    It&apos;s the fastest way to win more deals.
                  </p>
                  <button
                    type="button"
                    onClick={openNewLeadForm}
                    className="mt-4 rounded-full bg-[#0176D3] px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#015ba3]"
                  >
                    Add a Lead
                  </button>
                </div>
              )}

              {filteredLeads.length === 0 && hasActiveFilters && (
                <div className="flex flex-col items-center justify-center bg-[#F3F3F3] px-4 py-14 text-center">
                  <h2 className="text-base font-semibold text-[#003985]">
                    No leads found
                  </h2>
                  <p className="mt-1 text-xs text-[#5C5C5C]">
                    Try changing your search or filter criteria.
                  </p>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-4 rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#d85b14]"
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
                {filteredLeads.length === 0 ? 0 : (page - 1) * rowsPerPage + 1}–
                {Math.min(page * rowsPerPage, filteredLeads.length)} of{' '}
                {filteredLeads.length} records
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={rowsPerPage}
                  onChange={(e) => {
                    setRowsPerPage(Number(e.target.value));
                    setPage(1);
                  }}
                  className="rounded-lg border border-[#D4D4D4] bg-[#FFFFFF] px-2 py-1 text-xs text-[#003985]"
                >
                  {[10, 20, 50, 100].map((n) => (
                    <option key={n} value={n}>
                      {n} / page
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="flex items-center gap-1 rounded-lg border border-[#D4D4D4] bg-[#FFFFFF] px-2.5 py-1 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <span className="font-semibold text-[#003985]">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="flex items-center gap-1 rounded-lg border border-[#D4D4D4] bg-[#FFFFFF] px-2.5 py-1 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {formModalEl}

      {/* Import Leads Modal */}
      {isImportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#FFFFFF] p-6 shadow-xl">
            <h3 className="mb-3 text-base font-bold text-[#003985]">
              Import Leads
            </h3>
            <input
              ref={importInputRef}
              type="file"
              accept=".csv,.xlsx"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#003985]/40 bg-[#F4F6F9] py-6 text-xs font-semibold text-[#003985] hover:bg-[#003985]/5"
            >
              <Upload className="h-4 w-4" />
              {importFileName || 'Choose CSV or Excel file'}
            </button>
            {importPreview.length > 0 && (
              <div className="mb-3 max-h-32 overflow-auto rounded-lg border border-[#DDDBDA] p-2 text-[11px]">
                {importPreview.map((row, idx) => (
                  <div key={idx} className="truncate py-0.5">
                    {row.join(' | ')}
                  </div>
                ))}
              </div>
            )}
            {importPreviewError && <p className="mb-3 text-xs text-red-600">{importPreviewError}</p>}
            <div className="mb-3 grid grid-cols-2 gap-2 text-xs">
              <label>Sales assignee
                <select value={importSalesAssigneeId} onChange={e => setImportSalesAssigneeId(e.target.value)} className="mt-1 w-full rounded border p-2">
                  <option value="">Select active employee</option>
                  {salesOptions.map(emp => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
                </select>
              </label>
              <label>Technical assignee
                <select value={importTechnicalAssigneeId} onChange={e => setImportTechnicalAssigneeId(e.target.value)} className="mt-1 w-full rounded border p-2">
                  <option value="">Select active employee</option>
                  {technicalOptions.map(emp => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsImportOpen(false)}
                className="rounded-lg px-4 py-1.5 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!importFile || !importSalesAssigneeId || !importTechnicalAssigneeId}
                onClick={handleConfirmImport}
                className="rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
              >
                Import
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Export Leads Modal */}
      {isExportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#FFFFFF] p-6 shadow-xl">
            <h3 className="mb-3 text-base font-bold text-[#003985]">
              Export Leads
            </h3>
            <div className="mb-3 space-y-2 text-xs">
              <p className="font-semibold text-[#003985]">Format</p>
              <div className="flex gap-3">
                {(['CSV', 'Excel'] as const).map((fmt) => (
                  <label key={fmt} className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      checked={exportFormat === fmt}
                      onChange={() => setExportFormat(fmt)}
                    />
                    {fmt}
                  </label>
                ))}
              </div>
              <p className="pt-2 font-semibold text-[#003985]">Scope</p>
              <label className="flex items-center gap-1.5">
                <input
                  type="radio"
                  checked={exportScope === 'all'}
                  onChange={() => setExportScope('all')}
                />
                Export All Leads ({filteredLeads.length})
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="radio"
                  checked={exportScope === 'selected'}
                  onChange={() => setExportScope('selected')}
                />
                Export Selected Leads ({selectedIds.length})
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsExportOpen(false)}
                className="rounded-lg px-4 py-1.5 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmExport}
                className="rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white"
              >
                Export
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Assign Modal */}
      {isAssignOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#FFFFFF] p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#003985]">
                Assign Lead
              </h3>
              <button
                type="button"
                onClick={() => setIsAssignOpen(false)}
                className="text-slate-400 hover:text-[#003985]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              value={assignSearch}
              onChange={(e) => setAssignSearch(e.target.value)}
              placeholder="Search employee..."
              className="mb-3 w-full rounded-lg border border-[#DDDBDA] px-3 py-1.5 text-xs outline-none focus:border-[#003985]"
            />
            <div className="space-y-1.5">
              {EMPLOYEES.filter((emp) =>
                emp.name.toLowerCase().includes(assignSearch.toLowerCase()),
              ).map((emp) => (
                <button
                  key={emp.name}
                  type="button"
                  onClick={() => handleAssignEmployee(emp.name)}
                  className="flex w-full items-center justify-between rounded-lg border border-[#DDDBDA] px-3 py-2 text-left text-xs hover:bg-[#F4F6F9]"
                >
                  <div>
                    <p className="font-semibold text-[#003985]">{emp.name}</p>
                    <p className="text-[11px] text-[#5C5C5C]">
                      {emp.designation}
                    </p>
                  </div>
                  <span className="font-semibold text-[#ED691D]">Assign</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Delete Selected Leads Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#FFFFFF] p-5 shadow-xl">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-600">
              <Trash2 className="h-5 w-5" />
            </div>
            <h3 className="mb-1 text-base font-bold text-[#003985]">
              Delete selected leads?
            </h3>
            <p className="mb-4 text-xs text-[#5C5C5C]">
              Are you sure you want to delete{' '}
              <strong>{selectedIds.length}</strong> selected lead(s)? This action
              cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await Promise.all(selectedIds.map((id) => deleteCrmRecord('leads', id)));
                    const count = selectedIds.length;
                    await reloadLeads();
                    setSelectedIds([]);
                    setShowDeleteConfirm(false);
                    notify(`Deleted ${count} lead(s).`);
                  } catch (error) {
                    notify(error instanceof Error ? error.message : 'Could not delete leads');
                    await reloadLeads();
                  }
                }}
                className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {toastEl}
    </div>
  );
}
