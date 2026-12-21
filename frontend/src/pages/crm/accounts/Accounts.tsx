import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import { crmFetch, downloadCrmCsv, type CrmResponse } from '../../../api/crmClient';
import { createCrmRecord, deleteCrmRecord, listAllCrmRecords, updateCrmRecord } from '../../../api/crmRecords';
import { isValidAmount, isValidMobile, sanitizeAmount, sanitizeCompanyName, sanitizeMobile, sanitizePersonName } from '../fieldValidation';
import {
  Columns3,
  ArrowLeft,
  ArrowUpDown,
  Building2,
  Check,
  ChevronDown,
  Clock,
  CloudUpload,
  Download,
  Factory,
  FileSpreadsheet,
  FileText,
  Filter,
  Globe,
  History,
  IndianRupee,
  Info,
  LayoutGrid,
  List,
  Mail,
  MapPin,
  MoreVertical,
  NotebookPen,
  Pencil,
  PencilLine,
  Phone,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
  Camera,
  type LucideIcon,
} from 'lucide-react';

type AccountType = 'Customer' | 'Prospect' | 'Partner' | 'Vendor';

type IndustryOption =
  | 'Technology'
  | 'Manufacturing'
  | 'Trading'
  | 'Logistics'
  | 'Electronics'
  | 'Pharmaceuticals'
  | 'Textiles'
  | 'Agriculture'
  | 'Energy'
  | 'Finance';

type SortOption =
  | 'name_asc'
  | 'name_desc'
  | 'recent'
  | 'oldest'
  | 'rev_desc'
  | 'rev_asc';

type DetailsTab = 'Overview' | 'Associated Contacts' | 'Business History' | 'Notes' | 'Documents' | 'Quotations';

interface AccountQuotation {
  id: string;
  quotationNumber: string;
  title: string;
  date: string;
  validUntil: string;
  amount: number;
  status: 'Draft' | 'Pending Approval' | 'Approved' | 'Sent';
}

interface AssociatedContact {
  id: string;
  name: string;
  designation: string;
  email: string;
  phone: string;
  country: string;
}

interface BusinessHistoryItem {
  id: string;
  date: string;
  time: string;
  description: string;
  employee: string;
}

interface AccountDocument {
  id: string;
  name: string;
  size: string;
  uploadedAt: string;
}

/* ---------- Phone / Email validation helpers ---------- */
const sanitizePhoneInput = (v: string) =>
  v.replace(/[^\d+\s()-]/g, '').replace(/(?!^)\+/g, '').slice(0, 20);
const sanitizeEmailInput = (v: string) => v.replace(/\s/g, '').slice(0, 254);
const isValidEmail = (v: string) => {
  const t = v.trim();
  if (!t) return true;
  if (t.length > 254 || t.includes('..')) return false;
  return /^[A-Za-z0-9][A-Za-z0-9._%+-]*@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(t) && !/\.@/.test(t);
};

interface AccountRow {
  id: string;
  recordNo: string;
  name: string;
  type: AccountType;
  industry: IndustryOption;
  email: string;
  emails?: string[];
  phone: string;
  billingStreet?: string;
  billingCity?: string;
  billingState?: string;
  billingPostalCode?: string;
  country: string;
  shippingStreet?: string;
  shippingCity?: string;
  shippingState?: string;
  shippingPostalCode?: string;
  shippingCountry?: string;
  website: string;
  gstin: string;
  annualRevenue: number;
  assignedTo?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  associatedContacts: AssociatedContact[];
  history: BusinessHistoryItem[];
  documents: AccountDocument[];
}

interface ApiAccount {
  id: string; name: string; type: AccountType; industry?: string | null;
  email?: string | null; emails: { email: string; primary: boolean }[];
  phone?: string | null; country?: string | null; website?: string | null;
  gstin?: string | null; annualRevenue?: number | string | null;
  billingAddress?: { street?: string | null; city?: string | null; state?: string | null; postalCode?: string | null; country?: string | null } | null;
  shippingAddress?: { street?: string | null; city?: string | null; state?: string | null; postalCode?: string | null; country?: string | null } | null;
  notes?: string | null; assignedTo?: string | null; createdAt: string; updatedAt: string;
}

function toAccount(item: ApiAccount): AccountRow {
  return {
    id: item.id, recordNo: item.id.slice(0, 8).toUpperCase(),
    name: item.name, type: item.type, industry: (item.industry || 'Technology') as IndustryOption,
    email: item.email ?? '', emails: item.emails.map((entry) => entry.email),
    phone: item.phone ?? '', country: item.country ?? '', website: item.website ?? '',
    gstin: item.gstin ?? '', annualRevenue: Number(item.annualRevenue ?? 0),
    billingStreet: item.billingAddress?.street ?? '', billingCity: item.billingAddress?.city ?? '',
    billingState: item.billingAddress?.state ?? '', billingPostalCode: item.billingAddress?.postalCode ?? '',
    shippingStreet: item.shippingAddress?.street ?? '', shippingCity: item.shippingAddress?.city ?? '',
    shippingState: item.shippingAddress?.state ?? '', shippingPostalCode: item.shippingAddress?.postalCode ?? '',
    shippingCountry: item.shippingAddress?.country ?? '',
    notes: item.notes ?? '', assignedTo: item.assignedTo ?? '',
    createdAt: item.createdAt.slice(0, 10), updatedAt: item.updatedAt.slice(0, 10),
    associatedContacts: [], history: [], documents: [],
  };
}

interface AccountFormState {
  name: string;
  type: AccountType;
  industry: IndustryOption;
  email: string;
  emails: string[];
  phone: string;
  billingStreet: string;
  billingCity: string;
  billingState: string;
  billingPostalCode: string;
  country: string;
  shippingStreet: string;
  shippingCity: string;
  shippingState: string;
  shippingPostalCode: string;
  shippingCountry: string;
  copyBillingToShipping: boolean;
  website: string;
  gstin: string;
  annualRevenue: string;
  assignedTo: string;
  notes: string;
}

const EMPLOYEES = ['Sujal Naik', 'Aarav Sharma', 'Priya Patel', 'Rohan Verma'];

const ACCOUNT_TYPES: AccountType[] = ['Customer', 'Prospect', 'Partner', 'Vendor'];

const INDUSTRY_OPTIONS: IndustryOption[] = [
  'Technology',
  'Manufacturing',
  'Trading',
  'Logistics',
  'Electronics',
  'Pharmaceuticals',
  'Textiles',
  'Agriculture',
  'Energy',
  'Finance',
];

const COUNTRIES = [
  'India',
  'United States',
  'United Kingdom',
  'United Arab Emirates',
  'Singapore',
  'Germany',
  'Japan',
  'Australia',
  'Canada',
  'France',
];

const SORT_LABELS: Record<SortOption, string> = {
  name_asc: 'Account Name (A–Z)',
  name_desc: 'Account Name (Z–A)',
  recent: 'Recently Created',
  oldest: 'Oldest First',
  rev_desc: 'Annual Revenue (High to Low)',
  rev_asc: 'Annual Revenue (Low to High)',
};

const DETAIL_TABS: DetailsTab[] = [
  'Overview',
  'Associated Contacts',
  'Business History',
  'Notes',
  'Documents',
  'Quotations',
];

const ACCOUNT_QUOTATIONS: Record<string, AccountQuotation[]> = {};



const EMPTY_FORM: AccountFormState = {
  name: '',
  type: 'Customer',
  industry: 'Technology',
  email: '',
  emails: [''],
  phone: '',
  billingStreet: '',
  billingCity: '',
  billingState: '',
  billingPostalCode: '',
  country: 'India',
  shippingStreet: '',
  shippingCity: '',
  shippingState: '',
  shippingPostalCode: '',
  shippingCountry: '',
  copyBillingToShipping: false,
  website: '',
  gstin: '',
  annualRevenue: '',
  assignedTo: EMPLOYEES[0],
  notes: '',
};

function formatINR(value: number): string {
  if (!value && value !== 0) return '—';
  return `₹${value.toLocaleString('en-IN')}`;
}

function formatShortINR(value: number): string {
  if (!value) return '—';
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)} Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(2)} L`;
  return formatINR(value);
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function nowTimeString(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

/* ---------- Small presentational helpers ---------- */

function EmptyState({
  icon: Icon,
  title,
  hint,
}: {
  icon: LucideIcon;
  title: string;
  hint: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D4D4D4] bg-[#F8FAFC] px-4 py-10 text-center">
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#005e85] shadow-xs ring-1 ring-[#DDDBDA]">
        <Icon className="h-5 w-5" />
      </span>
      <p className="text-sm font-semibold text-[#003985]">{title}</p>
      <p className="mt-1 max-w-xs text-xs text-[#5C5C5C]">{hint}</p>
    </div>
  );
}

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
          <p className={`break-words text-[13px] font-semibold ${empty ? 'text-slate-400' : 'text-[#003985]'}`}>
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

const ACCOUNT_COLUMNS = ['Account ID', 'Account', 'Type', 'Industry', 'Country', 'GSTIN', 'Annual Revenue'];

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

export function Accounts() {
  const [AVAILABLE_EXISTING_CONTACTS, setAvailableContacts] = useState<AssociatedContact[]>([]);
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [apiError, setApiError] = useState('');
  const reloadAccounts = async () => {
    try {
      const [items, contacts] = await Promise.all([
        listAllCrmRecords<ApiAccount>('accounts'),
        listAllCrmRecords<{ id: string; firstName: string; lastName: string; department?: string; mobile?: string; emails: { email: string; primary: boolean }[]; primaryAddress?: { country?: string } }>('contacts'),
      ]);
      const contactRows: AssociatedContact[] = contacts.map((item) => ({
        id: item.id, name: `${item.firstName} ${item.lastName}`.trim(),
        designation: item.department ?? '', phone: item.mobile ?? '',
        email: item.emails.find((entry) => entry.primary)?.email ?? item.emails[0]?.email ?? '',
        country: item.primaryAddress?.country ?? '',
      }));
      setAvailableContacts(contactRows);
      const linked = await Promise.all(items.map((item) =>
        crmFetch<CrmResponse<{ contactIds: string[] }>>(`/api/v1/accounts/${item.id}/contacts`)));
      setAccounts(items.map((item, index) => ({
        ...toAccount(item),
        associatedContacts: contactRows.filter((contact) => linked[index].data.contactIds.includes(contact.id)),
      })));
      setApiError('');
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Could not load accounts');
    }
  };
  useEffect(() => { void reloadAccounts(); }, []);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [showSortMenu, setShowSortMenu] = useState(false);
  // Column visibility (Edit Columns menu)
  const [visibleCols, setVisibleCols] = useState<string[]>([...ACCOUNT_COLUMNS]);
  const showCol = (label: string) => visibleCols.includes(label);
  const toggleColumn = (label: string) =>
    setVisibleCols((prev) => {
      if (prev.includes(label)) return prev.length > 1 ? prev.filter((c) => c !== label) : prev;
      return ACCOUNT_COLUMNS.filter((c) => c === label || prev.includes(c));
    });
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [infoAccountId, setInfoAccountId] = useState<string | null>(null);

  const [infoPos, setInfoPos] = useState<{ top: number; left: number } | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (!infoPos) return;
    const close = () => {
      setInfoPos(null);
      setInfoAccountId(null);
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

  // Filter draft & applied state
  const [filterType, setFilterType] = useState<string>('All');
  const [filterIndustry, setFilterIndustry] = useState<string>('All');
  const [filterCountry, setFilterCountry] = useState<string>('All');
  const [filterRevenueRange, setFilterRevenueRange] = useState<string>('All');
  const [filterCreatedDate, setFilterCreatedDate] = useState<string>('');

  const [appliedFilters, setAppliedFilters] = useState({
    type: 'All',
    industry: 'All',
    country: 'All',
    revenueRange: 'All',
    createdDate: '',
  });

  // Selection & Pagination
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(10);

  // Modals & Views
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [formState, setFormState] = useState<AccountFormState>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof AccountFormState, string>>>({});
  const [countrySearch, setCountrySearch] = useState('');
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);

  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [detailsTab, setDetailsTab] = useState<DetailsTab>('Overview');

  // Associated Contacts modals
  const [showAddContactModal, setShowAddContactModal] = useState(false);
  const [contactSearch, setContactSearch] = useState('');
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [showNewContactInline, setShowNewContactInline] = useState(false);
  const [newContactForm, setNewContactForm] = useState({
    name: '',
    designation: '',
    email: '',
    phone: '',
    country: 'India',
  });

  // Notes & Documents
  const [newNoteText, setNewNoteText] = useState('');
  const [isEditingMainNote, setIsEditingMainNote] = useState(false);
  const [mainNoteDraft, setMainNoteDraft] = useState('');
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [accountPhotos, setAccountPhotos] = useState<Record<string, string>>({});

  // Import / Export modals
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importError, setImportError] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFormat, setExportFormat] = useState<'CSV' | 'Excel'>('CSV');
  const [exportScope, setExportScope] = useState<'all' | 'selected'>('all');

  // Toast notification
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  };

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>, accountId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please choose an image file.', 'error');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAccountPhotos((p) => ({ ...p, [accountId]: String(reader.result) }));
      showToast('Photo updated.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Filtered & Sorted Accounts
  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts
      .filter((acc) => {
        if (q) {
          const matches =
            acc.name.toLowerCase().includes(q) ||
            acc.type.toLowerCase().includes(q) ||
            acc.industry.toLowerCase().includes(q) ||
            acc.country.toLowerCase().includes(q) ||
            acc.gstin.toLowerCase().includes(q) ||
            acc.email.toLowerCase().includes(q) ||
            acc.phone.toLowerCase().includes(q);
          if (!matches) return false;
        }
        if (appliedFilters.type !== 'All' && acc.type !== appliedFilters.type) return false;
        if (appliedFilters.industry !== 'All' && acc.industry !== appliedFilters.industry) return false;
        if (appliedFilters.country !== 'All' && acc.country !== appliedFilters.country) return false;
        if (appliedFilters.createdDate && acc.createdAt !== appliedFilters.createdDate) return false;
        if (appliedFilters.revenueRange !== 'All') {
          if (appliedFilters.revenueRange === 'under_1cr' && acc.annualRevenue >= 10000000) return false;
          if (
            appliedFilters.revenueRange === '1cr_5cr' &&
            (acc.annualRevenue < 10000000 || acc.annualRevenue > 50000000)
          )
            return false;
          if (appliedFilters.revenueRange === 'above_5cr' && acc.annualRevenue <= 50000000) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'name_asc':
            return a.name.localeCompare(b.name);
          case 'name_desc':
            return b.name.localeCompare(a.name);
          case 'recent':
            return b.createdAt.localeCompare(a.createdAt);
          case 'oldest':
            return a.createdAt.localeCompare(b.createdAt);
          case 'rev_desc':
            return b.annualRevenue - a.annualRevenue;
          case 'rev_asc':
            return a.annualRevenue - b.annualRevenue;
          default:
            return 0;
        }
      });
  }, [accounts, searchQuery, appliedFilters, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredAccounts.length / recordsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedAccounts = filteredAccounts.slice(
    (safePage - 1) * recordsPerPage,
    safePage * recordsPerPage
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    appliedFilters.type !== 'All' ||
    appliedFilters.industry !== 'All' ||
    appliedFilters.country !== 'All' ||
    appliedFilters.revenueRange !== 'All' ||
    appliedFilters.createdDate !== '';


  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) || null,
    [accounts, selectedAccountId]
  );

  // Selection handlers
  const allVisibleSelected =
    paginatedAccounts.length > 0 && paginatedAccounts.every((a) => selectedIds.includes(a.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(paginatedAccounts.map((a) => a.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...paginatedAccounts.map((a) => a.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  // Open New / Edit Modal
  const openNewAccountModal = () => {
    setEditingAccountId(null);
    setFormState(EMPTY_FORM);
    setFormErrors({});
    setCountrySearch('');
    setShowCountryDropdown(false);
    setShowFormModal(true);
  };

  const openEditAccountModal = (acc: AccountRow) => {
    setEditingAccountId(acc.id);
    setFormState({
      name: acc.name,
      type: acc.type,
      industry: acc.industry,
      email: acc.email,
      emails: acc.emails && acc.emails.length > 0 ? acc.emails : [acc.email || ''],
      phone: acc.phone,
      billingStreet: acc.billingStreet || '',
      billingCity: acc.billingCity || '',
      billingState: acc.billingState || '',
      billingPostalCode: acc.billingPostalCode || '',
      country: acc.country,
      shippingStreet: acc.shippingStreet || '',
      shippingCity: acc.shippingCity || '',
      shippingState: acc.shippingState || '',
      shippingPostalCode: acc.shippingPostalCode || '',
      shippingCountry: acc.shippingCountry || '',
      copyBillingToShipping: false,
      website: acc.website,
      gstin: acc.gstin,
      annualRevenue: acc.annualRevenue ? String(acc.annualRevenue) : '',
      assignedTo: acc.assignedTo || EMPLOYEES[0],
      notes: acc.notes,
    });
    setFormErrors({});
    setCountrySearch('');
    setShowCountryDropdown(false);
    setShowFormModal(true);
  };

  const validateForm = (): boolean => {
    const errors: Partial<Record<keyof AccountFormState, string>> = {};
    if (!formState.name.trim()) {
      errors.name = 'Account Name is required.';
    }
    const badEmail = formState.emails.find((em) => em.trim() && !isValidEmail(em));
    if (badEmail) {
      errors.email = `"${badEmail.trim()}" is not a valid email address.`;
    }
    if (
      formState.website.trim() &&
      !/^https?:\/\/[^\s$.?#].[^\s]*$/i.test(formState.website.trim())
    ) {
      errors.website = 'Enter a valid URL starting with http:// or https://.';
    }
    if (
      formState.gstin.trim() &&
      !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i.test(formState.gstin.trim())
    ) {
      errors.gstin = 'Enter a valid 15-character Indian GSTIN (e.g. 27AABCA1234M1Z5).';
    }
    if (formState.annualRevenue.trim() && !isValidAmount(formState.annualRevenue.trim())) {
      errors.annualRevenue = 'Enter an amount with up to 2 decimal places.';
    }
    if (formState.phone.trim()) {
      const digits = formState.phone.replace(/\D/g, '');
      if (!/^\+?[\d\s()-]+$/.test(formState.phone.trim()) || digits.length < 8 || digits.length > 15) {
        errors.phone = 'Enter a valid phone number (8–15 digits, landline or mobile).';
      }
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveAccount = (e: FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    const cleanEmails = formState.emails.map((entry) => entry.trim()).filter(Boolean);
    const payload = {
      name: formState.name.trim(), type: formState.type,
      industry: formState.industry || null,
      email: cleanEmails[0] || null,
      emails: cleanEmails.map((entry, index) => ({ email: entry, primary: index === 0 })),
      phone: formState.phone.trim() || null, country: formState.country || null,
      website: formState.website.trim() || null,
      gstin: formState.gstin.trim().toUpperCase() || null,
      annualRevenue: formState.annualRevenue ? Number(formState.annualRevenue) : null,
      billingAddress: { street: formState.billingStreet, city: formState.billingCity, state: formState.billingState, postalCode: formState.billingPostalCode, country: formState.country },
      shippingAddress: { street: formState.copyBillingToShipping ? formState.billingStreet : formState.shippingStreet, city: formState.copyBillingToShipping ? formState.billingCity : formState.shippingCity, state: formState.copyBillingToShipping ? formState.billingState : formState.shippingState, postalCode: formState.copyBillingToShipping ? formState.billingPostalCode : formState.shippingPostalCode, country: formState.copyBillingToShipping ? formState.country : formState.shippingCountry },
      notes: formState.notes.trim() || null, assignedTo: formState.assignedTo || null,
    };
    const request = editingAccountId
      ? updateCrmRecord<ApiAccount>('accounts', editingAccountId, payload)
      : createCrmRecord<ApiAccount>('accounts', payload);
    void request.then(async () => {
      await reloadAccounts();
      setShowFormModal(false);
      showToast(editingAccountId ? 'Account updated successfully.' : 'Account created successfully.');
    }).catch((error) => showToast(error instanceof Error ? error.message : 'Could not save account'));
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setFilterType('All');
    setFilterIndustry('All');
    setFilterCountry('All');
    setFilterRevenueRange('All');
    setFilterCreatedDate('');
    setAppliedFilters({
      type: 'All',
      industry: 'All',
      country: 'All',
      revenueRange: 'All',
      createdDate: '',
    });
    setCurrentPage(1);
  };

  const handleApplyFilters = () => {
    setAppliedFilters({
      type: filterType,
      industry: filterIndustry,
      country: filterCountry,
      revenueRange: filterRevenueRange,
      createdDate: filterCreatedDate,
    });
    setCurrentPage(1);
    setShowFilterPanel(false);
  };

  const handleRefresh = () => {
    handleClearFilters();
    showToast('Accounts list refreshed.');
  };

  // Associated contacts handlers
  const handleAssociateSelectedContacts = () => {
    if (!selectedAccount || selectedContactIds.length === 0) return;
    void crmFetch<CrmResponse<unknown>>(`/api/v1/accounts/${selectedAccount.id}/contacts`, {
      method: 'POST', body: JSON.stringify({ contactIds: selectedContactIds }),
    }).then(async () => {
      await Promise.all(selectedContactIds.map((id) => updateCrmRecord('contacts', id, {
        accountId: selectedAccount.id,
      })));
      await reloadAccounts();
      setSelectedContactIds([]);
      setShowAddContactModal(false);
      showToast('Contacts associated successfully.');
    }).catch((error) => showToast(error instanceof Error ? error.message : 'Could not associate contacts', 'error'));
  };

  const handleCreateAndAssociateContact = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedAccount || !newContactForm.name.trim()) return;
    if (!isValidEmail(newContactForm.email) || !isValidMobile(newContactForm.phone)) {
      showToast('Enter valid contact details.', 'error');
      return;
    }
    const parts = newContactForm.name.trim().split(/\s+/);
    const payload = {
      firstName: parts[0], lastName: parts.slice(1).join(' ') || 'Unknown',
      department: newContactForm.designation.trim() || null,
      mobile: newContactForm.phone.trim() || null,
      emails: newContactForm.email.trim() ? [{ email: newContactForm.email.trim(), primary: true }] : [],
      primaryAddress: { country: newContactForm.country },
      accountId: selectedAccount.id,
    };
    void createCrmRecord<{ id: string }>('contacts', payload).then(async (response) => {
      await crmFetch<CrmResponse<unknown>>(`/api/v1/accounts/${selectedAccount.id}/contacts`, {
        method: 'POST', body: JSON.stringify({ contactIds: [response.data.id] }),
      });
      await reloadAccounts();
      setNewContactForm({ name: '', designation: '', email: '', phone: '', country: 'India' });
      setShowNewContactInline(false);
      setShowAddContactModal(false);
      showToast('Contact created and associated.');
    }).catch((error) => showToast(error instanceof Error ? error.message : 'Could not create contact', 'error'));
  };

  const handleRemoveAssociatedContact = (contact: AssociatedContact) => {
    if (!selectedAccount) return;
    if (!window.confirm(`Remove "${contact.name}" from ${selectedAccount.name}?`)) return;
    void crmFetch<CrmResponse<unknown>>(`/api/v1/accounts/${selectedAccount.id}/contacts/${contact.id}`, {
      method: 'DELETE',
    }).then(async () => {
      await updateCrmRecord('contacts', contact.id, { accountId: null });
      await reloadAccounts();
      showToast('Contact removed from account.');
    }).catch((error) => showToast(error instanceof Error ? error.message : 'Could not remove contact', 'error'));
  };

  // Notes & Documents handlers
  const handleAddNote = () => {
    if (!selectedAccount || !newNoteText.trim()) return;
    const timestamp = `${todayISO()} ${nowTimeString()}`;
    const notes = selectedAccount.notes
      ? `${selectedAccount.notes}\n\n[${timestamp}] ${newNoteText.trim()}`
      : `[${timestamp}] ${newNoteText.trim()}`;
    void updateCrmRecord<ApiAccount>('accounts', selectedAccount.id, { notes }).then(async () => {
      await reloadAccounts();
      setNewNoteText('');
      showToast('Note added successfully.');
    }).catch((error) => showToast(error instanceof Error ? error.message : 'Could not save note', 'error'));
  };

  const handleSaveEditedNote = () => {
    if (!selectedAccount) return;
    void updateCrmRecord<ApiAccount>('accounts', selectedAccount.id, { notes: mainNoteDraft }).then(async () => {
      await reloadAccounts();
      setIsEditingMainNote(false);
      showToast('Notes saved.');
    }).catch((error) => showToast(error instanceof Error ? error.message : 'Could not save notes', 'error'));
  };

  const handleUploadDocument = (e: ChangeEvent<HTMLInputElement>) => {
    e.target.value = '';
    showToast('Documents use the separate Documents module.', 'error');
  };

  const handleDeleteDocument = (doc: AccountDocument) => {
    showToast(`Documents use the separate Documents module: ${doc.name}.`, 'error');
  };

  // Import / Export handlers
  const handleImportFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (ext !== 'csv') {
      setImportError('Please select a CSV file.');
      setImportFileName('');
      setImportFile(null);
      return;
    }
    setImportFile(file);
    setImportError('');
    setImportFileName(file.name);
  };

  const handleConfirmImport = () => {
    if (!importFile) {
      setImportError('Please choose a CSV file to import.');
      return;
    }
    const body = new FormData();
    body.append('file', importFile);
    void crmFetch<CrmResponse<{ imported: number }>>('/api/v1/accounts/import', {
      method: 'POST', body,
    }).then(async (response) => {
      await reloadAccounts();
      setShowImportModal(false);
      setImportFile(null);
      setImportFileName('');
      setImportError('');
      showToast(`Imported ${response.data.imported} accounts.`);
    }).catch((error) => setImportError(error instanceof Error ? error.message : 'Could not import accounts'));
  };

  const handleConfirmExport = () => {
    if (exportFormat !== 'CSV') {
      showToast('Backend export supports CSV only.', 'error');
      return;
    }
    if (exportScope === 'all') {
      void downloadCrmCsv('/api/v1/accounts/export', 'pixtron-accounts.csv')
        .then(() => setShowExportModal(false))
        .catch((error) => showToast(error instanceof Error ? error.message : 'Could not export accounts', 'error'));
      return;
    }
    const selected = accounts.filter((item) => selectedIds.includes(item.id));
    const csv = ['name,type,industry,email,phone', ...selected.map((item) =>
      [item.name, item.type, item.industry, item.email, item.phone]
        .map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'pixtron-accounts-selected.csv';
    anchor.click();
    URL.revokeObjectURL(url);
    setShowExportModal(false);
  };

  const filteredCountries = COUNTRIES.filter((c) =>
    c.toLowerCase().includes(countrySearch.trim().toLowerCase())
  );

  /* ---------- Shared modals + toast (rendered in BOTH list and detail views) ---------- */
  const sharedModals = (
    <>
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-600">
              <Trash2 className="h-5 w-5" />
            </div>
            <h3 className="mb-1 text-base font-bold text-[#003985]">
              Delete selected accounts?
            </h3>
            <p className="mb-4 text-xs text-slate-500">
              Are you sure you want to delete <strong>{selectedIds.length}</strong>{' '}
              selected account(s)? This action cannot be undone.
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
                onClick={() => {
                  const count = selectedIds.length;
                  void Promise.all(selectedIds.map((id) => deleteCrmRecord('accounts', id))).then(async () => {
                    await reloadAccounts();
                    setSelectedIds([]);
                    setShowDeleteConfirm(false);
                    showToast(`Deleted ${count} account(s).`);
                  }).catch((error) => showToast(error instanceof Error ? error.message : 'Could not delete accounts'));
                }}
                className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[60] flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-white shadow-lg ${toast.type === 'success' ? 'bg-[#003985]' : 'bg-red-600'
            }`}
        >
          <Check size={16} />
          <span>{toast.message}</span>
        </div>
      )}

      {/* NEW / EDIT ACCOUNT MODAL */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-[#FFFFFF] shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-[#FFFFFF] px-6 py-4">
              <h2 className="text-lg font-bold text-[#003985]">
                {editingAccountId ? 'Edit Account' : 'New Account'}
              </h2>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveAccount}>
              {/* Account & Address Details (Office Phone & Fax excluded) */}
              <div>
                <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
                  Account &amp; Address Details
                </div>
                <div className="space-y-4 px-6 py-5 text-xs">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-semibold text-[#003985]">
                        Name *
                      </label>
                      <input
                        type="text"
                        placeholder="Company Name"
                        value={formState.name}
                        onChange={(e) => setFormState({ ...formState, name: sanitizeCompanyName(e.target.value) })}
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                      {formErrors.name && (
                        <p className="mt-1 text-[11px] text-red-600">{formErrors.name}</p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block font-semibold text-[#003985]">Phone</label>
                      <input
                        type="tel"
                        inputMode="tel"
                        maxLength={20}
                        placeholder="+91 22 4012 8890"
                        value={formState.phone}
                        onChange={(e) => setFormState({ ...formState, phone: sanitizePhoneInput(e.target.value) })}
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                      {formErrors.phone && (
                        <p className="mt-1 text-[11px] text-red-600">{formErrors.phone}</p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block font-semibold text-[#003985]">Website</label>
                      <input
                        type="url"
                        placeholder="https://company.com"
                        value={formState.website}
                        onChange={(e) => setFormState({ ...formState, website: e.target.value })}
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                      {formErrors.website && (
                        <p className="mt-1 text-[11px] text-red-600">{formErrors.website}</p>
                      )}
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
                          setFormState((prev) => ({ ...prev, emails: [...prev.emails, ''] }))
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0176D3] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#015ba3]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Email
                      </button>
                    </div>
                    <div className="space-y-2">
                      {formState.emails.map((em, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="email"
                            maxLength={254}
                            value={em}
                            onChange={(e) =>
                              setFormState((prev) => ({
                                ...prev,
                                emails: prev.emails.map((row, i) =>
                                  i === idx ? sanitizeEmailInput(e.target.value) : row
                                ),
                              }))
                            }
                            placeholder="info@company.com"
                            className="h-9 min-w-0 flex-1 rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                          />
                          {formState.emails.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setFormState((prev) => ({
                                  ...prev,
                                  emails: prev.emails.filter((_, i) => i !== idx),
                                }))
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

                  {/* Billing Address & Shipping Address */}
                  <div className="grid grid-cols-1 gap-4 border-t border-[#ECEBEA] pt-4 sm:grid-cols-2">
                    <div className="space-y-3 rounded-lg bg-[#F8FAFC] p-3">
                      <div className="text-xs font-bold text-[#003985]">Billing Address</div>
                      <div>
                        <label className="mb-1 block font-semibold text-[#003985]">Street</label>
                        <textarea
                          rows={2}
                          value={formState.billingStreet}
                          onChange={(e) =>
                            setFormState({ ...formState, billingStreet: e.target.value })
                          }
                          placeholder="Street address"
                          className="w-full rounded-lg border border-[#DDDBDA] bg-white px-3 py-2 text-xs text-[#003985] outline-none focus:border-[#003985]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="mb-1 block font-semibold text-[#003985]">City</label>
                          <input
                            type="text"
                            value={formState.billingCity}
                            onChange={(e) =>
                              setFormState({ ...formState, billingCity: e.target.value })
                            }
                            placeholder="City"
                            className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-[#003985]">
                            State/Region
                          </label>
                          <input
                            type="text"
                            value={formState.billingState}
                            onChange={(e) =>
                              setFormState({ ...formState, billingState: e.target.value })
                            }
                            placeholder="State / Region"
                            className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="mb-1 block font-semibold text-[#003985]">
                            Postal Code
                          </label>
                          <input
                            type="text"
                            value={formState.billingPostalCode}
                            onChange={(e) =>
                              setFormState({ ...formState, billingPostalCode: e.target.value })
                            }
                            placeholder="Postal Code"
                            className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                          />
                        </div>
                        <div className="relative">
                          <label className="mb-1 block font-semibold text-[#003985]">Country</label>
                          <button
                            type="button"
                            onClick={() => setShowCountryDropdown((p) => !p)}
                            className="flex h-9 w-full items-center justify-between rounded-lg border border-[#DDDBDA] bg-white px-2.5 text-left text-xs text-[#003985] focus:border-[#003985] focus:outline-none"
                          >
                            <span className="truncate">{formState.country}</span>
                            <ChevronDown size={14} className="shrink-0 text-slate-400" />
                          </button>
                          {showCountryDropdown && (
                            <div className="absolute z-40 mt-1 w-full rounded-lg border border-[#DDDBDA] bg-white p-1.5 shadow-lg">
                              <input
                                type="text"
                                placeholder="Search country..."
                                value={countrySearch}
                                onChange={(e) => setCountrySearch(e.target.value)}
                                className="mb-1.5 w-full rounded border border-[#DDDBDA] px-2 py-1 text-xs focus:border-[#003985] focus:outline-none"
                              />
                              <div className="max-h-36 overflow-y-auto">
                                {filteredCountries.map((c) => (
                                  <button
                                    key={c}
                                    type="button"
                                    onClick={() => {
                                      setFormState({ ...formState, country: c });
                                      setShowCountryDropdown(false);
                                    }}
                                    className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs ${formState.country === c
                                      ? 'bg-[#003985]/10 font-semibold text-[#003985]'
                                      : 'hover:bg-[#F3F3F3]'
                                      }`}
                                  >
                                    <span>{c}</span>
                                    {formState.country === c && <Check size={12} />}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 rounded-lg bg-[#F8FAFC] p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#003985]">Shipping Address</span>
                        <label className="flex items-center gap-1.5 text-[11px] font-medium text-[#444444]">
                          <input
                            type="checkbox"
                            checked={formState.copyBillingToShipping}
                            onChange={(e) =>
                              setFormState({
                                ...formState,
                                copyBillingToShipping: e.target.checked,
                              })
                            }
                            className="h-3.5 w-3.5 accent-[#003985]"
                          />
                          Copy from Billing
                        </label>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-[#003985]">Street</label>
                        <textarea
                          rows={2}
                          value={
                            formState.copyBillingToShipping
                              ? formState.billingStreet
                              : formState.shippingStreet
                          }
                          onChange={(e) =>
                            setFormState({ ...formState, shippingStreet: e.target.value })
                          }
                          disabled={formState.copyBillingToShipping}
                          placeholder="Shipping street address"
                          className="w-full rounded-lg border border-[#DDDBDA] bg-white px-3 py-2 text-xs text-[#003985] outline-none focus:border-[#003985] disabled:bg-[#F3F3F3]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="mb-1 block font-semibold text-[#003985]">City</label>
                          <input
                            type="text"
                            value={
                              formState.copyBillingToShipping
                                ? formState.billingCity
                                : formState.shippingCity
                            }
                            onChange={(e) =>
                              setFormState({ ...formState, shippingCity: e.target.value })
                            }
                            disabled={formState.copyBillingToShipping}
                            placeholder="City"
                            className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985] disabled:bg-[#F3F3F3]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-[#003985]">
                            State/Region
                          </label>
                          <input
                            type="text"
                            value={
                              formState.copyBillingToShipping
                                ? formState.billingState
                                : formState.shippingState
                            }
                            onChange={(e) =>
                              setFormState({ ...formState, shippingState: e.target.value })
                            }
                            disabled={formState.copyBillingToShipping}
                            placeholder="State / Region"
                            className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985] disabled:bg-[#F3F3F3]"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="mb-1 block font-semibold text-[#003985]">
                            Postal Code
                          </label>
                          <input
                            type="text"
                            value={
                              formState.copyBillingToShipping
                                ? formState.billingPostalCode
                                : formState.shippingPostalCode
                            }
                            onChange={(e) =>
                              setFormState({ ...formState, shippingPostalCode: e.target.value })
                            }
                            disabled={formState.copyBillingToShipping}
                            placeholder="Postal Code"
                            className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985] disabled:bg-[#F3F3F3]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold text-[#003985]">Country</label>
                          <select
                            value={
                              formState.copyBillingToShipping
                                ? formState.country
                                : formState.shippingCountry
                            }
                            onChange={(e) =>
                              setFormState({ ...formState, shippingCountry: e.target.value })
                            }
                            disabled={formState.copyBillingToShipping}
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

                  {/* Description & Assigned To */}
                  <div className="grid grid-cols-1 gap-4 border-t border-[#ECEBEA] pt-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block font-semibold text-[#003985]">
                        Description
                      </label>
                      <textarea
                        rows={3}
                        placeholder="Account description / notes..."
                        value={formState.notes}
                        onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                        className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-semibold text-[#003985]">
                        Assigned To
                      </label>
                      <select
                        value={formState.assignedTo}
                        onChange={(e) =>
                          setFormState({ ...formState, assignedTo: e.target.value })
                        }
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      >
                        {EMPLOYEES.map((emp) => (
                          <option key={emp} value={emp}>
                            {emp}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Business Details (Employees, Member of & Campaign excluded) */}
              <div>
                <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
                  Business Details
                </div>
                <div className="grid grid-cols-1 gap-4 px-6 py-5 text-xs sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">Type</label>
                    <select
                      value={formState.type}
                      onChange={(e) =>
                        setFormState({ ...formState, type: e.target.value as AccountType })
                      }
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                    >
                      {ACCOUNT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">Industry</label>
                    <select
                      value={formState.industry}
                      onChange={(e) =>
                        setFormState({ ...formState, industry: e.target.value as IndustryOption })
                      }
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                    >
                      {INDUSTRY_OPTIONS.map((ind) => (
                        <option key={ind} value={ind}>
                          {ind}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">
                      Annual Revenue (₹)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="10000000"
                      value={formState.annualRevenue}
                      onChange={(e) =>
                        setFormState({ ...formState, annualRevenue: sanitizeAmount(e.target.value) })
                      }
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                    />
                    {formErrors.annualRevenue && (
                      <p className="mt-1 text-[11px] text-red-600">{formErrors.annualRevenue}</p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">GSTIN</label>
                    <input
                      type="text"
                      placeholder="27AABCA1234M1Z5"
                      value={formState.gstin}
                      onChange={(e) => setFormState({ ...formState, gstin: e.target.value })}
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] uppercase outline-none focus:border-[#003985]"
                    />
                    {formErrors.gstin && (
                      <p className="mt-1 text-[11px] text-red-600">{formErrors.gstin}</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4 text-xs">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="rounded-lg px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#ED691D] px-5 py-2 font-semibold text-white shadow-sm hover:bg-[#d65b15]"
                >
                  {editingAccountId ? 'Save Changes' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IMPORT ACCOUNTS MODAL */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#D4D4D4] px-5 py-3.5">
              <h3 className="text-sm font-bold text-[#003985]">Import Accounts</h3>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                aria-label="Close"
                className="rounded p-1 text-slate-400 hover:bg-[#F3F3F3]"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-4 p-5 text-xs">
              <input
                ref={importInputRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={handleImportFileChange}
              />
              <div
                onClick={() => importInputRef.current?.click()}
                className="cursor-pointer rounded-lg border-2 border-dashed border-[#D4D4D4] bg-[#F8FAFC] p-6 text-center hover:border-[#003985]"
              >
                <FileSpreadsheet size={28} className="mx-auto mb-2 text-[#003985]" />
                <p className="font-semibold text-[#003985]">Click to upload a CSV file (.csv)</p>
                {importFileName && (
                  <p className="mt-1.5 font-medium text-emerald-700">Selected: {importFileName}</p>
                )}
              </div>
              {importError && <p className="text-red-600">{importError}</p>}

              <div className="rounded-md border border-[#D4D4D4] bg-[#F8FAFC] p-3">
                <p className="mb-1.5 flex items-center gap-1 font-semibold text-[#003985]">
                  <Sparkles size={12} /> Sample Data Preview
                </p>
                <div className="overflow-x-auto text-[11px] text-slate-600">
                  Account Name | Type | Industry | Country | GSTIN | Annual Revenue
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#D4D4D4] pt-3">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="rounded-md border border-[#D4D4D4] px-4 py-2 font-medium text-slate-600 hover:bg-[#F3F3F3]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  className="rounded-md bg-[#ED691D] px-4 py-2 font-semibold text-white hover:bg-[#d65b15]"
                >
                  Import
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EXPORT ACCOUNTS MODAL */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#D4D4D4] px-5 py-3.5">
              <h3 className="text-sm font-bold text-[#003985]">Export Accounts</h3>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                aria-label="Close"
                className="rounded p-1 text-slate-400 hover:bg-[#F3F3F3]"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-4 p-5 text-xs">
              <div>
                <label className="mb-1.5 block font-semibold text-[#003985]">Format</label>
                <div className="flex gap-3">
                  {(['CSV', 'Excel'] as const).map((fmt) => (
                    <label key={fmt} className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="radio"
                        name="exportFormat"
                        checked={exportFormat === fmt}
                        onChange={() => setExportFormat(fmt)}
                      />
                      <span>{fmt}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block font-semibold text-[#003985]">Scope</label>
                <div className="space-y-1.5">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="radio"
                      name="exportScope"
                      checked={exportScope === 'all'}
                      onChange={() => setExportScope('all')}
                    />
                    <span>Export All Accounts ({filteredAccounts.length})</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="radio"
                      name="exportScope"
                      disabled={selectedIds.length === 0}
                      checked={exportScope === 'selected'}
                      onChange={() => setExportScope('selected')}
                    />
                    <span className={selectedIds.length === 0 ? 'text-slate-400' : ''}>
                      Export Selected Accounts ({selectedIds.length})
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#D4D4D4] pt-3">
                <button
                  type="button"
                  onClick={() => setShowExportModal(false)}
                  className="rounded-md border border-[#D4D4D4] px-4 py-2 font-medium text-slate-600 hover:bg-[#F3F3F3]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmExport}
                  className="rounded-md bg-[#ED691D] px-4 py-2 font-semibold text-white hover:bg-[#d65b15]"
                >
                  Export
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );

  // ==========================
  // ACCOUNT DETAILS VIEW
  // ==========================
  if (selectedAccount) {
    const sa = selectedAccount;
    const telLink = sa.phone ? `tel:${sa.phone.replace(/\s/g, '')}` : '';
    const noteBlocks = sa.notes.split(/\n\n+/).filter((n) => n.trim());
    const siteLabel = sa.website.replace(/^https?:\/\//, '');

    const accountQuotations = ACCOUNT_QUOTATIONS[sa.id] ?? [];

    const tabCount: Partial<Record<DetailsTab, number>> = {
      'Associated Contacts': sa.associatedContacts.length,
      'Business History': sa.history.length,
      Notes: noteBlocks.length,
      Documents: sa.documents.length,
      Quotations: accountQuotations.length,
    };

    const openAddContact = () => {
      setContactSearch('');
      setSelectedContactIds([]);
      setShowNewContactInline(false);
      setShowAddContactModal(true);
    };

    const Field = ({ label, value }: { label: string; value: string }) => (
      <div className="border-b border-[#EEF0F3] pb-2.5">
        <p className="text-[11px] font-medium text-[#5C5C5C]">{label}</p>
        <p className="mt-0.5 text-[13px] font-semibold text-[#003985]">{value || '—'}</p>
      </div>
    );

    return (
      <div className="min-h-full space-y-4 bg-[#F3F3F3] p-4 font-['Ubuntu',sans-serif] text-[#1E293B] sm:p-6">
        {/* Back link */}
        <button
          type="button"
          onClick={() => setSelectedAccountId(null)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C5C5C] transition hover:text-[#003985]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Accounts
        </button>

        {/* Profile header */}
        <div className="rounded-2xl border border-[#DDDBDA] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-[#E6F1FB] text-lg font-bold text-[#003985]">
                  {accountPhotos[sa.id] ? (
                    <img
                      src={accountPhotos[sa.id]}
                      alt={sa.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getInitials(sa.name)
                  )}
                </div>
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
                  onChange={(e) => handlePhotoChange(e, sa.id)}
                />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-xl font-bold text-[#003985]">{sa.name}</h1>
                <p className="mt-0.5 font-mono text-[11px] font-semibold text-[#5C5C5C]">{sa.recordNo}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C5C5C]">
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5" />
                    {sa.type}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Factory className="h-3.5 w-3.5" />
                    {sa.industry}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {sa.country}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-3 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="text-[#0176D3] hover:underline"
                  >
                    {accountPhotos[sa.id] ? 'Change photo' : 'Choose photo'}
                  </button>
                  {accountPhotos[sa.id] && (
                    <button
                      type="button"
                      onClick={() => {
                        setAccountPhotos((p) => {
                          const next = { ...p };
                          delete next[sa.id];
                          return next;
                        });
                        showToast('Photo removed.');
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
                onClick={() => openEditAccountModal(sa)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDDBDA] bg-white px-3 py-2 text-xs font-semibold text-[#003985] transition hover:bg-[#F4F6F9]"
              >
                <PencilLine className="h-3.5 w-3.5" />
                Edit Account
              </button>
              <button
                type="button"
                onClick={openAddContact}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#d65b15]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Add Contact
              </button>
            </div>
          </div>
        </div>

        {/* Body: sidebar + main */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* Sidebar */}
          <aside className="space-y-4">
            <div className="rounded-2xl border border-[#DDDBDA] bg-white p-4 shadow-xs">
              <h2 className="mb-1 text-sm font-bold text-[#003985]">Contact information</h2>
              <div className="divide-y divide-[#EEF0F3]">
                <InfoRow
                  icon={Mail}
                  label="Email"
                  value={sa.email}
                  href={sa.email ? `mailto:${sa.email}` : undefined}
                />
                <InfoRow icon={Phone} label="Phone" value={sa.phone} href={telLink || undefined} />
                <InfoRow icon={Globe} label="Website" value={siteLabel} href={sa.website || undefined} />
                <InfoRow icon={ReceiptText} label="GSTIN" value={sa.gstin} />
                <InfoRow icon={MapPin} label="Country" value={sa.country} />
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#EEF0F3] pt-3">
                <a
                  href={sa.email ? `mailto:${sa.email}` : undefined}
                  aria-disabled={!sa.email}
                  className={`flex flex-col items-center gap-1 rounded-lg border border-[#DDDBDA] py-2 text-[11px] font-semibold transition ${sa.email ? 'text-[#0176D3] hover:bg-[#E8F1FB]' : 'pointer-events-none text-slate-300'
                    }`}
                >
                  <Mail className="h-4 w-4" />
                  Email
                </a>
                <a
                  href={telLink || undefined}
                  aria-disabled={!sa.phone}
                  className={`flex flex-col items-center gap-1 rounded-lg border border-[#DDDBDA] py-2 text-[11px] font-semibold transition ${sa.phone ? 'text-[#003985] hover:bg-[#F4F6F9]' : 'pointer-events-none text-slate-300'
                    }`}
                >
                  <Phone className="h-4 w-4" />
                  Call
                </a>
                <a
                  href={sa.website || undefined}
                  target="_blank"
                  rel="noreferrer"
                  aria-disabled={!sa.website}
                  className={`flex flex-col items-center gap-1 rounded-lg border border-[#DDDBDA] py-2 text-[11px] font-semibold transition ${sa.website ? 'text-emerald-700 hover:bg-emerald-50' : 'pointer-events-none text-slate-300'
                    }`}
                >
                  <Globe className="h-4 w-4" />
                  Website
                </a>
              </div>
            </div>

            <div className="rounded-2xl border border-[#DDDBDA] bg-white p-4 shadow-xs">
              <h2 className="mb-1 text-sm font-bold text-[#003985]">Business details</h2>
              <div className="divide-y divide-[#EEF0F3]">
                <InfoRow icon={Building2} label="Account type" value={sa.type} />
                <InfoRow icon={Factory} label="Industry" value={sa.industry} />
                <InfoRow icon={IndianRupee} label="Annual revenue" value={formatShortINR(sa.annualRevenue)} />
                <InfoRow icon={Users} label="Assigned to" value={sa.assignedTo || ''} />
              </div>
            </div>

            <div className="rounded-2xl border border-[#DDDBDA] bg-white p-4 shadow-xs">
              <h2 className="mb-1 text-sm font-bold text-[#003985]">Addresses</h2>
              <div className="divide-y divide-[#EEF0F3]">
                <InfoRow
                  icon={MapPin}
                  label="Billing address"
                  value={[sa.billingStreet, sa.billingCity, sa.billingState, sa.billingPostalCode, sa.country]
                    .filter(Boolean)
                    .join(', ')}
                />
                <InfoRow
                  icon={MapPin}
                  label="Shipping address"
                  value={[sa.shippingStreet, sa.shippingCity, sa.shippingState, sa.shippingPostalCode, sa.shippingCountry]
                    .filter(Boolean)
                    .join(', ')}
                />
                <InfoRow
                  icon={Mail}
                  label="All emails"
                  value={(sa.emails ?? []).filter(Boolean).join(', ')}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-[#DDDBDA] bg-white p-4 shadow-xs">
              <h2 className="mb-1 text-sm font-bold text-[#003985]">Record</h2>
              <div className="divide-y divide-[#EEF0F3]">
                <InfoRow icon={FileText} label="Account ID" value={sa.recordNo} />
                <InfoRow icon={Clock} label="Created" value={formatDate(sa.createdAt)} />
                <InfoRow icon={Clock} label="Last updated" value={formatDate(sa.updatedAt)} />
              </div>
            </div>
          </aside>

          {/* Main */}
          <div className="min-w-0 space-y-4">
            {/* Stat tiles */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  { label: 'Contacts', value: sa.associatedContacts.length, tab: 'Associated Contacts', Icon: Users, tone: 'bg-[#FDEBDD] text-[#ED691D]' },
                  { label: 'Activity', value: sa.history.length, tab: 'Business History', Icon: History, tone: 'bg-[#E6F1FB] text-[#003985]' },
                  { label: 'Documents', value: sa.documents.length, tab: 'Documents', Icon: FileText, tone: 'bg-[#E1F5EE] text-[#085041]' },
                  { label: 'Quotations', value: accountQuotations.length, tab: 'Quotations', Icon: ReceiptText, tone: 'bg-[#FFF4D6] text-[#9A6200]' },
                ] as { label: string; value: number; tab: DetailsTab; Icon: LucideIcon; tone: string }[]
              ).map(({ label, value, tab, Icon, tone }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setDetailsTab(tab)}
                  className="flex items-center gap-3 rounded-2xl border border-[#DDDBDA] bg-white p-4 text-left shadow-xs transition hover:border-[#003985]/40"
                >
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-xl font-bold leading-none text-[#003985]">{value}</span>
                    <span className="mt-1 block text-[11px] font-medium text-[#5C5C5C]">{label}</span>
                  </span>
                </button>
              ))}
            </div>

            {/* Tabs card */}
            <div className="rounded-2xl border border-[#DDDBDA] bg-white shadow-xs">
              <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-[#DDDBDA] px-3">
                {DETAIL_TABS.map((t) => {
                  const active = detailsTab === t;
                  const count = tabCount[t];
                  return (
                    <button
                      key={t}
                      role="tab"
                      aria-selected={active}
                      type="button"
                      onClick={() => setDetailsTab(t)}
                      className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-3 text-xs font-semibold transition ${active
                        ? 'border-[#ED691D] text-[#003985]'
                        : 'border-transparent text-[#5C5C5C] hover:text-[#003985]'
                        }`}
                    >
                      {t}
                      {count !== undefined && count > 0 && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${active ? 'bg-[#ED691D] text-white' : 'bg-[#EEF0F3] text-[#5C5C5C]'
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
                {/* OVERVIEW */}
                {detailsTab === 'Overview' && (
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
                    <div className="space-y-5">
                      <section>
                        <h3 className="mb-3 text-sm font-bold text-[#003985]">Company profile</h3>
                        <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                          <Field label="Account name" value={sa.name} />
                          <Field label="Account type" value={sa.type} />
                          <Field label="Industry" value={sa.industry} />
                          <Field label="Country" value={sa.country} />
                          <Field label="Created" value={formatDate(sa.createdAt)} />
                          <Field label="Last updated" value={formatDate(sa.updatedAt)} />
                        </div>
                      </section>
                      <section>
                        <h3 className="mb-2 text-sm font-bold text-[#003985]">About</h3>
                        {sa.notes ? (
                          <p className="whitespace-pre-line rounded-xl bg-[#F8FAFC] p-3.5 text-[13px] leading-relaxed text-[#444444] ring-1 ring-[#EEF0F3]">
                            {noteBlocks[0]}
                          </p>
                        ) : (
                          <EmptyState
                            icon={NotebookPen}
                            title="No summary yet"
                            hint="Edit this account to add a short description."
                          />
                        )}
                      </section>
                    </div>

                    <div className="space-y-5">
                      <section>
                        <div className="mb-2 flex items-center justify-between">
                          <h3 className="text-sm font-bold text-[#003985]">Key contacts</h3>
                          {sa.associatedContacts.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setDetailsTab('Associated Contacts')}
                              className="text-[11px] font-semibold text-[#0176D3] hover:underline"
                            >
                              View all
                            </button>
                          )}
                        </div>
                        {sa.associatedContacts.length === 0 ? (
                          <EmptyState
                            icon={Users}
                            title="No contacts yet"
                            hint="Use Add Contact to link the people you deal with here."
                          />
                        ) : (
                          <ul className="divide-y divide-[#EEF0F3] rounded-xl border border-[#DDDBDA]">
                            {sa.associatedContacts.slice(0, 4).map((c) => (
                              <li key={c.id} className="flex items-center gap-3 px-3.5 py-2.5">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#003985] text-[10px] font-bold text-white">
                                  {getInitials(c.name)}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-[13px] font-semibold text-[#003985]">{c.name}</p>
                                  <p className="truncate text-[11px] text-[#5C5C5C]">{c.designation}</p>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </section>

                      <section>
                        <div className="mb-2 flex items-center justify-between">
                          <h3 className="text-sm font-bold text-[#003985]">Recent activity</h3>
                          <button
                            type="button"
                            onClick={() => setDetailsTab('Business History')}
                            className="text-[11px] font-semibold text-[#0176D3] hover:underline"
                          >
                            View all
                          </button>
                        </div>
                        <ul className="space-y-2">
                          {sa.history.slice(0, 2).map((h) => (
                            <li key={h.id} className="flex items-start gap-3 rounded-xl bg-[#F8FAFC] p-3 ring-1 ring-[#EEF0F3]">
                              <History className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#005e85]" />
                              <div>
                                <p className="text-[13px] font-medium text-[#003985]">{h.description}</p>
                                <p className="mt-0.5 text-[11px] text-[#5C5C5C]">
                                  {formatDate(h.date)}, {h.time} • {h.employee}
                                </p>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </section>
                    </div>
                  </div>
                )}

                {/* ASSOCIATED CONTACTS */}
                {detailsTab === 'Associated Contacts' &&
                  (sa.associatedContacts.length === 0 ? (
                    <EmptyState
                      icon={Users}
                      title="No contacts yet"
                      hint="Use Add Contact to link the people you deal with at this company."
                    />
                  ) : (
                    <ul className="divide-y divide-[#EEF0F3] rounded-xl border border-[#DDDBDA]">
                      {sa.associatedContacts.map((c) => (
                        <li
                          key={c.id}
                          className="flex flex-col gap-2 p-3.5 md:flex-row md:items-center md:gap-4"
                        >
                          <div className="flex min-w-0 items-center gap-3 md:w-1/3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#003985] text-xs font-bold text-white">
                              {getInitials(c.name)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-semibold text-[#0176D3]">{c.name}</p>
                              <p className="truncate text-[11px] text-[#5C5C5C]">{c.designation}</p>
                            </div>
                          </div>
                          <p className="flex min-w-0 items-center gap-2 text-[12px] text-[#444444] md:w-1/3">
                            <Mail className="h-3.5 w-3.5 shrink-0 text-[#005e85]" />
                            <span className="truncate">{c.email || 'Not added'}</span>
                          </p>
                          <p className="flex items-center gap-2 text-[12px] text-[#444444] md:flex-1">
                            <Phone className="h-3.5 w-3.5 shrink-0 text-[#005e85]" />
                            {c.phone || 'Not added'}
                          </p>
                          <button
                            type="button"
                            aria-label={`Remove ${c.name}`}
                            title="Remove contact"
                            onClick={() => handleRemoveAssociatedContact(c)}
                            className="self-end rounded-md p-1.5 text-red-600 hover:bg-red-50 md:self-auto"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ))}

                {/* BUSINESS HISTORY */}
                {detailsTab === 'Business History' && (
                  <ol>
                    {sa.history.map((item, idx) => {
                      const d = new Date(item.date);
                      const valid = !Number.isNaN(d.getTime());
                      return (
                        <li key={item.id} className="flex gap-4">
                          <div className="w-12 shrink-0 pt-0.5 text-center">
                            <p className="text-lg font-bold leading-none text-[#003985]">
                              {valid ? d.getDate() : '—'}
                            </p>
                            <p className="mt-1 text-[10px] font-semibold uppercase text-[#5C5C5C]">
                              {valid ? d.toLocaleDateString('en-IN', { month: 'short' }) : ''}
                            </p>
                          </div>
                          <div
                            className={`min-w-0 flex-1 border-l-2 border-[#EEF0F3] pl-4 ${idx === sa.history.length - 1 ? 'pb-0' : 'pb-5'
                              }`}
                          >
                            <p className="text-[13px] font-semibold text-[#003985]">{item.description}</p>
                            <p className="mt-0.5 text-[11px] text-[#5C5C5C]">
                              {item.time} • {item.employee}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}

                {/* NOTES */}
                {detailsTab === 'Notes' && (
                  <div className="space-y-4">
                    <div className="rounded-xl bg-[#F8FAFC] p-3 ring-1 ring-[#EEF0F3]">
                      <textarea
                        rows={2}
                        value={newNoteText}
                        onChange={(e) => setNewNoteText(e.target.value)}
                        placeholder="Write a note about this account..."
                        className="w-full resize-none rounded-lg border border-[#DDDBDA] bg-white px-3 py-2 text-xs outline-none focus:border-[#003985]"
                      />
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          disabled={!newNoteText.trim()}
                          onClick={handleAddNote}
                          className="rounded-lg bg-[#003985] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#002b66] disabled:opacity-40"
                        >
                          Add note
                        </button>
                      </div>
                    </div>

                    {isEditingMainNote ? (
                      <div className="space-y-2">
                        <textarea
                          rows={6}
                          value={mainNoteDraft}
                          onChange={(e) => setMainNoteDraft(e.target.value)}
                          className="w-full rounded-lg border border-[#DDDBDA] p-3 text-xs outline-none focus:border-[#003985]"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setIsEditingMainNote(false)}
                            className="rounded-lg px-3 py-1.5 font-semibold text-slate-600"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveEditedNote}
                            className="rounded-lg bg-[#ED691D] px-3 py-1.5 font-semibold text-white"
                          >
                            Save notes
                          </button>
                        </div>
                      </div>
                    ) : noteBlocks.length === 0 ? (
                      <EmptyState
                        icon={NotebookPen}
                        title="No notes yet"
                        hint="Notes you add here stay with this account."
                      />
                    ) : (
                      <div className="space-y-2.5">
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setMainNoteDraft(sa.notes);
                              setIsEditingMainNote(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#DDDBDA] px-2.5 py-1 text-[11px] font-semibold text-[#003985] hover:bg-[#F4F6F9]"
                          >
                            <PencilLine className="h-3 w-3" />
                            Edit all notes
                          </button>
                        </div>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          {noteBlocks.map((n, i) => (
                            <div
                              key={i}
                              className="whitespace-pre-line rounded-xl border border-[#F1E3A8] bg-[#FFF9E6] p-3.5 text-[13px] leading-relaxed text-[#4A4220]"
                            >
                              {n}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* DOCUMENTS */}
                {detailsTab === 'Documents' && (
                  <div>
                    <input ref={docInputRef} type="file" className="hidden" onChange={handleUploadDocument} />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      <button
                        type="button"
                        onClick={() => docInputRef.current?.click()}
                        className="flex min-h-[112px] flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#003985]/30 bg-[#F4F6F9] text-xs font-semibold text-[#003985] transition hover:bg-[#E8F1FB]"
                      >
                        <CloudUpload className="h-6 w-6" />
                        Upload a document
                        <span className="font-normal text-[#5C5C5C]">Contracts, quotes, GST certificates</span>
                      </button>
                      {sa.documents.map((d) => (
                        <div
                          key={d.id}
                          className="relative flex min-h-[112px] flex-col justify-between rounded-xl border border-[#DDDBDA] p-3.5"
                        >
                          <div className="flex items-start justify-between">
                            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#E8F1FB] text-[#0176D3]">
                              <FileText className="h-5 w-5" />
                            </span>
                            <button
                              type="button"
                              aria-label="Delete document"
                              title="Delete document"
                              onClick={() => handleDeleteDocument(d)}
                              className="rounded-md p-1.5 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div>
                            <p className="truncate text-[13px] font-semibold text-[#003985]">{d.name}</p>
                            <p className="text-[11px] text-[#5C5C5C]">
                              {d.size} • {formatDate(d.uploadedAt)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                    {sa.documents.length === 0 && (
                      <p className="mt-3 text-center text-[11px] text-[#5C5C5C]">
                        No documents yet. Uploaded files will appear next to the upload tile.
                      </p>
                    )}
                  </div>
                )}

                {/* QUOTATIONS */}
                {detailsTab === 'Quotations' && (
                  <div>
                    {accountQuotations.length === 0 ? (
                      <EmptyState
                        icon={ReceiptText}
                        title="No quotations yet"
                        hint={`No quotations are linked to ${sa.name} yet.`}
                      />
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-[#DDDBDA]">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-[#DDDBDA] bg-[#F3F3F3] text-[11px] font-semibold text-[#003985]">
                            <tr className="divide-x divide-[#D4D4D4]">
                              <th className="px-4 py-2.5">Quotation No.</th>
                              <th className="px-4 py-2.5">Subject</th>
                              <th className="px-4 py-2.5">Date</th>
                              <th className="px-4 py-2.5">Valid Until</th>
                              <th className="px-4 py-2.5">Amount (₹)</th>
                              <th className="px-4 py-2.5">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EEF0F3] bg-white">
                            {accountQuotations.map((qt) => (
                              <tr key={qt.id} className="hover:bg-[#F8FAFC]">
                                <td className="px-4 py-3 font-semibold text-black">
                                  {qt.quotationNumber}
                                </td>
                                <td className="px-4 py-3 font-medium text-black">
                                  {qt.title}
                                </td>
                                <td className="px-4 py-3 text-black">
                                  {formatDate(qt.date)}
                                </td>
                                <td className="px-4 py-3 text-black">
                                  {formatDate(qt.validUntil)}
                                </td>
                                <td className="px-4 py-3 font-semibold text-black">
                                  {formatINR(qt.amount)}
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${qt.status === 'Approved'
                                      ? 'bg-emerald-100 text-emerald-700'
                                      : qt.status === 'Pending Approval'
                                        ? 'bg-amber-100 text-amber-800'
                                        : qt.status === 'Sent'
                                          ? 'bg-[#E6F1FB] text-black'
                                          : 'bg-slate-100 text-slate-700'
                                      }`}
                                  >
                                    {qt.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Add Contact Modal */}
        {showAddContactModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-[#D4D4D4] px-5 py-3.5">
                <h3 className="text-sm font-bold text-[#003985]">
                  {showNewContactInline ? 'Create & Associate Contact' : 'Associate Existing Contacts'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddContactModal(false)}
                  aria-label="Close"
                  className="rounded p-1 text-slate-400 hover:bg-[#F3F3F3] hover:text-slate-700"
                >
                  <X size={16} />
                </button>
              </div>

              {!showNewContactInline ? (
                <div className="p-5">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="relative flex-1">
                      <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search contacts..."
                        value={contactSearch}
                        onChange={(e) => setContactSearch(e.target.value)}
                        className="w-full rounded-md border border-[#D4D4D4] py-2 pl-8 pr-3 text-xs focus:border-[#003985] focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowNewContactInline(true)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#003985] px-3 py-2 text-xs font-semibold text-[#003985] hover:bg-[#003985]/5"
                    >
                      <Plus size={14} />
                      New Contact
                    </button>
                  </div>

                  <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-md border border-[#D4D4D4] p-2">
                    {AVAILABLE_EXISTING_CONTACTS.filter(
                      (c) =>
                        c.name.toLowerCase().includes(contactSearch.toLowerCase()) ||
                        c.email.toLowerCase().includes(contactSearch.toLowerCase())
                    ).map((c) => {
                      const alreadyLinked = sa.associatedContacts.some((ex) => ex.id === c.id);
                      const checked = selectedContactIds.includes(c.id);
                      return (
                        <label
                          key={c.id}
                          className={`flex cursor-pointer items-center justify-between rounded px-3 py-2 text-xs ${alreadyLinked ? 'bg-slate-100 opacity-60' : 'hover:bg-[#F3F3F3]'
                            }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              disabled={alreadyLinked}
                              checked={checked || alreadyLinked}
                              onChange={() =>
                                setSelectedContactIds((prev) =>
                                  prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                                )
                              }
                            />
                            <div>
                              <p className="font-semibold text-slate-800">{c.name}</p>
                              <p className="text-[11px] text-slate-500">
                                {c.designation} • {c.email}
                              </p>
                            </div>
                          </div>
                          {alreadyLinked && (
                            <span className="text-[11px] font-medium text-slate-500">Linked</span>
                          )}
                        </label>
                      );
                    })}
                  </div>

                  <div className="mt-4 flex justify-end gap-2 border-t border-[#D4D4D4] pt-3">
                    <button
                      type="button"
                      onClick={() => setShowAddContactModal(false)}
                      className="rounded-md border border-[#D4D4D4] px-4 py-2 text-xs font-medium text-slate-600 hover:bg-[#F3F3F3]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleAssociateSelectedContacts}
                      disabled={selectedContactIds.length === 0}
                      className="rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d65b15] disabled:opacity-50"
                    >
                      Associate
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleCreateAndAssociateContact} className="space-y-3 p-5 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block font-semibold text-[#003985]">Full Name *</label>
                      <input
                        required
                        type="text"
                        placeholder="John Smith"
                        value={newContactForm.name}
                        onChange={(e) => setNewContactForm({ ...newContactForm, name: sanitizePersonName(e.target.value) })}
                        className="w-full rounded-md border border-[#D4D4D4] px-3 py-2 focus:border-[#003985] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-[#003985]">Designation</label>
                      <input
                        type="text"
                        placeholder="Director"
                        value={newContactForm.designation}
                        onChange={(e) => setNewContactForm({ ...newContactForm, designation: e.target.value })}
                        className="w-full rounded-md border border-[#D4D4D4] px-3 py-2 focus:border-[#003985] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-[#003985]">Email</label>
                      <input
                        type="email"
                        maxLength={254}
                        placeholder="john@company.com"
                        value={newContactForm.email}
                        onChange={(e) => setNewContactForm({ ...newContactForm, email: sanitizeEmailInput(e.target.value) })}
                        className="w-full rounded-md border border-[#D4D4D4] px-3 py-2 focus:border-[#003985] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-[#003985]">Phone</label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        placeholder="9876543210"
                        value={newContactForm.phone}
                        onChange={(e) => setNewContactForm({ ...newContactForm, phone: sanitizeMobile(e.target.value) })}
                        className="w-full rounded-md border border-[#D4D4D4] px-3 py-2 focus:border-[#003985] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 border-t border-[#D4D4D4] pt-3">
                    <button
                      type="button"
                      onClick={() => setShowNewContactInline(false)}
                      className="rounded-md border border-[#D4D4D4] px-4 py-2 font-medium text-slate-600 hover:bg-[#F3F3F3]"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      className="rounded-md bg-[#ED691D] px-4 py-2 font-semibold text-white hover:bg-[#d65b15]"
                    >
                      Create &amp; Associate
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {sharedModals}
      </div>
    );
  }

  // ==========================
  // MAIN ACCOUNTS LIST VIEW
  // ==========================
  return (
    <div className="space-y-3 font-['Ubuntu',sans-serif] text-[#1E293B]">
      {apiError && <p className="text-xs text-red-700">Accounts: {apiError}</p>}
      {/* 1. ACCOUNTS PAGE MAIN SECTION */}
      <div className="px-1">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#003985]">Accounts</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setImportFileName('');
                setImportError('');
                setShowImportModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3.5 py-2 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3]"
            >
              <Upload size={14} />
              Import
            </button>
            <button
              type="button"
              onClick={() => {
                setExportScope(selectedIds.length > 0 ? 'selected' : 'all');
                setShowExportModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3.5 py-2 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3]"
            >
              <Download size={14} />
              Export
            </button>
            <button
              type="button"
              onClick={openNewAccountModal}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15]"
            >
              <Plus size={14} />
              New
            </button>
          </div>
        </div>
      </div>

      {/* 2. ACCOUNTS TOOLBAR */}
      <div className="relative mb-4 flex flex-col gap-3 rounded-lg border border-[#D4D4D4] bg-white px-3 py-3 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4">
        <div className="relative w-full min-w-0 sm:min-w-[220px] sm:flex-1 sm:max-w-md">
          <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search Accounts by name, type, industry, country, GSTIN, email, or phone..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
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
            onClick={() => triggerRefresh(handleRefresh)}
            className={`group inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F3F3F3] ${ANIM}`}
          >
            <RefreshCw size={14} className={`h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <ColumnsMenu columns={ACCOUNT_COLUMNS} visible={visibleCols} onToggle={toggleColumn} />

          {/* Sort Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => {
              setShowSortMenu(true);
              setShowMoreMenu(false);
              setShowFilterPanel(false);
            }}
            onMouseLeave={() => setShowSortMenu(false)}
          >
            <button
              type="button"
              onClick={() => {
                setShowSortMenu(true);
                setShowFilterPanel(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F3F3F3] ${ANIM}`}
            >
              <ArrowUpDown size={14} />
              Sort
              <ChevronDown size={13} />
            </button>
            {showSortMenu && (
              <div className="absolute right-0 top-full z-30 mt-1.5 w-60 rounded-lg border border-[#D4D4D4] bg-white py-1 shadow-lg before:absolute before:-top-2 before:left-0 before:h-2 before:w-full before:content-['']">
                {(Object.keys(SORT_LABELS) as SortOption[]).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setSortBy(opt);
                      setShowSortMenu(false);
                    }}
                    className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-xs ${sortBy === opt
                      ? 'bg-[#003985]/10 font-semibold text-[#003985]'
                      : 'text-slate-700 hover:bg-[#F3F3F3]'
                      }`}
                  >
                    <span>{SORT_LABELS[opt]}</span>
                    {sortBy === opt && <Check size={13} />}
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
                setShowMoreMenu((p) => !p);
                setShowSortMenu(false);
                setShowFilterPanel(false);
              }}
              title="More options"
              aria-label="More options"
              className={`inline-flex items-center justify-center rounded-md border px-2.5 py-2 text-xs font-medium ${ANIM} ${hasActiveFilters || selectedIds.length > 0
                ? 'border-[#003985] bg-[#003985]/5 text-[#003985]'
                : 'border-[#D4D4D4] bg-white text-slate-700 hover:bg-[#F3F3F3]'
                }`}
            >
              <MoreVertical size={15} />
            </button>

            {showMoreMenu && (
              <div className="absolute right-0 z-30 mt-1.5 w-48 overflow-hidden rounded-xl border border-[#D4D4D4] bg-white py-1 shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    if (selectedIds.length === 0) {
                      showToast('Select at least one account to delete.', 'error');
                      return;
                    }
                    setShowDeleteConfirm(true);
                  }}
                  className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium ${selectedIds.length > 0
                    ? 'text-red-600 hover:bg-red-50'
                    : 'text-slate-400 hover:bg-[#F3F3F3]'
                    }`}
                >
                  <Trash2 size={14} />
                  <span>Delete{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowFilterPanel(true);
                  }}
                  className="flex w-full items-center gap-2.5 border-t border-[#F1F1F1] px-3.5 py-2 text-left text-xs font-medium text-[#003985] hover:bg-[#F3F3F3]"
                >
                  <Filter size={14} />
                  <span>Filter</span>
                </button>
              </div>
            )}

            {showFilterPanel && (
              <div className="absolute right-0 z-30 mt-1.5 w-[min(20rem,calc(100vw-2rem))] rounded-lg border border-[#D4D4D4] bg-white p-4 shadow-xl">
                <div className="mb-3 flex items-center justify-between border-b border-[#D4D4D4] pb-2">
                  <span className="text-xs font-bold text-[#003985]">Filter Accounts</span>
                  <button
                    type="button"
                    onClick={() => setShowFilterPanel(false)}
                    aria-label="Close"
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X size={14} />
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">Account Type</label>
                    <select
                      value={filterType}
                      onChange={(e) => setFilterType(e.target.value)}
                      className="w-full rounded-md border border-[#D4D4D4] px-2.5 py-1.5 focus:border-[#003985] focus:outline-none"
                    >
                      <option value="All">All Types</option>
                      {ACCOUNT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">Industry</label>
                    <select
                      value={filterIndustry}
                      onChange={(e) => setFilterIndustry(e.target.value)}
                      className="w-full rounded-md border border-[#D4D4D4] px-2.5 py-1.5 focus:border-[#003985] focus:outline-none"
                    >
                      <option value="All">All Industries</option>
                      {INDUSTRY_OPTIONS.map((ind) => (
                        <option key={ind} value={ind}>
                          {ind}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">Country</label>
                    <select
                      value={filterCountry}
                      onChange={(e) => setFilterCountry(e.target.value)}
                      className="w-full rounded-md border border-[#D4D4D4] px-2.5 py-1.5 focus:border-[#003985] focus:outline-none"
                    >
                      <option value="All">All Countries</option>
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">Annual Revenue Range</label>
                    <select
                      value={filterRevenueRange}
                      onChange={(e) => setFilterRevenueRange(e.target.value)}
                      className="w-full rounded-md border border-[#D4D4D4] px-2.5 py-1.5 focus:border-[#003985] focus:outline-none"
                    >
                      <option value="All">All Ranges</option>
                      <option value="under_1cr">Under ₹1 Cr</option>
                      <option value="1cr_5cr">₹1 Cr – ₹5 Cr</option>
                      <option value="above_5cr">Above ₹5 Cr</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-[#003985]">Created Date</label>
                    <input
                      type="date"
                      value={filterCreatedDate}
                      onChange={(e) => setFilterCreatedDate(e.target.value)}
                      className="w-full rounded-md border border-[#D4D4D4] px-2.5 py-1.5 focus:border-[#003985] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#D4D4D4] pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      handleClearFilters();
                      setShowFilterPanel(false);
                    }}
                    className="text-xs font-semibold text-slate-600 hover:text-[#003985]"
                  >
                    Clear Filters
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyFilters}
                    className="rounded-md bg-[#ED691D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#d65b15]"
                  >
                    Apply Filters
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. ACCOUNTS TABLE / KANBAN */}
      <div key={viewMode} style={{ animation: 'viewFade 320ms cubic-bezier(0.4, 0, 0.2, 1)' }}>
        <style>{`
        @keyframes viewFade { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @media (prefers-reduced-motion: reduce) { [style*="viewFade"] { animation: none !important; } }
      `}</style>
        {viewMode === 'kanban' ? (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {ACCOUNT_TYPES.map((typeGroup) => {
              const groupAccounts = filteredAccounts.filter((a) => a.type === typeGroup);
              const topBar =
                typeGroup === 'Customer'
                  ? 'border-t-emerald-600'
                  : typeGroup === 'Partner'
                    ? 'border-t-[#ED691D]'
                    : typeGroup === 'Prospect'
                      ? 'border-t-[#FBBB0D]'
                      : 'border-t-[#005e85]';
              return (
                <div
                  key={typeGroup}
                  className={`flex min-h-[340px] min-w-[230px] flex-1 flex-col rounded-xl border border-[#DDDBDA] border-t-4 ${topBar} bg-[#F4F6F9] p-3 shadow-xs`}
                >
                  <div className="mb-2.5 flex items-center justify-between px-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#003985]">
                      {typeGroup}
                    </span>
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FFFFFF] px-1.5 text-[11px] font-bold text-[#003985] shadow-xs">
                      {groupAccounts.length}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-2">
                    {groupAccounts.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#D4D4D4] bg-[#FFFFFF]/50 py-6 text-center text-xs text-slate-400">
                        No accounts
                      </div>
                    ) : (
                      groupAccounts.map((acc) => (
                        <div
                          key={acc.id}
                          className="rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#005e85]/40 hover:shadow-md"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAccountId(acc.id);
                              setDetailsTab('Overview');
                            }}
                            className="text-left text-sm font-semibold text-[#003985] hover:underline"
                          >
                            {acc.name}
                          </button>
                          <p className="mt-0.5 text-[11px] text-[#5C5C5C]">
                            {acc.industry} • {acc.country}
                          </p>
                          <p className="mt-1.5 inline-block rounded-md bg-[#ED691D]/10 px-2 py-0.5 text-xs font-semibold text-[#ED691D]">
                            {formatINR(acc.annualRevenue)}
                          </p>
                          <select
                            value={acc.type}
                            onChange={(e) => {
                              const nextType = e.target.value as AccountType;
                              void crmFetch<CrmResponse<ApiAccount>>(`/api/v1/accounts/${acc.id}/type`, {
                                method: 'PATCH', body: JSON.stringify({ type: nextType }),
                              }).then(() => reloadAccounts())
                                .catch((error) => setApiError(error instanceof Error ? error.message : 'Could not update account type'));
                            }}
                            className="mt-2.5 w-full rounded-lg border border-[#DDDBDA] bg-[#F4F6F9] px-2 py-1 text-xs font-medium text-[#003985] outline-none focus:border-[#005e85]"
                          >
                            {ACCOUNT_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {t}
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
          <div className="overflow-hidden rounded-lg border border-[#D4D4D4] bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#D4D4D4] bg-[#F3F3F3] text-[#003985]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAll}
                        aria-label="Select all visible accounts"
                      />
                    </th>
                    {showCol('Account ID') && <th className="px-4 py-3 font-bold">Account ID</th>}
                    {showCol('Account') && <th className="px-4 py-3 font-bold">Account</th>}
                    {showCol('Type') && <th className="px-4 py-3 font-bold">Type</th>}
                    {showCol('Industry') && <th className="px-4 py-3 font-bold">Industry</th>}
                    {showCol('Country') && <th className="px-4 py-3 font-bold">Country</th>}
                    {showCol('GSTIN') && <th className="px-4 py-3 font-bold">GSTIN</th>}
                    {showCol('Annual Revenue') && <th className="px-4 py-3 font-bold">Annual Revenue</th>}
                    <th className="w-10 px-3 py-3" aria-label="Additional Details" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4D4D4]">
                  {accounts.length === 0 ? (
                    <tr>
                      <td colSpan={visibleCols.length + 2} className="bg-[#F8FAFC] px-6 py-14 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <div className="mb-3">
                            <EmptyBoxIllustration size={88} />
                          </div>
                          <h3 className="text-base font-bold text-black">
                            Top sellers add their accounts first
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            It&apos;s the fastest way to win more deals.
                          </p>
                          <button
                            type="button"
                            onClick={openNewAccountModal}
                            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15]"
                          >
                            <Plus size={14} />
                            Add an Account
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : paginatedAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={visibleCols.length + 2} className="bg-[#F8FAFC] px-6 py-14 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-200 text-slate-500">
                            <Search size={22} />
                          </div>
                          <h3 className="text-base font-bold text-black">No accounts found</h3>
                          <p className="mt-1 text-xs text-slate-500">
                            Try changing your search or filter criteria.
                          </p>
                          <button
                            type="button"
                            onClick={handleClearFilters}
                            className="mt-4 rounded-md border border-[#003985] bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-[#003985]/5"
                          >
                            Clear Filters
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedAccounts.map((acc) => {
                      const isSelected = selectedIds.includes(acc.id);
                      return (
                        <tr key={acc.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleSelectOne(acc.id)}
                                aria-label={`Select ${acc.name}`}
                              />
                              <button
                                type="button"
                                onClick={() => openEditAccountModal(acc)}
                                title="Edit Account"
                                aria-label={`Edit ${acc.name}`}
                                className="rounded p-1 text-[#5C5C5C] hover:bg-[#E6F1FB] hover:text-[#003985]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                          {showCol('Account ID') && (
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-black">
                              {acc.recordNo}
                            </td>
                          )}
                          {showCol('Account') && (
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedAccountId(acc.id);
                                  setDetailsTab('Overview');
                                }}
                                className="group flex items-center gap-2.5 text-left"
                              >
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#003985]/10 text-[11px] font-bold text-black">
                                  {getInitials(acc.name)}
                                </span>
                                <span className="font-semibold text-black group-hover:underline">
                                  {acc.name}
                                </span>
                              </button>
                            </td>
                          )}
                          {showCol('Type') && (
                            <td className="px-4 py-3">
                              <span className="inline-flex rounded-full bg-[#F3F3F3] px-2.5 py-0.5 text-[11px] font-medium text-black">
                                {acc.type}
                              </span>
                            </td>
                          )}
                          {showCol('Industry') && <td className="px-4 py-3 text-black">{acc.industry}</td>}
                          {showCol('Country') && <td className="px-4 py-3 text-black">{acc.country}</td>}
                          {showCol('GSTIN') && (
                            <td className="px-4 py-3 font-mono text-[11px] text-black">
                              {acc.gstin || '—'}
                            </td>
                          )}
                          {showCol('Annual Revenue') && (
                            <td className="px-4 py-3 font-semibold text-black">
                              {formatINR(acc.annualRevenue)}
                            </td>
                          )}
                          <td className="relative px-3 py-3 text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                const rect = e.currentTarget.getBoundingClientRect();
                                setInfoPos(calcPopoverPos(rect));
                                setInfoAccountId((prev) => (prev === acc.id ? null : acc.id));
                              }}
                              title="Additional Details"
                              aria-label={`Additional details for ${acc.name}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-black hover:bg-[#E6F1FB]"
                            >
                              <Info className="h-4 w-4" />
                            </button>

                            {infoAccountId === acc.id && (
                              <div style={infoPos ? { top: infoPos.top, left: infoPos.left } : undefined}
                                className="fixed z-50 w-64 rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-3.5 text-left text-xs shadow-xl">
                                <div className="mb-2 flex items-center justify-between border-b border-[#ECEBEA] pb-1.5">
                                  <span className="font-bold text-black">Additional Details</span>
                                  <button
                                    type="button"
                                    onClick={() => setInfoAccountId(null)}
                                    aria-label="Close additional details"
                                    className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <div className="space-y-1.5 text-[11px] leading-relaxed text-[#444444]">
                                  <div>
                                    <span className="font-semibold text-black">
                                      Billing Address:
                                    </span>
                                    <p>
                                      {[
                                        acc.billingStreet,
                                        acc.billingCity,
                                        acc.billingState,
                                        acc.billingPostalCode,
                                        acc.country,
                                      ]
                                        .filter(Boolean)
                                        .join(', ') || '—'}
                                    </p>
                                  </div>
                                  {acc.website && (
                                    <p>
                                      <a
                                        href={
                                          acc.website.startsWith('http')
                                            ? acc.website
                                            : `https://${acc.website}`
                                        }
                                        target="_blank"
                                        rel="noreferrer"
                                        className="font-medium text-[#0176D3] hover:underline"
                                      >
                                        {acc.website}
                                      </a>
                                    </p>
                                  )}
                                  <p>
                                    <span className="font-semibold text-black">Industry: </span>
                                    {acc.industry}
                                  </p>
                                  <p>
                                    <span className="font-semibold text-black">Email: </span>
                                    {acc.email || '—'}
                                  </p>
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D4D4D4] bg-white px-4 py-3 text-xs text-slate-600">
              <div>
                Showing{' '}
                <span className="font-semibold text-slate-800">
                  {filteredAccounts.length === 0 ? 0 : (safePage - 1) * recordsPerPage + 1}
                </span>
                –
                <span className="font-semibold text-slate-800">
                  {Math.min(safePage * recordsPerPage, filteredAccounts.length)}
                </span>{' '}
                of <span className="font-semibold text-slate-800">{filteredAccounts.length}</span> accounts
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span>Rows:</span>
                  <select
                    value={recordsPerPage}
                    onChange={(e) => {
                      setRecordsPerPage(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="rounded border border-[#D4D4D4] px-2 py-1 text-xs focus:border-[#003985] focus:outline-none"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="rounded border border-[#D4D4D4] px-2.5 py-1 hover:bg-[#F3F3F3] disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <span className="px-2 font-medium text-[#003985]">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded border border-[#D4D4D4] px-2.5 py-1 hover:bg-[#F3F3F3] disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {sharedModals}
    </div>
  );
}
export default Accounts;
