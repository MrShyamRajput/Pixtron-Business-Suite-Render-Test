import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MoreVertical,
  Plus,
  X,
  ListChecks,
  Clock,
  Ban,
  XCircle,
  CalendarDays,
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

/* ---------- KPI cards (Employees jaisa design) ---------- */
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
  6: 'sm:grid-cols-3 xl:grid-cols-6',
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

type WorkStatus = 'Planned' | 'In Progress' | 'Blocked' | 'Completed' | 'Cancelled';
type Discipline = 'Software' | 'Hardware';

interface WorkItem {
  id: string;
  title: string;
  description: string;
  discipline: Discipline;
  employee: string;
  plannedDate: string;
  plannedHours: number;
  actualHours?: number;
  dependsOnId?: string;
  status: WorkStatus;
  blockedReason?: string;
  completionNote?: string;
  notes?: string;
  archived: boolean;
}

const PLAN_START = '2026-12-21';
const PLAN_END = '2027-01-15';
const SW_CAP = 8;
const HW_CAP = 6;

const ALL_COLUMNS = [
  'Work Item ID',
  'Work Item Title',
  'Discipline',
  'Assigned Employee',
  'Planned Date',
  'Planned Hours',
  'Actual Hours',
  'Dependencies',
  'Status',
] as const;

const STATUS_BADGE: Record<WorkStatus, string> = {
  Planned: 'bg-slate-200 text-slate-700',
  'In Progress': 'bg-blue-100 text-blue-800',
  Blocked: 'bg-red-100 text-red-700',
  Completed: 'bg-emerald-100 text-emerald-700',
  Cancelled: 'bg-slate-100 text-slate-500',
};

const INITIAL_ITEMS: WorkItem[] = [
  {
    id: 'WI-001',
    title: 'Camera Installation',
    description: 'Mount 5MP GigE camera on inspection gantry.',
    discipline: 'Hardware',
    employee: 'Aditya Bhosale',
    plannedDate: '2026-12-21',
    plannedHours: 3,
    actualHours: 3,
    status: 'Completed',
    completionNote: 'Camera installation completed and checked.',
    archived: false,
  },
  {
    id: 'WI-002',
    title: 'PLC Integration',
    description: 'Connect trigger I/O with line PLC.',
    discipline: 'Software',
    employee: 'Gaurav Shinde',
    plannedDate: '2026-12-21',
    plannedHours: 4,
    status: 'In Progress',
    archived: false,
  },
  {
    id: 'WI-003',
    title: 'Inspection Logic Development',
    description: 'Configure ROI and OCR verification pipeline.',
    discipline: 'Software',
    employee: 'Divya Shetty',
    plannedDate: '2026-12-22',
    plannedHours: 3,
    status: 'Planned',
    archived: false,
  },
  {
    id: 'WI-004',
    title: 'Sensor Installation',
    description: 'Install optical proximity sensor.',
    discipline: 'Hardware',
    employee: 'Siddharth Rao',
    plannedDate: '2026-12-22',
    plannedHours: 2,
    status: 'Blocked',
    blockedReason: 'Required installation component unavailable.',
    archived: false,
  },
  {
    id: 'WI-005',
    title: 'System Testing',
    description: 'Run full FAT validation.',
    discipline: 'Software',
    employee: 'Kavita Menon',
    plannedDate: '2026-12-23',
    plannedHours: 4,
    dependsOnId: 'WI-003',
    status: 'Planned',
    archived: false,
  },
];

function isWorkingDay(iso: string): boolean {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return false;
  const day = d.getDay();
  return day >= 1 && day <= 5; // Mon-Fri
}

export function DailyWork() {
  const [items, setItems] = useState<WorkItem[]>(INITIAL_ITEMS);
  const [search, setSearch] = useState('');
  const [discFilter, setDiscFilter] = useState<'All' | Discipline>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | WorkStatus>('All');
  const [sortBy, setSortBy] = useState<'date_asc' | 'title_asc'>('date_asc');
  const [capacityDate, setCapacityDate] = useState('2026-12-21');
  const { visible: visibleCols, toggle: toggleCol, show: showCol } = useColumns(ALL_COLUMNS);
  const { spinning, run: runRefresh } = useRefreshSpin();
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);

  // Add / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [discipline, setDiscipline] = useState<Discipline>('Software');
  const [employee, setEmployee] = useState('Divya Shetty');
  const [plannedDate, setPlannedDate] = useState('2026-12-22');
  const [plannedHours, setPlannedHours] = useState('2');
  const [dependsOnId, setDependsOnId] = useState('');
  const [formError, setFormError] = useState('');

  // Details, Block, Complete Modals
  const [viewItem, setViewItem] = useState<WorkItem | null>(null);
  const [blockTarget, setBlockTarget] = useState<WorkItem | null>(null);
  const [blockReason, setBlockReason] = useState('');
  const [completeTarget, setCompleteTarget] = useState<WorkItem | null>(null);
  const [actualHrsInput, setActualHrsInput] = useState('');
  const [completionNote, setCompletionNote] = useState('');

  const [toast, setToast] = useState<string | null>(null);
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const activeItems = useMemo(() => items.filter((i) => !i.archived), [items]);

  const counts = useMemo(
    () => ({
      total: activeItems.length,
      planned: activeItems.filter((i) => i.status === 'Planned').length,
      inProgress: activeItems.filter((i) => i.status === 'In Progress').length,
      blocked: activeItems.filter((i) => i.status === 'Blocked').length,
      completed: activeItems.filter((i) => i.status === 'Completed').length,
      cancelled: activeItems.filter((i) => i.status === 'Cancelled').length,
    }),
    [activeItems]
  );

  const progressPct =
    activeItems.length === 0 ? 0 : Math.round((counts.completed / activeItems.length) * 100);

  const capForDate = (dateIso: string, disc: Discipline, excludeId?: string | null) => {
    const used = activeItems
      .filter((i) => i.plannedDate === dateIso && i.discipline === disc && i.id !== excludeId && i.status !== 'Cancelled')
      .reduce((s, i) => s + i.plannedHours, 0);
    const max = disc === 'Software' ? SW_CAP : HW_CAP;
    return { max, used, remaining: Math.max(0, max - used) };
  };

  const swCapInfo = capForDate(capacityDate, 'Software');
  const hwCapInfo = capForDate(capacityDate, 'Hardware');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = activeItems.filter((i) => {
      if (discFilter !== 'All' && i.discipline !== discFilter) return false;
      if (statusFilter !== 'All' && i.status !== statusFilter) return false;
      if (q && !i.id.toLowerCase().includes(q) && !i.title.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) =>
      sortBy === 'date_asc' ? a.plannedDate.localeCompare(b.plannedDate) : a.title.localeCompare(b.title)
    );
  }, [activeItems, search, discFilter, statusFilter, sortBy]);

  const handleSaveItem = () => {
    const hrs = Number(plannedHours);
    if (!title.trim()) {
      setFormError('Work Item Title is mandatory.');
      return;
    }
    if (!plannedDate || plannedDate < PLAN_START || plannedDate > PLAN_END) {
      setFormError(`Planned Date must be within ${PLAN_START} to ${PLAN_END}.`);
      return;
    }
    if (!isWorkingDay(plannedDate)) {
      setFormError('Planned Date must be a configured working day (Monday–Friday).');
      return;
    }
    if (Number.isNaN(hrs) || hrs <= 0) {
      setFormError('Planned Hours must be greater than 0.');
      return;
    }
    const { max, used, remaining } = capForDate(plannedDate, discipline, editingId);
    if (hrs > remaining) {
      setFormError(
        `${discipline} capacity exceeded on ${plannedDate}: max ${max}h, already planned ${used}h, remaining ${remaining}h.`
      );
      return;
    }
    if (editingId && dependsOnId === editingId) {
      setFormError('A work item cannot depend on itself.');
      return;
    }

    if (editingId) {
      setItems((prev) =>
        prev.map((i) =>
          i.id !== editingId
            ? i
            : {
              ...i,
              title: title.trim(),
              description: desc.trim(),
              discipline,
              employee,
              plannedDate,
              plannedHours: hrs,
              dependsOnId: dependsOnId || undefined,
            }
        )
      );
      notify(`Work item ${editingId} updated.`);
    } else {
      const id = `WI-${String(items.length + 1).padStart(3, '0')}`;
      setItems((prev) => [
        {
          id,
          title: title.trim(),
          description: desc.trim(),
          discipline,
          employee,
          plannedDate,
          plannedHours: hrs,
          dependsOnId: dependsOnId || undefined,
          status: 'Planned',
          archived: false,
        },
        ...prev,
      ]);
      notify(`Work item ${id} created.`);
    }
    setFormOpen(false);
    setEditingId(null);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <Clock className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-bold text-[#003985]">Daily Work</h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            setTitle('');
            setDesc('');
            setDiscipline('Software');
            setEmployee('Divya Shetty');
            setPlannedDate('2026-12-22');
            setPlannedHours('2');
            setDependsOnId('');
            setFormError('');
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#d85b14]"
        >
          <Plus size={14} /> Add Work Item
        </button>
      </div>

      {/* 6 Summary Cards */}
      <KpiCards
        items={[
          { label: 'Total Active', value: counts.total, Icon: ListChecks, tone: 'blue', onClick: () => setStatusFilter((p) => (p === 'All' ? 'All' : 'All')) },
          { label: 'Planned', value: counts.planned, Icon: CalendarDays, tone: 'gray', onClick: () => setStatusFilter((p) => (p === 'Planned' ? 'All' : 'Planned')), active: statusFilter === 'Planned' },
          { label: 'In Progress', value: counts.inProgress, Icon: Clock, tone: 'orange', onClick: () => setStatusFilter((p) => (p === 'In Progress' ? 'All' : 'In Progress')), active: statusFilter === 'In Progress' },
          { label: 'Blocked', value: counts.blocked, Icon: Ban, tone: 'red', onClick: () => setStatusFilter((p) => (p === 'Blocked' ? 'All' : 'Blocked')), active: statusFilter === 'Blocked' },
          { label: 'Completed', value: counts.completed, Icon: CheckCircle2, tone: 'green', onClick: () => setStatusFilter((p) => (p === 'Completed' ? 'All' : 'Completed')), active: statusFilter === 'Completed' },
          { label: 'Cancelled', value: counts.cancelled, Icon: XCircle, tone: 'purple', onClick: () => setStatusFilter((p) => (p === 'Cancelled' ? 'All' : 'Cancelled')), active: statusFilter === 'Cancelled' },
        ]}
      />

      {/* Daily Engineering Capacity + Work Progress */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 text-xs">
        <div className="rounded-[14px] border border-[#E6E8EC] bg-white shadow-sm p-4 space-y-3 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#003985]">Daily Engineering Capacity</h3>
            <input
              type="date"
              value={capacityDate}
              min={PLAN_START}
              max={PLAN_END}
              onChange={(e) => setCapacityDate(e.target.value)}
              className="h-7 rounded border border-[#D4D4D4] px-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFA] p-3">
              <div className="font-bold text-[#003985]">Software ({swCapInfo.max}h/day)</div>
              <div className="mt-1 text-[#555555]">
                Planned: <strong>{swCapInfo.used}h</strong> · Remaining: <strong>{swCapInfo.remaining}h</strong>
              </div>
            </div>
            <div className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFA] p-3">
              <div className="font-bold text-[#003985]">Hardware ({hwCapInfo.max}h/day)</div>
              <div className="mt-1 text-[#555555]">
                Planned: <strong>{hwCapInfo.used}h</strong> · Remaining: <strong>{hwCapInfo.remaining}h</strong>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-[14px] border border-[#E6E8EC] bg-white shadow-sm p-4 space-y-2 lg:col-span-4">
          <h3 className="text-sm font-bold text-[#003985]">Work Progress</h3>
          <div className="flex justify-between font-semibold">
            <span>{counts.completed} of {counts.total} Completed</span>
            <span>{progressPct}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#F4F6F9]">
            <div className="h-2.5 rounded-full bg-[#ED691D]" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="text-[11px] text-[#555555]">Cancelled items are excluded from Completed.</div>
        </div>
      </div>

      {/* CRM Toolbar */}
      <div className={TOOLBAR_SHELL}>
        <ToolbarSearch value={search} onChange={setSearch} placeholder="Search by Work Item ID or Title..." />
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={discFilter}
            onChange={(e) => setDiscFilter(e.target.value as typeof discFilter)}
            className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
          >
            <option value="All">All Disciplines</option>
            <option value="Software">Software</option>
            <option value="Hardware">Hardware</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
          >
            <option value="All">All Statuses</option>
            {(['Planned', 'In Progress', 'Blocked', 'Completed', 'Cancelled'] as WorkStatus[]).map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <RefreshButton
            spinning={spinning}
            onClick={() => runRefresh(() => { setSearch(''); setDiscFilter('All'); setStatusFilter('All'); })}
          />
          <ColumnsMenu columns={[...ALL_COLUMNS]} visible={visibleCols} onToggle={toggleCol} />
          <SortMenu
            options={[
              { id: 'date_asc', label: 'Planned Date (Earliest)', badge: 'ASC' },
              { id: 'title_asc', label: 'Work Item Title (A-Z)', badge: 'A-Z' },
            ]}
            value={sortBy}
            onChange={(id) => setSortBy(id as typeof sortBy)}
          />
        </div>
      </div>

      {/* Daily Work Register Table */}
      <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center bg-white py-12 text-center">
            <EmptyBoxIllustration size={80} />
            <p className="mt-2 text-sm font-semibold text-[#003985]">No work items found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  {showCol('Work Item ID') && <th className="px-3 py-2.5">ID</th>}
                  {showCol('Work Item Title') && <th className="px-3 py-2.5">Work Item Title</th>}
                  {showCol('Discipline') && <th className="px-3 py-2.5">Discipline</th>}
                  {showCol('Assigned Employee') && <th className="px-3 py-2.5">Employee</th>}
                  {showCol('Planned Date') && <th className="px-3 py-2.5">Planned Date</th>}
                  {showCol('Planned Hours') && <th className="px-3 py-2.5">Planned Hrs</th>}
                  {showCol('Actual Hours') && <th className="px-3 py-2.5">Actual Hrs</th>}
                  {showCol('Dependencies') && <th className="px-3 py-2.5">Dependencies</th>}
                  {showCol('Status') && <th className="px-3 py-2.5">Status</th>}
                  <th className="w-10 px-2 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-[#FFFFFF]">
                {filtered.map((w) => (
                  <tr key={w.id} className="transition hover:bg-[#F4F6F9]/70">
                    {showCol('Work Item ID') && <td className="px-3 py-2.5 font-semibold text-black">{w.id}</td>}
                    {showCol('Work Item Title') && (
                      <td className="px-3 py-2.5">
                        <button type="button" onClick={() => setViewItem(w)} className="font-semibold text-black hover:underline">
                          {w.title}
                        </button>
                      </td>
                    )}
                    {showCol('Discipline') && <td className="px-3 py-2.5">{w.discipline}</td>}
                    {showCol('Assigned Employee') && <td className="px-3 py-2.5 text-black">{w.employee}</td>}
                    {showCol('Planned Date') && <td className="px-3 py-2.5 text-black">{w.plannedDate}</td>}
                    {showCol('Planned Hours') && <td className="px-3 py-2.5 font-semibold">{w.plannedHours}h</td>}
                    {showCol('Actual Hours') && <td className="px-3 py-2.5 text-black">{w.actualHours !== undefined ? `${w.actualHours}h` : 'Pending'}</td>}
                    {showCol('Dependencies') && <td className="px-3 py-2.5 text-black">{w.dependsOnId ?? '—'}</td>}
                    {showCol('Status') && (
                      <td className="px-3 py-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[w.status]}`}>
                          {w.status}
                        </span>
                      </td>
                    )}
                    <td className="relative px-2 py-2.5 text-center">
                      <button type="button" onClick={() => setRowMenuId(rowMenuId === w.id ? null : w.id)} className="rounded p-1 hover:bg-[#EFEFEF]">
                        <MoreVertical size={14} />
                      </button>
                      {rowMenuId === w.id && (
                        <div className="absolute right-6 top-8 z-30 w-44 rounded-md border border-[#D4D4D4] bg-white py-1 shadow-lg">
                          <button type="button" onClick={() => { setRowMenuId(null); setViewItem(w); }} className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]">
                            View Details
                          </button>
                          {w.status === 'Planned' && (
                            <button
                              type="button"
                              onClick={() => {
                                setRowMenuId(null);
                                setItems((prev) => prev.map((x) => (x.id === w.id ? { ...x, status: 'In Progress' } : x)));
                                notify(`${w.id} marked In Progress.`);
                              }}
                              className="block w-full px-3 py-1.5 text-left text-xs text-blue-700 hover:bg-blue-50"
                            >
                              Start (In Progress)
                            </button>
                          )}
                          {(w.status === 'Planned' || w.status === 'In Progress') && (
                            <>
                              <button
                                type="button"
                                onClick={() => { setRowMenuId(null); setBlockTarget(w); setBlockReason(''); }}
                                className="block w-full px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50"
                              >
                                Mark Blocked
                              </button>
                              <button
                                type="button"
                                onClick={() => { setRowMenuId(null); setCompleteTarget(w); setActualHrsInput(''); setCompletionNote(''); }}
                                className="block w-full px-3 py-1.5 text-left text-xs text-emerald-700 hover:bg-emerald-50"
                              >
                                Mark Completed
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setRowMenuId(null);
                              setItems((prev) => prev.map((x) => (x.id === w.id ? { ...x, archived: true } : x)));
                              notify(`${w.id} archived.`);
                            }}
                            className="block w-full px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50"
                          >
                            Archive
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Work Item Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
              <h4 className="text-lg font-bold text-[#003985]">{editingId ? `Edit Work Item — ${editingId}` : 'Add Work Item'}</h4>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close modal" className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#003985]"><X size={16} /></button>
            </div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
              Work Item Information
            </div>
            <div className="space-y-4 px-6 py-5 text-xs">
              {formError && <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-700">{formError}</div>}
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Work Item Title *</span>
                <input value={title} onChange={(e) => setTitle(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]" />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Description</span>
                <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} className="w-full rounded-lg border border-[#DDDBDA] bg-white p-2 text-[#003985] outline-none focus:border-[#003985]" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Discipline *</span>
                  <select value={discipline} onChange={(e) => setDiscipline(e.target.value as Discipline)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]">
                    <option value="Software">Software (8h/day)</option>
                    <option value="Hardware">Hardware (6h/day)</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Assigned Employee</span>
                  <input value={employee} onChange={(e) => setEmployee(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Planned Date *</span>
                  <input type="date" value={plannedDate} min={PLAN_START} max={PLAN_END} onChange={(e) => setPlannedDate(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]" />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Planned Hours *</span>
                  <input type="number" min={1} value={plannedHours} onChange={(e) => setPlannedHours(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]" />
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Depends On (Predecessor)</span>
                <select value={dependsOnId} onChange={(e) => setDependsOnId(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]">
                  <option value="">None</option>
                  {activeItems.filter((x) => x.id !== editingId).map((x) => (
                    <option key={x.id} value={x.id}>{x.id} — {x.title}</option>
                  ))}
                </select>
              </label>
              <div className="-mx-6 -mb-5 flex justify-end gap-3 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4">
                <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg px-4 py-2 font-semibold text-slate-600 transition hover:bg-slate-100">Cancel</button>
                <button type="button" onClick={handleSaveItem} className="rounded-lg bg-[#ED691D] px-5 py-2 font-semibold text-white transition hover:brightness-95">Save Work Item</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mark Blocked Modal */}
      {blockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
              <h4 className="text-lg font-bold text-[#003985]">Mark Work Item as Blocked</h4>
              <button type="button" onClick={() => setBlockTarget(null)} aria-label="Close modal" className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#003985]"><X size={16} /></button>
            </div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
              Work Item Information
            </div>
            <div className="space-y-4 px-6 py-5 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Blocked Reason *</span>
                <textarea value={blockReason} onChange={(e) => setBlockReason(e.target.value)} rows={3} className="w-full rounded-lg border border-[#DDDBDA] bg-white p-2 text-[#003985] outline-none focus:border-[#003985]" />
              </label>
              <div className="-mx-6 -mb-5 flex justify-end gap-3 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4">
                <button type="button" onClick={() => setBlockTarget(null)} className="rounded-lg px-4 py-2 font-semibold text-slate-600 transition hover:bg-slate-100">Cancel</button>
                <button
                  type="button"
                  disabled={!blockReason.trim()}
                  onClick={() => {
                    setItems((prev) =>
                      prev.map((x) =>
                        x.id !== blockTarget.id ? x : { ...x, status: 'Blocked', blockedReason: blockReason.trim() }
                      )
                    );
                    notify(`${blockTarget.id} marked Blocked.`);
                    setBlockTarget(null);
                  }}
                  className="rounded-lg bg-red-600 px-5 py-2 font-semibold text-white transition hover:brightness-95 disabled:opacity-50"
                >
                  Confirm Blocked
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Complete Work Item Modal */}
      {completeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
              <h4 className="text-lg font-bold text-[#003985]">Complete Work Item — {completeTarget.id}</h4>
              <button type="button" onClick={() => setCompleteTarget(null)} aria-label="Close modal" className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#003985]"><X size={16} /></button>
            </div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
              Work Item Information
            </div>
            <div className="space-y-4 px-6 py-5 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Actual Hours * (0 or greater)</span>
                <input type="number" min={0} value={actualHrsInput} onChange={(e) => setActualHrsInput(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]" />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Completion Note *</span>
                <textarea value={completionNote} onChange={(e) => setCompletionNote(e.target.value)} rows={2} className="w-full rounded-lg border border-[#DDDBDA] bg-white p-2 text-[#003985] outline-none focus:border-[#003985]" />
              </label>
              <div className="-mx-6 -mb-5 flex justify-end gap-3 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4">
                <button type="button" onClick={() => setCompleteTarget(null)} className="rounded-lg px-4 py-2 font-semibold text-slate-600 transition hover:bg-slate-100">Cancel</button>
                <button
                  type="button"
                  disabled={actualHrsInput === '' || Number(actualHrsInput) < 0 || !completionNote.trim()}
                  onClick={() => {
                    setItems((prev) =>
                      prev.map((x) =>
                        x.id !== completeTarget.id
                          ? x
                          : { ...x, status: 'Completed', actualHours: Number(actualHrsInput), completionNote: completionNote.trim() }
                      )
                    );
                    notify(`${completeTarget.id} marked Completed.`);
                    setCompleteTarget(null);
                  }}
                  className="rounded-lg bg-emerald-600 px-5 py-2 font-semibold text-white transition hover:brightness-95 disabled:opacity-50"
                >
                  Confirm Completion
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Details Modal */}
      {viewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
              <h4 className="text-lg font-bold text-[#003985]">{viewItem.id} — {viewItem.title}</h4>
              <button type="button" onClick={() => setViewItem(null)} aria-label="Close modal" className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#003985]"><X size={16} /></button>
            </div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
              Work Item Information
            </div>
            <div className="space-y-4 px-6 py-5 text-xs">
              <div className="rounded-lg border border-[#E6E8EC] bg-white p-3 space-y-1">
                <div><strong>Discipline:</strong> {viewItem.discipline}</div>
                <div><strong>Employee:</strong> {viewItem.employee}</div>
                <div><strong>Planned:</strong> {viewItem.plannedDate} ({viewItem.plannedHours}h)</div>
                <div><strong>Actual Hours:</strong> {viewItem.actualHours ?? 'Pending'}</div>
                <div><strong>Status:</strong> {viewItem.status}</div>
                {viewItem.blockedReason && <div className="text-red-700"><AlertTriangle size={12} className="inline mr-1" /><strong>Blocked Reason:</strong> {viewItem.blockedReason}</div>}
                {viewItem.completionNote && <div><strong>Completion Note:</strong> {viewItem.completionNote}</div>}
              </div>
              <div className="flex justify-end">
                <button type="button" onClick={() => setViewItem(null)} className="rounded-lg px-4 py-2 font-semibold text-slate-600 transition hover:bg-slate-100">Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 shadow-lg">
          <CheckCircle2 size={14} /> {toast}
        </div>
      )}
    </div>
  );
}

export default DailyWork;