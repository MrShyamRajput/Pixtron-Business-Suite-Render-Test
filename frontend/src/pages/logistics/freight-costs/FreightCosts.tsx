import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  IndianRupee,
  MoreVertical,
  Plus,
  Receipt,
  Send,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import {
  ColumnsMenu,
  RefreshButton,
  SortMenu,
  TOOLBAR_SHELL,
  ToolbarSearch,
  useColumns,
  useRefreshSpin,
} from '../../../components/CrmToolbar';

/* ------------------------------------------------------------------ */
/* Shared look & feel (same as Employees / Planning Overview)          */
/* ------------------------------------------------------------------ */
const TONES = {
  blue: ['#E6F1FB', '#0C447C'],
  green: ['#E1F5EE', '#085041'],
  gray: ['#F3F4F6', '#374151'],
  orange: ['#FDEBDD', '#9A3F10'],
  red: ['#FDE8E8', '#9B1C1C'],
  purple: ['#EEEDFE', '#3C3489'],
} as const;

interface KpiItem {
  label: string;
  value: number | string;
  Icon: LucideIcon;
  tone: keyof typeof TONES;
  onClick?: () => void;
  active?: boolean;
}

const GRID: Record<number, string> = {
  4: 'sm:grid-cols-2 lg:grid-cols-4',
  5: 'sm:grid-cols-3 lg:grid-cols-5',
};

function KpiCards({ items }: { items: KpiItem[] }) {
  return (
    <div className={`grid grid-cols-1 gap-4 ${GRID[items.length] ?? GRID[4]}`}>
      {items.map(({ label, value, Icon, tone, onClick, active }) => {
        const [bg, fg] = TONES[tone];
        const Card = onClick ? 'button' : 'div';
        return (
          <Card
            key={label}
            type={onClick ? 'button' : undefined}
            onClick={onClick}
            style={{ background: bg, color: fg, borderColor: active ? fg : 'transparent' }}
            className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-[14px] border-2 p-5 text-left shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-3 -right-2 opacity-15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-30 motion-reduce:transition-none">
              <Icon className="h-20 w-20" />
            </span>
            <div className={`font-bold leading-tight tabular-nums ${typeof value === 'number' ? 'text-3xl' : 'text-xl'}`}>{value}</div>
            <div className="mt-2 text-xs font-semibold">{label}</div>
          </Card>
        );
      })}
    </div>
  );
}

// Tables stay neutral: only a small dot carries the colour.
const DOT = {
  green: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-red-500',
  gray: 'bg-slate-400',
  blue: 'bg-[#003985]',
} as const;

function StatusPill({ label, tone }: { label: string; tone: keyof typeof DOT }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D4D4] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#333333]">
      <span className={`h-1.5 w-1.5 rounded-full ${DOT[tone]}`} />
      {label}
    </span>
  );
}

function ModalShell({ title, onClose, width = 'max-w-md', children }: { title: string; onClose: () => void; width?: string; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className={`max-h-[90vh] w-full ${width} overflow-y-auto rounded-2xl bg-white shadow-2xl`}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-5 py-3.5">
          <h4 className="text-sm font-bold text-[#003985]">{title}</h4>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1 text-slate-400 transition-all duration-200 hover:bg-slate-100 hover:text-[#003985] active:scale-95">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function MenuItem({ Icon, label, onClick, danger }: { Icon: LucideIcon; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 px-3 py-1.5 text-xs font-medium ${danger ? 'text-red-600 hover:bg-red-50' : 'text-[#003985] hover:bg-[#F4F6F9]'}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}

function Detail({ label, value, wide }: { label: string; value: ReactNode; wide?: boolean }) {
  return (
    <div className={`rounded-xl bg-[#F6F8FC] px-3 py-2.5 ${wide ? 'col-span-2' : ''}`}>
      <div className="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280]">{label}</div>
      <div className="mt-0.5 break-words font-bold text-[#003985]">{value}</div>
    </div>
  );
}

const BTN_PRIMARY =
  'inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100';
const BTN_GHOST =
  'rounded-md border border-[#D4D4D4] bg-white px-4 py-2 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#F3F3F3] hover:shadow-md active:translate-y-0 active:scale-95';
const INPUT =
  'h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-[#003985] outline-none focus:border-[#003985]';
const LABEL = 'mb-1 block font-semibold text-[#003985]';
const TH = 'border-l border-[#D4D4D4] px-3 py-2.5';

/* ------------------------------------------------------------------ */

type SubmissionStatus = 'Draft' | 'Submitted to Finance';

interface FreightCostRecord {
  id: string;
  shipmentReference: string;
  shipmentType: string;
  carrierName: string;
  trackingNumber: string;
  costType: string;
  amount: number;
  currency: 'INR' | 'USD' | 'EUR';
  submissionStatus: SubmissionStatus;
  createdDate: string;
}

const COST_TYPES = ['Transportation', 'Freight Charge', 'Shipping Expense', 'Handling Fee'];
const CURRENCIES: Array<'INR' | 'USD' | 'EUR'> = ['INR', 'USD', 'EUR'];

const ALL_COLUMNS = [
  'Freight Cost Reference',
  'Shipment Reference',
  'Carrier Name',
  'Cost Type',
  'Amount',
  'Currency',
  'Submission Status',
  'Created Date',
] as const;

const SHIPMENTS_REF = [
  { ref: 'SHP-001', type: 'Outbound', carrier: 'Blue Dart', tracking: 'BD-88901244' },
  { ref: 'SHP-002', type: 'Inbound', carrier: 'Delhivery', tracking: 'DLV-44102938' },
  { ref: 'SHP-003', type: 'Inter-Warehouse', carrier: 'TCI Freight', tracking: 'TCI-7721903' },
  { ref: 'SHP-004', type: 'Service Parts', carrier: 'DHL Express', tracking: 'DHL-99281746' },
];

const INITIAL_COSTS: FreightCostRecord[] = [
  {
    id: 'FC-26-27-001',
    shipmentReference: 'SHP-001',
    shipmentType: 'Outbound',
    carrierName: 'Blue Dart',
    trackingNumber: 'BD-88901244',
    costType: 'Transportation',
    amount: 2500,
    currency: 'INR',
    submissionStatus: 'Draft',
    createdDate: '2026-12-15',
  },
  {
    id: 'FC-26-27-002',
    shipmentReference: 'SHP-002',
    shipmentType: 'Inbound',
    carrierName: 'Delhivery',
    trackingNumber: 'DLV-44102938',
    costType: 'Freight Charge',
    amount: 1800,
    currency: 'INR',
    submissionStatus: 'Submitted to Finance',
    createdDate: '2026-12-15',
  },
  {
    id: 'FC-26-27-003',
    shipmentReference: 'SHP-003',
    shipmentType: 'Inter-Warehouse',
    carrierName: 'TCI Freight',
    trackingNumber: 'TCI-7721903',
    costType: 'Shipping Expense',
    amount: 3200,
    currency: 'INR',
    submissionStatus: 'Draft',
    createdDate: '2026-12-14',
  },
];

const SORT_LABELS = {
  date_desc: 'Created Date (Newest)',
  amt_desc: 'Amount (High-Low)',
  amt_asc: 'Amount (Low-High)',
} as const;

export function FreightCosts() {
  const [costs, setCosts] = useState<FreightCostRecord[]>(INITIAL_COSTS);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [currencyFilter, setCurrencyFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | SubmissionStatus>('All');
  const [sortBy, setSortBy] = useState<'date_desc' | 'amt_desc' | 'amt_asc'>('date_desc');
  const { visible: visibleCols, toggle: toggleCol, show: showCol } = useColumns(ALL_COLUMNS);
  const { spinning, run: runRefresh } = useRefreshSpin();
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);

  // Add Modal
  const [addOpen, setAddOpen] = useState(false);
  const [shipRef, setShipRef] = useState(SHIPMENTS_REF[0].ref);
  const [costType, setCostType] = useState(COST_TYPES[0]);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<'INR' | 'USD' | 'EUR'>('INR');
  const [formError, setFormError] = useState('');

  // View Details Modal
  const [viewCost, setViewCost] = useState<FreightCostRecord | null>(null);

  // Submit to Finance Modal
  const [submitTarget, setSubmitTarget] = useState<FreightCostRecord | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = costs.filter((c) => {
      if (typeFilter !== 'All' && c.costType !== typeFilter) return false;
      if (currencyFilter !== 'All' && c.currency !== currencyFilter) return false;
      if (statusFilter !== 'All' && c.submissionStatus !== statusFilter) return false;
      if (q && !c.id.toLowerCase().includes(q) && !c.shipmentReference.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'date_desc') return b.createdDate.localeCompare(a.createdDate);
      if (sortBy === 'amt_desc') return b.amount - a.amount;
      return a.amount - b.amount;
    });
  }, [costs, search, typeFilter, currencyFilter, statusFilter, sortBy]);

  const kpi = useMemo(
    () => ({
      total: costs.length,
      inrAmount: costs.filter((c) => c.currency === 'INR').reduce((s, c) => s + c.amount, 0),
      submitted: costs.filter((c) => c.submissionStatus === 'Submitted to Finance').length,
      draft: costs.filter((c) => c.submissionStatus === 'Draft').length,
    }),
    [costs],
  );

  const toggleStatusFilter = (s: SubmissionStatus) =>
    setStatusFilter((prev) => (prev === s ? 'All' : s));

  const selectedShipInfo = SHIPMENTS_REF.find((s) => s.ref === shipRef) ?? SHIPMENTS_REF[0];

  const handleSave = () => {
    const num = Number(amount);
    if (!shipRef || !costType || !currency || Number.isNaN(num) || num <= 0) {
      setFormError('Shipment Reference, Cost Type, Currency, and a positive Amount are mandatory.');
      return;
    }
    const id = `FC-26-27-${String(costs.length + 1).padStart(3, '0')}`;
    setCosts((prev) => [
      {
        id,
        shipmentReference: selectedShipInfo.ref,
        shipmentType: selectedShipInfo.type,
        carrierName: selectedShipInfo.carrier,
        trackingNumber: selectedShipInfo.tracking,
        costType,
        amount: num,
        currency,
        submissionStatus: 'Draft',
        createdDate: '2026-12-16',
      },
      ...prev,
    ]);
    setAddOpen(false);
    setAmount('');
    setFormError('');
    notify(`Freight cost ${id} recorded.`);
  };

  const handleConfirmSubmit = () => {
    if (!submitTarget) return;
    setCosts((prev) =>
      prev.map((c) => (c.id === submitTarget.id ? { ...c, submissionStatus: 'Submitted to Finance' } : c))
    );
    notify(`Freight cost ${submitTarget.id} submitted to Finance.`);
    setSubmitTarget(null);
  };

  const openAdd = () => {
    setShipRef(SHIPMENTS_REF[0].ref);
    setCostType(COST_TYPES[0]);
    setAmount('');
    setCurrency('INR');
    setFormError('');
    setAddOpen(true);
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <IndianRupee className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Freight Costs</h1>
            <p className="text-xs text-[#5C5C5C]">
              Record and manage shipment transportation expenses and submit them to Finance.
            </p>
          </div>
        </div>
        <button type="button" onClick={openAdd} className={BTN_PRIMARY}>
          <Plus className="h-3.5 w-3.5" /> Add Freight Cost
        </button>
      </div>

      {/* KPI Cards */}
      <KpiCards
        items={[
          { label: 'Total Records', value: kpi.total, Icon: Receipt, tone: 'blue', onClick: () => setStatusFilter('All'), active: statusFilter === 'All' },
          { label: 'Recorded Freight (INR)', value: `₹${kpi.inrAmount.toLocaleString('en-IN')}`, Icon: IndianRupee, tone: 'gray' },
          { label: 'Submitted to Finance', value: kpi.submitted, Icon: Send, tone: 'green', onClick: () => toggleStatusFilter('Submitted to Finance'), active: statusFilter === 'Submitted to Finance' },
          { label: 'Draft / Pending', value: kpi.draft, Icon: Clock, tone: 'orange', onClick: () => toggleStatusFilter('Draft'), active: statusFilter === 'Draft' },
        ]}
      />

      <p className="px-1 text-xs text-[#5C5C5C]">
        {filtered.length} items &bull; Sorted by {SORT_LABELS[sortBy]} &bull; Filtered by {statusFilter}
      </p>

      {/* CRM Toolbar */}
      <div className={TOOLBAR_SHELL}>
        <ToolbarSearch
          value={search}
          onChange={setSearch}
          placeholder="Search by Freight Cost Ref or Shipment Ref..."
        />
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
          >
            <option value="All">All Cost Types</option>
            {COST_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select
            value={currencyFilter}
            onChange={(e) => setCurrencyFilter(e.target.value)}
            className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
          >
            <option value="All">All Currencies</option>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
          >
            <option value="All">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Submitted to Finance">Submitted to Finance</option>
          </select>
          <RefreshButton
            spinning={spinning}
            onClick={() => runRefresh(() => { setSearch(''); setTypeFilter('All'); setCurrencyFilter('All'); setStatusFilter('All'); })}
          />
          <ColumnsMenu columns={[...ALL_COLUMNS]} visible={visibleCols} onToggle={toggleCol} />
          <SortMenu
            options={[
              { id: 'date_desc', label: 'Created Date (Newest)', badge: 'DESC' },
              { id: 'amt_desc', label: 'Amount (High-Low)', badge: 'DESC' },
              { id: 'amt_asc', label: 'Amount (Low-High)', badge: 'ASC' },
            ]}
            value={sortBy}
            onChange={(id) => setSortBy(id as typeof sortBy)}
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center bg-white py-12 text-center">
            <EmptyBoxIllustration size={80} />
            <p className="mt-2 text-sm font-bold text-[#003985]">No freight costs found</p>
            <p className="mt-1 text-xs text-[#5C5C5C]">Try adjusting your search or filters.</p>
          </div>
        ) : (
          <table className="w-full min-w-[950px] text-left text-xs">
            <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
              <tr className="divide-x divide-[#D4D4D4]">
                <th className="w-16 px-3 py-2.5">Sr. No.</th>
                {showCol('Freight Cost Reference') && <th className={TH}>Freight Cost Ref</th>}
                {showCol('Shipment Reference') && <th className={TH}>Shipment Ref</th>}
                {showCol('Carrier Name') && <th className={TH}>Carrier Name</th>}
                {showCol('Cost Type') && <th className={TH}>Cost Type</th>}
                {showCol('Amount') && <th className={`${TH} text-right`}>Amount</th>}
                {showCol('Currency') && <th className={TH}>Currency</th>}
                {showCol('Submission Status') && <th className={TH}>Submission Status</th>}
                {showCol('Created Date') && <th className={TH}>Created Date</th>}
                <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4D4D4] bg-white">
              {filtered.map((c, idx) => (
                <tr key={c.id} onClick={() => setViewCost(c)} className="cursor-pointer transition hover:bg-[#F4F6F9]/80">
                  <td className="px-3 py-2.5 text-black">{idx + 1}</td>
                  {showCol('Freight Cost Reference') && <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">{c.id}</td>}
                  {showCol('Shipment Reference') && <td className="px-3 py-2.5 font-semibold text-black">{c.shipmentReference}</td>}
                  {showCol('Carrier Name') && <td className="px-3 py-2.5 text-black">{c.carrierName}</td>}
                  {showCol('Cost Type') && <td className="px-3 py-2.5 text-black">{c.costType}</td>}
                  {showCol('Amount') && <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-black">{c.amount.toLocaleString('en-IN')}</td>}
                  {showCol('Currency') && <td className="px-3 py-2.5 text-black">{c.currency}</td>}
                  {showCol('Submission Status') && (
                    <td className="px-3 py-2.5">
                      <StatusPill
                        label={c.submissionStatus}
                        tone={c.submissionStatus === 'Submitted to Finance' ? 'green' : 'gray'}
                      />
                    </td>
                  )}
                  {showCol('Created Date') && <td className="px-3 py-2.5 text-black">{c.createdDate}</td>}
                  <td className="relative px-2 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setRowMenuId(rowMenuId === c.id ? null : c.id)}
                      aria-label={`Actions for ${c.id}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C5C5C] transition-all duration-200 hover:bg-[#F3F3F3] hover:text-[#003985] active:scale-95"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                    {rowMenuId === c.id && (
                      <div className="absolute right-8 top-2 z-40 w-48 divide-y divide-[#F1F1F1] overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 text-left shadow-xl">
                        <MenuItem Icon={Eye} label="View Details" onClick={() => { setRowMenuId(null); setViewCost(c); }} />
                        {c.submissionStatus === 'Draft' && (
                          <MenuItem Icon={Send} label="Submit to Finance" onClick={() => { setRowMenuId(null); setSubmitTarget(c); }} />
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add Freight Cost Modal */}
      {addOpen && (
        <ModalShell title="Add Freight Cost" onClose={() => setAddOpen(false)}>
          <div className="space-y-3 p-5 text-xs">
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{formError}</div>
            )}
            <label className="block">
              <span className={LABEL}>Shipment Reference *</span>
              <select value={shipRef} onChange={(e) => setShipRef(e.target.value)} className={INPUT}>
                {SHIPMENTS_REF.map((s) => <option key={s.ref} value={s.ref}>{s.ref} ({s.type})</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <Detail label="Carrier" value={selectedShipInfo.carrier} />
              <Detail label="Tracking" value={selectedShipInfo.tracking} />
            </div>
            <label className="block">
              <span className={LABEL}>Cost Type *</span>
              <select value={costType} onChange={(e) => setCostType(e.target.value)} className={INPUT}>
                {COST_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className={LABEL}>Amount *</span>
                <input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 2500" className={INPUT} />
              </label>
              <label className="block">
                <span className={LABEL}>Currency *</span>
                <select value={currency} onChange={(e) => setCurrency(e.target.value as 'INR' | 'USD' | 'EUR')} className={INPUT}>
                  {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-5 py-3">
            <button type="button" onClick={() => setAddOpen(false)} className={BTN_GHOST}>Cancel</button>
            <button type="button" onClick={handleSave} className={BTN_PRIMARY}>Save Freight Cost</button>
          </div>
        </ModalShell>
      )}

      {/* View Details Modal */}
      {viewCost && (
        <ModalShell title={`Freight Cost Details — ${viewCost.id}`} onClose={() => setViewCost(null)}>
          <div className="grid grid-cols-2 gap-2.5 p-5 text-xs">
            <Detail label="Shipment" value={`${viewCost.shipmentReference} (${viewCost.shipmentType})`} />
            <Detail label="Carrier" value={viewCost.carrierName} />
            <Detail label="Cost Type" value={viewCost.costType} />
            <Detail label="Amount" value={`${viewCost.amount.toLocaleString('en-IN')} ${viewCost.currency}`} />
            <Detail label="Submission Status" value={viewCost.submissionStatus} />
            <Detail label="Created Date" value={viewCost.createdDate} />
          </div>
          <div className="flex justify-end gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-5 py-3">
            {viewCost.submissionStatus === 'Draft' && (
              <button type="button" onClick={() => { const c = viewCost; setViewCost(null); setSubmitTarget(c); }} className={BTN_GHOST}>Submit to Finance</button>
            )}
            <button type="button" onClick={() => setViewCost(null)} className={BTN_PRIMARY}>Close</button>
          </div>
        </ModalShell>
      )}

      {/* Submit to Finance Confirmation Modal */}
      {submitTarget && (
        <ModalShell title="Submit to Finance" onClose={() => setSubmitTarget(null)} width="max-w-sm">
          <div className="space-y-3 p-5 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <Detail label="Shipment" value={submitTarget.shipmentReference} />
              <Detail label="Cost Type" value={submitTarget.costType} />
              <Detail label="Amount" value={`${submitTarget.amount.toLocaleString('en-IN')} ${submitTarget.currency}`} wide />
            </div>
            <p className="text-[#444444]">Confirm submitting this freight cost record to the Finance module?</p>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-5 py-3">
            <button type="button" onClick={() => setSubmitTarget(null)} className={BTN_GHOST}>Cancel</button>
            <button type="button" onClick={handleConfirmSubmit} className={BTN_PRIMARY}>Confirm Submit</button>
          </div>
        </ModalShell>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-[70] flex items-center gap-2 rounded-lg bg-[#003985] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          <CheckCircle2 size={14} className="text-[#ED691D]" /> {toast}
        </div>
      )}
    </div>
  );
}

export default FreightCosts;