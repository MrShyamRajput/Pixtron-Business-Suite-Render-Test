import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  MoreVertical,
  Package,
  Plus,
  RotateCcw,
  Route,
  Truck,
  WifiOff,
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
import { CARRIERS, ELIGIBLE_SOURCES, INITIAL_SHIPMENTS } from './shipmentBoardData';
import type {
  EligibleSourceRecord,
  ShipmentRecord,
  ShipmentStatus,
  ShipmentType,
  SourceFlow,
  SourceModule,
} from './shipmentBoardTypes';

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

const ALL_COLUMNS = [
  'Shipment Reference',
  'Source Type',
  'Source Reference',
  'Shipment Type',
  'Source Module',
  'Carrier / Service',
  'Tracking Number',
  'Destination',
  'ETA',
  'Status',
  'Late Indicator',
  'Open Exceptions',
  'Pending Handoff',
] as const;

// Status colours are reduced to a small dot (blue = planned, amber = moving, green = done, red = problem)
const STATUS_TONE: Record<ShipmentStatus, keyof typeof DOT> = {
  Draft: 'gray',
  Booked: 'blue',
  'Ready for Dispatch': 'blue',
  Dispatched: 'blue',
  'In Transit': 'amber',
  'Out for Delivery': 'amber',
  Delivered: 'green',
  Exception: 'red',
  Cancelled: 'gray',
};

const WORKSPACE_TABS = [
  'Overview',
  'Booking',
  'Packages',
  'Dispatch',
  'Tracking',
  'Exceptions',
  'Delivery / Receipt / Return',
  'Documents',
  'Freight Costs',
  'History & Traceability',
] as const;

const SORT_LABELS = {
  eta_asc: 'ETA (Earliest)',
  eta_desc: 'ETA (Latest)',
  ref_asc: 'Shipment Ref',
} as const;

function PanelTitle({ Icon, title }: { Icon: LucideIcon; title: string }) {
  return (
    <div className="mb-3 flex items-center gap-2.5 border-b border-[#EEF0F3] pb-3">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E6F1FB] text-[#0C447C]">
        <Icon className="h-4 w-4" />
      </span>
      <h3 className="text-sm font-bold text-[#003985]">{title}</h3>
    </div>
  );
}

export function ShipmentBoard() {
  const [shipments, setShipments] = useState<ShipmentRecord[]>(INITIAL_SHIPMENTS);
  const [sources, setSources] = useState<EligibleSourceRecord[]>(ELIGIBLE_SOURCES);
  const [loading, setLoading] = useState(false);
  const [isOffline] = useState(false);
  const [canCreate] = useState(true);

  // 5 supported API filters + search
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ShipmentStatus>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | ShipmentType>('All');
  const [moduleFilter, setModuleFilter] = useState<'All' | SourceModule>('All');
  const [carrierFilter, setCarrierFilter] = useState<string>('All');
  const [lateOnly, setLateOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'eta_asc' | 'eta_desc' | 'ref_asc'>('eta_asc');

  const { visible: visibleCols, toggle: toggleCol, show: showCol } = useColumns(ALL_COLUMNS);
  const { spinning, run: runRefresh } = useRefreshSpin();
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);

  // Workspace navigation
  const [workspaceShipmentId, setWorkspaceShipmentId] = useState<string | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<(typeof WORKSPACE_TABS)[number]>('Overview');

  // Create Shipment 3-step modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createStep, setCreateStep] = useState<1 | 2 | 3>(1);
  const [selectedFlow, setSelectedFlow] = useState<SourceFlow>('Sales Outbound');
  const [selectedSourceId, setSelectedSourceId] = useState<string>('');
  const [selectedCarrierId, setSelectedCarrierId] = useState<string>(CARRIERS[0].id);
  const [idempotencyKey, setIdempotencyKey] = useState<string>('');
  const [createError, setCreateError] = useState<string>('');

  const [toast, setToast] = useState<string | null>(null);
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('All');
    setTypeFilter('All');
    setModuleFilter('All');
    setCarrierFilter('All');
    setLateOnly(false);
  };

  const handleRefresh = () => {
    setLoading(true);
    runRefresh(() => {
      setTimeout(() => setLoading(false), 300);
    });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = shipments.filter((s) => {
      if (statusFilter !== 'All' && s.status !== statusFilter) return false;
      if (typeFilter !== 'All' && s.shipmentType !== typeFilter) return false;
      if (moduleFilter !== 'All' && s.sourceModule !== moduleFilter) return false;
      if (carrierFilter !== 'All' && s.carrierId !== carrierFilter) return false;
      if (lateOnly && !s.isLate) return false;
      if (
        q &&
        !s.shipmentReference.toLowerCase().includes(q) &&
        !s.trackingNumber.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'eta_asc') return a.eta.localeCompare(b.eta);
      if (sortBy === 'eta_desc') return b.eta.localeCompare(a.eta);
      return a.shipmentReference.localeCompare(b.shipmentReference);
    });
  }, [shipments, statusFilter, typeFilter, moduleFilter, carrierFilter, lateOnly, search, sortBy]);

  const kpi = useMemo(
    () => ({
      total: shipments.length,
      inTransit: shipments.filter((s) => s.status === 'In Transit' || s.status === 'Out for Delivery').length,
      delivered: shipments.filter((s) => s.status === 'Delivered').length,
      late: shipments.filter((s) => s.isLate).length,
      exceptions: shipments.reduce((n, s) => n + s.openExceptions, 0),
    }),
    [shipments],
  );

  const hasActiveFilters =
    statusFilter !== 'All' ||
    typeFilter !== 'All' ||
    moduleFilter !== 'All' ||
    carrierFilter !== 'All' ||
    lateOnly ||
    search.trim() !== '';

  const filterSummary = [
    statusFilter !== 'All' ? statusFilter : null,
    typeFilter !== 'All' ? typeFilter : null,
    moduleFilter !== 'All' ? moduleFilter : null,
    carrierFilter !== 'All' ? CARRIERS.find((c) => c.id === carrierFilter)?.name ?? carrierFilter : null,
    lateOnly ? 'Late only' : null,
  ].filter(Boolean).join(', ') || 'All';

  const openCreateModal = () => {
    setCreateStep(1);
    setSelectedFlow('Sales Outbound');
    setSelectedSourceId('');
    setSelectedCarrierId(CARRIERS[0].id);
    setIdempotencyKey(`IDEMP-${Date.now()}`);
    setCreateError('');
    setCreateOpen(true);
  };

  const flowSources = sources.filter((s) => s.sourceFlow === selectedFlow);
  const chosenSource = sources.find((s) => s.id === selectedSourceId) ?? null;

  const handleCreateShipment = () => {
    if (!chosenSource) return;
    if (chosenSource.hasActiveShipment) {
      setCreateError('409 Conflict: An active shipment already exists for this source record.');
      return;
    }
    const carrier = CARRIERS.find((c) => c.id === selectedCarrierId) ?? CARRIERS[0];
    const newRef = `SHP-26-27-${String(shipments.length + 1).padStart(3, '0')}`;
    const created: ShipmentRecord = {
      id: newRef,
      shipmentReference: newRef,
      sourceType: chosenSource.sourceFlow,
      sourceReference: chosenSource.sourceReference,
      shipmentType: chosenSource.shipmentType,
      sourceModule: chosenSource.sourceModule,
      carrierId: carrier.id,
      carrierService: `${carrier.name} · ${carrier.service}`,
      trackingNumber: `TRK-${Math.floor(10000000 + Math.random() * 90000000)}`,
      destination: chosenSource.destination,
      eta: '2026-12-19 16:00',
      status: 'Booked',
      isLate: false,
      openExceptions: 0,
      pendingHandoff: 'Booking Confirmed',
      origin: chosenSource.origin,
      itemsSummary: chosenSource.itemsSummary,
      createdAt: '2026-12-16 10:20',
    };
    setShipments((prev) => [created, ...prev]);
    setSources((prev) =>
      prev.map((s) => (s.id === chosenSource.id ? { ...s, hasActiveShipment: true } : s))
    );
    setCreateOpen(false);
    setWorkspaceShipmentId(created.id);
    setWorkspaceTab('Overview');
    notify(`Shipment ${created.shipmentReference} created from ${chosenSource.sourceReference}.`);
  };

  // Dedicated Shipment Workspace View
  const workspaceShipment = shipments.find((s) => s.id === workspaceShipmentId) ?? null;
  if (workspaceShipment) {
    const w = workspaceShipment;
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setWorkspaceShipmentId(null)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#F4F6F9] hover:shadow-md active:translate-y-0 active:scale-95"
            >
              <ArrowLeft size={14} /> Back to Shipment Board
            </button>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#003985]">Shipment Workspace — {w.shipmentReference}</h1>
              <p className="text-xs text-[#5C5C5C]">
                {w.sourceType} · {w.sourceReference} ({w.sourceModule})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {w.isLate && <StatusPill label="Late" tone="red" />}
            <StatusPill label={w.status} tone={STATUS_TONE[w.status]} />
          </div>
        </div>

        <KpiCards
          items={[
            { label: 'Status', value: w.status, Icon: Truck, tone: 'blue' },
            { label: 'ETA', value: w.eta, Icon: Clock, tone: w.isLate ? 'red' : 'gray' },
            { label: 'Open Exceptions', value: w.openExceptions, Icon: AlertTriangle, tone: w.openExceptions > 0 ? 'orange' : 'green' },
            { label: 'Pending Handoff', value: w.pendingHandoff || 'None', Icon: Route, tone: 'purple' },
          ]}
        />

        <div className="rounded-2xl border border-[#E6E8EC] bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-x-6 border-b border-[#EEF0F3] px-5 pt-3">
            {WORKSPACE_TABS.map((t) => {
              const active = workspaceTab === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setWorkspaceTab(t)}
                  className={`relative whitespace-nowrap pb-3 text-sm font-semibold transition-colors ${active ? 'text-[#003985]' : 'text-[#6B85B0] hover:text-[#003985]'}`}
                >
                  {t}
                  <span className={`absolute bottom-0 left-0 h-[3px] w-full bg-[#ED691D] transition-transform duration-300 ${active ? 'scale-x-100' : 'scale-x-0'}`} />
                </button>
              );
            })}
          </div>

          <div className="p-5 text-xs">
            <PanelTitle Icon={Package} title={workspaceTab} />
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <Detail label="Shipment Reference" value={w.shipmentReference} />
              <Detail label="Source Type" value={w.sourceType} />
              <Detail label="Source Reference" value={`${w.sourceReference} (${w.sourceModule})`} />
              <Detail label="Origin" value={w.origin} />
              <Detail label="Destination" value={w.destination} />
              <Detail label="Carrier / Service" value={w.carrierService} />
              <Detail label="Tracking Number" value={w.trackingNumber} />
              <Detail label="Items" value={w.itemsSummary} />
              <Detail label="ETA" value={w.eta} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Offline Banner */}
      {isOffline && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
          <WifiOff size={14} /> Offline mode: Showing cached shipments. Data may be stale; mutations are disabled.
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <Package className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Shipment Board</h1>
            <p className="text-xs text-[#5C5C5C]">
              Monitor and manage inbound, outbound, inventory transfer, and service-part shipments.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={!canCreate || isOffline}
          onClick={openCreateModal}
          className={BTN_PRIMARY}
        >
          <Plus className="h-3.5 w-3.5" /> Create Shipment
        </button>
      </div>

      {/* KPI Cards */}
      <KpiCards
        items={[
          { label: 'Total Shipments', value: kpi.total, Icon: Truck, tone: 'blue', onClick: resetFilters, active: !hasActiveFilters },
          { label: 'In Transit', value: kpi.inTransit, Icon: Route, tone: 'orange', onClick: () => setStatusFilter((p) => (p === 'In Transit' ? 'All' : 'In Transit')), active: statusFilter === 'In Transit' },
          { label: 'Delivered', value: kpi.delivered, Icon: CheckCircle2, tone: 'green', onClick: () => setStatusFilter((p) => (p === 'Delivered' ? 'All' : 'Delivered')), active: statusFilter === 'Delivered' },
          { label: 'Late Shipments', value: kpi.late, Icon: Clock, tone: 'red', onClick: () => setLateOnly((p) => !p), active: lateOnly },
          { label: 'Open Exceptions', value: kpi.exceptions, Icon: AlertTriangle, tone: 'purple' },
        ]}
      />

      <p className="px-1 text-xs text-[#5C5C5C]">
        {filtered.length} items &bull; Sorted by {SORT_LABELS[sortBy]} &bull; Filtered by {filterSummary}
      </p>

      {/* CRM Toolbar */}
      <div className={TOOLBAR_SHELL}>
        <ToolbarSearch
          value={search}
          onChange={setSearch}
          placeholder="Search by Shipment Ref or Tracking Number..."
        />
        <div className="flex flex-wrap items-center gap-2">
          <RefreshButton spinning={spinning} onClick={handleRefresh} />
          <ColumnsMenu columns={[...ALL_COLUMNS]} visible={visibleCols} onToggle={toggleCol} />
          <SortMenu
            options={[
              { id: 'eta_asc', label: 'ETA (Earliest)', badge: 'ASC' },
              { id: 'eta_desc', label: 'ETA (Latest)', badge: 'DESC' },
              { id: 'ref_asc', label: 'Shipment Ref', badge: 'A-Z' },
            ]}
            value={sortBy}
            onChange={(id) => setSortBy(id as typeof sortBy)}
          />
        </div>
      </div>

      {/* 5 Supported API Filters */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#D4D4D4] bg-white px-3 py-3 text-xs shadow-sm sm:px-4">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
        >
          <option value="All">All Statuses</option>
          {(['Draft', 'Booked', 'Ready for Dispatch', 'Dispatched', 'In Transit', 'Out for Delivery', 'Delivered', 'Exception', 'Cancelled'] as ShipmentStatus[]).map(
            (s) => <option key={s} value={s}>{s}</option>
          )}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
          className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
        >
          <option value="All">All Shipment Types</option>
          {(['Outbound', 'Inbound', 'Inter-Warehouse', 'Service Parts'] as ShipmentType[]).map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>

        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value as typeof moduleFilter)}
          className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
        >
          <option value="All">All Source Modules</option>
          {(['Sales', 'Purchase', 'Inventory', 'Service'] as SourceModule[]).map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>

        <select
          value={carrierFilter}
          onChange={(e) => setCarrierFilter(e.target.value)}
          className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
        >
          <option value="All">All Carriers</option>
          {CARRIERS.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-[#D4D4D4] px-2.5 text-xs font-medium text-[#003985]">
          <input
            type="checkbox"
            className="accent-[#ED691D]"
            checked={lateOnly}
            onChange={(e) => setLateOnly(e.target.checked)}
          />
          <span>Late Shipments Only</span>
        </label>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex h-9 items-center gap-1 rounded-md border border-[#D4D4D4] px-2.5 text-xs font-semibold text-[#ED691D] transition hover:bg-orange-50"
          >
            <RotateCcw size={12} /> Reset Filters
          </button>
        )}
      </div>

      {/* Shipment Listing Table */}
      <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
        {loading ? (
          <div className="bg-white p-8 text-center text-xs text-[#5C5C5C]">Loading shipments...</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center bg-white py-12 text-center">
            <EmptyBoxIllustration size={80} />
            <p className="mt-2 text-sm font-bold text-[#003985]">
              {hasActiveFilters
                ? 'No shipments match the selected filters.'
                : 'No shipments found. Create a shipment from an eligible source record to get started.'}
            </p>
            {hasActiveFilters && (
              <button type="button" onClick={resetFilters} className={`mt-3 ${BTN_GHOST}`}>
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <table className="w-full min-w-[1250px] text-left text-xs">
            <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
              <tr className="divide-x divide-[#D4D4D4]">
                <th className="w-16 px-3 py-2.5">Sr. No.</th>
                {showCol('Shipment Reference') && <th className={TH}>Shipment Ref</th>}
                {showCol('Source Type') && <th className={TH}>Source Type</th>}
                {showCol('Source Reference') && <th className={TH}>Source Ref</th>}
                {showCol('Shipment Type') && <th className={TH}>Shipment Type</th>}
                {showCol('Source Module') && <th className={TH}>Source Module</th>}
                {showCol('Carrier / Service') && <th className={TH}>Carrier / Service</th>}
                {showCol('Tracking Number') && <th className={TH}>Tracking #</th>}
                {showCol('Destination') && <th className={TH}>Destination</th>}
                {showCol('ETA') && <th className={TH}>ETA</th>}
                {showCol('Status') && <th className={TH}>Status</th>}
                {showCol('Late Indicator') && <th className={TH}>Late</th>}
                {showCol('Open Exceptions') && <th className={TH}>Exceptions</th>}
                {showCol('Pending Handoff') && <th className={TH}>Pending Handoff</th>}
                <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4D4D4] bg-white">
              {filtered.map((s, idx) => (
                <tr
                  key={s.id}
                  onClick={() => setWorkspaceShipmentId(s.id)}
                  className="cursor-pointer transition hover:bg-[#F4F6F9]/80"
                >
                  <td className="px-3 py-2.5 text-black">{idx + 1}</td>
                  {showCol('Shipment Reference') && (
                    <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">{s.shipmentReference}</td>
                  )}
                  {showCol('Source Type') && (
                    <td className="px-3 py-2.5"><Chip>{s.sourceType}</Chip></td>
                  )}
                  {showCol('Source Reference') && <td className="px-3 py-2.5 font-semibold text-black">{s.sourceReference}</td>}
                  {showCol('Shipment Type') && <td className="px-3 py-2.5 text-black">{s.shipmentType}</td>}
                  {showCol('Source Module') && <td className="px-3 py-2.5 text-black">{s.sourceModule}</td>}
                  {showCol('Carrier / Service') && <td className="px-3 py-2.5 text-black">{s.carrierService}</td>}
                  {showCol('Tracking Number') && <td className="px-3 py-2.5 font-mono text-[11px] text-black">{s.trackingNumber}</td>}
                  {showCol('Destination') && <td className="px-3 py-2.5 text-black">{s.destination}</td>}
                  {showCol('ETA') && <td className="whitespace-nowrap px-3 py-2.5 text-black">{s.eta}</td>}
                  {showCol('Status') && (
                    <td className="px-3 py-2.5"><StatusPill label={s.status} tone={STATUS_TONE[s.status]} /></td>
                  )}
                  {showCol('Late Indicator') && (
                    <td className="px-3 py-2.5">
                      {s.isLate ? <StatusPill label="Late" tone="red" /> : <span className="text-black">On Time</span>}
                    </td>
                  )}
                  {showCol('Open Exceptions') && (
                    <td className="px-3 py-2.5 font-semibold tabular-nums text-black">{s.openExceptions}</td>
                  )}
                  {showCol('Pending Handoff') && (
                    <td className="px-3 py-2.5 text-black">{s.pendingHandoff}</td>
                  )}
                  <td className="relative px-2 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setRowMenuId(rowMenuId === s.id ? null : s.id)}
                      aria-label={`Actions for ${s.shipmentReference}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C5C5C] transition-all duration-200 hover:bg-[#F3F3F3] hover:text-[#003985] active:scale-95"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                    {rowMenuId === s.id && (
                      <div className="absolute right-8 top-2 z-40 w-56 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 text-left shadow-xl">
                        <MenuItem
                          Icon={Eye}
                          label="Open Shipment Workspace"
                          onClick={() => {
                            setRowMenuId(null);
                            setWorkspaceShipmentId(s.id);
                          }}
                        />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Source-Based Create Shipment Modal */}
      {createOpen && (
        <ModalShell title={`Create Shipment (Step ${createStep} of 3)`} onClose={() => setCreateOpen(false)} width="max-w-lg">
          <div className="space-y-3 p-5 text-xs">
            <div className="flex items-center gap-2">
              {[1, 2, 3].map((n) => (
                <span
                  key={n}
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${createStep >= n ? 'bg-[#ED691D] text-white' : 'bg-slate-200 text-slate-600'}`}
                >
                  {n}
                </span>
              ))}
              <span className="ml-1 font-semibold text-[#003985]">
                {createStep === 1 ? 'Select Source Flow' : createStep === 2 ? 'Select Source Record' : 'Carrier & Confirm'}
              </span>
            </div>

            {createError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{createError}</div>
            )}

            {createStep === 1 && (
              <div className="space-y-2">
                {(
                  [
                    ['Sales Outbound', 'Ship products or machines from Pixtron to customers.'],
                    ['Purchase Inbound', 'Receive materials and products from suppliers.'],
                    ['Inventory Transfer', 'Transfer inventory between Pixtron warehouses.'],
                    ['Service Part Shipment', 'Dispatch spare parts for customer service requirements.'],
                  ] as Array<[SourceFlow, string]>
                ).map(([flow, desc]) => (
                  <label
                    key={flow}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xl border bg-white p-3 transition ${selectedFlow === flow ? 'border-[#003985] ring-1 ring-[#003985]' : 'border-[#DDDBDA] hover:border-[#003985]/50'}`}
                  >
                    <input
                      type="radio"
                      name="sourceFlow"
                      className="mt-0.5 accent-[#ED691D]"
                      checked={selectedFlow === flow}
                      onChange={() => {
                        setSelectedFlow(flow);
                        setSelectedSourceId('');
                      }}
                    />
                    <div>
                      <div className="font-bold text-[#003985]">{flow}</div>
                      <div className="text-[11px] text-[#5C5C5C]">{desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            )}

            {createStep === 2 && (
              <div className="space-y-2.5">
                <div className="text-[#5C5C5C]">Eligible source records for <strong className="text-[#003985]">{selectedFlow}</strong></div>
                <select
                  value={selectedSourceId}
                  onChange={(e) => setSelectedSourceId(e.target.value)}
                  className={INPUT}
                >
                  <option value="">Select source record...</option>
                  {flowSources.map((src) => (
                    <option key={src.id} value={src.id} disabled={src.hasActiveShipment}>
                      {src.sourceReference} — {src.partyName} {src.hasActiveShipment ? '(Active Shipment Exists)' : ''}
                    </option>
                  ))}
                </select>
                {chosenSource && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <Detail label="Origin" value={chosenSource.origin} />
                    <Detail label="Destination" value={chosenSource.destination} />
                    <Detail label="Items" value={`${chosenSource.itemsSummary} (${chosenSource.qtySummary})`} wide />
                  </div>
                )}
              </div>
            )}

            {createStep === 3 && chosenSource && (
              <div className="space-y-2.5">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800">
                  Source <strong>{chosenSource.sourceReference}</strong> validated. Owner-controlled fields are locked.
                </div>
                <label className="block">
                  <span className={LABEL}>Active Carrier *</span>
                  <select
                    value={selectedCarrierId}
                    onChange={(e) => setSelectedCarrierId(e.target.value)}
                    className={INPUT}
                  >
                    {CARRIERS.filter((c) => c.active).map((c) => (
                      <option key={c.id} value={c.id}>{c.name} — {c.service}</option>
                    ))}
                  </select>
                </label>
                <div className="text-[11px] text-[#5C5C5C]">Idempotency-Key: <code>{idempotencyKey}</code></div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-5 py-3">
            {createStep === 1 && (
              <>
                <button type="button" onClick={() => setCreateOpen(false)} className={BTN_GHOST}>Cancel</button>
                <button type="button" onClick={() => setCreateStep(2)} className={BTN_PRIMARY}>Next</button>
              </>
            )}
            {createStep === 2 && (
              <>
                <button type="button" onClick={() => setCreateStep(1)} className={BTN_GHOST}>Back</button>
                <button type="button" disabled={!chosenSource} onClick={() => setCreateStep(3)} className={BTN_PRIMARY}>Validate Source</button>
              </>
            )}
            {createStep === 3 && (
              <>
                <button type="button" onClick={() => setCreateStep(2)} className={BTN_GHOST}>Back</button>
                <button type="button" onClick={handleCreateShipment} className={BTN_PRIMARY}>Create Shipment</button>
              </>
            )}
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

export default ShipmentBoard;