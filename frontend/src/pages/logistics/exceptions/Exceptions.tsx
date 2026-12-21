import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  MoreVertical,
  Package,
  Pencil,
  Plus,
  Route,
  X,
  Clock,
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

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="rounded border border-[#D4D4D4] bg-[#F8FAFC] px-1.5 py-0.5 text-[10px] font-semibold text-[#444444]">
      {children}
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

type ExceptionType = 'Delay' | 'Damage' | 'Loss' | 'Failed Delivery' | 'Customs Hold' | 'Other';
type ExceptionStatus = 'Open' | 'Resolved';

interface ExceptionRecord {
  id: string;
  shipmentReference: string;
  shipmentType: string;
  carrier: string;
  trackingNumber: string;
  exceptionType: ExceptionType;
  description: string;
  createdDate: string;
  status: ExceptionStatus;
  resolutionDetails?: string;
  resolvedDate?: string;
}

const EXCEPTION_TYPES: ExceptionType[] = ['Delay', 'Damage', 'Loss', 'Failed Delivery', 'Customs Hold', 'Other'];
const ALL_COLUMNS = [
  'Exception Reference',
  'Shipment Reference',
  'Exception Type',
  'Description',
  'Created Date',
  'Status',
] as const;

const SHIPMENTS_REF = [
  { ref: 'SHP-001', type: 'Outbound', carrier: 'Blue Dart', tracking: 'BD-88901244' },
  { ref: 'SHP-002', type: 'Inbound', carrier: 'Delhivery', tracking: 'DLV-44102938' },
  { ref: 'SHP-003', type: 'Inter-Warehouse', carrier: 'TCI Freight', tracking: 'TCI-7721903' },
  { ref: 'SHP-004', type: 'Service Parts', carrier: 'DHL Express', tracking: 'DHL-99281746' },
  { ref: 'SHP-005', type: 'Outbound', carrier: 'Blue Dart', tracking: 'BD-88901100' },
];

const ACTIVE_CARRIERS = ['Blue Dart', 'Delhivery', 'DHL Express', 'DTDC'];

const INITIAL_EXCEPTIONS: ExceptionRecord[] = [
  {
    id: 'EXC-26-27-001',
    shipmentReference: 'SHP-001',
    shipmentType: 'Outbound',
    carrier: 'Blue Dart',
    trackingNumber: 'BD-88901244',
    exceptionType: 'Delay',
    description: 'Linehaul vehicle delayed due to highway congestion near Lonavala.',
    createdDate: '2026-12-15',
    status: 'Open',
  },
  {
    id: 'EXC-26-27-002',
    shipmentReference: 'SHP-002',
    shipmentType: 'Inbound',
    carrier: 'Delhivery',
    trackingNumber: 'DLV-44102938',
    exceptionType: 'Damage',
    description: 'Outer carton dented during hub transshipment; QC inspection requested.',
    createdDate: '2026-12-15',
    status: 'Open',
  },
  {
    id: 'EXC-26-27-003',
    shipmentReference: 'SHP-003',
    shipmentType: 'Inter-Warehouse',
    carrier: 'TCI Freight',
    trackingNumber: 'TCI-7721903',
    exceptionType: 'Failed Delivery',
    description: 'Receiving dock closed at 18:00; redelivered next morning.',
    createdDate: '2026-12-13',
    status: 'Resolved',
    resolutionDetails: 'Redelivered and signed by Mumbai Service Storage.',
    resolvedDate: '2026-12-14',
  },
  {
    id: 'EXC-26-27-004',
    shipmentReference: 'SHP-004',
    shipmentType: 'Service Parts',
    carrier: 'DHL Express',
    trackingNumber: 'DHL-99281746',
    exceptionType: 'Loss',
    description: '1 spare sensor box missing from manifest at Bengaluru hub.',
    createdDate: '2026-12-14',
    status: 'Open',
  },
  {
    id: 'EXC-26-27-005',
    shipmentReference: 'SHP-005',
    shipmentType: 'Outbound',
    carrier: 'Blue Dart',
    trackingNumber: 'BD-88901100',
    exceptionType: 'Customs Hold',
    description: 'E-Way Bill / interstate checkpost verification pending.',
    createdDate: '2026-12-15',
    status: 'Open',
  },
];

const SORT_LABELS = {
  date_desc: 'Created Date (Newest)',
  date_asc: 'Created Date (Oldest)',
  ref_asc: 'Exception Ref',
} as const;

export function Exceptions() {
  const [exceptions, setExceptions] = useState<ExceptionRecord[]>(INITIAL_EXCEPTIONS);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | ExceptionType>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | ExceptionStatus>('All');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'ref_asc'>('date_desc');
  const { visible: visibleCols, toggle: toggleCol, show: showCol } = useColumns(ALL_COLUMNS);
  const { spinning, run: runRefresh } = useRefreshSpin();
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [shipRef, setShipRef] = useState(SHIPMENTS_REF[0].ref);
  const [excType, setExcType] = useState<ExceptionType>('Delay');
  const [desc, setDesc] = useState('');
  const [formError, setFormError] = useState('');

  // View Details Modal
  const [viewExc, setViewExc] = useState<ExceptionRecord | null>(null);

  // Resolve Modal
  const [resolveTarget, setResolveTarget] = useState<ExceptionRecord | null>(null);
  const [resolutionText, setResolutionText] = useState('');

  // Reroute Modal
  const [rerouteTarget, setRerouteTarget] = useState<ExceptionRecord | null>(null);
  const [newCarrier, setNewCarrier] = useState(ACTIVE_CARRIERS[0]);
  const [newService, setNewService] = useState('Express Air');
  const [newTracking, setNewTracking] = useState('');
  const [newEta, setNewEta] = useState('2026-12-18T14:00');

  const [toast, setToast] = useState<string | null>(null);
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = exceptions.filter((e) => {
      if (typeFilter !== 'All' && e.exceptionType !== typeFilter) return false;
      if (statusFilter !== 'All' && e.status !== statusFilter) return false;
      if (
        q &&
        !e.id.toLowerCase().includes(q) &&
        !e.shipmentReference.toLowerCase().includes(q) &&
        !e.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'date_desc') return b.createdDate.localeCompare(a.createdDate);
      if (sortBy === 'date_asc') return a.createdDate.localeCompare(b.createdDate);
      return a.id.localeCompare(b.id);
    });
  }, [exceptions, search, typeFilter, statusFilter, sortBy]);

  const kpi = useMemo(
    () => ({
      total: exceptions.length,
      open: exceptions.filter((e) => e.status === 'Open').length,
      resolved: exceptions.filter((e) => e.status === 'Resolved').length,
      lossDamage: exceptions.filter(
        (e) => e.status === 'Open' && (e.exceptionType === 'Loss' || e.exceptionType === 'Damage'),
      ).length,
    }),
    [exceptions],
  );

  const toggleStatusFilter = (s: ExceptionStatus) =>
    setStatusFilter((prev) => (prev === s ? 'All' : s));

  const selectedShipInfo = SHIPMENTS_REF.find((s) => s.ref === shipRef) ?? SHIPMENTS_REF[0];

  const handleSave = () => {
    if (!shipRef || !desc.trim()) {
      setFormError('Shipment Reference, Exception Type, and Description are mandatory.');
      return;
    }
    if (editingId) {
      setExceptions((prev) =>
        prev.map((e) =>
          e.id !== editingId ? e : { ...e, exceptionType: excType, description: desc.trim() }
        )
      );
      notify(`Exception ${editingId} updated.`);
    } else {
      const id = `EXC-26-27-${String(exceptions.length + 1).padStart(3, '0')}`;
      setExceptions((prev) => [
        {
          id,
          shipmentReference: selectedShipInfo.ref,
          shipmentType: selectedShipInfo.type,
          carrier: selectedShipInfo.carrier,
          trackingNumber: selectedShipInfo.tracking,
          exceptionType: excType,
          description: desc.trim(),
          createdDate: '2026-12-16',
          status: 'Open',
        },
        ...prev,
      ]);
      notify(`Exception ${id} created for ${selectedShipInfo.ref}.`);
    }
    setFormOpen(false);
    setEditingId(null);
    setDesc('');
    setFormError('');
  };

  const handleResolve = () => {
    if (!resolveTarget) return;
    setExceptions((prev) =>
      prev.map((e) =>
        e.id !== resolveTarget.id
          ? e
          : {
            ...e,
            status: 'Resolved',
            resolutionDetails: resolutionText.trim() || 'Resolved by Logistics team',
            resolvedDate: '2026-12-16',
          }
      )
    );
    notify(`Exception ${resolveTarget.id} resolved.`);
    setResolveTarget(null);
    setResolutionText('');
  };

  const handleReroute = () => {
    if (!rerouteTarget || !newTracking.trim()) return;
    setExceptions((prev) =>
      prev.map((e) =>
        e.id !== rerouteTarget.id
          ? e
          : { ...e, carrier: newCarrier, trackingNumber: newTracking.trim() }
      )
    );
    notify(`Shipment ${rerouteTarget.shipmentReference} rerouted via ${newCarrier}.`);
    setRerouteTarget(null);
    setNewTracking('');
  };

  const openCreate = () => {
    setEditingId(null);
    setShipRef(SHIPMENTS_REF[0].ref);
    setExcType('Delay');
    setDesc('');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (e: ExceptionRecord) => {
    setEditingId(e.id);
    setShipRef(e.shipmentReference);
    setExcType(e.exceptionType);
    setDesc(e.description);
    setFormError('');
    setFormOpen(true);
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Exceptions</h1>
            <p className="text-xs text-[#5C5C5C]">
              Monitor and resolve shipment-related issues and transportation exceptions.
            </p>
          </div>
        </div>
        <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
          <Plus className="h-3.5 w-3.5" /> Create Exception
        </button>
      </div>

      {/* KPI Cards */}
      <KpiCards
        items={[
          { label: 'Total Exceptions', value: kpi.total, Icon: AlertTriangle, tone: 'blue', onClick: () => setStatusFilter('All'), active: statusFilter === 'All' },
          { label: 'Open Exceptions', value: kpi.open, Icon: Clock, tone: 'red', onClick: () => toggleStatusFilter('Open'), active: statusFilter === 'Open' },
          { label: 'Resolved', value: kpi.resolved, Icon: CheckCircle2, tone: 'green', onClick: () => toggleStatusFilter('Resolved'), active: statusFilter === 'Resolved' },
          { label: 'Open Loss / Damage', value: kpi.lossDamage, Icon: Package, tone: 'orange' },
        ]}
      />

      <p className="px-1 text-xs text-[#5C5C5C]">
        {filtered.length} items &bull; Sorted by {SORT_LABELS[sortBy]} &bull; Filtered by {statusFilter}
        {typeFilter !== 'All' ? ` / ${typeFilter}` : ''}
      </p>

      {/* CRM Toolbar */}
      <div className={TOOLBAR_SHELL}>
        <ToolbarSearch
          value={search}
          onChange={setSearch}
          placeholder="Search by Exception Ref, Shipment Ref, or Description..."
        />
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
            className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
          >
            <option value="All">All Exception Types</option>
            {EXCEPTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
          >
            <option value="All">All Statuses</option>
            <option value="Open">Open</option>
            <option value="Resolved">Resolved</option>
          </select>
          <RefreshButton
            spinning={spinning}
            onClick={() => runRefresh(() => { setSearch(''); setTypeFilter('All'); setStatusFilter('All'); })}
          />
          <ColumnsMenu columns={[...ALL_COLUMNS]} visible={visibleCols} onToggle={toggleCol} />
          <SortMenu
            options={[
              { id: 'date_desc', label: 'Created Date (Newest)', badge: 'DESC' },
              { id: 'date_asc', label: 'Created Date (Oldest)', badge: 'ASC' },
              { id: 'ref_asc', label: 'Exception Ref', badge: 'A-Z' },
            ]}
            value={sortBy}
            onChange={(id) => setSortBy(id as typeof sortBy)}
          />
        </div>
      </div>

      {/* Exception Listing Table */}
      <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center bg-white py-12 text-center">
            <EmptyBoxIllustration size={80} />
            <p className="mt-2 text-sm font-bold text-[#003985]">No exceptions found</p>
            <p className="mt-1 text-xs text-[#5C5C5C]">Try adjusting your search or filters.</p>
          </div>
        ) : (
          <table className="w-full min-w-[950px] text-left text-xs">
            <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
              <tr className="divide-x divide-[#D4D4D4]">
                <th className="w-16 px-3 py-2.5">Sr. No.</th>
                {showCol('Exception Reference') && <th className={TH}>Exception Ref</th>}
                {showCol('Shipment Reference') && <th className={TH}>Shipment Ref</th>}
                {showCol('Exception Type') && <th className={TH}>Exception Type</th>}
                {showCol('Description') && <th className={TH}>Description</th>}
                {showCol('Created Date') && <th className={TH}>Created Date</th>}
                {showCol('Status') && <th className={TH}>Status</th>}
                <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4D4D4] bg-white">
              {filtered.map((e, idx) => (
                <tr key={e.id} onClick={() => setViewExc(e)} className="cursor-pointer transition hover:bg-[#F4F6F9]/80">
                  <td className="px-3 py-2.5 text-black">{idx + 1}</td>
                  {showCol('Exception Reference') && <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">{e.id}</td>}
                  {showCol('Shipment Reference') && <td className="px-3 py-2.5 font-semibold text-black">{e.shipmentReference}</td>}
                  {showCol('Exception Type') && (
                    <td className="px-3 py-2.5"><Chip>{e.exceptionType}</Chip></td>
                  )}
                  {showCol('Description') && <td className="max-w-[340px] px-3 py-2.5 text-black">{e.description}</td>}
                  {showCol('Created Date') && <td className="px-3 py-2.5 text-black">{e.createdDate}</td>}
                  {showCol('Status') && (
                    <td className="px-3 py-2.5">
                      <StatusPill label={e.status} tone={e.status === 'Open' ? 'red' : 'green'} />
                    </td>
                  )}
                  <td className="relative px-2 py-2.5 text-center" onClick={(ev) => ev.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setRowMenuId(rowMenuId === e.id ? null : e.id)}
                      aria-label={`Actions for ${e.id}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C5C5C] transition-all duration-200 hover:bg-[#F3F3F3] hover:text-[#003985] active:scale-95"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                    {rowMenuId === e.id && (
                      <div className="absolute right-8 top-2 z-40 w-48 divide-y divide-[#F1F1F1] overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 text-left shadow-xl">
                        <MenuItem Icon={Eye} label="View Details" onClick={() => { setRowMenuId(null); setViewExc(e); }} />
                        {e.status === 'Open' && (
                          <>
                            <MenuItem Icon={Pencil} label="Edit" onClick={() => { setRowMenuId(null); openEdit(e); }} />
                            <MenuItem Icon={CheckCircle2} label="Resolve" onClick={() => { setRowMenuId(null); setResolveTarget(e); }} />
                            <MenuItem Icon={Route} label="Reroute Shipment" onClick={() => { setRowMenuId(null); setRerouteTarget(e); }} />
                          </>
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

      {/* Create / Edit Exception Modal */}
      {formOpen && (
        <ModalShell title={editingId ? `Edit Exception — ${editingId}` : 'Create Shipment Exception'} onClose={() => setFormOpen(false)}>
          <div className="space-y-3 p-5 text-xs">
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{formError}</div>
            )}
            <label className="block">
              <span className={LABEL}>Shipment Reference *</span>
              <select
                disabled={Boolean(editingId)}
                value={shipRef}
                onChange={(e) => setShipRef(e.target.value)}
                className={`${INPUT} disabled:bg-slate-100`}
              >
                {SHIPMENTS_REF.map((s) => <option key={s.ref} value={s.ref}>{s.ref} ({s.type})</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <Detail label="Carrier" value={selectedShipInfo.carrier} />
              <Detail label="Tracking" value={selectedShipInfo.tracking} />
            </div>
            <label className="block">
              <span className={LABEL}>Exception Type *</span>
              <select value={excType} onChange={(e) => setExcType(e.target.value as ExceptionType)} className={INPUT}>
                {EXCEPTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label className="block">
              <span className={LABEL}>Description *</span>
              <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} className="w-full rounded-lg border border-[#DDDBDA] bg-white p-3 text-[#003985] outline-none focus:border-[#003985]" />
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-5 py-3">
            <button type="button" onClick={() => setFormOpen(false)} className={BTN_GHOST}>Cancel</button>
            <button type="button" onClick={handleSave} className={BTN_PRIMARY}>{editingId ? 'Save Changes' : 'Create Exception'}</button>
          </div>
        </ModalShell>
      )}

      {/* View Details Modal */}
      {viewExc && (
        <ModalShell title={`Exception Details — ${viewExc.id}`} onClose={() => setViewExc(null)}>
          <div className="grid grid-cols-2 gap-2.5 p-5 text-xs">
            <Detail label="Shipment" value={`${viewExc.shipmentReference} (${viewExc.shipmentType})`} />
            <Detail label="Status" value={viewExc.status} />
            <Detail label="Carrier" value={viewExc.carrier} />
            <Detail label="Tracking" value={viewExc.trackingNumber} />
            <Detail label="Exception Type" value={viewExc.exceptionType} />
            <Detail label="Created Date" value={viewExc.createdDate} />
            <Detail label="Description" value={viewExc.description} wide />
            {viewExc.resolutionDetails && (
              <Detail label={`Resolution (${viewExc.resolvedDate ?? '—'})`} value={viewExc.resolutionDetails} wide />
            )}
          </div>
          <div className="flex justify-end border-t border-[#DDDBDA] bg-[#F8FAFC] px-5 py-3">
            <button type="button" onClick={() => setViewExc(null)} className={BTN_PRIMARY}>Close</button>
          </div>
        </ModalShell>
      )}

      {/* Resolve Modal */}
      {resolveTarget && (
        <ModalShell title={`Resolve Exception — ${resolveTarget.id}`} onClose={() => setResolveTarget(null)}>
          <div className="p-5 text-xs">
            <label className="block">
              <span className={LABEL}>Resolution Details</span>
              <textarea value={resolutionText} onChange={(e) => setResolutionText(e.target.value)} rows={3} className="w-full rounded-lg border border-[#DDDBDA] bg-white p-3 text-[#003985] outline-none focus:border-[#003985]" />
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-5 py-3">
            <button type="button" onClick={() => setResolveTarget(null)} className={BTN_GHOST}>Cancel</button>
            <button type="button" onClick={handleResolve} className={BTN_PRIMARY}>Confirm Resolution</button>
          </div>
        </ModalShell>
      )}

      {/* Reroute Modal */}
      {rerouteTarget && (
        <ModalShell title={`Reroute Shipment — ${rerouteTarget.shipmentReference}`} onClose={() => setRerouteTarget(null)}>
          <div className="space-y-3 p-5 text-xs">
            <label className="block">
              <span className={LABEL}>New Active Carrier *</span>
              <select value={newCarrier} onChange={(e) => setNewCarrier(e.target.value)} className={INPUT}>
                {ACTIVE_CARRIERS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="block">
              <span className={LABEL}>Carrier Service</span>
              <input value={newService} onChange={(e) => setNewService(e.target.value)} className={INPUT} />
            </label>
            <label className="block">
              <span className={LABEL}>New Tracking Number *</span>
              <input value={newTracking} onChange={(e) => setNewTracking(e.target.value)} className={INPUT} />
            </label>
            <label className="block">
              <span className={LABEL}>Estimated Delivery</span>
              <input type="datetime-local" value={newEta} onChange={(e) => setNewEta(e.target.value)} className={INPUT} />
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-5 py-3">
            <button type="button" onClick={() => setRerouteTarget(null)} className={BTN_GHOST}>Cancel</button>
            <button type="button" disabled={!newTracking.trim()} onClick={handleReroute} className={BTN_PRIMARY}>Confirm Reroute</button>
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

export default Exceptions;