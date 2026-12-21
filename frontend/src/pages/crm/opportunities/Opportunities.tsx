import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import OpportunityKpiCards from '../../../components/OpportunityKpiCards';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import { crmFetch, type CrmResponse } from '../../../api/crmClient';
import { createCrmRecord, listAllCrmRecords } from '../../../api/crmRecords';
import { isValidAmount, sanitizeAmount } from '../fieldValidation';
import {
  Columns3,
  ChevronDown,
  Search,
  RefreshCw,
  ArrowUpDown,
  Filter,
  Upload,
  Download,
  Plus,
  LayoutGrid,
  List,
  Info,
  MoreVertical,
  Pencil,
  Trash2,
  X,
  Check,
} from 'lucide-react';

type OpportunityStage =
  | 'Lead to Opportunity'
  | 'Technical Application'
  | 'Solution Accepted'
  | 'Quotation Submitted'
  | 'Purchase Order Awaited'
  | 'Prospect'
  | 'Qualified'
  | 'Proposal'
  | 'Negotiation'
  | 'Closed Won'
  | 'Closed Lost';

type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'AED' | 'SGD' | 'GBP';

type OppSort =
  | 'name_asc'
  | 'name_desc'
  | 'amount_desc'
  | 'amount_asc'
  | 'date_asc'
  | 'date_desc';

const SORT_LABELS: Record<OppSort, string> = {
  name_asc: 'Opportunity Name (A–Z)',
  name_desc: 'Opportunity Name (Z–A)',
  amount_desc: 'Amount (High to Low)',
  amount_asc: 'Amount (Low to High)',
  date_asc: 'Close Date (Soonest)',
  date_desc: 'Close Date (Latest)',
};

interface OpportunityRow {
  id: string;
  recordNo: string;
  sourceLeadId?: string | null;
  sourceLeadCode?: string | null;
  opportunityName: string;
  accountName: string;
  stage: OpportunityStage;
  usedStages?: OpportunityStage[];
  amount?: number;
  currency: CurrencyCode;
  closeDate?: string;
  oppType?: string;
  leadSource?: string;
  campaign?: string;
  assignedTo?: string;
  notes?: string;
}

interface ApiOpportunity {
  id: string; opportunityCode: string; opportunityName: string; accountName?: string | null;
  accountId?: string | null;
  sourceLeadId?: string | null; sourceLeadCode?: string | null;
  stage: OpportunityStage; amount: number | string; currency: string;
  closeDate: string; type?: string | null; leadSource?: string | null;
  campaign?: string | null; assignedTo?: string | null; description?: string | null;
}

function toOpportunity(item: ApiOpportunity): OpportunityRow {
  return {
    id: item.id, recordNo: item.opportunityCode || item.id.slice(0, 8).toUpperCase(),
    sourceLeadId: item.sourceLeadId, sourceLeadCode: item.sourceLeadCode,
    opportunityName: item.opportunityName, accountName: item.accountName ?? '',
    stage: item.stage, amount: Number(item.amount), currency: item.currency as CurrencyCode,
    closeDate: item.closeDate, oppType: item.type ?? '', leadSource: item.leadSource ?? '',
    campaign: item.campaign ?? '', assignedTo: item.assignedTo ?? '', notes: item.description ?? '',
  };
}

const STAGES: OpportunityStage[] = [
  'Lead to Opportunity',
  'Technical Application',
  'Solution Accepted',
  'Quotation Submitted',
  'Negotiation',
  'Purchase Order Awaited',
  'Closed Won',
  'Closed Lost',
];

/** Jo stage pehle use ho chuka hai wo dobara dropdown mein nahi aata (current wala dikhta hai). */
const availableStages = (current?: OpportunityStage, used: OpportunityStage[] = []) =>
  STAGES.filter((s) => s === current || !used.includes(s));

const CURRENCIES: { code: CurrencyCode; label: string }[] = [
  { code: 'INR', label: 'INR : ₹' },
  { code: 'USD', label: 'USD : $' },
  { code: 'EUR', label: 'EUR : €' },
  { code: 'AED', label: 'AED : AED' },
  { code: 'SGD', label: 'SGD : S$' },
  { code: 'GBP', label: 'GBP : £' },
];


const OPP_TYPES = [
  'New Business',
  'Existing Business',
  'Renewal',
  'Expansion',
  'Maintenance',
];

const LEAD_SOURCES = [
  'Website',
  'Trade Show',
  'Referral',
  'Cold Call',
  'LinkedIn',
  'Email Campaign',
  'Partner',
];

const EMPLOYEES = ['Sujal Naik', 'Aarav Sharma', 'Priya Patel', 'Rohan Verma'];

const POPOVER_W = 256;
const POPOVER_H = 190;
const calcPopoverPos = (r: DOMRect) => ({
  left: Math.max(8, Math.min(r.left - POPOVER_W - 8, window.innerWidth - POPOVER_W - 8)),
  top: Math.max(
    8,
    Math.min(r.top + r.height / 2 - POPOVER_H / 2, window.innerHeight - POPOVER_H - 8),
  ),
});

const OPP_COLUMNS = ['Opportunity ID', 'Source Lead', 'Opportunity Name', 'Account Name', 'Amount', 'Close Date', 'Stage', 'Assigned To'];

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

export function Opportunities() {
  const [ACCOUNTS_LIST, setAccountNames] = useState<string[]>([]);
  const [accountIds, setAccountIds] = useState<Record<string, string>>({});
  const [convertedLeads, setConvertedLeads] = useState<Array<{
    id: string; leadCode: string; firstName: string; lastName: string;
    accountName?: string | null; convertedAccountId?: string | null;
  }>>([]);
  useEffect(() => {
    void Promise.all([
      listAllCrmRecords<{ id: string; name: string }>('accounts'),
      listAllCrmRecords<{ id: string; leadCode: string; firstName: string; lastName: string;
        status: string; accountName?: string | null; convertedAccountId?: string | null }>('leads'),
    ]).then(([accounts, leads]) => {
        setAccountNames([...new Set(accounts.map((item) => item.name))]);
        setAccountIds(Object.fromEntries(accounts.map((item) => [item.name, item.id])));
        setConvertedLeads(leads.filter((lead) => lead.status === 'Converted'));
      })
      .catch((error) => setApiError(error instanceof Error ? error.message : 'Could not load Accounts or Converted Leads'));
  }, []);
  const [opportunities, setOpportunities] = useState<OpportunityRow[]>([]);
  const [apiError, setApiError] = useState('');
  const reloadOpportunities = async () => {
    try {
      setOpportunities((await listAllCrmRecords<ApiOpportunity>('opportunities')).map(toOpportunity));
      setApiError('');
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Could not load opportunities');
    }
  };
  useEffect(() => { void reloadOpportunities(); }, []);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'All' | OpportunityStage>('All');
  const [showFilters, setShowFilters] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [infoOppId, setInfoOppId] = useState<string | null>(null);

  const [infoPos, setInfoPos] = useState<{ top: number; left: number } | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (!infoPos) return;
    const close = () => {
      setInfoPos(null);
      setInfoOppId(null);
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
  const [sortBy, setSortBy] = useState<OppSort>('name_asc');
  const [showSortMenu, setShowSortMenu] = useState(false);
  // Column visibility (Edit Columns menu)
  const [visibleCols, setVisibleCols] = useState<string[]>([...OPP_COLUMNS]);
  const showCol = (label: string) => visibleCols.includes(label);
  const toggleColumn = (label: string) =>
    setVisibleCols((prev) => {
      if (prev.includes(label)) return prev.length > 1 ? prev.filter((c) => c !== label) : prev;
      return OPP_COLUMNS.filter((c) => c === label || prev.includes(c));
    });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOppId, setEditingOppId] = useState<string | null>(null);

  // Form state
  const [opportunityName, setOpportunityName] = useState('');
  const [accountName, setAccountName] = useState(ACCOUNTS_LIST[0] ?? '');
  const [sourceLeadId, setSourceLeadId] = useState('');
  const [stage, setStage] = useState<OpportunityStage>('Prospect');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [closeDate, setCloseDate] = useState('');
  const [oppType, setOppType] = useState('New Business');
  const [leadSource, setLeadSource] = useState('Website');
  const [campaign, setCampaign] = useState('');
  const [assignedTo, setAssignedTo] = useState(EMPLOYEES[0]);
  const [notes, setNotes] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const editing = opportunities.find((o) => o.id === editingOppId);
  const chooseSourceLead = (leadId: string) => {
    setSourceLeadId(leadId);
    const lead = convertedLeads.find((item) => item.id === leadId);
    if (!lead) return;
    const linkedAccountName = Object.entries(accountIds).find(([, id]) => id === lead.convertedAccountId)?.[0];
    const matchedName = ACCOUNTS_LIST.find((name) => name.toLocaleLowerCase() === lead.accountName?.toLocaleLowerCase());
    setAccountName(linkedAccountName ?? matchedName ?? '');
  };

  const filteredOpps = opportunities
    .filter((o) => {
      const matchesStage = stageFilter === 'All' || o.stage === stageFilter;
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        o.opportunityName.toLowerCase().includes(q) ||
        o.accountName.toLowerCase().includes(q) ||
        (o.assignedTo?.toLowerCase().includes(q) ?? false);
      return matchesStage && matchesSearch;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'name_desc':
          return b.opportunityName.localeCompare(a.opportunityName);
        case 'amount_desc':
          return (b.amount ?? 0) - (a.amount ?? 0);
        case 'amount_asc':
          return (a.amount ?? 0) - (b.amount ?? 0);
        case 'date_asc':
          return (a.closeDate ?? '').localeCompare(b.closeDate ?? '');
        case 'date_desc':
          return (b.closeDate ?? '').localeCompare(a.closeDate ?? '');
        default:
          return a.opportunityName.localeCompare(b.opportunityName);
      }
    });

  const activeDeals = opportunities.filter(
    (o) => o.stage !== 'Closed Won' && o.stage !== 'Closed Lost',
  ).length;
  const weightedPipeline = opportunities.reduce(
    (sum, o) => sum + (o.amount ?? 0),
    0,
  );
  const wonThisYear = opportunities
    .filter((o) => o.stage === 'Closed Won')
    .reduce((sum, o) => sum + (o.amount ?? 0), 0);

  const handleStageChange = (id: string, newStage: OpportunityStage) => {
    void crmFetch<CrmResponse<ApiOpportunity>>(`/api/v1/opportunities/${id}/stage`, {
      method: 'PATCH', body: JSON.stringify({ stage: newStage }),
    }).then(() => reloadOpportunities()).catch((error) => setApiError(error instanceof Error ? error.message : 'Could not update stage'));
  };

  const openEditOppModal = (opp: OpportunityRow) => {
    setEditingOppId(opp.id);
    setSourceLeadId(opp.sourceLeadId ?? '');
    setOpportunityName(opp.opportunityName);
    setAccountName(opp.accountName);
    setStage(opp.stage);
    setAmount(opp.amount ? String(opp.amount) : '');
    setCurrency(opp.currency);
    setCloseDate(opp.closeDate || '');
    setOppType(opp.oppType || 'New Business');
    setLeadSource(opp.leadSource || 'Website');
    setCampaign(opp.campaign || '');
    setAssignedTo(opp.assignedTo || EMPLOYEES[0]);
    setNotes(opp.notes || '');
    setIsModalOpen(true);
  };

  const handleCreateOpportunity = (e: FormEvent) => {
    e.preventDefault();
    if (!opportunityName.trim() || !accountName || !closeDate || !isValidAmount(amount)) return;
    const payload = {
      opportunityName: opportunityName.trim(), accountName, stage,
      accountId: accountIds[accountName] ?? null,
      sourceLeadId: sourceLeadId || null,
      amount: Number(amount), currency, closeDate,
      type: oppType || null, leadSource: leadSource || null,
      campaign: campaign.trim() || null, assignedTo: assignedTo.trim() || null,
      description: notes.trim() || null,
    };
    const request = editingOppId
      ? crmFetch<CrmResponse<ApiOpportunity>>(`/api/v1/opportunities/${editingOppId}`, {
          method: 'PUT', body: JSON.stringify(payload),
        })
      : createCrmRecord<ApiOpportunity>('opportunities', payload);
    void request.then(async () => {
      await reloadOpportunities();
      setEditingOppId(null);
      setSourceLeadId('');
      setOpportunityName('');
      setAccountName(ACCOUNTS_LIST[0] ?? '');
      setStage('Prospect');
      setAmount('');
      setCurrency('INR');
      setCloseDate('');
      setOppType('New Business');
      setLeadSource('Website');
      setCampaign('');
      setAssignedTo(EMPLOYEES[0]);
      setNotes('');
      setIsModalOpen(false);
    }).catch((error) => setApiError(error instanceof Error ? error.message : 'Could not save opportunity'));
  };

  const handleExportCsv = () => {
    const headers = [
      'Opportunity ID',
      'Source Lead',
      'Opportunity Name',
      'Account Name',
      'Amount',
      'Close Date',
      'Stage',
      'Assigned To',
    ];
    const rows = filteredOpps.map((o) => [
      o.recordNo,
      o.sourceLeadCode ?? '',
      o.opportunityName,
      o.accountName,
      o.amount ? `${o.currency} ${o.amount}` : '',
      o.closeDate ?? '',
      o.stage,
      o.assignedTo ?? '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pixtron-opportunities.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const body = new FormData();
    body.append('file', file);
    void crmFetch<CrmResponse<unknown>>('/api/v1/opportunities/import', {
      method: 'POST', body,
    }).then(() => reloadOpportunities())
      .catch((error) => setApiError(error instanceof Error ? error.message : 'Could not import opportunities'));
    e.target.value = '';
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredOpps.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredOpps.map((o) => o.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  return (
    <div className="space-y-3">
      {apiError && <p className="text-xs text-red-700">Opportunities: {apiError}</p>}
      {/* Header & Toolbar */}
      <div className="px-1">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 9l4 2.5L12 6l4 5.5L20 9l-2 8H6L4 9z" />
                <path d="M6 20h12" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#003985]">
                Opportunities
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleImportCsv}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3.5 py-2 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3]"
              >
                <Upload className="h-3.5 w-3.5" />
                Import
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3.5 py-2 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3]"
              >
                <Download className="h-3.5 w-3.5" />
                Export
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingOppId(null);
                  setSourceLeadId('');
                  setOpportunityName('');
                  setAccountName(ACCOUNTS_LIST[0] ?? '');
                  setStage('Prospect');
                  setAmount('');
                  setCurrency('INR');
                  setCloseDate('');
                  setOppType('New Business');
                  setLeadSource('Website');
                  setCampaign('');
                  setAssignedTo(EMPLOYEES[0]);
                  setNotes('');
                  setIsModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15]"
              >
                <Plus className="h-3.5 w-3.5" />
                New
              </button>
            </div>
          </div>
        </div>

        {/* 4 KPI Summary Cards */}
        <div className="mt-3">
          <OpportunityKpiCards
            totalOpportunities={opportunities.length}
            activeDeals={activeDeals}
            weightedPipeline={weightedPipeline}
            wonThisYear={wonThisYear}
          />
        </div>

        {/* Toolbar Row */}
        <div className="mt-3 flex flex-col gap-3 rounded-lg border border-[#D4D4D4] bg-white px-3 py-3 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4">
          <div className="relative w-full min-w-0 sm:min-w-[220px] sm:flex-1 sm:max-w-md">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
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
                  setSearchQuery('');
                  setStageFilter('All');
                })
              }
              title="Refresh"
              className={`group inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F3F3F3] ${ANIM}`}
            >
              <RefreshCw className={`h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180 ${isRefreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <ColumnsMenu columns={OPP_COLUMNS} visible={visibleCols} onToggle={toggleColumn} />

            <div
              className="relative"
              onMouseEnter={() => {
                setShowSortMenu(true);
                setShowMoreMenu(false);
                setShowFilters(false);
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
                  {(Object.keys(SORT_LABELS) as OppSort[]).map((opt) => (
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
                      <span>{SORT_LABELS[opt]}</span>
                      {sortBy === opt && <Check className="h-3.5 w-3.5" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu((prev) => !prev);
                  setShowFilters(false);
                }}
                title="More options"
                aria-label="More options"
                className={`inline-flex items-center justify-center rounded-md border px-2.5 py-2 text-xs font-medium ${ANIM} ${stageFilter !== 'All' || selectedIds.length > 0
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
                      void crmFetch<CrmResponse<unknown>>('/api/v1/opportunities', {
                        method: 'DELETE', body: JSON.stringify({ ids: selectedIds }),
                      }).then(async () => {
                        await reloadOpportunities();
                        setSelectedIds([]);
                      }).catch((error) => setApiError(error instanceof Error ? error.message : 'Could not delete opportunities'));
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
                      setShowFilters(true);
                    }}
                    className="flex w-full items-center gap-2.5 border-t border-[#F1F1F1] px-3.5 py-2 text-left text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                  >
                    <Filter className="h-3.5 w-3.5" />
                    <span>Filter</span>
                  </button>
                </div>
              )}

              <div
                className={`absolute right-0 top-10 z-40 w-48 origin-top-right rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-3 shadow-xl transition-all duration-200 ease-out ${showFilters
                  ? 'pointer-events-auto scale-100 translate-y-0 opacity-100'
                  : 'pointer-events-none scale-95 -translate-y-2 opacity-0'
                  }`}
              >
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#003985]/70">
                  Filter by Stage
                </p>
                <div className="flex flex-col gap-1">
                  {(['All', ...STAGES] as const).map((st) => {
                    const isActive = stageFilter === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          setStageFilter(st);
                          setShowFilters(false);
                        }}
                        className={`rounded-lg px-3 py-1.5 text-left text-xs font-medium transition ${isActive
                          ? 'bg-[#ED691D] text-white'
                          : 'text-[#003985] hover:bg-[#F4F6F9]'
                          }`}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Table View / Kanban View */}
      <div key={viewMode} style={{ animation: 'viewFade 320ms cubic-bezier(0.4, 0, 0.2, 1)' }}>
        <style>{`
        @keyframes viewFade { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @media (prefers-reduced-motion: reduce) { [style*="viewFade"] { animation: none !important; } }
      `}</style>
        {viewMode === 'list' ? (
          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="w-10 px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={
                        filteredOpps.length > 0 &&
                        selectedIds.length === filteredOpps.length
                      }
                      onChange={toggleSelectAll}
                      aria-label="Select all opportunities"
                      className="rounded border-[#D4D4D4]"
                    />
                  </th>
                  {showCol('Opportunity ID') && (
                    <th className="border-l border-[#D4D4D4] px-3 py-2.5">Opportunity ID</th>
                  )}
                  {showCol('Source Lead') && (
                    <th className="border-l border-[#D4D4D4] px-3 py-2.5">Source Lead</th>
                  )}
                  {showCol('Opportunity Name') && (
                    <th className="border-l border-[#D4D4D4] px-3 py-2.5">
                      Opportunity Name
                    </th>
                  )}
                  {showCol('Account Name') && (
                    <th className="border-l border-[#D4D4D4] px-3 py-2.5">
                      Account Name
                    </th>
                  )}
                  {showCol('Amount') && (
                    <th className="border-l border-[#D4D4D4] px-3 py-2.5">
                      Amount
                    </th>
                  )}
                  {showCol('Close Date') && (
                    <th className="border-l border-[#D4D4D4] px-3 py-2.5">
                      Close Date
                    </th>
                  )}
                  {showCol('Stage') && (
                    <th className="border-l border-[#D4D4D4] px-3 py-2.5">
                      Stage
                    </th>
                  )}
                  {showCol('Assigned To') && (
                    <th className="border-l border-[#D4D4D4] px-3 py-2.5">
                      Assigned To
                    </th>
                  )}
                  <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" aria-label="Additional Details" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-[#FFFFFF]">
                {filteredOpps.map((opp) => (
                  <tr key={opp.id} className="transition hover:bg-[#F4F6F9]/70">
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(opp.id)}
                          onChange={() => toggleSelectOne(opp.id)}
                          aria-label={`Select ${opp.opportunityName}`}
                          className="rounded border-[#D4D4D4]"
                        />
                        <button
                          type="button"
                          onClick={() => openEditOppModal(opp)}
                          title="Edit Opportunity"
                          aria-label={`Edit ${opp.opportunityName}`}
                          className="rounded p-1 text-[#5C5C5C] hover:bg-[#E6F1FB] hover:text-[#003985]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    {showCol('Opportunity ID') && (
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-black">
                        {opp.recordNo}
                      </td>
                    )}
                    {showCol('Source Lead') && (
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-black">
                        {opp.sourceLeadCode || '—'}
                      </td>
                    )}
                    {showCol('Opportunity Name') && (
                      <td className="px-3 py-2.5 font-semibold text-black">
                        {opp.opportunityName}
                      </td>
                    )}
                    {showCol('Account Name') && (
                      <td className="px-3 py-2.5 text-black">
                        {opp.accountName}
                      </td>
                    )}
                    {showCol('Amount') && (
                      <td className="px-3 py-2.5 font-medium text-black">
                        {opp.amount
                          ? `${opp.currency} ${opp.amount.toLocaleString('en-IN')}`
                          : '—'}
                      </td>
                    )}
                    {showCol('Close Date') && (
                      <td className="px-3 py-2.5 text-black">
                        {opp.closeDate ?? '—'}
                      </td>
                    )}
                    {showCol('Stage') && (
                      <td className="px-3 py-2.5">
                        <select
                          value={opp.stage}
                          onChange={(e) =>
                            handleStageChange(
                              opp.id,
                              e.target.value as OpportunityStage,
                            )
                          }
                          className="rounded-md border border-[#DDDBDA] bg-[#FFFFFF] px-2 py-1 text-xs font-medium text-black outline-none focus:border-[#005e85]"
                        >
                          {availableStages(opp.stage, opp.usedStages).map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                    )}
                    {showCol('Assigned To') && (
                      <td className="px-3 py-2.5 text-black">
                        {opp.assignedTo ?? 'Unassigned'}
                      </td>
                    )}
                    <td className="relative px-2 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setInfoPos(calcPopoverPos(rect));
                          setInfoOppId((prev) => (prev === opp.id ? null : opp.id));
                        }}
                        title="Additional Details"
                        aria-label={`Additional details for ${opp.opportunityName}`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-black hover:bg-[#E6F1FB]"
                      >
                        <Info className="h-4 w-4" />
                      </button>

                      {infoOppId === opp.id && (
                        <div style={infoPos ? { top: infoPos.top, left: infoPos.left } : undefined}
                          className="fixed z-50 w-64 rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-3.5 text-left text-xs shadow-xl">
                          <div className="mb-2 flex items-center justify-between border-b border-[#ECEBEA] pb-1.5">
                            <span className="font-bold text-black">
                              Additional Details
                            </span>
                            <button
                              type="button"
                              onClick={() => setInfoOppId(null)}
                              aria-label="Close additional details"
                              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="space-y-1.5 text-[11px] leading-relaxed text-[#444444]">
                            <p>
                              <span className="font-semibold text-black">Type: </span>
                              {opp.oppType || '—'}
                            </p>
                            <p>
                              <span className="font-semibold text-black">
                                Lead Source:{' '}
                              </span>
                              {opp.leadSource || '—'}
                            </p>
                            <p>
                              <span className="font-semibold text-black">
                                Campaign:{' '}
                              </span>
                              {opp.campaign || '—'}
                            </p>
                            <p>
                              <span className="font-semibold text-black">
                                Description:{' '}
                              </span>
                              {opp.notes || '—'}
                            </p>
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {filteredOpps.length === 0 && (
              <div className="flex flex-col items-center justify-center bg-[#F8FAFC] px-4 py-14 text-center">
                <div className="mb-3">
                  <EmptyBoxIllustration size={88} />
                </div>
                {opportunities.length === 0 ? (
                  <>
                    <h2 className="text-base font-bold text-[#003985]">
                      Opportunities are knocking
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Track in-progress deals so you and your team can collaborate and win.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingOppId(null);
                        setSourceLeadId('');
                        setOpportunityName('');
                        setAccountName(ACCOUNTS_LIST[0] ?? '');
                        setStage('Prospect');
                        setAmount('');
                        setCurrency('INR');
                        setCloseDate('');
                        setOppType('New Business');
                        setLeadSource('Website');
                        setCampaign('');
                        setAssignedTo(EMPLOYEES[0]);
                        setNotes('');
                        setIsModalOpen(true);
                      }}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add an Opportunity
                    </button>
                  </>
                ) : (
                  <>
                    <h2 className="text-base font-bold text-[#003985]">
                      No opportunities found
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Try changing your search or filter criteria.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setStageFilter('All');
                      }}
                      className="mt-4 rounded-md border border-[#003985] bg-white px-4 py-2 text-xs font-semibold text-[#003985] hover:bg-[#003985]/5"
                    >
                      Clear Filters
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        ) : (
          /* Kanban View */
          <div className="flex gap-3 overflow-x-auto pb-2">
            {STAGES.map((st) => {
              const stageOpps = filteredOpps.filter((o) => o.stage === st);
              const topBar =
                st === 'Closed Won'
                  ? 'border-t-emerald-600'
                  : st === 'Closed Lost'
                    ? 'border-t-red-500'
                    : st === 'Negotiation'
                      ? 'border-t-[#ED691D]'
                      : st === 'Proposal'
                        ? 'border-t-[#FBBB0D]'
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
                      {stageOpps.length}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col gap-2">
                    {stageOpps.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#D4D4D4] bg-[#FFFFFF]/50 py-6 text-center text-xs text-slate-400">
                        No deals
                      </div>
                    ) : (
                      stageOpps.map((opp) => (
                        <div
                          key={opp.id}
                          className="rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#005e85]/40 hover:shadow-md"
                        >
                          <p className="text-sm font-semibold text-[#003985]">
                            {opp.opportunityName}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#5C5C5C]">
                            {opp.accountName}
                          </p>
                          {opp.amount && (
                            <p className="mt-1.5 inline-block rounded-md bg-[#ED691D]/10 px-2 py-0.5 text-xs font-semibold text-[#ED691D]">
                              {opp.currency} {opp.amount.toLocaleString('en-IN')}
                            </p>
                          )}
                          <select
                            value={opp.stage}
                            onChange={(e) =>
                              handleStageChange(
                                opp.id,
                                e.target.value as OpportunityStage,
                              )
                            }
                            className="mt-2.5 w-full rounded-lg border border-[#DDDBDA] bg-[#F4F6F9] px-2 py-1 text-xs font-medium text-[#003985] outline-none focus:border-[#005e85]"
                          >
                            {availableStages(opp.stage, opp.usedStages).map((s) => (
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

      {/* New Opportunity Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-[#FFFFFF] shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-[#FFFFFF] px-6 py-4">
              <h2 className="text-lg font-bold text-[#003985]">
                {editingOppId ? 'Edit Opportunity' : 'New Opportunity'}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#003985]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOpportunity}>
              {/* Opportunity Information (Probability % & Next Step excluded) */}
              <div>
                <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
                  Opportunity Information
                </div>
                <div className="space-y-4 px-6 py-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">Source Lead</label>
                      <select
                        value={sourceLeadId}
                        onChange={(e) => chooseSourceLead(e.target.value)}
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      >
                        <option value="">Direct opportunity (no Lead)</option>
                        {convertedLeads.map((lead) => (
                          <option key={lead.id} value={lead.id}>
                            {lead.leadCode} · {lead.firstName} {lead.lastName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        Opportunity Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={opportunityName}
                        onChange={(e) => setOpportunityName(e.target.value)}
                        placeholder="Smart Sensor Supply — Nippon Electronics"
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        Account Name *
                      </label>
                      <select
                        required
                        value={accountName}
                        onChange={(e) => setAccountName(e.target.value)}
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      >
                        <option value="">
                          {ACCOUNTS_LIST.length ? "Select account" : "Pehle Accounts mein account banayein"}
                        </option>
                        {ACCOUNTS_LIST.map((acc) => (
                          <option key={acc} value={acc}>
                            {acc}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        Currency
                      </label>
                      <select
                        value={currency}
                        onChange={(e) =>
                          setCurrency(e.target.value as CurrencyCode)
                        }
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      >
                        {CURRENCIES.map((cur) => (
                          <option key={cur.code} value={cur.code}>
                            {cur.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        Expected Close Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={closeDate}
                        onChange={(e) => setCloseDate(e.target.value)}
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        Opportunity Amount *
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        required
                        pattern="[0-9]+(\.[0-9]{1,2})?"
                        value={amount}
                        onChange={(e) => setAmount(sanitizeAmount(e.target.value))}
                        placeholder="500000"
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        Type
                      </label>
                      <select
                        value={oppType}
                        onChange={(e) => setOppType(e.target.value)}
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      >
                        {OPP_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        Sales Stage *
                      </label>
                      <select
                        required
                        value={stage}
                        onChange={(e) =>
                          setStage(e.target.value as OpportunityStage)
                        }
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      >
                        {availableStages(editing?.stage, editing?.usedStages).map((st) => (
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

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">
                        Campaign
                      </label>
                      <input
                        type="text"
                        value={campaign}
                        onChange={(e) => setCampaign(e.target.value)}
                        placeholder="Campaign name"
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#003985]">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Opportunity description..."
                      className="w-full rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs text-[#003985] outline-none focus:border-[#003985]"
                    />
                  </div>
                </div>
              </div>

              {/* Ownership */}
              <div>
                <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
                  Ownership
                </div>
                <div className="grid grid-cols-1 gap-4 px-6 py-5 sm:grid-cols-2">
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

              <div className="flex items-center justify-end gap-3 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#ED691D] px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#d85b14]"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
