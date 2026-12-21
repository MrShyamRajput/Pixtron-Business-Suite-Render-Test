import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Filter,
  Lock,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  X,
  ListChecks,
  Clock,
  Hourglass,
  Wrench,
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

type CustomizationStatus = 'Pending' | 'In Progress' | 'Completed';
type CustomizationCategory = 'Hardware' | 'Software' | 'Configuration';

interface CustomizationRecord {
  id: string;
  title: string;
  category: CustomizationCategory;
  description: string;
  requiredChanges: string;
  existingConfig: string;
  proposedConfig: string;
  technicalNotes: string;
  remarks: string;
  status: CustomizationStatus;
  createdDate: string;
  updatedDate: string;
}

const ALL_COLUMNS = [
  'Customization Title',
  'Customization Category',
  'Description',
  'Status',
  'Created Date',
  'Updated Date',
] as const;

const STATUS_BADGE: Record<CustomizationStatus, string> = {
  Pending: 'bg-slate-200 text-slate-700',
  'In Progress': 'bg-amber-100 text-amber-800',
  Completed: 'bg-emerald-100 text-emerald-700',
};

const INITIAL_RECORDS: CustomizationRecord[] = [
  {
    id: 'CUST-001',
    title: 'Camera Configuration',
    category: 'Hardware',
    description: 'Camera setup changes for the inspection system.',
    requiredChanges: 'Upgrade lens mount to 16mm C-mount.',
    existingConfig: '12mm Standard Lens',
    proposedConfig: '16mm High-Resolution Lens',
    technicalNotes: 'Recalibrate working distance to 240mm.',
    remarks: 'Client approved',
    status: 'In Progress',
    createdDate: '2026-12-16',
    updatedDate: '2026-12-16',
  },
  {
    id: 'CUST-002',
    title: 'OCR Configuration',
    category: 'Software',
    description: 'OCR setting changes for batch code verification.',
    requiredChanges: 'Enable multi-line alphanumeric font profile.',
    existingConfig: 'Single-line Numeric OCR',
    proposedConfig: 'Multi-line Alphanumeric OCR v2',
    technicalNotes: 'Tested at 120 packs/min.',
    remarks: 'Verified in lab',
    status: 'Completed',
    createdDate: '2026-12-16',
    updatedDate: '2026-12-16',
  },
  {
    id: 'CUST-003',
    title: 'Inspection Settings',
    category: 'Configuration',
    description: 'Inspection parameter changes for blister foil.',
    requiredChanges: 'Adjust contrast threshold to 78%.',
    existingConfig: 'Default Threshold 65%',
    proposedConfig: 'Custom Threshold 78%',
    technicalNotes: 'Reduces false rejects.',
    remarks: '',
    status: 'Pending',
    createdDate: '2026-12-16',
    updatedDate: '2026-12-16',
  },
];

export function Customization() {
  const [records, setRecords] = useState<CustomizationRecord[]>(INITIAL_RECORDS);
  const [locked, setLocked] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | CustomizationStatus>('All');
  const [sortBy, setSortBy] = useState<'title_asc' | 'title_desc'>('title_asc');
  const { visible: visibleCols, toggle: toggleCol, show: showCol } = useColumns(ALL_COLUMNS);
  const { spinning, run: runRefresh } = useRefreshSpin();
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [toolbarMenuOpen, setToolbarMenuOpen] = useState(false);

  // Add / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CustomizationCategory>('Hardware');
  const [description, setDescription] = useState('');
  const [requiredChanges, setRequiredChanges] = useState('');
  const [existingConfig, setExistingConfig] = useState('');
  const [proposedConfig, setProposedConfig] = useState('');
  const [technicalNotes, setTechnicalNotes] = useState('');
  const [remarks, setRemarks] = useState('');
  const [formError, setFormError] = useState('');

  // View Modal
  const [viewRec, setViewRec] = useState<CustomizationRecord | null>(null);

  // Customization Report
  const [reportSaved, setReportSaved] = useState(false);
  const [reportEditing, setReportEditing] = useState(true);
  const [reportTitle, setReportTitle] = useState('Inspectra SN-10025 Customization Report');
  const [reportSummary, setReportSummary] = useState('Hardware lens upgrade and OCR profile tuning.');
  const [workPerformed, setWorkPerformed] = useState('Installed 16mm lens and configured OCR v2.');
  const [configChanges, setConfigChanges] = useState('Threshold adjusted from 65% to 78%.');
  const [observations, setObservations] = useState('System stable at 120 packs/min.');
  const [finalRemarks, setFinalRemarks] = useState('Ready for Requirements & Scheduling.');

  const [toast, setToast] = useState<string | null>(null);
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = records.filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (q && !r.title.toLowerCase().includes(q) && !r.description.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) =>
      sortBy === 'title_asc' ? a.title.localeCompare(b.title) : b.title.localeCompare(a.title)
    );
  }, [records, search, statusFilter, sortBy]);

  const handleSaveRecord = () => {
    if (!title.trim() || !description.trim()) {
      setFormError('Customization Title and Description are mandatory.');
      return;
    }
    if (editingId) {
      setRecords((prev) =>
        prev.map((r) =>
          r.id !== editingId
            ? r
            : {
              ...r,
              title: title.trim(),
              category,
              description: description.trim(),
              requiredChanges,
              existingConfig,
              proposedConfig,
              technicalNotes,
              remarks,
              updatedDate: '2026-12-16',
            }
        )
      );
      notify(`Customization "${title.trim()}" updated.`);
    } else {
      const id = `CUST-${String(records.length + 1).padStart(3, '0')}`;
      setRecords((prev) => [
        {
          id,
          title: title.trim(),
          category,
          description: description.trim(),
          requiredChanges,
          existingConfig,
          proposedConfig,
          technicalNotes,
          remarks,
          status: 'Pending',
          createdDate: '2026-12-16',
          updatedDate: '2026-12-16',
        },
        ...prev,
      ]);
      notify(`Customization "${title.trim()}" added.`);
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
            <Wrench className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-bold text-[#003985]">Customization</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLocked((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985]"
          >
            <Lock size={13} /> {locked ? 'Unlock (Demo)' : 'Simulate Lock'}
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={() => {
              setEditingId(null);
              setTitle('');
              setCategory('Hardware');
              setDescription('');
              setRequiredChanges('');
              setExistingConfig('');
              setProposedConfig('');
              setTechnicalNotes('');
              setRemarks('');
              setFormError('');
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#d85b14] disabled:opacity-50"
          >
            <Plus size={14} /> Add Customization
          </button>
        </div>
      </div>

      {locked && (
        <div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
          <Lock size={14} /> Customization is locked because Requirements or Schedule has already been created.
        </div>
      )}

      {/* Read-Only Product & Source Information */}
      <div className="rounded-[14px] border border-[#E6E8EC] bg-white shadow-sm p-4 text-xs">
        <h3 className="mb-2 text-sm font-bold text-[#003985]">Product &amp; Source Information (Read-Only)</h3>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <div><span className="text-[#555555]">Plan Ref:</span> <strong className="text-[#003985]">PLAN-001</strong></div>
          <div><span className="text-[#555555]">Sales Order:</span> <strong>SO-2026-001</strong></div>
          <div><span className="text-[#555555]">Customer:</span> <strong>ABC Manufacturing</strong></div>
          <div><span className="text-[#555555]">Product:</span> <strong>Inspectra</strong></div>
          <div><span className="text-[#555555]">Serial Number:</span> <strong>SN-10025</strong></div>
          <div><span className="text-[#555555]">Config:</span> <strong>Standard v2.1</strong></div>
        </div>
      </div>

      <KpiCards
        items={[
          { label: 'Total Customizations', value: records.length, Icon: ListChecks, tone: 'blue', onClick: () => setStatusFilter((p) => (p === 'All' ? 'All' : 'All')) },
          { label: 'Pending', value: records.filter((r) => r.status === 'Pending').length, Icon: Hourglass, tone: 'gray', onClick: () => setStatusFilter((p) => (p === 'Pending' ? 'All' : 'Pending')), active: statusFilter === 'Pending' },
          { label: 'In Progress', value: records.filter((r) => r.status === 'In Progress').length, Icon: Clock, tone: 'orange', onClick: () => setStatusFilter((p) => (p === 'In Progress' ? 'All' : 'In Progress')), active: statusFilter === 'In Progress' },
          { label: 'Completed', value: records.filter((r) => r.status === 'Completed').length, Icon: CheckCircle2, tone: 'green', onClick: () => setStatusFilter((p) => (p === 'Completed' ? 'All' : 'Completed')), active: statusFilter === 'Completed' },
        ]}
      />

      {/* CRM Toolbar */}
      <div className={TOOLBAR_SHELL}>
        <ToolbarSearch
          value={search}
          onChange={setSearch}
          placeholder="Search customization records..."
        />
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
          <RefreshButton
            spinning={spinning}
            onClick={() => runRefresh(() => { setSearch(''); setStatusFilter('All'); })}
          />
          <ColumnsMenu columns={[...ALL_COLUMNS]} visible={visibleCols} onToggle={toggleCol} />
          <SortMenu
            options={[
              { id: 'title_asc', label: 'Title (A-Z)', badge: 'ASC' },
              { id: 'title_desc', label: 'Title (Z-A)', badge: 'DESC' },
            ]}
            value={sortBy}
            onChange={(id) => setSortBy(id as typeof sortBy)}
          />
          <div className="relative">
            <button
              type="button"
              onClick={() => setToolbarMenuOpen((v) => !v)}
              className="inline-flex items-center rounded-md border border-[#D4D4D4] bg-white p-2 text-xs text-[#003985] hover:bg-[#F3F3F3]"
            >
              <MoreVertical size={14} />
            </button>
            {toolbarMenuOpen && (
              <div className="absolute right-0 top-9 z-40 w-40 rounded-md border border-[#D4D4D4] bg-white py-1 shadow-lg text-xs">
                <button
                  type="button"
                  disabled={locked || selectedIds.length === 0}
                  onClick={() => {
                    setRecords((prev) => prev.filter((r) => !selectedIds.includes(r.id)));
                    setSelectedIds([]);
                    setToolbarMenuOpen(false);
                    notify('Deleted selected customization records.');
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-red-600 hover:bg-red-50 disabled:opacity-40"
                >
                  <Trash2 size={13} /> Delete
                </button>
                <div className="flex items-center gap-2 px-3 py-1.5 text-[#003985]">
                  <Filter size={13} /> Filter above
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Customization Records Table */}
      <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center bg-white py-12 text-center">
            <EmptyBoxIllustration size={80} />
            <p className="mt-2 text-sm font-semibold text-[#003985]">No customization records found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="w-14 px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={filtered.length > 0 && filtered.every((r) => selectedIds.includes(r.id))}
                      onChange={(e) => setSelectedIds(e.target.checked ? filtered.map((r) => r.id) : [])}
                      aria-label="Select all"
                    />
                  </th>
                  {showCol('Customization Title') && <th className="px-3 py-2.5">Customization Title</th>}
                  {showCol('Customization Category') && <th className="px-3 py-2.5">Category</th>}
                  {showCol('Description') && <th className="px-3 py-2.5">Description</th>}
                  {showCol('Status') && <th className="px-3 py-2.5">Status</th>}
                  {showCol('Created Date') && <th className="px-3 py-2.5">Created Date</th>}
                  {showCol('Updated Date') && <th className="px-3 py-2.5">Updated Date</th>}
                  <th className="w-10 px-2 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-[#FFFFFF]">
                {filtered.map((r) => (
                  <tr key={r.id} className="transition hover:bg-[#F4F6F9]/70">
                    {showCol('Customization Title') && <td className="px-3 py-2.5 font-semibold text-black">{r.title}</td>}
                    {showCol('Customization Category') && <td className="px-3 py-2.5">{r.category}</td>}
                    {showCol('Description') && <td className="px-3 py-2.5 text-black">{r.description}</td>}
                    {showCol('Status') && (
                      <td className="px-3 py-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[r.status]}`}>
                          {r.status}
                        </span>
                      </td>
                    )}
                    {showCol('Created Date') && <td className="px-3 py-2.5 text-black">{r.createdDate}</td>}
                    {showCol('Updated Date') && <td className="px-3 py-2.5 text-black">{r.updatedDate}</td>}
                    <td className="relative px-2 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => setRowMenuId(rowMenuId === r.id ? null : r.id)}
                        className="rounded p-1 hover:bg-[#EFEFEF]"
                      >
                        <MoreVertical size={14} />
                      </button>
                      {rowMenuId === r.id && (
                        <div className="absolute right-6 top-8 z-30 w-36 rounded-md border border-[#D4D4D4] bg-white py-1 shadow-lg">
                          <button
                            type="button"
                            onClick={() => { setRowMenuId(null); setViewRec(r); }}
                            className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]"
                          >
                            View
                          </button>
                          {!locked && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setRowMenuId(null);
                                  setEditingId(r.id);
                                  setTitle(r.title);
                                  setCategory(r.category);
                                  setDescription(r.description);
                                  setRequiredChanges(r.requiredChanges);
                                  setExistingConfig(r.existingConfig);
                                  setProposedConfig(r.proposedConfig);
                                  setTechnicalNotes(r.technicalNotes);
                                  setRemarks(r.remarks);
                                  setFormError('');
                                  setFormOpen(true);
                                }}
                                className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRowMenuId(null);
                                  setRecords((prev) => prev.filter((x) => x.id !== r.id));
                                  notify(`Deleted "${r.title}".`);
                                }}
                                className="block w-full px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50"
                              >
                                Delete
                              </button>
                            </>
                          )}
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

      {/* Customization Report Section */}
      <div className="rounded-[14px] border border-[#E6E8EC] bg-white shadow-sm p-4 text-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-[#003985]">Customization Report</h3>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${reportSaved ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                }`}
            >
              {reportSaved ? 'Saved' : 'Not Saved'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {!reportEditing && !locked && (
              <button
                type="button"
                onClick={() => setReportEditing(true)}
                className="rounded-md border border-[#D4D4D4] px-3 py-1.5 font-semibold text-[#003985]"
              >
                Edit Report
              </button>
            )}
            {reportEditing && !locked && (
              <button
                type="button"
                onClick={() => {
                  setReportSaved(true);
                  setReportEditing(false);
                  notify('Customization Report saved.');
                }}
                className="rounded-lg bg-[#ED691D] px-3.5 py-1.5 font-semibold text-white"
              >
                Save Report
              </button>
            )}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block font-semibold text-[#003985]">Report Title</span>
            <input disabled={!reportEditing || locked} value={reportTitle} onChange={(e) => setReportTitle(e.target.value)} className="h-8 w-full rounded border border-[#D4D4D4] px-2 disabled:bg-[#F4F6F9]" />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-[#003985]">Customization Summary</span>
            <input disabled={!reportEditing || locked} value={reportSummary} onChange={(e) => setReportSummary(e.target.value)} className="h-8 w-full rounded border border-[#D4D4D4] px-2 disabled:bg-[#F4F6F9]" />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-[#003985]">Work Performed</span>
            <input disabled={!reportEditing || locked} value={workPerformed} onChange={(e) => setWorkPerformed(e.target.value)} className="h-8 w-full rounded border border-[#D4D4D4] px-2 disabled:bg-[#F4F6F9]" />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-[#003985]">Configuration Changes</span>
            <input disabled={!reportEditing || locked} value={configChanges} onChange={(e) => setConfigChanges(e.target.value)} className="h-8 w-full rounded border border-[#D4D4D4] px-2 disabled:bg-[#F4F6F9]" />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-[#003985]">Technical Observations</span>
            <input disabled={!reportEditing || locked} value={observations} onChange={(e) => setObservations(e.target.value)} className="h-8 w-full rounded border border-[#D4D4D4] px-2 disabled:bg-[#F4F6F9]" />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-[#003985]">Final Customization Remarks</span>
            <input disabled={!reportEditing || locked} value={finalRemarks} onChange={(e) => setFinalRemarks(e.target.value)} className="h-8 w-full rounded border border-[#D4D4D4] px-2 disabled:bg-[#F4F6F9]" />
          </label>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
              <h4 className="text-lg font-bold text-[#003985]">{editingId ? 'Edit Customization' : 'Add Customization'}</h4>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close modal" className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#003985]"><X size={16} /></button>
            </div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
              Customization Information
            </div>
            <div className="space-y-4 px-6 py-5 text-xs">
              {formError && (
                <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-700">{formError}</div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Customization Title *</span>
                  <input value={title} onChange={(e) => setTitle(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]" />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Category</span>
                  <select value={category} onChange={(e) => setCategory(e.target.value as CustomizationCategory)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]">
                    <option value="Hardware">Hardware</option>
                    <option value="Software">Software</option>
                    <option value="Configuration">Configuration</option>
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Description *</span>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="w-full rounded-lg border border-[#DDDBDA] bg-white p-2 text-[#003985] outline-none focus:border-[#003985]" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Existing Configuration</span>
                  <input value={existingConfig} onChange={(e) => setExistingConfig(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]" />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Proposed Configuration</span>
                  <input value={proposedConfig} onChange={(e) => setProposedConfig(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]" />
                </label>
              </div>
              <div className="-mx-6 -mb-5 flex justify-end gap-3 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4">
                <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg px-4 py-2 font-semibold text-slate-600 transition hover:bg-slate-100">Cancel</button>
                <button type="button" onClick={handleSaveRecord} className="rounded-lg bg-[#ED691D] px-5 py-2 font-semibold text-white transition hover:brightness-95">Save</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Modal */}
      {viewRec && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
              <h4 className="text-lg font-bold text-[#003985]">Customization Details — {viewRec.title}</h4>
              <button type="button" onClick={() => setViewRec(null)} aria-label="Close modal" className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#003985]"><X size={16} /></button>
            </div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
              Customization Information
            </div>
            <div className="space-y-4 px-6 py-5 text-xs">
              <div className="rounded-lg border border-[#E6E8EC] bg-white p-3 space-y-1">
                <div><strong>Category:</strong> {viewRec.category}</div>
                <div><strong>Description:</strong> {viewRec.description}</div>
                <div><strong>Existing Config:</strong> {viewRec.existingConfig || '—'}</div>
                <div><strong>Proposed Config:</strong> {viewRec.proposedConfig || '—'}</div>
                <div><strong>Technical Notes:</strong> {viewRec.technicalNotes || '—'}</div>
                <div><strong>Status:</strong> {viewRec.status}</div>
              </div>
              <div className="flex justify-end">
                <button type="button" onClick={() => setViewRec(null)} className="rounded-lg px-4 py-2 font-semibold text-slate-600 transition hover:bg-slate-100">Close</button>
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

export default Customization;