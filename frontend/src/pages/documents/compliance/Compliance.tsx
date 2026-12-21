import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  Columns3,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileCheck2,
  Filter,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';

type ComplianceType = 'Certificates' | 'Licenses' | 'GST Documents' | 'Other Compliance Records';
type ComplianceStatus = 'Valid' | 'Expiring Soon' | 'Expired' | 'Renewal in Progress' | 'Renewed';
type ReminderPeriod = '30 Days Before Expiry' | '15 Days Before Expiry' | '7 Days Before Expiry' | 'On Expiry Date';

interface ComplianceRecord {
  id: string;
  name: string;
  type: ComplianceType;
  referenceNumber: string;
  issuingAuthority: string;
  issueDate: string;
  hasExpiry: boolean;
  expiryDate: string;
  responsiblePerson: string;
  reminderPeriod: ReminderPeriod;
  manualStatus?: 'Renewal in Progress' | 'Renewed';
  lastUpdated: string;
  fileName: string;
  description: string;
  renewalHistory: { date: string; note: string; by: string }[];
}

const COMPLIANCE_TYPES: ComplianceType[] = [
  'Certificates',
  'Licenses',
  'GST Documents',
  'Other Compliance Records',
];

const REMINDER_OPTIONS: ReminderPeriod[] = [
  '30 Days Before Expiry',
  '15 Days Before Expiry',
  '7 Days Before Expiry',
  'On Expiry Date',
];

const EMPLOYEES = ['Sujal Naik', 'Aarav Sharma', 'Priya Patel', 'Rohan Verma'];

function reminderDays(p: ReminderPeriod): number {
  if (p === '30 Days Before Expiry') return 30;
  if (p === '15 Days Before Expiry') return 15;
  if (p === '7 Days Before Expiry') return 7;
  return 0;
}

function computeComplianceStatus(r: ComplianceRecord): { status: ComplianceStatus; daysRemaining: number | null } {
  if (r.manualStatus === 'Renewal in Progress') return { status: 'Renewal in Progress', daysRemaining: null };
  if (!r.hasExpiry || !r.expiryDate) return { status: r.manualStatus ?? 'Valid', daysRemaining: null };
  const today = new Date('2026-12-12T00:00:00');
  const exp = new Date(`${r.expiryDate}T00:00:00`);
  const diff = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diff < 0) return { status: 'Expired', daysRemaining: diff };
  if (diff <= reminderDays(r.reminderPeriod)) return { status: 'Expiring Soon', daysRemaining: diff };
  return { status: r.manualStatus ?? 'Valid', daysRemaining: diff };
}

const STATUS_BADGE: Record<ComplianceStatus, string> = {
  Valid: 'bg-emerald-100 text-emerald-700',
  Renewed: 'bg-emerald-100 text-emerald-700',
  'Expiring Soon': 'bg-amber-100 text-amber-800',
  'Renewal in Progress': 'bg-sky-100 text-sky-700',
  Expired: 'bg-red-100 text-red-700',
};

const INITIAL_COMPLIANCE: ComplianceRecord[] = [
  {
    id: 'cmp-1',
    name: 'GST Registration Certificate',
    type: 'GST Documents',
    referenceNumber: '27AABCP1234M1Z5',
    issuingAuthority: 'Goods & Services Tax Network',
    issueDate: '2020-07-01',
    hasExpiry: false,
    expiryDate: '',
    responsiblePerson: 'Sujal Naik',
    reminderPeriod: '30 Days Before Expiry',
    lastUpdated: '2026-11-15',
    fileName: 'GST_Certificate_Pixtron.pdf',
    description: 'Official Maharashtra GSTIN registration certificate.',
    renewalHistory: [{ date: '2020-07-01', note: 'Initial registration uploaded', by: 'Sujal Naik' }],
  },
  {
    id: 'cmp-2',
    name: 'ISO 9001:2015 Quality Certificate',
    type: 'Certificates',
    referenceNumber: 'ISO-9001-PX-882',
    issuingAuthority: 'TUV Rheinland',
    issueDate: '2024-01-05',
    hasExpiry: true,
    expiryDate: '2026-12-28',
    responsiblePerson: 'Priya Patel',
    reminderPeriod: '30 Days Before Expiry',
    lastUpdated: '2026-12-01',
    fileName: 'ISO_9001_Certificate.pdf',
    description: 'Quality Management System certification for Pune plant.',
    renewalHistory: [{ date: '2024-01-05', note: 'Issued for 3 years', by: 'Priya Patel' }],
  },
  {
    id: 'cmp-3',
    name: 'Factory Operating License',
    type: 'Licenses',
    referenceNumber: 'FAC-MH-4410',
    issuingAuthority: 'DISH Maharashtra',
    issueDate: '2025-11-01',
    hasExpiry: true,
    expiryDate: '2026-11-30',
    responsiblePerson: 'Rohan Verma',
    reminderPeriod: '15 Days Before Expiry',
    lastUpdated: '2026-12-05',
    fileName: 'Factory_License_2025.pdf',
    description: 'Annual factory safety and operations license.',
    renewalHistory: [{ date: '2025-11-01', note: 'Renewed for 2025–2026', by: 'Rohan Verma' }],
  },
];

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#003985] focus:ring-2 focus:ring-[#003985]/15';
const labelCls = 'mb-1 block text-[11px] font-semibold text-[#003985]';

export default function Compliance() {
  const [records, setRecords] = useState<ComplianceRecord[]>(INITIAL_COMPLIANCE);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | ComplianceType>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | ComplianceStatus>('All');
  const [personFilter, setPersonFilter] = useState('All');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [detailRec, setDetailRec] = useState<ComplianceRecord | null>(null);

  const enriched = useMemo(
    () => records.map((r) => ({ record: r, ...computeComplianceStatus(r) })),
    [records]
  );

  const kpi = useMemo(() => {
    const total = enriched.length;
    const valid = enriched.filter((x) => x.status === 'Valid' || x.status === 'Renewed').length;
    const expiring = enriched.filter((x) => x.status === 'Expiring Soon').length;
    const expired = enriched.filter((x) => x.status === 'Expired').length;
    return { total, valid, expiring, expired };
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched
      .filter((x) => {
        if (typeFilter !== 'All' && x.record.type !== typeFilter) return false;
        if (statusFilter !== 'All' && x.status !== statusFilter) return false;
        if (personFilter !== 'All' && x.record.responsiblePerson !== personFilter) return false;
        if (
          q &&
          !x.record.name.toLowerCase().includes(q) &&
          !x.record.referenceNumber.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) =>
        sortDir === 'asc'
          ? a.record.name.localeCompare(b.record.name)
          : b.record.name.localeCompare(a.record.name)
      );
  }, [enriched, search, typeFilter, statusFilter, personFilter, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * perPage, safePage * perPage);
  const pageIds = pageRows.map((r) => r.record.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleAll = () => {
    setSelectedIds(
      allOnPage ? selectedIds.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...selectedIds, ...pageIds]))
    );
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    setRecords((prev) => prev.filter((r) => !selectedIds.includes(r.id)));
    notify(`${selectedIds.length} compliance record(s) deleted.`);
    setSelectedIds([]);
  };

  const resetFilters = () => {
    setSearch('');
    setTypeFilter('All');
    setStatusFilter('All');
    setPersonFilter('All');
    setPage(1);
  };

  if (detailRec) {
    const current = records.find((r) => r.id === detailRec.id) ?? detailRec;
    const calc = computeComplianceStatus(current);
    return (
      <div className="space-y-4">
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg bg-[#003985] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
            <CheckCircle2 size={15} className="text-[#ED691D]" />
            <span>{toast}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDetailRec(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-slate-50"
            >
              <ArrowLeft size={14} /> Back
            </button>
            <div>
              <h1 className="text-lg font-bold text-[#003985]">{current.name}</h1>
              <p className="text-xs text-slate-500">
                {current.type} · {current.referenceNumber} · {current.issuingAuthority}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRecords((prev) =>
                  prev.map((r) =>
                    r.id === current.id
                      ? {
                          ...r,
                          manualStatus: 'Renewal in Progress',
                          lastUpdated: new Date().toISOString().slice(0, 10),
                          renewalHistory: [
                            { date: new Date().toISOString().slice(0, 10), note: 'Renewal process started', by: 'Sujal Naik' },
                            ...r.renewalHistory,
                          ],
                        }
                      : r
                  )
                );
                notify('Renewal marked as In Progress.');
              }}
              className="rounded-lg border border-[#003985] bg-white px-3 py-2 text-xs font-semibold text-[#003985] hover:bg-[#003985]/5"
            >
              Start Renewal
            </button>
            <button
              type="button"
              onClick={() => notify(`Downloading ${current.fileName}...`)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#d85a12]"
            >
              <Download size={14} /> Download Document
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-xs">
            <h3 className="mb-3 font-bold text-[#003985]">Compliance Information</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div><span className="text-slate-500">Reference #:</span> <strong>{current.referenceNumber}</strong></div>
              <div><span className="text-slate-500">Authority:</span> <strong>{current.issuingAuthority}</strong></div>
              <div><span className="text-slate-500">Issue Date:</span> <strong>{current.issueDate}</strong></div>
              <div><span className="text-slate-500">Expiry Date:</span> <strong>{current.hasExpiry ? current.expiryDate : 'No Expiry'}</strong></div>
              <div><span className="text-slate-500">Responsible:</span> <strong>{current.responsiblePerson}</strong></div>
              <div>
                <span className="text-slate-500">Status:</span>{' '}
                <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[calc.status]}`}>
                  {calc.status}
                </span>
              </div>
              <div className="col-span-2"><span className="text-slate-500">Reminder:</span> <strong>{current.reminderPeriod}</strong></div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-xs">
            <h3 className="mb-3 font-bold text-[#003985]">Renewal &amp; Activity History</h3>
            <div className="space-y-2">
              {current.renewalHistory.map((h, i) => (
                <div key={i} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0">
                  <span>{h.note}</span>
                  <span className="text-slate-500">{h.date} · {h.by}</span>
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
            <FileCheck2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Compliance</h1>
            <p className="text-xs text-slate-500">
              Manage certificates, licenses, GST documents, and expiry reminders
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#d85a12]"
        >
          <Plus size={14} /> Add Compliance
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold text-slate-500">Total Compliance Records</p>
            <p className="mt-1 text-2xl font-bold text-[#003985]">{kpi.total}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#E6F1FB] text-[#003985]">
            <FileCheck2 size={20} />
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold text-slate-500">Valid Documents</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">{kpi.valid}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
            <CheckCircle2 size={20} />
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold text-slate-500">Expiring Soon</p>
            <p className="mt-1 text-2xl font-bold text-amber-700">{kpi.expiring}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
            <Clock size={20} />
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold text-slate-500">Expired Documents</p>
            <p className="mt-1 text-2xl font-bold text-red-700">{kpi.expired}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-100 text-red-700">
            <ShieldAlert size={20} />
          </div>
        </div>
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
              placeholder="Search by compliance name or reference..."
              className="w-full rounded-md border border-[#D4D4D4] bg-white py-2 pl-8 pr-3 text-xs text-slate-800 outline-none focus:border-[#003985]"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-[#003985] hover:bg-[#F3F3F3]"
            >
              <RefreshCw size={14} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              title="Columns"
              aria-label="Columns"
              className="inline-flex items-center justify-center rounded-md border border-[#D4D4D4] bg-white p-2 text-[#003985] hover:bg-[#F3F3F3]"
            >
              <Columns3 size={14} />
            </button>

            <button
              type="button"
              onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-[#003985] hover:bg-[#F3F3F3]"
            >
              <ArrowUpDown size={14} />
              <span>Sort</span>
              <ChevronDown size={13} />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="More actions"
                className="inline-flex items-center justify-center rounded-md border border-[#D4D4D4] bg-white p-2 text-[#003985] hover:bg-[#F3F3F3]"
              >
                <MoreVertical size={15} />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-10 z-40 w-44 rounded-xl border border-[#DDDBDA] bg-white py-1 text-xs shadow-xl">
                  <button
                    type="button"
                    disabled={selectedIds.length === 0}
                    onClick={() => {
                      setMenuOpen(false);
                      handleBulkDelete();
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:text-slate-400"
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
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as 'All' | ComplianceType);
                setPage(1);
              }}
              className="rounded-md border border-[#D4D4D4] bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="All">All Types</option>
              {COMPLIANCE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'All' | ComplianceStatus);
                setPage(1);
              }}
              className="rounded-md border border-[#D4D4D4] bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="All">All Statuses</option>
              {(['Valid', 'Expiring Soon', 'Expired', 'Renewal in Progress', 'Renewed'] as ComplianceStatus[]).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              value={personFilter}
              onChange={(e) => {
                setPersonFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-[#D4D4D4] bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="All">All Responsible</option>
              {EMPLOYEES.map((emp) => <option key={emp} value={emp}>{emp}</option>)}
            </select>
            <button type="button" onClick={resetFilters} className="text-xs font-semibold text-[#ED691D] hover:underline">
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Compliance Table */}
      <div className="overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <EmptyBoxIllustration size={84} />
            <p className="mt-2 text-sm font-semibold text-[#003985]">No compliance records found</p>
            <p className="mt-1 text-xs text-slate-500">Try adjusting your search or filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="w-10 px-3 py-2.5 text-left">
                    <input type="checkbox" checked={allOnPage} onChange={toggleAll} aria-label="Select all" />
                  </th>
                  <th className="px-3 py-2.5 text-left">Compliance Name</th>
                  <th className="px-3 py-2.5 text-left">Compliance Type</th>
                  <th className="px-3 py-2.5 text-left">Reference Number</th>
                  <th className="px-3 py-2.5 text-left">Issuing Authority</th>
                  <th className="px-3 py-2.5 text-left">Issue Date</th>
                  <th className="px-3 py-2.5 text-left">Expiry Date</th>
                  <th className="px-3 py-2.5 text-left">Responsible Person</th>
                  <th className="px-3 py-2.5 text-left">Status</th>
                  <th className="px-3 py-2.5 text-left">Last Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {pageRows.map(({ record: r, status, daysRemaining }) => {
                  const isSel = selectedIds.includes(r.id);
                  return (
                    <tr key={r.id} className={isSel ? 'bg-[#003985]/5' : 'hover:bg-[#F8FAFC]'}>
                      <td className="px-3 py-2.5">
                        <input type="checkbox" checked={isSel} onChange={() => toggleOne(r.id)} aria-label={`Select ${r.name}`} />
                      </td>
                      <td className="px-3 py-2.5">
                        <button type="button" onClick={() => setDetailRec(r)} className="font-semibold text-[#003985] hover:underline text-left">
                          {r.name}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{r.type}</td>
                      <td className="px-3 py-2.5 text-slate-600">{r.referenceNumber}</td>
                      <td className="px-3 py-2.5 text-slate-600">{r.issuingAuthority}</td>
                      <td className="px-3 py-2.5 text-slate-600">{r.issueDate}</td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {r.hasExpiry ? (
                          <div>
                            <div>{r.expiryDate}</div>
                            {daysRemaining !== null && (
                              <div className="text-[10px] text-slate-400">
                                {daysRemaining >= 0 ? `${daysRemaining}d left` : `${Math.abs(daysRemaining)}d overdue`}
                              </div>
                            )}
                          </div>
                        ) : (
                          'No Expiry'
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{r.responsiblePerson}</td>
                      <td className="px-3 py-2.5">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[status]}`}>
                          {status === 'Expiring Soon' && <AlertTriangle size={10} />}
                          {status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{r.lastUpdated}</td>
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
            Showing {filtered.length === 0 ? 0 : (safePage - 1) * perPage + 1}–{Math.min(safePage * perPage, filtered.length)} of {filtered.length} records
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

      {/* Centered Add Compliance Modal */}
      {addOpen && (
        <AddComplianceModal
          onClose={() => setAddOpen(false)}
          onAdd={(rec) => {
            setRecords((prev) => [rec, ...prev]);
            notify(`Compliance record "${rec.name}" added.`);
            setAddOpen(false);
          }}
        />
      )}
    </div>
  );
}

function AddComplianceModal({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: (rec: ComplianceRecord) => void;
}) {
  const [name, setName] = useState('');
  const [type, setType] = useState<ComplianceType>('Certificates');
  const [refNo, setRefNo] = useState('');
  const [authority, setAuthority] = useState('');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [hasExpiry, setHasExpiry] = useState(true);
  const [expiryDate, setExpiryDate] = useState('');
  const [responsible, setResponsible] = useState(EMPLOYEES[0]);
  const [reminder, setReminder] = useState<ReminderPeriod>('30 Days Before Expiry');
  const [fileName, setFileName] = useState('');
  const [description, setDescription] = useState('');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (!name.trim() || !fileName.trim() || (hasExpiry && !expiryDate)) return;
          const today = new Date().toISOString().slice(0, 10);
          onAdd({
            id: `cmp-${Date.now()}`,
            name: name.trim(),
            type,
            referenceNumber: refNo.trim(),
            issuingAuthority: authority.trim(),
            issueDate,
            hasExpiry,
            expiryDate: hasExpiry ? expiryDate : '',
            responsiblePerson: responsible,
            reminderPeriod: reminder,
            lastUpdated: today,
            fileName,
            description: description.trim(),
            renewalHistory: [{ date: today, note: 'Compliance record created', by: 'Sujal Naik' }],
          });
        }}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-[#003985]">Add Compliance Record</h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X size={16} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Compliance Name *</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Compliance Type *</label>
            <select value={type} onChange={(e) => setType(e.target.value as ComplianceType)} className={inputCls}>
              {COMPLIANCE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Reference Number</label>
            <input value={refNo} onChange={(e) => setRefNo(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Issuing Authority</label>
            <input value={authority} onChange={(e) => setAuthority(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Issue Date</label>
            <input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Has Expiry</label>
            <select value={hasExpiry ? 'Yes' : 'No'} onChange={(e) => setHasExpiry(e.target.value === 'Yes')} className={inputCls}>
              <option value="Yes">Yes</option>
              <option value="No">No</option>
            </select>
          </div>
          {hasExpiry && (
            <div>
              <label className={labelCls}>Expiry Date *</label>
              <input type="date" required={hasExpiry} value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className={inputCls} />
            </div>
          )}
          <div>
            <label className={labelCls}>Responsible Person</label>
            <select value={responsible} onChange={(e) => setResponsible(e.target.value)} className={inputCls}>
              {EMPLOYEES.map((emp) => <option key={emp} value={emp}>{emp}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Renewal Reminder</label>
            <select value={reminder} onChange={(e) => setReminder(e.target.value as ReminderPeriod)} className={inputCls}>
              {REMINDER_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Document File *</label>
            <input type="file" required onChange={(e) => setFileName(e.target.files?.[0]?.name ?? '')} className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Description</label>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700">
            Cancel
          </button>
          <button type="submit" className="rounded-lg bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white">
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
