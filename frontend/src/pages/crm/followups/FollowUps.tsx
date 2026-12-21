import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import FollowUpSummaryCards, { type FollowUpKey } from '../../../components/FollowUpSummaryCards';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import { crmFetch, type CrmResponse } from '../../../api/crmClient';
import { createCrmRecord, listAllCrmRecords, listCrmRecords, updateCrmRecord } from '../../../api/crmRecords';
import {
  Columns3,
  Phone,
  Mail,
  Users,
  StickyNote,
  MessageCircle,
  MapPin,
  MonitorPlay,
  Wrench,
  FileText,
  Search,
  Filter,
  Plus,
  X,
  Calendar,
  Clock,
  Bell,
  CheckCircle2,
  XCircle,
  Trash2,
  CalendarClock,
  Pencil,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Building2,
  RefreshCw,
  ArrowUpDown,
  ChevronDown,
  Check,
  MoreVertical,
} from 'lucide-react';

type FollowUpType =
  | 'Call'
  | 'Email'
  | 'Meeting'
  | 'Note'
  | 'WhatsApp'
  | 'Site Visit'
  | 'Product Demonstration'
  | 'Technical Discussion'
  | 'Quotation Discussion';

type FollowUpStatus = 'Scheduled' | 'Completed' | 'Cancelled';
type TabKey = 'All' | 'Today' | 'Upcoming' | 'Overdue' | 'Completed';
type SortField =
  | 'customerName'
  | 'type'
  | 'date'
  | 'assignedTo'
  | 'status';

interface FollowUpRecord {
  id: string;
  recordNo: string;
  customerName: string;
  companyName: string;
  title: string;
  type: FollowUpType;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  assignedTo: string;
  reminder: string;
  description: string;
  status: FollowUpStatus;
  createdAt: string;
  relatedRecordType?: 'Lead' | 'Contact' | 'Account' | null;
  relatedRecordId?: string | null;
}

interface ApiFollowUp {
  id: string;
  customerName: string;
  companyName?: string | null;
  title: string;
  type: string;
  date: string;
  time: string;
  assignedTo?: string | null;
  reminder?: string | null;
  description?: string | null;
  status: 'Pending' | 'Completed' | 'Cancelled';
  createdAt: string;
  relatedRecordType?: 'Lead' | 'Contact' | 'Account' | null;
  relatedRecordId?: string | null;
}

function toFollowUp(record: ApiFollowUp): FollowUpRecord {
  return {
    id: record.id,
    recordNo: record.id.slice(0, 8).toUpperCase(),
    customerName: record.customerName,
    companyName: record.companyName ?? '',
    title: record.title,
    type: record.type as FollowUpType,
    date: record.date,
    time: record.time.slice(0, 5),
    assignedTo: record.assignedTo ?? '',
    reminder: record.reminder ?? 'No Reminder',
    description: record.description ?? '',
    status: record.status === 'Pending' ? 'Scheduled' : record.status,
    createdAt: record.createdAt.slice(0, 10),
    relatedRecordType: record.relatedRecordType,
    relatedRecordId: record.relatedRecordId,
  };
}

const FOLLOWUP_TYPES: FollowUpType[] = [
  'Call',
  'Email',
  'Meeting',
  'Note',
  'WhatsApp',
  'Site Visit',
  'Product Demonstration',
  'Technical Discussion',
  'Quotation Discussion',
];

const REMINDER_OPTIONS = [
  'No Reminder',
  '15 Minutes Before',
  '30 Minutes Before',
  '1 Hour Before',
  '1 Day Before',
  'Custom Date and Time',
];

const EMPLOYEES = ['Sujal Naik', 'Aarav Sharma', 'Priya Patel', 'Rohan Verma'];

const TODAY_STR = new Date().toISOString().slice(0, 10);


const typeIcon = (type: FollowUpType) => {
  switch (type) {
    case 'Call':
      return Phone;
    case 'Email':
      return Mail;
    case 'Meeting':
      return Users;
    case 'Note':
      return StickyNote;
    case 'WhatsApp':
      return MessageCircle;
    case 'Site Visit':
      return MapPin;
    case 'Product Demonstration':
      return MonitorPlay;
    case 'Technical Discussion':
      return Wrench;
    case 'Quotation Discussion':
      return FileText;
  }
};

const SORT_OPTIONS: { label: string; field: SortField; asc: boolean }[] = [
  { label: 'Date (Earliest first)', field: 'date', asc: true },
  { label: 'Date (Latest first)', field: 'date', asc: false },
  { label: 'Customer (A–Z)', field: 'customerName', asc: true },
  { label: 'Customer (Z–A)', field: 'customerName', asc: false },
  { label: 'Assigned To (A–Z)', field: 'assignedTo', asc: true },
  { label: 'Type (A–Z)', field: 'type', asc: true },
  { label: 'Status (A–Z)', field: 'status', asc: true },
];

const initialsOf = (name: string) =>
  name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

const FOLLOWUP_COLUMNS = ['Follow-up ID', 'Lead / Customer', 'Follow-up Type', 'Date & Time', 'Assigned To', 'Reminder', 'Status'];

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

export function FollowUps() {
  const [leadCodes, setLeadCodes] = useState<Record<string, string>>({});
  const [CUSTOMERS, setCustomers] = useState<{
    id: string; name: string; company: string; type: 'Lead' | 'Contact' | 'Account';
  }[]>([]);
  useEffect(() => {
    void Promise.all([
      listAllCrmRecords<{ id: string; leadCode: string; firstName: string; lastName: string; accountName?: string }>('leads'),
      listAllCrmRecords<{ id: string; firstName: string; lastName: string }>('contacts'),
      listAllCrmRecords<{ id: string; name: string }>('accounts'),
    ]).then(([leads, contacts, accounts]) => {
      setLeadCodes(Object.fromEntries(leads.map((lead) => [lead.id, lead.leadCode])));
      const people = [
        ...leads.map((lead) => ({ id: lead.id, name: `${lead.firstName} ${lead.lastName}`, company: lead.accountName ?? '', type: 'Lead' as const })),
        ...contacts.map((contact) => ({ id: contact.id, name: `${contact.firstName} ${contact.lastName}`, company: '', type: 'Contact' as const })),
        ...accounts.map((account) => ({ id: account.id, name: account.name, company: account.name, type: 'Account' as const })),
      ];
      setCustomers(people);
    }).catch((error) => setApiError(error instanceof Error ? error.message : 'Could not load customers'));
  }, []);
  const [records, setRecords] = useState<FollowUpRecord[]>([]);
  const [apiError, setApiError] = useState('');
  const reloadRecords = async () => {
    try {
      const [first, leads] = await Promise.all([
        listCrmRecords<ApiFollowUp>('follow-ups', 1, 50),
        listAllCrmRecords<{ id: string; leadCode: string }>('leads'),
      ]);
      const rest = await Promise.all(Array.from({ length: Math.max(0, first.data.pages - 1) }, (_, i) =>
        listCrmRecords<ApiFollowUp>('follow-ups', i + 2, 50)));
      setLeadCodes(Object.fromEntries(leads.map((lead) => [lead.id, lead.leadCode])));
      setRecords([first, ...rest].flatMap((page) => page.data.items.map(toFollowUp)));
      setApiError('');
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Could not load follow-ups');
    }
  };
  useEffect(() => {
    void reloadRecords();
    const refresh = () => { if (document.visibilityState === 'visible') void reloadRecords(); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const [activeTab, setActiveTab] = useState<TabKey>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Filters
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [filterTypes, setFilterTypes] = useState<FollowUpType[]>([]);
  const [filterStatus, setFilterStatus] = useState<FollowUpStatus | ''>('');
  const [filterEmployee, setFilterEmployee] = useState('');
  const [filterReminder, setFilterReminder] = useState('');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');

  // Draft filters inside panel
  const [draftTypes, setDraftTypes] = useState<FollowUpType[]>([]);
  const [draftStatus, setDraftStatus] = useState<FollowUpStatus | ''>('');
  const [draftEmployee, setDraftEmployee] = useState('');
  const [draftReminder, setDraftReminder] = useState('');
  const [draftStartDate, setDraftStartDate] = useState('');
  const [draftEndDate, setDraftEndDate] = useState('');

  // Sorting & Pagination
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [showSortMenu, setShowSortMenu] = useState(false);
  // Column visibility (Edit Columns menu)
  const [visibleCols, setVisibleCols] = useState<string[]>([...FOLLOWUP_COLUMNS]);
  const showCol = (label: string) => visibleCols.includes(label);
  const toggleColumn = (label: string) =>
    setVisibleCols((prev) => {
      if (prev.includes(label)) return prev.length > 1 ? prev.filter((c) => c !== label) : prev;
      return FOLLOWUP_COLUMNS.filter((c) => c === label || prev.includes(c));
    });
  const [isRefreshing, setIsRefreshing] = useState(false);

  const triggerRefresh = (action: () => void) => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setTimeout(() => {
      action();
      setIsRefreshing(false);
    }, 700);
  };

  // Modals & Side Panel
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<FollowUpRecord | null>(
    null,
  );
  const [detailRecord, setDetailRecord] = useState<FollowUpRecord | null>(null);
  const [rescheduleRecord, setRescheduleRecord] =
    useState<FollowUpRecord | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    type: 'complete' | 'cancel' | 'delete' | 'bulk-complete' | 'bulk-cancel' | 'bulk-delete';
    record?: FollowUpRecord;
  } | null>(null);
  const [completionNotes, setCompletionNotes] = useState('');
  const [bulkAssignOpen, setBulkAssignOpen] = useState(false);
  const [bulkEmployee, setBulkEmployee] = useState(EMPLOYEES[0]);

  // Form state
  const [formCustomer, setFormCustomer] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formType, setFormType] = useState<FollowUpType>('Call');
  const [formDate, setFormDate] = useState(TODAY_STR);
  const [formTime, setFormTime] = useState('10:00');
  const [formEmployee, setFormEmployee] = useState(EMPLOYEES[0]);
  const [formReminder, setFormReminder] = useState('15 Minutes Before');
  const [formDesc, setFormDesc] = useState('');
  const [formError, setFormError] = useState('');

  // Reschedule state
  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState('');
  const [reschedReminder, setReschedReminder] = useState('15 Minutes Before');

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const isOverdue = (r: FollowUpRecord) =>
    r.status === 'Scheduled' && r.date < TODAY_STR;

  const counts = useMemo(() => {
    const today = records.filter(
      (r) => r.status === 'Scheduled' && r.date === TODAY_STR,
    ).length;
    const upcoming = records.filter(
      (r) => r.status === 'Scheduled' && r.date > TODAY_STR,
    ).length;
    const overdue = records.filter(isOverdue).length;
    const completed = records.filter((r) => r.status === 'Completed').length;
    return {
      All: records.length,
      Today: today,
      Upcoming: upcoming,
      Overdue: overdue,
      Completed: completed,
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records
      .filter((r) => {
        if (activeTab === 'Today' && (r.status !== 'Scheduled' || r.date !== TODAY_STR))
          return false;
        if (activeTab === 'Upcoming' && (r.status !== 'Scheduled' || r.date <= TODAY_STR))
          return false;
        if (activeTab === 'Overdue' && !isOverdue(r)) return false;
        if (activeTab === 'Completed' && r.status !== 'Completed') return false;

        if (filterTypes.length > 0 && !filterTypes.includes(r.type))
          return false;
        if (filterStatus && r.status !== filterStatus) return false;
        if (filterEmployee && r.assignedTo !== filterEmployee) return false;
        if (filterReminder && r.reminder !== filterReminder) return false;
        if (filterStartDate && r.date < filterStartDate) return false;
        if (filterEndDate && r.date > filterEndDate) return false;

        const q = searchQuery.toLowerCase();
        if (q) {
          const hit =
            r.customerName.toLowerCase().includes(q) ||
            r.companyName.toLowerCase().includes(q) ||
            r.assignedTo.toLowerCase().includes(q) ||
            r.type.toLowerCase().includes(q) ||
            r.description.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const cmp = a[sortField].localeCompare(b[sortField]);
        return sortAsc ? cmp : -cmp;
      });
  }, [
    records,
    activeTab,
    filterTypes,
    filterStatus,
    filterEmployee,
    filterReminder,
    filterStartDate,
    filterEndDate,
    searchQuery,
    sortField,
    sortAsc,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / rowsPerPage));
  const paginatedRecords = filteredRecords.slice(
    (page - 1) * rowsPerPage,
    page * rowsPerPage,
  );

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const openScheduleModal = () => {
    setEditingRecord(null);
    setFormCustomer(CUSTOMERS[0]?.id ?? '');
    setFormTitle('');
    setFormType('Call');
    setFormDate(TODAY_STR);
    setFormTime('10:00');
    setFormEmployee(EMPLOYEES[0]);
    setFormReminder('15 Minutes Before');
    setFormDesc('');
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditModal = (r: FollowUpRecord) => {
    if (r.status !== 'Scheduled') return;
    setEditingRecord(r);
    setFormCustomer(r.relatedRecordId ?? '');
    setFormTitle(r.title);
    setFormType(r.type);
    setFormDate(r.date);
    setFormTime(r.time);
    setFormEmployee(r.assignedTo);
    setFormReminder(r.reminder);
    setFormDesc(r.description);
    setFormError('');
    setDetailRecord(null);
    setIsFormOpen(true);
  };

  const handleSaveFollowUp = (e: FormEvent) => {
    e.preventDefault();
    if (editingRecord?.status !== undefined && editingRecord.status !== 'Scheduled') {
      setFormError('Completed or cancelled follow-ups cannot be edited.');
      return;
    }
    if (!formTitle.trim() || !formDate || !formTime) {
      setFormError('Please fill in all required fields.');
      return;
    }
    const cust =
      CUSTOMERS.find((c) => c.id === formCustomer) ??
      (editingRecord && !formCustomer
        ? { id: '', type: null, name: editingRecord.customerName, company: editingRecord.companyName }
        : undefined);
    if (!cust) {
      setFormError('Pehle Leads ya Contacts mein customer banayein aur select karein.');
      return;
    }

    const payload = {
      customerName: cust.name, companyName: cust.company || null,
      title: formTitle.trim(), type: formType, date: formDate, time: formTime,
      assignedTo: formEmployee || null, reminder: formReminder,
      description: formDesc.trim() || null,
      relatedRecordType: cust.type,
      relatedRecordId: cust.id || null,
    };
    const request = editingRecord
      ? updateCrmRecord<ApiFollowUp>('follow-ups', editingRecord.id, payload)
      : createCrmRecord<ApiFollowUp>('follow-ups', payload);
    void request.then(async () => {
      await reloadRecords();
      setIsFormOpen(false);
      notify(editingRecord ? 'Follow-up updated successfully' : 'Follow-up scheduled successfully');
    }).catch((error) => setFormError(error instanceof Error ? error.message : 'Could not save follow-up'));
  };

  const applyFilters = () => {
    setFilterTypes(draftTypes);
    setFilterStatus(draftStatus);
    setFilterEmployee(draftEmployee);
    setFilterReminder(draftReminder);
    setFilterStartDate(draftStartDate);
    setFilterEndDate(draftEndDate);
    setPage(1);
    setShowFilterPanel(false);
  };

  const clearAllFilters = () => {
    setDraftTypes([]);
    setDraftStatus('');
    setDraftEmployee('');
    setDraftReminder('');
    setDraftStartDate('');
    setDraftEndDate('');
    setFilterTypes([]);
    setFilterStatus('');
    setFilterEmployee('');
    setFilterReminder('');
    setFilterStartDate('');
    setFilterEndDate('');
    setPage(1);
  };

  const handleConfirmAction = () => {
    if (!confirmAction) return;
    const { type, record } = confirmAction;
    const ids = record ? [record.id] : selectedIds;
    const request = ids.map((id) => {
      if (type === 'complete' || type === 'bulk-complete') {
        return crmFetch<CrmResponse<ApiFollowUp>>(`/api/v1/follow-ups/${id}/complete`, {
          method: 'PATCH', body: JSON.stringify({ completionNotes: completionNotes || null }),
        });
      }
      return crmFetch<CrmResponse<ApiFollowUp>>(`/api/v1/follow-ups/${id}`, { method: 'DELETE' });
    });
    void Promise.all(request).then(async () => {
      await reloadRecords();
      setDetailRecord(null);
      setSelectedIds([]);
      setCompletionNotes('');
      setConfirmAction(null);
      notify(type.includes('complete') ? 'Follow-up completed' : 'Follow-up cancelled');
    }).catch((error) => notify(error instanceof Error ? error.message : 'Follow-up action failed'));
  };

  return (
    <div className="space-y-4">
      {apiError && <p className="text-xs text-red-700">Follow-ups: {apiError}</p>}
      {/* Page Header */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <CalendarClock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Follow-ups</h1>
          </div>
        </div>

        <button
          type="button"
          onClick={openScheduleModal}
          className="flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#d85b14]"
        >
          <Plus className="h-4 w-4" />
          Schedule Follow-up
        </button>
      </div>

      {/* 4 Summary Cards */}
      <FollowUpSummaryCards
        today={counts.Today}
        upcoming={counts.Upcoming}
        overdue={counts.Overdue}
        completed={counts.Completed}
        activeKey={
          activeTab === 'All'
            ? null
            : (activeTab.toLowerCase() as FollowUpKey)
        }
        onCardClick={(key) => {
          const mapped = (key.charAt(0).toUpperCase() + key.slice(1)) as TabKey;
          setActiveTab(activeTab === mapped ? 'All' : mapped);
          setPage(1);
        }}
      />

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-[#DDDBDA]">
        {(['All', 'Today', 'Upcoming', 'Overdue', 'Completed'] as const).map(
          (tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setActiveTab(tab);
                  setPage(1);
                }}
                className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition ${isActive
                  ? 'border-[#ED691D] text-[#003985]'
                  : 'border-transparent text-[#003985]/60 hover:text-[#003985]'
                  }`}
              >
                <span>{tab}</span>
                <span className="rounded-full bg-[#F4F6F9] px-1.5 py-0.5 text-[10px] font-bold text-[#003985]">
                  {counts[tab]}
                </span>
              </button>
            );
          },
        )}
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col gap-2.5 rounded-lg border border-[#D4D4D4] bg-white px-3 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
          <div className="relative w-full min-w-0 sm:max-w-md sm:flex-1">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search customer, company, employee, type..."
              className="w-full rounded-md border border-[#D4D4D4] bg-white py-2 pl-9 pr-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#003985] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="text-slate-400 hover:text-[#003985]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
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
              onClick={() =>
                triggerRefresh(() => {
                  clearAllFilters();
                  setSearchQuery('');
                  setActiveTab('All');
                  notify('Follow-ups refreshed');
                })
              }
              title="Refresh"
              className={`group inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F3F3F3] ${ANIM}`}
            >
              <RefreshCw className={`h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180 ${isRefreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <ColumnsMenu columns={FOLLOWUP_COLUMNS} visible={visibleCols} onToggle={toggleColumn} />

            <div
              className="relative"
              onMouseEnter={() => {
                setShowSortMenu(true);
                setShowFilterPanel(false);
                setShowMoreMenu(false);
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
                <div className="absolute right-0 top-full z-40 mt-1.5 w-52 rounded-lg border border-[#D4D4D4] bg-white py-1 shadow-lg before:absolute before:-top-2 before:left-0 before:h-2 before:w-full before:content-['']">
                  {SORT_OPTIONS.map((opt) => {
                    const active = sortField === opt.field && sortAsc === opt.asc;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => {
                          setSortField(opt.field);
                          setSortAsc(opt.asc);
                          setShowSortMenu(false);
                        }}
                        className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs ${active
                          ? 'bg-[#003985]/10 font-semibold text-[#003985]'
                          : 'text-slate-700 hover:bg-[#F3F3F3]'
                          }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu((prev) => !prev);
                  setShowFilterPanel(false);
                  setShowSortMenu(false);
                }}
                title="More options"
                aria-label="More options"
                className={`inline-flex items-center justify-center rounded-md border px-2.5 py-2 text-xs font-medium ${ANIM} ${selectedIds.length > 0 ||
                  filterTypes.length > 0 ||
                  filterStatus ||
                  filterEmployee ||
                  filterReminder ||
                  filterStartDate ||
                  filterEndDate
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
                      if (selectedIds.length === 0) return;
                      setConfirmAction({ type: 'bulk-delete' });
                    }}
                    className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium ${selectedIds.length > 0
                      ? 'text-red-600 hover:bg-red-50'
                      : 'text-slate-400 hover:bg-[#F4F6F9]'
                      }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>
                      Cancel{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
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
                <div className="absolute right-0 top-10 z-40 w-80 rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-4 shadow-xl sm:w-96">
                  <div className="mb-3 flex items-center justify-between border-b border-[#DDDBDA] pb-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#003985]">
                      Filters
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowFilterPanel(false)}
                      className="text-slate-400 hover:text-[#003985]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="max-h-72 space-y-3 overflow-y-auto pr-1 text-xs">
                    <div>
                      <p className="mb-1 font-semibold text-[#003985]">
                        Follow-up Type
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {FOLLOWUP_TYPES.map((t) => {
                          const active = draftTypes.includes(t);
                          return (
                            <button
                              key={t}
                              type="button"
                              onClick={() =>
                                setDraftTypes((prev) =>
                                  active
                                    ? prev.filter((x) => x !== t)
                                    : [...prev, t],
                                )
                              }
                              className={`rounded-md px-2 py-1 text-[11px] ${active
                                ? 'bg-[#005e85] text-white'
                                : 'bg-[#F4F6F9] text-[#003985]'
                                }`}
                            >
                              {t}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <p className="mb-1 font-semibold text-[#003985]">Status</p>
                        <select
                          value={draftStatus}
                          onChange={(e) =>
                            setDraftStatus(e.target.value as FollowUpStatus | '')
                          }
                          className="w-full rounded-lg border border-[#DDDBDA] px-2 py-1.5 text-xs text-[#003985]"
                        >
                          <option value="">All</option>
                          <option value="Scheduled">Scheduled</option>
                          <option value="Completed">Completed</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </div>
                      <div>
                        <p className="mb-1 font-semibold text-[#003985]">
                          Assigned Employee
                        </p>
                        <select
                          value={draftEmployee}
                          onChange={(e) => setDraftEmployee(e.target.value)}
                          className="w-full rounded-lg border border-[#DDDBDA] px-2 py-1.5 text-xs text-[#003985]"
                        >
                          <option value="">All</option>
                          {EMPLOYEES.map((emp) => (
                            <option key={emp} value={emp}>
                              {emp}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <p className="mb-1 font-semibold text-[#003985]">
                          Start Date
                        </p>
                        <input
                          type="date"
                          value={draftStartDate}
                          onChange={(e) => setDraftStartDate(e.target.value)}
                          className="w-full rounded-lg border border-[#DDDBDA] px-2 py-1 text-xs text-[#003985]"
                        />
                      </div>
                      <div>
                        <p className="mb-1 font-semibold text-[#003985]">
                          End Date
                        </p>
                        <input
                          type="date"
                          value={draftEndDate}
                          onChange={(e) => setDraftEndDate(e.target.value)}
                          className="w-full rounded-lg border border-[#DDDBDA] px-2 py-1 text-xs text-[#003985]"
                        />
                      </div>
                    </div>

                    <div>
                      <p className="mb-1 font-semibold text-[#003985]">Reminder</p>
                      <select
                        value={draftReminder}
                        onChange={(e) => setDraftReminder(e.target.value)}
                        className="w-full rounded-lg border border-[#DDDBDA] px-2 py-1.5 text-xs text-[#003985]"
                      >
                        <option value="">All</option>
                        {REMINDER_OPTIONS.map((rem) => (
                          <option key={rem} value={rem}>
                            {rem}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="mt-3 flex justify-end gap-2 border-t border-[#DDDBDA] pt-3">
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      Clear All
                    </button>
                    <button
                      type="button"
                      onClick={applyFilters}
                      className="rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#d85b14]"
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

      {/* Active Filter Chips */}
      {(filterTypes.length > 0 ||
        filterStatus ||
        filterEmployee ||
        filterReminder ||
        filterStartDate ||
        filterEndDate) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {filterTypes.map((t) => (
              <span
                key={t}
                className="inline-flex items-center gap-1 rounded-full bg-[#005e85]/10 px-2.5 py-1 text-[11px] font-medium text-[#005e85]"
              >
                Type: {t}
                <button
                  type="button"
                  onClick={() =>
                    setFilterTypes((prev) => prev.filter((x) => x !== t))
                  }
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            {filterStatus && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#005e85]/10 px-2.5 py-1 text-[11px] font-medium text-[#005e85]">
                Status: {filterStatus}
                <button type="button" onClick={() => setFilterStatus('')}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {filterEmployee && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#005e85]/10 px-2.5 py-1 text-[11px] font-medium text-[#005e85]">
                Employee: {filterEmployee}
                <button type="button" onClick={() => setFilterEmployee('')}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {filterReminder && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#005e85]/10 px-2.5 py-1 text-[11px] font-medium text-[#005e85]">
                Reminder: {filterReminder}
                <button type="button" onClick={() => setFilterReminder('')}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs font-semibold text-[#ED691D] hover:underline"
            >
              Clear All
            </button>
          </div>
        )}

      {/* Follow-ups Table / Kanban View */}
      <div key={viewMode} style={{ animation: 'viewFade 320ms cubic-bezier(0.4, 0, 0.2, 1)' }}>
        <style>{`
        @keyframes viewFade { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @media (prefers-reduced-motion: reduce) { [style*="viewFade"] { animation: none !important; } }
      `}</style>
        {viewMode === 'kanban' ? (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {(['Today', 'Upcoming', 'Overdue', 'Completed'] as const).map((bucket) => {
              const bucketItems = filteredRecords.filter((r) => {
                if (bucket === 'Completed') return r.status === 'Completed';
                if (bucket === 'Overdue') return isOverdue(r);
                if (bucket === 'Today') return r.status === 'Scheduled' && r.date === TODAY_STR;
                return r.status === 'Scheduled' && r.date > TODAY_STR;
              });
              const topBar =
                bucket === 'Completed'
                  ? 'border-t-emerald-600'
                  : bucket === 'Overdue'
                    ? 'border-t-red-500'
                    : bucket === 'Today'
                      ? 'border-t-[#ED691D]'
                      : 'border-t-[#005e85]';
              return (
                <div
                  key={bucket}
                  className={`flex min-h-[340px] min-w-[230px] flex-1 flex-col rounded-xl border border-[#DDDBDA] border-t-4 ${topBar} bg-[#F4F6F9] p-3 shadow-xs`}
                >
                  <div className="mb-2.5 flex items-center justify-between px-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#003985]">
                      {bucket}
                    </span>
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FFFFFF] px-1.5 text-[11px] font-bold text-[#003985] shadow-xs">
                      {bucketItems.length}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-2">
                    {bucketItems.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#D4D4D4] bg-[#FFFFFF]/50 py-6 text-center text-xs text-slate-400">
                        No follow-ups
                      </div>
                    ) : (
                      bucketItems.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#005e85]/40 hover:shadow-md"
                        >
                          <button
                            type="button"
                            onClick={() => setDetailRecord(item)}
                            className="text-left text-sm font-semibold text-[#003985] hover:underline"
                          >
                            {item.customerName}
                          </button>
                          <p className="mt-0.5 text-[11px] text-[#5C5C5C]">
                            {item.companyName} • {item.type}
                          </p>
                          <p className="mt-1.5 inline-block rounded-md bg-[#005e85]/10 px-2 py-0.5 text-[11px] font-medium text-[#005e85]">
                            {item.date} {item.time}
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
          <>
            <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className="w-10 px-3 py-2.5">
                      <input
                        type="checkbox"
                        disabled={!paginatedRecords.some((r) => r.status === 'Scheduled')}
                        checked={
                          paginatedRecords.some((r) => r.status === 'Scheduled') &&
                          paginatedRecords.filter((r) => r.status === 'Scheduled').every((r) => selectedIds.includes(r.id))
                        }
                        onChange={() => {
                          if (
                            paginatedRecords.filter((r) => r.status === 'Scheduled').every((r) => selectedIds.includes(r.id))
                          ) {
                            setSelectedIds([]);
                          } else {
                            setSelectedIds(paginatedRecords.filter((r) => r.status === 'Scheduled').map((r) => r.id));
                          }
                        }}
                        aria-label="Select all follow-ups"
                        className="rounded border-[#D4D4D4]"
                      />
                    </th>
                    {(
                      [
                        { label: 'Follow-up ID', field: null },
                        { label: 'Lead / Customer', field: 'customerName' },
                        { label: 'Follow-up Type', field: 'type' },
                        { label: 'Date & Time', field: 'date' },
                        { label: 'Assigned To', field: 'assignedTo' },
                        { label: 'Reminder', field: null },
                        { label: 'Status', field: 'status' },
                      ] as const
                    )
                      .filter((col) => showCol(col.label))
                      .map((col) => (
                        <th
                          key={col.label}
                          onClick={() => col.field && handleSort(col.field)}
                          className={`border-l border-[#D4D4D4] px-3 py-2.5 ${col.field ? 'cursor-pointer hover:bg-slate-200/60' : ''
                            }`}
                        >
                          <span>{col.label}</span>
                        </th>
                      ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#D4D4D4] bg-[#FFFFFF]">
                  {paginatedRecords.map((r) => {
                    const Icon = typeIcon(r.type);
                    const isSelected = selectedIds.includes(r.id);
                    return (
                      <tr
                        key={r.id}
                        onClick={() => setDetailRecord(r)}
                        className={`cursor-pointer transition hover:bg-[#F4F6F9]/80 ${isSelected ? 'bg-[#005e85]/5' : ''
                          }`}
                      >
                        <td
                          className="px-3 py-2.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-2">
                            {r.status === 'Scheduled' && <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() =>
                                setSelectedIds((prev) =>
                                  prev.includes(r.id)
                                    ? prev.filter((x) => x !== r.id)
                                    : [...prev, r.id],
                                )
                              }
                              aria-label={`Select ${r.title}`}
                              className="rounded border-[#D4D4D4]"
                            />}
                            {r.status === 'Scheduled' && <button
                              type="button"
                              onClick={() => openEditModal(r)}
                              title="Edit Follow-up"
                              aria-label={`Edit ${r.title}`}
                              className="rounded p-1 text-[#5C5C5C] hover:bg-[#E6F1FB] hover:text-[#003985]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>}
                          </div>
                        </td>
                        {showCol('Follow-up ID') && (
                          <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-black">
                            {r.recordNo}
                          </td>
                        )}
                        {showCol('Lead / Customer') && (
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-black">
                              {r.customerName}
                            </p>
                            {r.relatedRecordType === 'Lead' && r.relatedRecordId && (
                              <p className="font-mono text-[11px] text-[#003985]">
                                Lead ID: {leadCodes[r.relatedRecordId] ?? r.relatedRecordId}
                              </p>
                            )}
                            <p className="text-[11px] text-black">
                              {r.companyName}
                            </p>
                          </td>
                        )}
                        {showCol('Follow-up Type') && (
                          <td className="px-3 py-2.5">
                            <span className="inline-flex items-center gap-1.5 rounded-md bg-[#003985]/10 px-2 py-0.5 text-[11px] font-medium text-black">
                              <Icon className="h-3 w-3" />
                              {r.type}
                            </span>
                          </td>
                        )}
                        {showCol('Date & Time') && (
                          <td className="px-3 py-2.5 text-black">
                            <div className="font-medium">{r.date}</div>
                            <div className="text-[11px] text-black">{r.time}</div>
                          </td>
                        )}
                        {showCol('Assigned To') && (
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#003985] text-[10px] font-bold text-white">
                                {initialsOf(r.assignedTo)}
                              </span>
                              <span className="text-black">{r.assignedTo}</span>
                            </div>
                          </td>
                        )}
                        {showCol('Reminder') && (
                          <td className="px-3 py-2.5 text-black">
                            <span className="inline-flex items-center gap-1 text-[11px]">
                              <Bell className="h-3 w-3 text-[#FBBB0D]" />
                              {r.reminder}
                            </span>
                          </td>
                        )}
                        {showCol('Status') && (
                          <td className="px-3 py-2.5">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${r.status === 'Completed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : r.status === 'Cancelled'
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-[#0176D3]/15 text-[#0176D3]'
                                }`}
                            >
                              {r.status}
                            </span>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {paginatedRecords.length === 0 && (
                <div className="flex flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12 text-center text-xs text-[#5C5C5C]">
                  <EmptyBoxIllustration size={80} />
                  <p className="mt-2 text-sm font-bold text-[#003985]">No Results Found</p>
                </div>
              )}
            </div>

            {/* Pagination */}
            <div className="flex flex-col items-center justify-between gap-2 text-xs text-[#003985]/80 sm:flex-row">
              <div>
                Showing{' '}
                {filteredRecords.length === 0 ? 0 : (page - 1) * rowsPerPage + 1}–
                {Math.min(page * rowsPerPage, filteredRecords.length)} of{' '}
                {filteredRecords.length} records
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={rowsPerPage}
                  onChange={(e) => {
                    setRowsPerPage(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Rows per page"
                  className="rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-2 py-1 text-xs text-[#003985]"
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
                  className="flex items-center gap-1 rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </button>

                <span className="px-2 font-semibold">
                  {page} / {totalPages}
                </span>

                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="flex items-center gap-1 rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Follow-up Details Modal */}
      {detailRecord && (() => {
        const d = detailRecord;
        const TypeIcon = typeIcon(d.type);
        const overdue = isOverdue(d);
        const isScheduled = d.status === 'Scheduled';

        const statusStyle =
          d.status === 'Completed'
            ? 'bg-emerald-100 text-emerald-700 ring-emerald-200'
            : d.status === 'Cancelled'
              ? 'bg-red-100 text-red-700 ring-red-200'
              : overdue
                ? 'bg-orange-100 text-orange-700 ring-orange-200'
                : 'bg-[#0176D3]/10 text-[#0176D3] ring-[#0176D3]/20';

        const statusLabel = overdue ? 'Overdue' : d.status;

        return (
          <div
            onClick={() => setDetailRecord(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
              {/* Header */}
              <div className="flex items-start gap-3 border-b border-[#DDDBDA] bg-gradient-to-r from-[#F4F6F9] to-white px-5 py-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#005e85] text-white shadow-sm">
                  <TypeIcon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#005e85]/10 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[#005e85]">
                      {d.recordNo}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${statusStyle}`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                  <h2 className="mt-1 truncate text-base font-bold text-[#003985]">
                    {d.title}
                  </h2>
                  <p className="text-[11px] text-[#5C5C5C]">{d.type}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailRecord(null)}
                  aria-label="Close"
                  className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#003985]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
                {overdue && (
                  <div className="flex items-center gap-2 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-orange-700">
                    <Clock className="h-4 w-4" />
                    <span className="font-medium">
                      This follow-up is overdue. Please complete or reschedule it.
                    </span>
                  </div>
                )}

                {/* Customer + Assignee */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex items-center gap-3 rounded-xl border border-[#DDDBDA] p-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-[11px] font-bold text-white">
                      {initialsOf(d.customerName)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-[#5C5C5C]">
                        Lead / Customer
                      </p>
                      <p className="truncate font-semibold text-[#003985]">
                        {d.customerName}
                      </p>
                      {d.relatedRecordType === 'Lead' && d.relatedRecordId && (
                        <p className="font-mono text-[11px] text-[#003985]">
                          Lead ID: {leadCodes[d.relatedRecordId] ?? d.relatedRecordId}
                        </p>
                      )}
                      <p className="flex items-center gap-1 truncate text-[11px] text-[#5C5C5C]">
                        <Building2 className="h-3 w-3 shrink-0" />
                        {d.companyName}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl border border-[#DDDBDA] p-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#003985] text-[11px] font-bold text-white">
                      {initialsOf(d.assignedTo)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-[#5C5C5C]">
                        Assigned To
                      </p>
                      <p className="truncate font-semibold text-[#003985]">
                        {d.assignedTo}
                      </p>
                      <p className="text-[11px] text-[#5C5C5C]">Employee</p>
                    </div>
                  </div>
                </div>

                {/* Schedule info */}
                <div className="grid grid-cols-3 divide-x divide-[#DDDBDA] overflow-hidden rounded-xl border border-[#DDDBDA] bg-[#F4F6F9]">
                  {[
                    { icon: Calendar, label: 'Date', value: d.date, color: 'text-[#005e85]' },
                    { icon: Clock, label: 'Time', value: d.time, color: 'text-[#005e85]' },
                    { icon: Bell, label: 'Reminder', value: d.reminder, color: 'text-[#FBBB0D]' },
                  ].map(({ icon: I, label, value, color }) => (
                    <div key={label} className="px-3 py-2.5">
                      <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-[#5C5C5C]">
                        <I className={`h-3 w-3 ${color}`} />
                        {label}
                      </p>
                      <p className="mt-0.5 font-semibold text-[#003985]">{value}</p>
                    </div>
                  ))}
                </div>

                {/* Description */}
                <div>
                  <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-[#5C5C5C]">
                    Description / Notes
                  </p>
                  <p className="whitespace-pre-line rounded-xl border border-[#DDDBDA] border-l-4 border-l-[#005e85] bg-white p-3 text-[#444444]">
                    {d.description || 'No description provided.'}
                  </p>
                </div>

                <p className="text-[11px] text-[#5C5C5C]">
                  Created on <span className="font-semibold">{d.createdAt}</span>
                </p>
              </div>

              {/* Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-5 py-3">
                {isScheduled && <button
                  type="button"
                  onClick={() => setConfirmAction({ type: 'delete', record: d })}
                  className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Cancel
                </button>}

                <div className="flex flex-wrap items-center gap-2">
                  {isScheduled && <button
                    type="button"
                    onClick={() => openEditModal(d)}
                    className="flex items-center gap-1 rounded-lg border border-[#DDDBDA] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985] transition hover:bg-[#F4F6F9]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>}

                  {isScheduled && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setReschedDate(d.date);
                          setReschedTime(d.time);
                          setReschedReminder(d.reminder);
                          setRescheduleRecord(d);
                        }}
                        className="flex items-center gap-1 rounded-lg border border-[#DDDBDA] bg-white px-3 py-1.5 text-xs font-semibold text-[#005e85] transition hover:bg-[#F4F6F9]"
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ type: 'cancel', record: d })}
                        className="flex items-center gap-1 rounded-lg border border-[#FBBB0D] bg-[#FBBB0D]/15 px-3 py-1.5 text-xs font-semibold text-[#8a6500] transition hover:bg-[#FBBB0D]/30"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ type: 'complete', record: d })}
                        className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Completed
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Schedule / Edit Follow-up Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-[#FFFFFF] p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#DDDBDA] pb-3">
              <h2 className="text-lg font-bold text-[#003985]">
                {editingRecord ? 'Edit Follow-up' : 'Schedule Follow-up'}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {formError}
              </p>
            )}

            <form onSubmit={handleSaveFollowUp} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#003985]">
                    Lead / Customer *
                  </label>
                  <select
                    value={formCustomer}
                    onChange={(e) => setFormCustomer(e.target.value)}
                    className="w-full rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#003985]"
                  >
                    <option value="">Select customer</option>
                    {editingRecord && !CUSTOMERS.some((c) => c.id === editingRecord.relatedRecordId) && (
                      <option value="">{editingRecord.customerName}</option>
                    )}
                    {CUSTOMERS.map((c) => (
                      <option key={`${c.type}-${c.id}`} value={c.id}>
                        {c.name} ({c.type}{c.company ? `, ${c.company}` : ''})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#003985]">
                    Follow-up Type *
                  </label>
                  <select
                    value={formType}
                    onChange={(e) =>
                      setFormType(e.target.value as FollowUpType)
                    }
                    className="w-full rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#003985]"
                  >
                    {FOLLOWUP_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#003985]">
                  Follow-up Title *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. ERP Quotation Discussion"
                  className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs text-[#003985] outline-none focus:border-[#005e85]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-[#003985]">
                    <Calendar className="h-3.5 w-3.5" /> Scheduled Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs text-[#003985]"
                  />
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-[#003985]">
                    <Clock className="h-3.5 w-3.5" /> Scheduled Time *
                  </label>
                  <input
                    type="time"
                    required
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs text-[#003985]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#003985]">
                    Assign Employee *
                  </label>
                  <select
                    value={formEmployee}
                    onChange={(e) => setFormEmployee(e.target.value)}
                    className="w-full rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#003985]"
                  >
                    {EMPLOYEES.map((emp) => (
                      <option key={emp} value={emp}>
                        {emp}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#003985]">
                    Reminder
                  </label>
                  <select
                    value={formReminder}
                    onChange={(e) => setFormReminder(e.target.value)}
                    className="w-full rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#003985]"
                  >
                    {REMINDER_OPTIONS.map((rem) => (
                      <option key={rem} value={rem}>
                        {rem}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {formReminder !== 'No Reminder' && (
                <div className="flex items-center gap-2 rounded-lg border border-[#FBBB0D]/50 bg-[#FBBB0D]/15 px-3 py-2 text-xs text-[#003985]">
                  <Bell className="h-4 w-4 text-[#ED691D]" />
                  <span>
                    Reminder preview: You will be notified{' '}
                    <strong>{formReminder}</strong> ({formDate} at {formTime}).
                  </span>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#003985]">
                  Description / Notes
                </label>
                <textarea
                  rows={3}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Add follow-up notes..."
                  className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs text-[#003985]"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-[#DDDBDA] pt-4">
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
                  Save Follow-up
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reschedule Dialog */}
      {rescheduleRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#FFFFFF] p-5 shadow-xl">
            <h3 className="mb-3 text-base font-bold text-[#003985]">
              Reschedule Follow-up
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  New Date
                </label>
                <input
                  type="date"
                  value={reschedDate}
                  onChange={(e) => setReschedDate(e.target.value)}
                  className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  New Time
                </label>
                <input
                  type="time"
                  value={reschedTime}
                  onChange={(e) => setReschedTime(e.target.value)}
                  className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">
                  Reminder
                </label>
                <select
                  value={reschedReminder}
                  onChange={(e) => setReschedReminder(e.target.value)}
                  className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2"
                >
                  {REMINDER_OPTIONS.map((rem) => (
                    <option key={rem} value={rem}>
                      {rem}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleRecord(null)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  void updateCrmRecord<ApiFollowUp>('follow-ups', rescheduleRecord.id, {
                    date: reschedDate, time: reschedTime, reminder: reschedReminder,
                  }).then(async () => {
                    await reloadRecords();
                    setRescheduleRecord(null);
                    setDetailRecord(null);
                    notify('Follow-up rescheduled');
                  }).catch((error) => notify(error instanceof Error ? error.message : 'Could not reschedule'));
                }}
                className="rounded-lg bg-[#005e85] px-4 py-1.5 text-xs font-semibold text-white"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Assign Employee Modal */}
      {bulkAssignOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#FFFFFF] p-5 shadow-xl">
            <h3 className="mb-3 text-base font-bold text-[#003985]">
              Assign Employee ({selectedIds.length} selected)
            </h3>
            <select
              value={bulkEmployee}
              onChange={(e) => setBulkEmployee(e.target.value)}
              className="mb-4 w-full rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs text-[#003985]"
            >
              {EMPLOYEES.map((emp) => (
                <option key={emp} value={emp}>
                  {emp}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBulkAssignOpen(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  void Promise.all(selectedIds.map((id) => updateCrmRecord<ApiFollowUp>('follow-ups', id, {
                    assignedTo: bulkEmployee,
                  }))).then(async () => {
                    await reloadRecords();
                    setBulkAssignOpen(false);
                    setSelectedIds([]);
                    notify('Employee assigned to selected follow-ups');
                  }).catch((error) => notify(error instanceof Error ? error.message : 'Could not assign follow-ups'));
                }}
                className="rounded-lg bg-[#005e85] px-4 py-1.5 text-xs font-semibold text-white"
              >
                Assign
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#FFFFFF] p-5 shadow-xl">
            <h3 className="mb-2 text-base font-bold text-[#003985]">
              Confirm Action
            </h3>
            <p className="mb-3 text-xs text-[#5C5C5C]">
              Are you sure you want to proceed with this action?
            </p>
            {confirmAction.type === 'complete' && (
              <textarea
                rows={2}
                value={completionNotes}
                onChange={(e) => setCompletionNotes(e.target.value)}
                placeholder="Optional completion notes..."
                className="mb-3 w-full rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs"
              />
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAction}
                className="rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-12 right-5 z-50 rounded-lg bg-[#003985] px-4 py-2 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
