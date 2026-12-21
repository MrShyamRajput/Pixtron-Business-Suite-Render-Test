import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Ban,
  CheckCircle2,
  Eye,
  MoreVertical,
  Package,
  Pencil,
  Plus,
  Power,
  Truck,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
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

type TransportMode = 'Road' | 'Air' | 'Rail' | 'Sea';
type CarrierStatus = 'Active' | 'Inactive';

interface CarrierRecord {
  id: string;
  code: string;
  name: string;
  modes: TransportMode[];
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  trackingUrlTemplate: string;
  notes: string;
  status: CarrierStatus;
  hasActiveShipments: boolean;
  hasOpenShipments: boolean;
}

const ALL_MODES: TransportMode[] = ['Road', 'Air', 'Rail', 'Sea'];
const ALL_COLUMNS = [
  'Carrier Code',
  'Carrier Name',
  'Transport Modes',
  'Contact Name',
  'Contact Email',
  'Contact Phone',
  'Status',
] as const;

const INITIAL_CARRIERS: CarrierRecord[] = [
  {
    id: 'CAR-001',
    code: 'BLUEDART',
    name: 'Blue Dart',
    modes: ['Road', 'Air'],
    contactName: 'Ramesh Nair',
    contactEmail: 'dispatch@bluedart-demo.in',
    contactPhone: '+91 22 2839 6444',
    trackingUrlTemplate: 'https://www.bluedart.com/tracking?awb={tracking_number}',
    notes: 'Preferred air & express road partner.',
    status: 'Active',
    hasActiveShipments: true,
    hasOpenShipments: true,
  },
  {
    id: 'CAR-002',
    code: 'DELHIVERY',
    name: 'Delhivery',
    modes: ['Road'],
    contactName: 'Sonal Kulkarni',
    contactEmail: 'b2b@delhivery-demo.in',
    contactPhone: '+91 124 671 9500',
    trackingUrlTemplate: 'https://www.delhivery.com/track/package/{tracking_number}',
    notes: 'Surface heavy freight partner.',
    status: 'Active',
    hasActiveShipments: true,
    hasOpenShipments: true,
  },
  {
    id: 'CAR-003',
    code: 'DHLEXP',
    name: 'DHL Express',
    modes: ['Air', 'Road'],
    contactName: 'Vikram Mehta',
    contactEmail: 'support@dhl-demo.in',
    contactPhone: '+91 22 6678 9000',
    trackingUrlTemplate: 'https://www.dhl.com/in-en/home/tracking.html?tracking-id={tracking_number}',
    notes: 'Time-definite spares & urgent deliveries.',
    status: 'Active',
    hasActiveShipments: true,
    hasOpenShipments: true,
  },
  {
    id: 'CAR-004',
    code: 'DTDC',
    name: 'DTDC',
    modes: ['Road'],
    contactName: 'Prakash Joshi',
    contactEmail: 'corp@dtdc-demo.in',
    contactPhone: '+91 80 2536 5032',
    trackingUrlTemplate: 'https://www.dtdc.in/tracking/shipment-tracking.asp?strCnno={tracking_number}',
    notes: 'Regional parcel & spares.',
    status: 'Active',
    hasActiveShipments: false,
    hasOpenShipments: false,
  },
  {
    id: 'CAR-005',
    code: 'LOCALTR',
    name: 'Local Transporter',
    modes: ['Road'],
    contactName: 'Mahesh Shinde',
    contactEmail: 'mahesh@localtrans-demo.in',
    contactPhone: '+91 98220 55443',
    trackingUrlTemplate: '',
    notes: 'Pune & Mumbai local dedicated truck.',
    status: 'Inactive',
    hasActiveShipments: false,
    hasOpenShipments: false,
  },
];

const SORT_LABELS = {
  name_asc: 'Carrier Name (A-Z)',
  name_desc: 'Carrier Name (Z-A)',
  code_asc: 'Carrier Code',
} as const;

export function Carriers() {
  const [carriers, setCarriers] = useState<CarrierRecord[]>(INITIAL_CARRIERS);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | CarrierStatus>('All');
  const [sortBy, setSortBy] = useState<'name_asc' | 'name_desc' | 'code_asc'>('name_asc');
  const { visible: visibleCols, toggle: toggleCol, show: showCol } = useColumns(ALL_COLUMNS);
  const { spinning, run: runRefresh } = useRefreshSpin();
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);

  // Add / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [modes, setModes] = useState<TransportMode[]>(['Road']);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [trackingUrlTemplate, setTrackingUrlTemplate] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<CarrierStatus>('Active');
  const [formError, setFormError] = useState('');

  // View Details Modal
  const [viewCarrier, setViewCarrier] = useState<CarrierRecord | null>(null);

  // Confirm Deactivate / Archive Modal
  const [confirmAction, setConfirmAction] = useState<{
    type: 'deactivate' | 'archive';
    carrier: CarrierRecord;
  } | null>(null);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const notify = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = carriers.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.code.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      if (sortBy === 'name_desc') return b.name.localeCompare(a.name);
      return a.code.localeCompare(b.code);
    });
  }, [carriers, search, statusFilter, sortBy]);

  const kpi = useMemo(
    () => ({
      total: carriers.length,
      active: carriers.filter((c) => c.status === 'Active').length,
      inactive: carriers.filter((c) => c.status === 'Inactive').length,
      withShipments: carriers.filter((c) => c.hasActiveShipments).length,
    }),
    [carriers],
  );

  const toggleStatusFilter = (s: CarrierStatus) =>
    setStatusFilter((prev) => (prev === s ? 'All' : s));

  const openAdd = () => {
    setEditingId(null);
    setCode('');
    setName('');
    setModes(['Road']);
    setContactName('');
    setContactEmail('');
    setContactPhone('');
    setTrackingUrlTemplate('');
    setNotes('');
    setStatus('Active');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (c: CarrierRecord) => {
    setEditingId(c.id);
    setCode(c.code);
    setName(c.name);
    setModes(c.modes);
    setContactName(c.contactName);
    setContactEmail(c.contactEmail);
    setContactPhone(c.contactPhone);
    setTrackingUrlTemplate(c.trackingUrlTemplate);
    setNotes(c.notes);
    setStatus(c.status);
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = () => {
    const trimmedCode = code.trim().toUpperCase();
    const trimmedName = name.trim();
    if (!trimmedCode || !trimmedName) {
      setFormError('Carrier Code and Carrier Name are mandatory.');
      return;
    }
    if (carriers.some((c) => c.code.toUpperCase() === trimmedCode && c.id !== editingId)) {
      setFormError(`Duplicate Carrier Code "${trimmedCode}" is not allowed.`);
      return;
    }
    if (contactEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setFormError('Please enter a valid Contact Email.');
      return;
    }
    if (trackingUrlTemplate.trim() && !/^https?:\/\/.+/i.test(trackingUrlTemplate.trim())) {
      setFormError('Tracking URL Template must start with http:// or https://.');
      return;
    }

    if (editingId) {
      setCarriers((prev) =>
        prev.map((c) =>
          c.id !== editingId
            ? c
            : {
              ...c,
              code: trimmedCode,
              name: trimmedName,
              modes,
              contactName: contactName.trim(),
              contactEmail: contactEmail.trim(),
              contactPhone: contactPhone.trim(),
              trackingUrlTemplate: trackingUrlTemplate.trim(),
              notes: notes.trim(),
              status,
            }
        )
      );
      notify('success', `Carrier ${trimmedName} updated.`);
    } else {
      const newCarrier: CarrierRecord = {
        id: `CAR-${String(carriers.length + 1).padStart(3, '0')}`,
        code: trimmedCode,
        name: trimmedName,
        modes,
        contactName: contactName.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        trackingUrlTemplate: trackingUrlTemplate.trim(),
        notes: notes.trim(),
        status,
        hasActiveShipments: false,
        hasOpenShipments: false,
      };
      setCarriers((prev) => [newCarrier, ...prev]);
      notify('success', `Carrier ${trimmedName} added.`);
    }
    setFormOpen(false);
  };

  const handleConfirmAction = () => {
    if (!confirmAction) return;
    const { type, carrier } = confirmAction;
    if (type === 'deactivate') {
      if (carrier.hasActiveShipments) {
        notify('error', `Cannot deactivate ${carrier.name}: active shipments must be handled first.`);
        setConfirmAction(null);
        return;
      }
      setCarriers((prev) => prev.map((c) => (c.id === carrier.id ? { ...c, status: 'Inactive' } : c)));
      notify('success', `${carrier.name} deactivated.`);
    } else {
      if (carrier.hasOpenShipments) {
        notify('error', `Cannot archive ${carrier.name}: open shipments are still referencing this carrier.`);
        setConfirmAction(null);
        return;
      }
      setCarriers((prev) => prev.filter((c) => c.id !== carrier.id));
      notify('success', `${carrier.name} archived.`);
    }
    setConfirmAction(null);
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <Truck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Carriers</h1>
            <p className="text-xs text-[#5C5C5C]">
              Manage transport companies and their details for shipment bookings.
            </p>
          </div>
        </div>
        <button type="button" onClick={openAdd} className={BTN_PRIMARY}>
          <Plus className="h-3.5 w-3.5" /> Add Carrier
        </button>
      </div>

      {/* KPI Cards */}
      <KpiCards
        items={[
          { label: 'Total Carriers', value: kpi.total, Icon: Truck, tone: 'blue', onClick: () => setStatusFilter('All'), active: statusFilter === 'All' },
          { label: 'Active Carriers', value: kpi.active, Icon: CheckCircle2, tone: 'green', onClick: () => toggleStatusFilter('Active'), active: statusFilter === 'Active' },
          { label: 'Inactive Carriers', value: kpi.inactive, Icon: Ban, tone: 'gray', onClick: () => toggleStatusFilter('Inactive'), active: statusFilter === 'Inactive' },
          { label: 'With Active Shipments', value: kpi.withShipments, Icon: Package, tone: 'orange' },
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
          placeholder="Search by Carrier Name or Code..."
        />
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <RefreshButton
            spinning={spinning}
            onClick={() => runRefresh(() => { setSearch(''); setStatusFilter('All'); })}
          />
          <ColumnsMenu columns={[...ALL_COLUMNS]} visible={visibleCols} onToggle={toggleCol} />
          <SortMenu
            options={[
              { id: 'name_asc', label: 'Carrier Name (A-Z)', badge: 'ASC' },
              { id: 'name_desc', label: 'Carrier Name (Z-A)', badge: 'DESC' },
              { id: 'code_asc', label: 'Carrier Code', badge: 'A-Z' },
            ]}
            value={sortBy}
            onChange={(id) => setSortBy(id as typeof sortBy)}
          />
        </div>
      </div>

      {/* Carrier Listing Table */}
      <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center bg-white py-12 text-center">
            <EmptyBoxIllustration size={80} />
            <p className="mt-2 text-sm font-bold text-[#003985]">No carriers found</p>
            <p className="mt-1 text-xs text-[#5C5C5C]">Try adjusting your search or status filter.</p>
          </div>
        ) : (
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
              <tr className="divide-x divide-[#D4D4D4]">
                <th className="w-16 px-3 py-2.5">Sr. No.</th>
                {showCol('Carrier Code') && <th className={TH}>Carrier Code</th>}
                {showCol('Carrier Name') && <th className={TH}>Carrier Name</th>}
                {showCol('Transport Modes') && <th className={TH}>Transport Modes</th>}
                {showCol('Contact Name') && <th className={TH}>Contact Name</th>}
                {showCol('Contact Email') && <th className={TH}>Contact Email</th>}
                {showCol('Contact Phone') && <th className={TH}>Contact Phone</th>}
                {showCol('Status') && <th className={TH}>Status</th>}
                <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4D4D4] bg-white">
              {filtered.map((c, idx) => (
                <tr
                  key={c.id}
                  onClick={() => setViewCarrier(c)}
                  className="cursor-pointer transition hover:bg-[#F4F6F9]/80"
                >
                  <td className="px-3 py-2.5 text-black">{idx + 1}</td>
                  {showCol('Carrier Code') && <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">{c.code}</td>}
                  {showCol('Carrier Name') && <td className="px-3 py-2.5 font-semibold text-black">{c.name}</td>}
                  {showCol('Transport Modes') && (
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {c.modes.map((m) => <Chip key={m}>{m}</Chip>)}
                      </div>
                    </td>
                  )}
                  {showCol('Contact Name') && <td className="px-3 py-2.5 text-black">{c.contactName || '—'}</td>}
                  {showCol('Contact Email') && <td className="px-3 py-2.5 text-black">{c.contactEmail || '—'}</td>}
                  {showCol('Contact Phone') && <td className="px-3 py-2.5 text-black">{c.contactPhone || '—'}</td>}
                  {showCol('Status') && (
                    <td className="px-3 py-2.5">
                      <StatusPill label={c.status} tone={c.status === 'Active' ? 'green' : 'gray'} />
                    </td>
                  )}
                  <td className="relative px-2 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setRowMenuId(rowMenuId === c.id ? null : c.id)}
                      aria-label={`Actions for ${c.name}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C5C5C] transition-all duration-200 hover:bg-[#F3F3F3] hover:text-[#003985] active:scale-95"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                    {rowMenuId === c.id && (
                      <div className="absolute right-8 top-2 z-40 w-44 divide-y divide-[#F1F1F1] overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 text-left shadow-xl">
                        <MenuItem Icon={Eye} label="View Details" onClick={() => { setRowMenuId(null); setViewCarrier(c); }} />
                        <MenuItem Icon={Pencil} label="Edit" onClick={() => { setRowMenuId(null); openEdit(c); }} />
                        {c.status === 'Active' ? (
                          <MenuItem Icon={Power} label="Deactivate" onClick={() => { setRowMenuId(null); setConfirmAction({ type: 'deactivate', carrier: c }); }} />
                        ) : (
                          <MenuItem
                            Icon={Power}
                            label="Activate"
                            onClick={() => {
                              setRowMenuId(null);
                              setCarriers((prev) => prev.map((x) => (x.id === c.id ? { ...x, status: 'Active' } : x)));
                              notify('success', `${c.name} activated.`);
                            }}
                          />
                        )}
                        <MenuItem Icon={Archive} label="Archive" danger onClick={() => { setRowMenuId(null); setConfirmAction({ type: 'archive', carrier: c }); }} />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add / Edit Carrier Modal */}
      {formOpen && (
        <ModalShell title={editingId ? 'Edit Carrier' : 'Add New Carrier'} onClose={() => setFormOpen(false)} width="max-w-lg">
          <div className="space-y-3 p-5 text-xs">
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{formError}</div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className={LABEL}>Carrier Code *</span>
                <input value={code} onChange={(e) => setCode(e.target.value)} className={INPUT} />
              </label>
              <label className="block">
                <span className={LABEL}>Carrier Name *</span>
                <input value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
              </label>
            </div>
            <div>
              <span className={LABEL}>Transport Modes</span>
              <div className="flex flex-wrap gap-4 rounded-lg border border-[#DDDBDA] bg-white px-3 py-2.5 text-[#003985]">
                {ALL_MODES.map((m) => (
                  <label key={m} className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      className="accent-[#ED691D]"
                      checked={modes.includes(m)}
                      onChange={(e) =>
                        setModes((prev) => (e.target.checked ? [...prev, m] : prev.filter((x) => x !== m)))
                      }
                    />
                    <span>{m}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <label className="block">
                <span className={LABEL}>Contact Name</span>
                <input value={contactName} onChange={(e) => setContactName(e.target.value)} className={INPUT} />
              </label>
              <label className="block">
                <span className={LABEL}>Contact Email</span>
                <input value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className={INPUT} />
              </label>
              <label className="block">
                <span className={LABEL}>Contact Phone</span>
                <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className={INPUT} />
              </label>
            </div>
            <label className="block">
              <span className={LABEL}>Tracking URL Template</span>
              <input
                value={trackingUrlTemplate}
                onChange={(e) => setTrackingUrlTemplate(e.target.value)}
                placeholder="https://carrier.com/track?id={tracking_number}"
                className={INPUT}
              />
            </label>
            <label className="block">
              <span className={LABEL}>Notes</span>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="w-full rounded-lg border border-[#DDDBDA] bg-white p-3 text-[#003985] outline-none focus:border-[#003985]" />
            </label>
            <label className="block">
              <span className={LABEL}>Status</span>
              <select value={status} onChange={(e) => setStatus(e.target.value as CarrierStatus)} className={INPUT}>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-5 py-3">
            <button type="button" onClick={() => setFormOpen(false)} className={BTN_GHOST}>Cancel</button>
            <button type="button" onClick={handleSave} className={BTN_PRIMARY}>Save Carrier</button>
          </div>
        </ModalShell>
      )}

      {/* View Carrier Details Modal */}
      {viewCarrier && (
        <ModalShell title={`Carrier Details — ${viewCarrier.name}`} onClose={() => setViewCarrier(null)} width="max-w-lg">
          <div className="grid grid-cols-2 gap-2.5 p-5 text-xs">
            <Detail label="Carrier Code" value={viewCarrier.code} />
            <Detail label="Carrier Name" value={viewCarrier.name} />
            <Detail label="Transport Modes" value={viewCarrier.modes.join(', ') || '—'} />
            <Detail label="Status" value={viewCarrier.status} />
            <Detail label="Contact Name" value={viewCarrier.contactName || '—'} />
            <Detail label="Contact Phone" value={viewCarrier.contactPhone || '—'} />
            <Detail label="Contact Email" value={viewCarrier.contactEmail || '—'} wide />
            <Detail label="Tracking URL Template" value={viewCarrier.trackingUrlTemplate || '—'} wide />
            <Detail label="Notes" value={viewCarrier.notes || '—'} wide />
          </div>
          <div className="flex justify-end gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-5 py-3">
            <button type="button" onClick={() => { const c = viewCarrier; setViewCarrier(null); openEdit(c); }} className={BTN_GHOST}>Edit</button>
            <button type="button" onClick={() => setViewCarrier(null)} className={BTN_PRIMARY}>Close</button>
          </div>
        </ModalShell>
      )}

      {/* Confirm Deactivate / Archive Modal */}
      {confirmAction && (
        <ModalShell
          title={`${confirmAction.type === 'deactivate' ? 'Deactivate' : 'Archive'} Carrier`}
          onClose={() => setConfirmAction(null)}
          width="max-w-sm"
        >
          <div className="p-5 text-xs text-[#444444]">
            Are you sure you want to {confirmAction.type} <strong className="text-[#003985]">{confirmAction.carrier.name}</strong>?
          </div>
          <div className="flex justify-end gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-5 py-3">
            <button type="button" onClick={() => setConfirmAction(null)} className={BTN_GHOST}>Cancel</button>
            <button type="button" onClick={handleConfirmAction} className={BTN_PRIMARY}>Confirm</button>
          </div>
        </ModalShell>
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[70] flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold text-white shadow-lg ${toast.type === 'error' ? 'bg-red-600' : 'bg-[#003985]'}`}
        >
          {toast.type === 'success' ? <CheckCircle2 size={14} className="text-[#ED691D]" /> : <AlertTriangle size={14} />}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}

export default Carriers;