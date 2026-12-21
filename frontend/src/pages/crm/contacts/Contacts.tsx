import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from 'react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import { crmFetch, type CrmResponse } from '../../../api/crmClient';
import { createCrmRecord, deleteCrmRecord, listAllCrmRecords, updateCrmRecord } from '../../../api/crmRecords';
import { isValidMobile, sanitizeMobile, sanitizePersonName } from '../fieldValidation';
import {
  Contact as ContactIcon,
  ChevronDown,
  Search,
  RefreshCw,
  ArrowUpDown,
  Columns3,
  Filter,
  Upload,
  Plus,
  X,
  ArrowLeft,
  Pencil,
  PencilLine,
  Building2,
  MessageSquarePlus,
  Trash2,
  Mail,
  MessageCircle,
  FileText,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  LayoutGrid,
  List,
  Phone,
  PhoneCall,
  MapPin,
  Briefcase,
  Clock,
  NotebookPen,
  CalendarClock,
  CalendarPlus,
  MessagesSquare,
  History as HistoryIcon,
  CloudUpload,
  Info,
  MoreVertical,
  type LucideIcon,
  Check,
} from 'lucide-react';

type CommType = 'Call' | 'Email' | 'Meeting' | 'WhatsApp';
type SortKey =
  | 'Contact Name (A-Z)'
  | 'Contact Name (Z-A)'
  | 'Recently Created'
  | 'Oldest First'
  | 'Recently Updated';

type ContactDetailTab =
  | 'Overview'
  | 'Communication History'
  | 'Notes'
  | 'Documents'
  | 'History';

interface CommRecord {
  id: string;
  type: CommType;
  date: string;
  time: string;
  subject: string;
  description: string;
  employee: string;
  status: 'Completed' | 'Scheduled' | 'Follow-up Needed';
}

interface ContactItem {
  id: string;
  recordNo: string;
  salutation?: string;
  firstName?: string;
  lastName?: string;
  fullName: string;
  designation: string;
  department?: string;
  email: string;
  emails?: string[];
  phone: string;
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
  account: string;
  leadSource?: string;
  assignedTo?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  communications: CommRecord[];
  noteList: { id: string; text: string; when: string }[];
  documents: { id: string; name: string; uploadedAt: string }[];
  history: { id: string; text: string; when: string }[];
}

interface ApiContact {
  id: string; firstName: string; lastName: string;
  accountId?: string | null;
  salutation?: string | null; department?: string | null; mobile?: string | null;
  emails: { email: string; primary: boolean }[];
  primaryAddress?: { street?: string | null; city?: string | null; state?: string | null; postalCode?: string | null; country?: string | null } | null;
  otherAddress?: { street?: string | null; city?: string | null; state?: string | null; postalCode?: string | null; country?: string | null } | null;
  leadSource?: string | null; assignedTo?: string | null; notes?: string | null;
  createdAt: string; updatedAt: string;
  noteEntries?: { id: string; text: string; createdAt: string }[];
}

interface ApiCommunication {
  id: string; type: CommType; date: string; time: string; subject: string;
  description?: string | null; employee?: string | null; status: string;
}

interface ApiContactHistory {
  id: string; action: string; details: string; occurredAt: string;
}

function toContact(item: ApiContact): ContactItem {
  return {
    id: item.id, recordNo: item.id.slice(0, 8).toUpperCase(),
    firstName: item.firstName, lastName: item.lastName,
    fullName: `${item.firstName} ${item.lastName}`.trim(),
    salutation: item.salutation ?? '',
    designation: item.department ?? '', department: item.department ?? '',
    email: item.emails.find((entry) => entry.primary)?.email ?? item.emails[0]?.email ?? '',
    emails: item.emails.map((entry) => entry.email), phone: item.mobile ?? '',
    primaryAddress: item.primaryAddress?.street ?? '', primaryCity: item.primaryAddress?.city ?? '',
    primaryState: item.primaryAddress?.state ?? '', primaryPostalCode: item.primaryAddress?.postalCode ?? '',
    country: item.primaryAddress?.country ?? '', otherAddress: item.otherAddress?.street ?? '',
    otherCity: item.otherAddress?.city ?? '', otherState: item.otherAddress?.state ?? '',
    otherPostalCode: item.otherAddress?.postalCode ?? '', otherCountry: item.otherAddress?.country ?? '',
    account: '', leadSource: item.leadSource ?? '', assignedTo: item.assignedTo ?? '',
    notes: item.notes ?? '', createdAt: item.createdAt.slice(0, 10), updatedAt: item.updatedAt.slice(0, 10),
    communications: [], noteList: (item.noteEntries ?? []).map((entry) => ({ id: entry.id, text: entry.text, when: entry.createdAt.slice(0, 10) })),
    documents: [], history: [],
  };
}

const SALUTATIONS = ['', 'Mr.', 'Mrs.', 'Ms.', 'Dr.', 'Prof.'];

const LEAD_SOURCES = [
  'Website',
  'Trade Show',
  'Referral',
  'Cold Call',
  'LinkedIn',
  'Email Campaign',
  'Partner',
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


const EMPLOYEES = ['Sujal Naik', 'Aarav Sharma', 'Priya Patel', 'Rohan Verma'];

const ALL_COLUMNS = [
  'Contact ID',
  'Contact Details',
  'Communication History',
  'Associated Company',
  'Email',
  'WhatsApp',
] as const;

type ColumnKey = (typeof ALL_COLUMNS)[number];

const DETAIL_TABS: ContactDetailTab[] = [
  'Overview',
  'Communication History',
  'Notes',
  'Documents',
  'History',
];

const COMM_META: Record<CommType, { Icon: LucideIcon; bg: string; fg: string }> =
{
  Call: { Icon: PhoneCall, bg: 'bg-[#E6F1FB]', fg: 'text-[#003985]' },
  Email: { Icon: Mail, bg: 'bg-[#FDEBDD]', fg: 'text-[#ED691D]' },
  Meeting: { Icon: CalendarClock, bg: 'bg-[#E6F1FB]', fg: 'text-[#0176D3]' },
  WhatsApp: { Icon: MessageCircle, bg: 'bg-[#E1F5EE]', fg: 'text-[#085041]' },
};

const STATUS_STYLE: Record<CommRecord['status'], string> = {
  Completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Scheduled: 'bg-sky-50 text-sky-700 ring-sky-200',
  'Follow-up Needed': 'bg-amber-50 text-amber-700 ring-amber-200',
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

/* ---------- Small presentational helpers ---------- */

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
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#003985] shadow-xs ring-1 ring-[#DDDBDA]">
        <Icon className="h-5 w-5" />
      </span>
      <p className="text-sm font-semibold text-[#003985]">{title}</p>
      <p className="mt-1 max-w-xs text-xs text-[#5C5C5C]">{hint}</p>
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

export function Contacts() {
  const [accountChoices, setAccountChoices] = useState<{ id: string; name: string }[]>([]);
  const ACCOUNTS = ['— None —', ...accountChoices.map((item) => item.name)];
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [apiError, setApiError] = useState('');
  const reloadContacts = async () => {
    try {
      const [items, accounts] = await Promise.all([
        listAllCrmRecords<ApiContact>('contacts'),
        listAllCrmRecords<{ id: string; name: string }>('accounts'),
      ]);
      setAccountChoices(accounts);
      const communications = await Promise.all(items.map((item) =>
        crmFetch<CrmResponse<ApiCommunication[]>>(`/api/v1/contacts/${item.id}/communications`)));
      const histories = await Promise.all(items.map((item) =>
        crmFetch<CrmResponse<ApiContactHistory[]>>(`/api/v1/contacts/${item.id}/history`)));
      setContacts(items.map((item, index) => ({
        ...toContact(item),
        account: accounts.find((entry) => entry.id === item.accountId)?.name ?? '',
        communications: communications[index].data.map((entry) => ({
          id: entry.id, type: entry.type, date: entry.date, time: entry.time.slice(0, 5),
          subject: entry.subject, description: entry.description ?? '', employee: entry.employee ?? '',
          status: entry.status as CommRecord['status'],
        })),
        history: [...histories[index].data].reverse().map((entry) => ({
          id: entry.id,
          text: entry.details || entry.action.replace(/_/g, ' '),
          when: entry.occurredAt,
        })),
      })));
      setApiError('');
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Could not load contacts');
    }
  };
  useEffect(() => { void reloadContacts(); }, []);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedContactId, setSelectedContactId] = useState<string | null>(
    null,
  );
  const [detailTab, setDetailTab] = useState<ContactDetailTab>('Overview');

  // Toolbar states
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [sortBy, setSortBy] = useState<SortKey>('Contact Name (A-Z)');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [infoContactId, setInfoContactId] = useState<string | null>(null);

  const [infoPos, setInfoPos] = useState<{ top: number; left: number } | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (!infoPos) return;
    const close = () => {
      setInfoPos(null);
      setInfoContactId(null);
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
  const [visibleCols, setVisibleCols] = useState<ColumnKey[]>([...ALL_COLUMNS]);
  const [showActivityPanel, setShowActivityPanel] = useState(false);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [showNewDropdown, setShowNewDropdown] = useState(false);

  // Filters
  const [filterCountry, setFilterCountry] = useState('All');
  const [filterAccount, setFilterAccount] = useState('All');
  const [filterCreated, setFilterCreated] = useState('');
  const [filterUpdated, setFilterUpdated] = useState('');

  const [draftCountry, setDraftCountry] = useState('All');
  const [draftAccount, setDraftAccount] = useState('All');
  const [draftCreated, setDraftCreated] = useState('');
  const [draftUpdated, setDraftUpdated] = useState('');

  // Pagination
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<ContactItem | null>(
    null,
  );
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<string[][]>([]);
  const [isCommOpen, setIsCommOpen] = useState(false);
  const [isAssocOpen, setIsAssocOpen] = useState(false);
  const [assocSearch, setAssocSearch] = useState('');
  const [assocBulk, setAssocBulk] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Form fields
  const [salutation, setSalutation] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [department, setDepartment] = useState('');
  const [emails, setEmails] = useState<string[]>(['']);
  const [phone, setPhone] = useState('');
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
  const [account, setAccount] = useState('— None —');
  const [leadSource, setLeadSource] = useState('Website');
  const [assignedTo, setAssignedTo] = useState(EMPLOYEES[0]);
  const [notes, setNotes] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Add Communication fields
  const [commType, setCommType] = useState<CommType>('Call');
  const [commDate, setCommDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [commTime, setCommTime] = useState('10:00');
  const [commSubject, setCommSubject] = useState('');
  const [commDesc, setCommDesc] = useState('');
  const [commEmp, setCommEmp] = useState(EMPLOYEES[0]);
  const [commStatus, setCommStatus] =
    useState<CommRecord['status']>('Completed');

  // Detail Notes & Docs
  const [newNote, setNewNote] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const docInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    filterCountry !== 'All' ||
    filterAccount !== 'All' ||
    filterCreated !== '' ||
    filterUpdated !== '';

  const clearFilters = () => {
    setSearchQuery('');
    setFilterCountry('All');
    setFilterAccount('All');
    setFilterCreated('');
    setFilterUpdated('');
    setDraftCountry('All');
    setDraftAccount('All');
    setDraftCreated('');
    setDraftUpdated('');
    setPage(1);
  };

  const filteredContacts = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return contacts
      .filter((c) => {
        if (filterCountry !== 'All' && c.country !== filterCountry)
          return false;
        if (filterAccount !== 'All' && c.account !== filterAccount)
          return false;
        if (filterCreated && c.createdAt !== filterCreated) return false;
        if (filterUpdated && c.updatedAt !== filterUpdated) return false;
        if (
          q &&
          !c.fullName.toLowerCase().includes(q) &&
          !c.email.toLowerCase().includes(q) &&
          !c.phone.toLowerCase().includes(q) &&
          !c.account.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'Contact Name (A-Z)')
          return a.fullName.localeCompare(b.fullName);
        if (sortBy === 'Contact Name (Z-A)')
          return b.fullName.localeCompare(a.fullName);
        if (sortBy === 'Recently Created') return b.id.localeCompare(a.id);
        if (sortBy === 'Oldest First') return a.id.localeCompare(b.id);
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [
    contacts,
    searchQuery,
    filterCountry,
    filterAccount,
    filterCreated,
    filterUpdated,
    sortBy,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredContacts.length / rowsPerPage),
  );
  const paginatedContacts = filteredContacts.slice(
    (page - 1) * rowsPerPage,
    page * rowsPerPage,
  );

  const selectedContact =
    contacts.find((c) => c.id === selectedContactId) ?? null;

  const openNewContact = () => {
    setEditingContact(null);
    setSalutation('');
    setFirstName('');
    setLastName('');
    setDepartment('');
    setEmails(['']);
    setPhone('');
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
    setAccount('— None —');
    setLeadSource('Website');
    setAssignedTo(EMPLOYEES[0]);
    setNotes('');
    setFormErrors({});
    setShowNewDropdown(false);
    setIsFormOpen(true);
  };

  const openEditContact = (c: ContactItem) => {
    setEditingContact(c);
    const parts = c.fullName.trim().split(/\s+/);
    setSalutation(c.salutation || '');
    setFirstName(c.firstName ?? (parts.length > 1 ? parts.slice(0, -1).join(' ') : ''));
    setLastName(c.lastName ?? (parts.length > 1 ? parts[parts.length - 1] : c.fullName));
    setDepartment(c.department || '');
    setEmails(c.emails && c.emails.length > 0 ? c.emails : [c.email || '']);
    setPhone(c.phone);
    setPrimaryAddress(c.primaryAddress || '');
    setPrimaryCity(c.primaryCity || '');
    setPrimaryState(c.primaryState || '');
    setPrimaryPostalCode(c.primaryPostalCode || '');
    setCountry(c.country || 'India');
    setOtherAddress(c.otherAddress || '');
    setOtherCity(c.otherCity || '');
    setOtherState(c.otherState || '');
    setOtherPostalCode(c.otherPostalCode || '');
    setOtherCountry(c.otherCountry || '');
    setCopyAddressFromLeft(false);
    setAccount(c.account || '— None —');
    setLeadSource(c.leadSource || 'Website');
    setAssignedTo(c.assignedTo || EMPLOYEES[0]);
    setNotes(c.notes);
    setFormErrors({});
    setIsFormOpen(true);
  };

  const handleSaveContact = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!lastName.trim()) errs.lastName = 'Last Name is required.';
    const badEmail = emails.find((entry) => entry.trim() && !isValidEmail(entry));
    if (badEmail) errs.email = 'Enter a valid email address.';
    if (!isValidMobile(phone)) errs.phone = 'Enter exactly 10 digits for mobile.';
    setFormErrors(errs);
    if (Object.keys(errs).length) return;
    const payload = {
      salutation: salutation || null,
      firstName: firstName.trim() || 'Unknown',
      lastName: lastName.trim(),
      mobile: phone.trim() || null,
      department: department.trim() || null,
      emails: emails.map((entry) => entry.trim()).filter(Boolean).map((entry, index) => ({
        email: entry, primary: index === 0, optedOut: false, invalid: false,
      })),
      primaryAddress: { street: primaryAddress, city: primaryCity, state: primaryState, postalCode: primaryPostalCode, country },
      otherAddress: { street: copyAddressFromLeft ? primaryAddress : otherAddress, city: copyAddressFromLeft ? primaryCity : otherCity, state: copyAddressFromLeft ? primaryState : otherState, postalCode: copyAddressFromLeft ? primaryPostalCode : otherPostalCode, country: copyAddressFromLeft ? country : otherCountry },
      leadSource, assignedTo: assignedTo || null, notes: notes.trim() || null,
      accountId: accountChoices.find((item) => item.name === account)?.id ?? null,
    };
    const request = editingContact
      ? updateCrmRecord<ApiContact>('contacts', editingContact.id, payload)
      : createCrmRecord<ApiContact>('contacts', payload);
    void request.then(async (response) => {
      const priorId = accountChoices.find((item) => item.name === editingContact?.account)?.id;
      if (priorId && priorId !== payload.accountId) {
        await crmFetch<CrmResponse<unknown>>(`/api/v1/accounts/${priorId}/contacts/${response.data.id}`, {
          method: 'DELETE',
        });
      }
      if (payload.accountId) {
        await crmFetch<CrmResponse<unknown>>(`/api/v1/accounts/${payload.accountId}/contacts`, {
          method: 'POST', body: JSON.stringify({ contactIds: [response.data.id] }),
        });
      }
      await reloadContacts();
      setIsFormOpen(false);
      notify(editingContact ? 'Contact updated successfully.' : 'Contact created successfully.');
    }).catch((error) => notify(error instanceof Error ? error.message : 'Could not save contact'));
  };

  const handleSaveCommunication = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedContact || !commSubject.trim()) return;
    const payload = {
      type: commType, date: commDate, time: commTime,
      subject: commSubject.trim(), description: commDesc.trim() || null,
      employee: commEmp || null, status: commStatus,
    };
    void crmFetch<CrmResponse<ApiCommunication>>(`/api/v1/contacts/${selectedContact.id}/communications`, {
      method: 'POST', body: JSON.stringify(payload),
    }).then(async () => {
      await reloadContacts();
      setCommSubject('');
      setCommDesc('');
      setIsCommOpen(false);
      notify('Communication added.');
    }).catch((error) => notify(error instanceof Error ? error.message : 'Could not add communication'));
  };

  const handleAssociateAccount = (accName: string) => {
    const accountId = accountChoices.find((item) => item.name === accName)?.id ?? null;
    const ids = assocBulk ? selectedIds : selectedContact ? [selectedContact.id] : [];
    void Promise.all(ids.map((id) => updateCrmRecord<ApiContact>('contacts', id, {
      accountId,
    }))).then(async () => {
      await Promise.all(ids.map(async (id) => {
        const priorName = contacts.find((item) => item.id === id)?.account;
        const priorId = accountChoices.find((item) => item.name === priorName)?.id;
        if (priorId && priorId !== accountId) {
          await crmFetch<CrmResponse<unknown>>(`/api/v1/accounts/${priorId}/contacts/${id}`, { method: 'DELETE' });
        }
      }));
      if (accountId) {
        await crmFetch<CrmResponse<unknown>>(`/api/v1/accounts/${accountId}/contacts`, {
          method: 'POST', body: JSON.stringify({ contactIds: ids }),
        });
      }
      await reloadContacts();
      setSelectedIds([]);
      setIsAssocOpen(false);
      setAssocSearch('');
      notify(accountId ? 'Account associated.' : 'Account association removed.');
    }).catch((error) => notify(error instanceof Error ? error.message : 'Could not update account association'));
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFile(file);
    setImportFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const lines = String(reader.result ?? '')
        .split(/\r?\n/)
        .filter(Boolean)
        .slice(0, 5)
        .map((r) => r.split(',').map((c) => c.replace(/^"|"$/g, '').trim()));
      setImportPreview(lines);
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = () => {
    if (!importFile) return;
    const body = new FormData();
    body.append('file', importFile);
    void crmFetch<CrmResponse<{ imported: number }>>('/api/v1/contacts/import', {
      method: 'POST', body,
    }).then(async (response) => {
      await reloadContacts();
      setIsImportOpen(false);
      setImportFile(null);
      setImportFileName('');
      setImportPreview([]);
      notify(`Imported ${response.data.imported} contacts.`);
    }).catch((error) => notify(error instanceof Error ? error.message : 'Could not import contacts'));
  };

  /* -------------------- SHARED MODALS (list + detail views) -------------------- */
  const sharedModals = (
    <>
      {/* New / Edit Contact Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-[#FFFFFF] shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-[#FFFFFF] px-6 py-4">
              <h2 className="text-lg font-bold text-[#003985]">
                {editingContact ? 'Edit Contact' : 'New Contact'}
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

            <form onSubmit={handleSaveContact}>
              {/* Contact & Address Details */}
              <div>
                <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
                  Contact &amp; Address Details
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
                        Mobile
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={phone}
                        onChange={(e) => setPhone(sanitizeMobile(e.target.value))}
                        placeholder="9876543210"
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                      {formErrors.phone && (
                        <p className="mt-1 text-[11px] text-red-600">
                          {formErrors.phone}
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

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        Account Name
                      </label>
                      <select
                        value={account}
                        onChange={(e) => setAccount(e.target.value)}
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      >
                        {ACCOUNTS.map((acc) => (
                          <option key={acc} value={acc}>
                            {acc}
                          </option>
                        ))}
                      </select>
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
                        onClick={() => setEmails((prev) => [...prev, ''])}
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
                            value={em}
                            onChange={(e) =>
                              setEmails((prev) =>
                                prev.map((row, i) => (i === idx ? sanitizeEmailInput(e.target.value) : row)),
                              )
                            }
                            placeholder="john@example.com"
                            className="h-9 min-w-0 flex-1 rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                          />
                          {emails.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setEmails((prev) => prev.filter((_, i) => i !== idx))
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

                  {/* Description & Assigned To */}
                  <div className="grid grid-cols-1 gap-4 border-t border-[#ECEBEA] pt-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        Description
                      </label>
                      <textarea
                        rows={3}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Contact description / notes..."
                        className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        Assigned To
                      </label>
                      <select
                        value={assignedTo}
                        onChange={(e) => setAssignedTo(e.target.value)}
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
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

              {/* Source Details (Reports To & Campaign excluded) */}
              <div>
                <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
                  Source Details
                </div>
                <div className="grid grid-cols-1 gap-4 px-6 py-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#003985]">
                      Lead Source
                    </label>
                    <select
                      value={leadSource}
                      onChange={(e) => setLeadSource(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                    >
                      {LEAD_SOURCES.map((src) => (
                        <option key={src} value={src}>
                          {src}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4">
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
                  {editingContact ? 'Save Changes' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Contacts Modal */}
      {isImportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#FFFFFF] p-6 shadow-xl">
            <h3 className="mb-3 text-base font-bold text-[#003985]">
              Import Contacts
            </h3>
            <input
              ref={importInputRef}
              type="file"
              accept=".csv"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#003985]/40 bg-[#F4F6F9] py-6 text-xs font-semibold text-[#003985]"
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
                disabled={!importFileName}
                onClick={handleConfirmImport}
                className="rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
              >
                Import
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Associate Account Modal */}
      {isAssocOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#FFFFFF] p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#003985]">
                Associate Account
              </h3>
              <button
                type="button"
                onClick={() => setIsAssocOpen(false)}
                aria-label="Close"
                className="text-slate-400 hover:text-[#003985]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              value={assocSearch}
              onChange={(e) => setAssocSearch(e.target.value)}
              placeholder="Search account..."
              className="mb-3 w-full rounded-lg border border-[#DDDBDA] px-3 py-1.5 text-xs outline-none focus:border-[#003985]"
            />
            <div className="max-h-72 space-y-1.5 overflow-y-auto">
              {ACCOUNTS.filter((a) =>
                a.toLowerCase().includes(assocSearch.toLowerCase()),
              ).map((acc) => (
                <button
                  key={acc}
                  type="button"
                  onClick={() => handleAssociateAccount(acc)}
                  className="flex w-full items-center justify-between rounded-lg border border-[#DDDBDA] px-3 py-2 text-left text-xs hover:bg-[#F4F6F9]"
                >
                  <span className="font-medium text-[#003985]">{acc}</span>
                  <span className="font-semibold text-[#ED691D]">
                    {acc === '— None —' ? 'Remove' : 'Associate'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Delete Selected Contacts Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#FFFFFF] p-5 shadow-xl">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-600">
              <Trash2 className="h-5 w-5" />
            </div>
            <h3 className="mb-1 text-base font-bold text-[#003985]">
              Delete selected contacts?
            </h3>
            <p className="mb-4 text-xs text-[#5C5C5C]">
              Are you sure you want to delete{' '}
              <strong>{selectedIds.length}</strong> selected contact(s)? This
              action cannot be undone.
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
                  void Promise.all(selectedIds.map((id) => deleteCrmRecord('contacts', id))).then(async () => {
                    await reloadContacts();
                    setSelectedIds([]);
                    setShowDeleteConfirm(false);
                    notify(`Deleted ${count} contact(s).`);
                  }).catch((error) => notify(error instanceof Error ? error.message : 'Could not delete contacts'));
                }}
                className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-12 right-5 z-[60] flex items-center gap-2 rounded-lg bg-[#003985] px-4 py-2 text-xs font-medium text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-[#FBBB0D]" />
          {toast}
        </div>
      )}
    </>
  );

  /* -------------------- CONTACT DETAILS VIEW -------------------- */
  if (selectedContact) {
    const sc = selectedContact;
    const waLink = sc.phone ? `https://wa.me/${waDigits(sc.phone)}` : '';
    const telLink = sc.phone ? `tel:${sc.phone.replace(/\s/g, '')}` : '';
    const latestComm = sc.communications[0];

    const tabCount: Partial<Record<ContactDetailTab, number>> = {
      'Communication History': sc.communications.length,
      Notes: sc.noteList.length,
      Documents: sc.documents.length,
      History: sc.history.length,
    };

    const statTiles: {
      label: string;
      value: number;
      tab: ContactDetailTab;
      Icon: LucideIcon;
      tone: string;
    }[] = [
        {
          label: 'Communications',
          value: sc.communications.length,
          tab: 'Communication History',
          Icon: MessagesSquare,
          tone: 'bg-[#FDEBDD] text-[#ED691D]',
        },
        {
          label: 'Notes',
          value: sc.noteList.length,
          tab: 'Notes',
          Icon: NotebookPen,
          tone: 'bg-[#E6F1FB] text-[#003985]',
        },
        {
          label: 'Documents',
          value: sc.documents.length,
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
          onClick={() => setSelectedContactId(null)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C5C5C] transition hover:text-[#003985]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Contacts
        </button>

        {/* Profile header */}
        <div className="rounded-2xl border border-[#DDDBDA] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#E6F1FB] text-lg font-bold text-[#003985]">
                {initialsOf(sc.fullName)}
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-xl font-bold text-[#003985]">
                  {sc.fullName}
                </h1>
                <p className="mt-0.5 font-mono text-[11px] font-semibold text-[#5C5C5C]">{sc.recordNo}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C5C5C]">
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5" />
                    {sc.account || 'No account'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {sc.country}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openEditContact(sc)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDDBDA] bg-white px-3 py-2 text-xs font-semibold text-[#003985] transition hover:bg-[#F4F6F9]"
              >
                <PencilLine className="h-3.5 w-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => {
                  setAssocBulk(false);
                  setIsAssocOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDDBDA] bg-white px-3 py-2 text-xs font-semibold text-[#003985] transition hover:bg-[#F4F6F9]"
              >
                <Building2 className="h-3.5 w-3.5" />
                Associate Account
              </button>
              <button
                type="button"
                onClick={() => setIsCommOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#d85b14]"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                Add Communication
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                title="Delete contact"
                aria-label="Delete contact"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 transition hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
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
                  value={sc.email}
                  href={sc.email ? `mailto:${sc.email}` : undefined}
                />
                <InfoRow
                  icon={Phone}
                  label="Phone / WhatsApp"
                  value={sc.phone}
                  href={telLink || undefined}
                />
                <InfoRow icon={MapPin} label="Country" value={sc.country} />
                <InfoRow
                  icon={Building2}
                  label="Associated company"
                  value={sc.account}
                />
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#EEF0F3] pt-3">
                <a
                  href={sc.email ? `mailto:${sc.email}` : undefined}
                  aria-disabled={!sc.email}
                  className={`flex flex-col items-center gap-1 rounded-lg border border-[#DDDBDA] py-2 text-[11px] font-semibold transition ${sc.email
                    ? 'text-[#0176D3] hover:bg-[#E8F1FB]'
                    : 'pointer-events-none text-slate-300'
                    }`}
                >
                  <Mail className="h-4 w-4" />
                  Email
                </a>
                <a
                  href={telLink || undefined}
                  aria-disabled={!sc.phone}
                  className={`flex flex-col items-center gap-1 rounded-lg border border-[#DDDBDA] py-2 text-[11px] font-semibold transition ${sc.phone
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
                  aria-disabled={!sc.phone}
                  className={`flex flex-col items-center gap-1 rounded-lg border border-[#DDDBDA] py-2 text-[11px] font-semibold transition ${sc.phone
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
              <h2 className="mb-1 text-sm font-bold text-[#003985]">More details</h2>
              <div className="divide-y divide-[#EEF0F3]">
                <InfoRow icon={Briefcase} label="Department" value={sc.department || ''} />
                <InfoRow icon={Briefcase} label="Assigned to" value={sc.assignedTo || ''} />
                <InfoRow icon={Briefcase} label="Lead source" value={sc.leadSource || ''} />
                <InfoRow
                  icon={Mail}
                  label="All emails"
                  value={(sc.emails ?? []).filter(Boolean).join(', ')}
                />
                <InfoRow
                  icon={MapPin}
                  label="Primary address"
                  value={[sc.primaryAddress, sc.primaryCity, sc.primaryState, sc.primaryPostalCode, sc.country]
                    .filter(Boolean)
                    .join(', ')}
                />
                <InfoRow
                  icon={MapPin}
                  label="Other address"
                  value={[sc.otherAddress, sc.otherCity, sc.otherState, sc.otherPostalCode, sc.otherCountry]
                    .filter(Boolean)
                    .join(', ')}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-[#DDDBDA] bg-white p-4 shadow-xs">
              <h2 className="mb-1 text-sm font-bold text-[#003985]">Record</h2>
              <div className="divide-y divide-[#EEF0F3]">
                <InfoRow icon={FileText} label="Contact ID" value={sc.recordNo} />
                <InfoRow
                  icon={CalendarPlus}
                  label="Created"
                  value={formatDate(sc.createdAt)}
                />
                <InfoRow
                  icon={Clock}
                  label="Last updated"
                  value={formatDate(sc.updatedAt)}
                />
              </div>
            </div>
          </aside>

          {/* Main */}
          <div className="min-w-0 space-y-4">
            {/* Stat tiles */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                {DETAIL_TABS.map((t) => {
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
                {/* OVERVIEW */}
                {detailTab === 'Overview' && (
                  <div className="space-y-5">
                    <section>
                      <h3 className="mb-2 text-sm font-bold text-[#003985]">
                        About
                      </h3>
                      {sc.notes ? (
                        <p className="rounded-xl border border-[#DDDBDA] bg-[#F8FAFC] p-3.5 text-[13px] leading-relaxed text-[#444444]">
                          {sc.notes}
                        </p>
                      ) : (
                        <EmptyState
                          icon={NotebookPen}
                          title="No summary yet"
                          hint="Edit this contact to add a short description."
                        />
                      )}
                    </section>

                    <section>
                      <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-sm font-bold text-[#003985]">
                          Latest communication
                        </h3>
                        {latestComm && (
                          <button
                            type="button"
                            onClick={() => setDetailTab('Communication History')}
                            className="text-[11px] font-semibold text-[#0176D3] hover:underline"
                          >
                            View all
                          </button>
                        )}
                      </div>
                      {latestComm ? (
                        (() => {
                          const meta = COMM_META[latestComm.type];
                          return (
                            <div className="flex items-start gap-3 rounded-xl border border-[#DDDBDA] p-3.5">
                              <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${meta.bg} ${meta.fg}`}
                              >
                                <meta.Icon className="h-4 w-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-[13px] font-semibold text-[#003985]">
                                    {latestComm.subject}
                                  </p>
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ${STATUS_STYLE[latestComm.status]}`}
                                  >
                                    {latestComm.status}
                                  </span>
                                </div>
                                <p className="mt-1 text-[#444444]">
                                  {latestComm.description || 'No description'}
                                </p>
                                <p className="mt-1.5 text-[11px] text-[#5C5C5C]">
                                  {latestComm.type} on{' '}
                                  {formatDate(latestComm.date)},{' '}
                                  {latestComm.time} by {latestComm.employee}
                                </p>
                              </div>
                            </div>
                          );
                        })()
                      ) : (
                        <EmptyState
                          icon={MessageSquarePlus}
                          title="No communication yet"
                          hint="Log a call, email, meeting or WhatsApp message to start the timeline."
                        />
                      )}
                    </section>
                  </div>
                )}

                {/* COMMUNICATION HISTORY */}
                {detailTab === 'Communication History' && (
                  <div>
                    {sc.communications.length === 0 ? (
                      <EmptyState
                        icon={MessageSquarePlus}
                        title="No communication yet"
                        hint="Use Add Communication to log your first interaction."
                      />
                    ) : (
                      <ol className="relative space-y-4 border-l-2 border-[#EEF0F3] pl-6">
                        {sc.communications.map((c) => {
                          const meta = COMM_META[c.type];
                          return (
                            <li key={c.id} className="relative">
                              <span
                                className={`absolute -left-[41px] flex h-8 w-8 items-center justify-center rounded-full ring-4 ring-white ${meta.bg} ${meta.fg}`}
                              >
                                <meta.Icon className="h-4 w-4" />
                              </span>
                              <div className="rounded-xl border border-[#DDDBDA] p-3.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-[13px] font-semibold text-[#003985]">
                                    {c.subject}
                                  </p>
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ${STATUS_STYLE[c.status]}`}
                                  >
                                    {c.status}
                                  </span>
                                </div>
                                <p className="mt-1 text-[#444444]">
                                  {c.description || 'No description'}
                                </p>
                                <p className="mt-2 text-[11px] text-[#5C5C5C]">
                                  {c.type} &bull; {formatDate(c.date)}, {c.time}{' '}
                                  &bull; {c.employee}
                                </p>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    )}
                  </div>
                )}

                {/* NOTES */}
                {detailTab === 'Notes' && (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-[#DDDBDA] bg-[#F8FAFC] p-3">
                      <textarea
                        rows={2}
                        value={newNote}
                        onChange={(e) => setNewNote(e.target.value)}
                        placeholder="Write a note about this contact..."
                        className="w-full resize-none rounded-lg border border-[#DDDBDA] bg-white px-3 py-2 text-xs outline-none focus:border-[#003985]"
                      />
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          disabled={!newNote.trim()}
                          onClick={() => {
                            if (!newNote.trim()) return;
                            void crmFetch<CrmResponse<ApiContact>>(`/api/v1/contacts/${sc.id}/notes`, {
                              method: 'POST', body: JSON.stringify({ text: newNote.trim() }),
                            }).then(async () => {
                              await reloadContacts();
                              setNewNote('');
                              notify('Note added.');
                            }).catch((error) => notify(error instanceof Error ? error.message : 'Could not add note'));
                          }}
                          className="rounded-lg bg-[#003985] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#002d6b] disabled:opacity-40"
                        >
                          Add note
                        </button>
                      </div>
                    </div>

                    {sc.noteList.length === 0 ? (
                      <EmptyState
                        icon={NotebookPen}
                        title="No notes yet"
                        hint="Notes you add here stay with this contact."
                      />
                    ) : (
                      <div className="space-y-2.5">
                        {sc.noteList.map((n) => (
                          <div
                            key={n.id}
                            className="rounded-xl border border-[#DDDBDA] border-l-4 border-l-[#ED691D] p-3.5"
                          >
                            {editingNoteId === n.id ? (
                              <div className="space-y-2">
                                <textarea
                                  rows={2}
                                  value={editingNoteText}
                                  onChange={(e) =>
                                    setEditingNoteText(e.target.value)
                                  }
                                  className="w-full resize-none rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs outline-none focus:border-[#003985]"
                                />
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setEditingNoteId(null)}
                                    className="rounded-lg px-3 py-1 font-semibold text-slate-600"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!editingNoteText.trim()) return;
                                      void crmFetch<CrmResponse<ApiContact>>(`/api/v1/contacts/${sc.id}/notes/${n.id}`, {
                                        method: 'PATCH', body: JSON.stringify({ text: editingNoteText.trim() }),
                                      }).then(async () => {
                                        await reloadContacts();
                                        setEditingNoteId(null);
                                        notify('Note updated.');
                                      }).catch((error) => notify(error instanceof Error ? error.message : 'Could not update note'));
                                    }}
                                    className="rounded-lg bg-[#ED691D] px-3 py-1 font-semibold text-white"
                                  >
                                    Save
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="whitespace-pre-wrap text-[13px] text-[#333333]">
                                    {n.text}
                                  </p>
                                  <p className="mt-1.5 text-[11px] text-[#5C5C5C]">
                                    {formatDate(n.when)}
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    aria-label="Edit note"
                                    onClick={() => {
                                      setEditingNoteId(n.id);
                                      setEditingNoteText(n.text);
                                    }}
                                    className="rounded-md p-1.5 text-[#0176D3] hover:bg-[#E8F1FB]"
                                  >
                                    <PencilLine className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label="Delete note"
                                    onClick={() => {
                                      void crmFetch<CrmResponse<ApiContact>>(`/api/v1/contacts/${sc.id}/notes/${n.id}`, {
                                        method: 'DELETE',
                                      }).then(async () => {
                                        await reloadContacts();
                                        notify('Note deleted.');
                                      }).catch((error) => notify(error instanceof Error ? error.message : 'Could not delete note'));
                                    }}
                                    className="rounded-md p-1.5 text-red-600 hover:bg-red-50"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* DOCUMENTS */}
                {detailTab === 'Documents' && (
                  <div className="space-y-4">
                    <input
                      ref={docInputRef}
                      type="file"
                      className="hidden"
                      onChange={(e) => { e.target.value = ''; notify('Documents use the separate Documents module.'); }}
                    />
                    <button
                      type="button"
                      onClick={() => docInputRef.current?.click()}
                      className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#003985]/40 bg-[#F4F6F9] py-6 text-xs font-semibold text-[#003985] transition hover:bg-[#E8F1FB]"
                    >
                      <CloudUpload className="h-6 w-6" />
                      Upload a document
                      <span className="font-normal text-[#5C5C5C]">
                        Contracts, quotes, visiting cards
                      </span>
                    </button>

                    {sc.documents.length === 0 ? (
                      <EmptyState
                        icon={FileText}
                        title="No documents yet"
                        hint="Uploaded files will be listed here."
                      />
                    ) : (
                      <div className="space-y-2">
                        {sc.documents.map((d) => (
                          <div
                            key={d.id}
                            className="flex items-center justify-between gap-3 rounded-xl border border-[#DDDBDA] p-3"
                          >
                            <span className="flex min-w-0 items-center gap-3 font-medium text-[#003985]">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E8F1FB] text-[#0176D3]">
                                <FileText className="h-4 w-4" />
                              </span>
                              <span className="truncate">{d.name}</span>
                            </span>
                            <span className="shrink-0 text-[11px] text-[#5C5C5C]">
                              {formatDate(d.uploadedAt)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* HISTORY */}
                {detailTab === 'History' && (
                  <div>
                    {sc.history.length === 0 ? (
                      <EmptyState
                        icon={HistoryIcon}
                        title="No changes recorded"
                        hint="Edits, notes and communications will show up here."
                      />
                    ) : (
                      <ol className="relative space-y-4 border-l-2 border-[#EEF0F3] pl-6">
                        {sc.history.map((h) => (
                          <li key={h.id} className="relative">
                            <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full bg-[#003985] ring-4 ring-white" />
                            <p className="text-[13px] font-medium text-[#003985]">
                              {h.text}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#5C5C5C]">
                              {formatDate(h.when)}
                            </p>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Add Communication Modal */}
        {isCommOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-[#FFFFFF] p-5 shadow-xl">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-base font-bold text-[#003985]">
                  Add communication
                </h3>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setIsCommOpen(false)}
                  className="text-slate-400 hover:text-[#003985]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form
                onSubmit={handleSaveCommunication}
                className="space-y-3 text-xs"
              >
                <div className="grid grid-cols-4 gap-2">
                  {(['Call', 'Email', 'Meeting', 'WhatsApp'] as const).map(
                    (t) => {
                      const meta = COMM_META[t];
                      const active = commType === t;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setCommType(t)}
                          className={`flex flex-col items-center gap-1 rounded-lg border py-2 text-[11px] font-semibold transition ${active
                            ? 'border-[#ED691D] bg-[#FFF1E8] text-[#003985]'
                            : 'border-[#DDDBDA] text-[#5C5C5C] hover:bg-[#F4F6F9]'
                            }`}
                        >
                          <meta.Icon className={`h-4 w-4 ${meta.fg}`} />
                          {t}
                        </button>
                      );
                    },
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={commDate}
                    onChange={(e) => setCommDate(e.target.value)}
                    className="rounded-lg border border-[#DDDBDA] px-3 py-2"
                  />
                  <input
                    type="time"
                    value={commTime}
                    onChange={(e) => setCommTime(e.target.value)}
                    className="rounded-lg border border-[#DDDBDA] px-3 py-2"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={commSubject}
                  onChange={(e) => setCommSubject(e.target.value)}
                  placeholder="Subject *"
                  className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2 outline-none focus:border-[#003985]"
                />
                <textarea
                  rows={3}
                  value={commDesc}
                  onChange={(e) => setCommDesc(e.target.value)}
                  placeholder="Description..."
                  className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2 outline-none focus:border-[#003985]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={commEmp}
                    onChange={(e) => setCommEmp(e.target.value)}
                    className="rounded-lg border border-[#DDDBDA] px-3 py-2"
                  >
                    {EMPLOYEES.map((emp) => (
                      <option key={emp} value={emp}>
                        {emp}
                      </option>
                    ))}
                  </select>
                  <select
                    value={commStatus}
                    onChange={(e) =>
                      setCommStatus(e.target.value as CommRecord['status'])
                    }
                    className="rounded-lg border border-[#DDDBDA] px-3 py-2"
                  >
                    <option value="Completed">Completed</option>
                    <option value="Scheduled">Scheduled</option>
                    <option value="Follow-up Needed">Follow-up Needed</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsCommOpen(false)}
                    className="rounded-lg px-3 py-1.5 font-semibold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#ED691D] px-4 py-1.5 font-semibold text-white hover:bg-[#d85b14]"
                  >
                    Save communication
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Confirmation */}
        {confirmDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#FFFFFF] p-5 shadow-xl">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-600">
                <Trash2 className="h-5 w-5" />
              </div>
              <h3 className="mb-1 text-base font-bold text-[#003985]">
                Delete this contact?
              </h3>
              <p className="mb-4 text-xs text-[#5C5C5C]">
                <strong>{sc.fullName}</strong> and all their notes,
                communications and documents will be removed. This can&apos;t
                be undone.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void deleteCrmRecord('contacts', sc.id).then(async () => {
                      await reloadContacts();
                      setConfirmDelete(false);
                      setSelectedContactId(null);
                      notify('Contact deleted.');
                    }).catch((error) => notify(error instanceof Error ? error.message : 'Could not delete contact'));
                  }}
                  className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Delete contact
                </button>
              </div>
            </div>
          </div>
        )}

        {sharedModals}
      </div>
    );
  }

  /* -------------------- MAIN CONTACTS LIST VIEW -------------------- */
  return (
    <div className="space-y-3">
      {apiError && <p className="text-xs text-red-700">Contacts: {apiError}</p>}
      {/* 1. Contacts Main Section */}
      <div className="px-1">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#003985] text-white">
              <ContactIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#003985]">Contacts</h1>
            </div>
          </div>

          <div className="relative flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3.5 py-2 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3]"
            >
              <Upload className="h-3.5 w-3.5" />
              Import
            </button>
            <div className="inline-flex rounded-md shadow-sm">
              <button
                type="button"
                onClick={openNewContact}
                className="inline-flex items-center gap-1 rounded-l-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d65b15]"
              >
                New
              </button>
              <button
                type="button"
                onClick={() => setShowNewDropdown((prev) => !prev)}
                aria-label="New options"
                className="inline-flex items-center rounded-r-md border-l border-white/25 bg-[#ED691D] px-2 py-2 text-white hover:bg-[#d65b15]"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>

            {showNewDropdown && (
              <div className="absolute right-0 top-10 z-40 w-40 rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] py-1 shadow-xl">
                <button
                  type="button"
                  onClick={openNewContact}
                  className="block w-full px-4 py-2 text-left text-xs font-semibold text-[#003985] hover:bg-[#F4F6F9]"
                >
                  New Contact
                </button>
              </div>
            )}
          </div>
        </div>


        {/* 2. Contacts Toolbar */}
        <div className="mt-3 flex flex-col gap-3 rounded-lg border border-[#D4D4D4] bg-white px-3 py-3 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4">
          <div className="relative w-full min-w-0 sm:min-w-[220px] sm:flex-1 sm:max-w-md">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search this list..."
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
              onClick={() =>
                triggerRefresh(() => {
                  clearFilters();
                  notify('Contacts refreshed.');
                })
              }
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
                onClick={() => setShowSortMenu(true)}
                title="Sort"
                className={`inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F3F3F3] ${ANIM}`}
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                Sort
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {showSortMenu && (
                <div className="absolute right-0 top-9 z-40 w-48 rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] py-1 shadow-xl before:absolute before:-top-2 before:left-0 before:h-2 before:w-full before:content-['']">
                  {(
                    [
                      'Contact Name (A-Z)',
                      'Contact Name (Z-A)',
                      'Recently Created',
                      'Oldest First',
                      'Recently Updated',
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setSortBy(opt);
                        setShowSortMenu(false);
                      }}
                      className={`block w-full px-3 py-1.5 text-left text-xs ${sortBy === opt
                        ? 'bg-[#ED691D] font-semibold text-white'
                        : 'text-[#003985] hover:bg-[#F4F6F9]'
                        }`}
                    >
                      {opt}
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
                  setShowFilterPanel(false);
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
                        notify('Select at least one contact to delete.');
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
                      setShowFilterPanel(true);
                    }}
                    className="flex w-full items-center gap-2.5 border-t border-[#F1F1F1] px-3.5 py-2 text-left text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                  >
                    <Filter className="h-3.5 w-3.5" />
                    <span>Filter</span>
                  </button>
                </div>
              )}

              {showFilterPanel && (
                <div className="absolute right-0 top-10 z-40 w-72 rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-4 shadow-xl">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-bold text-[#003985]">
                      Filter Contacts
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowFilterPanel(false)}
                      aria-label="Close filters"
                      className="text-slate-400 hover:text-[#003985]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="space-y-2.5 text-xs">
                    <select
                      value={draftCountry}
                      onChange={(e) => setDraftCountry(e.target.value)}
                      className="w-full rounded-lg border border-[#DDDBDA] px-2.5 py-1.5"
                    >
                      <option value="All">Country: All</option>
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      value={draftAccount}
                      onChange={(e) => setDraftAccount(e.target.value)}
                      className="w-full rounded-lg border border-[#DDDBDA] px-2.5 py-1.5"
                    >
                      <option value="All">Company: All</option>
                      {ACCOUNTS.filter((a) => a !== '— None —').map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={draftCreated}
                        onChange={(e) => setDraftCreated(e.target.value)}
                        title="Created Date"
                        className="rounded-lg border border-[#DDDBDA] px-2 py-1"
                      />
                      <input
                        type="date"
                        value={draftUpdated}
                        onChange={(e) => setDraftUpdated(e.target.value)}
                        title="Last Updated Date"
                        className="rounded-lg border border-[#DDDBDA] px-2 py-1"
                      />
                    </div>
                  </div>
                  <div className="mt-3 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        clearFilters();
                        setShowFilterPanel(false);
                      }}
                      className="rounded-lg px-3 py-1 text-xs font-semibold text-slate-600"
                    >
                      Clear Filters
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFilterCountry(draftCountry);
                        setFilterAccount(draftAccount);
                        setFilterCreated(draftCreated);
                        setFilterUpdated(draftUpdated);
                        setPage(1);
                        setShowFilterPanel(false);
                      }}
                      className="rounded-lg bg-[#ED691D] px-3 py-1 text-xs font-semibold text-white"
                    >
                      Apply Filters
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity Panel */}
      {showActivityPanel && (
        <div className="rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-4 text-xs shadow-xs">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-bold text-[#003985]">Recent Activity</h3>
            <button
              type="button"
              onClick={() => setShowActivityPanel(false)}
              className="text-slate-400 hover:text-[#003985]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {contacts.length === 0 ? (
            <p className="text-[#5C5C5C]">No recent contact activity yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {contacts.slice(0, 4).map((c) => (
                <li key={c.id} className="text-[#444444]">
                  <strong>{c.fullName}</strong> &mdash;{' '}
                  {c.history[0]?.text || 'Updated'} ({c.updatedAt})
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* 3. Contacts Table / Kanban */}
      <div key={viewMode} style={{ animation: 'viewFade 320ms cubic-bezier(0.4, 0, 0.2, 1)' }}>
        <style>{`
        @keyframes viewFade { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @media (prefers-reduced-motion: reduce) { [style*="viewFade"] { animation: none !important; } }
      `}</style>
        {viewMode === 'kanban' ? (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {['India', 'USA', 'Other'].map((group, idx) => {
              const groupContacts = filteredContacts.filter((c) =>
                group === 'Other'
                  ? c.country !== 'India' && c.country !== 'USA'
                  : c.country === group,
              );
              const topBar =
                idx === 0
                  ? 'border-t-[#003985]'
                  : idx === 1
                    ? 'border-t-[#ED691D]'
                    : 'border-t-[#FBBB0D]';
              return (
                <div
                  key={group}
                  className={`flex min-h-[340px] min-w-[240px] flex-1 flex-col rounded-xl border border-[#DDDBDA] border-t-4 ${topBar} bg-[#F4F6F9] p-3 shadow-xs`}
                >
                  <div className="mb-2.5 flex items-center justify-between px-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#003985]">
                      {group}
                    </span>
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FFFFFF] px-1.5 text-[11px] font-bold text-[#003985] shadow-xs">
                      {groupContacts.length}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-2">
                    {groupContacts.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#D4D4D4] bg-[#FFFFFF]/50 py-6 text-center text-xs text-slate-400">
                        No contacts
                      </div>
                    ) : (
                      groupContacts.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedContactId(c.id);
                            setDetailTab('Overview');
                          }}
                          className="rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-3 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#003985]/40 hover:shadow-md"
                        >
                          <p className="text-sm font-semibold text-[#003985]">{c.fullName}</p>
                          <p className="mt-0.5 text-[11px] text-[#5C5C5C]">
                            {c.country}
                          </p>
                          <p className="mt-1.5 inline-block rounded-md bg-[#E6F1FB] px-2 py-0.5 text-[11px] font-medium text-[#003985]">
                            {c.email}
                          </p>
                        </button>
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
                    <th className="w-10 px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={
                          paginatedContacts.length > 0 &&
                          paginatedContacts.every((c) => selectedIds.includes(c.id))
                        }
                        onChange={() => {
                          if (
                            paginatedContacts.every((c) => selectedIds.includes(c.id))
                          ) {
                            setSelectedIds([]);
                          } else {
                            setSelectedIds(paginatedContacts.map((c) => c.id));
                          }
                        }}
                        aria-label="Select all contacts"
                      />
                    </th>
                    {ALL_COLUMNS.filter((c) => visibleCols.includes(c)).map((col) => (
                      <th
                        key={col}
                        className="border-l border-[#D4D4D4] px-3 py-2.5"
                      >
                        {col}
                      </th>
                    ))}
                    <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" aria-label="Additional Details" />
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#D4D4D4] bg-[#FFFFFF]">
                  {paginatedContacts.map((c) => {
                    const latestComm = c.communications[0];
                    return (
                      <tr key={c.id} className="transition hover:bg-[#F4F6F9]/70">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(c.id)}
                              onChange={() =>
                                setSelectedIds((prev) =>
                                  prev.includes(c.id)
                                    ? prev.filter((x) => x !== c.id)
                                    : [...prev, c.id],
                                )
                              }
                              aria-label={`Select ${c.fullName}`}
                            />
                            <button
                              type="button"
                              onClick={() => openEditContact(c)}
                              title="Edit Contact"
                              aria-label={`Edit ${c.fullName}`}
                              className="rounded p-1 text-[#5C5C5C] hover:bg-[#E6F1FB] hover:text-[#003985]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                        {visibleCols.includes('Contact ID') && (
                          <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-black">
                            {c.recordNo}
                          </td>
                        )}
                        {visibleCols.includes('Contact Details') && (
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#003985] text-[10px] font-bold text-white">
                                {initialsOf(c.fullName)}
                              </span>
                              <div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedContactId(c.id);
                                    setDetailTab('Overview');
                                  }}
                                  className="font-semibold text-black hover:underline"
                                >
                                  {c.fullName}
                                </button>
                              </div>
                            </div>
                          </td>
                        )}
                        {visibleCols.includes('Communication History') && (
                          <td className="px-3 py-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedContactId(c.id);
                                setDetailTab('Communication History');
                              }}
                              className="text-left text-black hover:underline"
                            >
                              {latestComm ? (
                                <div>
                                  <span className="font-medium text-black">
                                    {latestComm.type} &bull; {latestComm.date}
                                  </span>
                                  <p className="truncate text-[11px] text-black">
                                    {latestComm.subject}
                                  </p>
                                </div>
                              ) : (
                                <span className="text-black">
                                  No communication yet
                                </span>
                              )}
                            </button>
                          </td>
                        )}
                        {visibleCols.includes('Associated Company') && (
                          <td className="px-3 py-2.5 text-black">
                            {c.account ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedContactId(c.id);
                                  setDetailTab('Overview');
                                }}
                                className="font-medium text-black hover:underline"
                              >
                                {c.account}
                              </button>
                            ) : (
                              '—'
                            )}
                          </td>
                        )}
                        {visibleCols.includes('Email') && (
                          <td className="px-3 py-2.5">
                            {c.email ? (
                              <a
                                href={`mailto:${c.email}`}
                                className="inline-flex items-center gap-1 text-black hover:underline"
                              >
                                <Mail className="h-3 w-3" />
                                {c.email}
                              </a>
                            ) : (
                              '—'
                            )}
                          </td>
                        )}
                        {visibleCols.includes('WhatsApp') && (
                          <td className="px-3 py-2.5">
                            {c.phone ? (
                              <a
                                href={`https://wa.me/${c.phone.replace(/\D/g, '')}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-black hover:underline"
                              >
                                <MessageCircle className="h-3 w-3" />
                                {c.phone}
                              </a>
                            ) : (
                              '—'
                            )}
                          </td>
                        )}
                        <td className="relative px-2 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect();
                              setInfoPos(calcPopoverPos(rect));
                              setInfoContactId((prev) => (prev === c.id ? null : c.id));
                            }}
                            title="Additional Details"
                            aria-label={`Additional details for ${c.fullName}`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-black hover:bg-[#E6F1FB]"
                          >
                            <Info className="h-4 w-4" />
                          </button>

                          {infoContactId === c.id && (
                            <div style={infoPos ? { top: infoPos.top, left: infoPos.left } : undefined}
                              className="fixed z-50 w-64 rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-3.5 text-left text-xs shadow-xl">
                              <div className="mb-2 flex items-center justify-between border-b border-[#ECEBEA] pb-1.5">
                                <span className="font-bold text-black">
                                  Additional Details
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setInfoContactId(null)}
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
                                      c.primaryAddress,
                                      c.primaryCity,
                                      c.primaryState,
                                      c.primaryPostalCode,
                                      c.country,
                                    ]
                                      .filter(Boolean)
                                      .join(', ') || '—'}
                                  </p>
                                </div>
                                <p>
                                  <span className="font-semibold text-black">
                                    Department:{' '}
                                  </span>
                                  {c.department || '—'}
                                </p>
                                <p>
                                  <span className="font-semibold text-black">
                                    Lead Source:{' '}
                                  </span>
                                  {c.leadSource || '—'}
                                </p>
                                <p>
                                  <span className="font-semibold text-black">
                                    Assigned To:{' '}
                                  </span>
                                  {c.assignedTo || '—'}
                                </p>
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* 4. Empty States */}
              {filteredContacts.length === 0 && !hasActiveFilters && (
                <div className="flex flex-col items-center justify-center bg-[#F8FAFC] px-4 py-14 text-center">
                  <div className="mb-3">
                    <EmptyBoxIllustration size={88} />
                  </div>
                  <h2 className="text-base font-bold text-[#003985]">
                    Top sellers add their contacts first
                  </h2>
                  <p className="mt-1 text-xs text-[#5C5C5C]">
                    It&apos;s the fastest way to win more deals.
                  </p>
                  <button
                    type="button"
                    onClick={openNewContact}
                    className="mt-4 rounded-full bg-[#0176D3] px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#015ba3]"
                  >
                    Add a Contact
                  </button>
                </div>
              )}

              {filteredContacts.length === 0 && hasActiveFilters && (
                <div className="flex flex-col items-center justify-center bg-[#F3F3F3] px-4 py-14 text-center">
                  <h2 className="text-base font-semibold text-[#003985]">
                    No contacts found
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
                {filteredContacts.length === 0 ? 0 : (page - 1) * rowsPerPage + 1}–
                {Math.min(page * rowsPerPage, filteredContacts.length)} of{' '}
                {filteredContacts.length} records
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

      {sharedModals}
    </div>
  );
}
