import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  MoreVertical,
  Plus,
  X,
  ListChecks,
  XCircle,
  FileText,
  ThumbsUp,
  Wrench,
  ShieldCheck,
  ClipboardList,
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

type ReqStatus = 'Draft' | 'Approved' | 'Rejected' | 'Implemented' | 'Verified';
type ReqCategory = 'Hardware' | 'Software' | 'Functional' | 'Testing';
type ReqPriority = 'Low' | 'Medium' | 'High';

interface RequirementRecord {
  id: string;
  title: string;
  description: string;
  category: ReqCategory;
  priority: ReqPriority;
  engineer: string;
  specs: string;
  expectedOutcome: string;
  notes: string;
  status: ReqStatus;
  archived: boolean;
  createdDate: string;
  updatedDate: string;
}

const ALL_COLUMNS = [
  'Requirement ID',
  'Requirement Title',
  'Category',
  'Priority',
  'Assigned Engineer',
  'Created Date',
  'Updated Date',
  'Status',
] as const;

const STATUS_BADGE: Record<ReqStatus, string> = {
  Draft: 'bg-slate-200 text-slate-700',
  Approved: 'bg-blue-100 text-blue-800',
  Rejected: 'bg-red-100 text-red-700',
  Implemented: 'bg-amber-100 text-amber-800',
  Verified: 'bg-emerald-100 text-emerald-700',
};

const INITIAL_REQS: RequirementRecord[] = [
  {
    id: 'REQ-001',
    title: 'Camera Integration',
    description: 'Integrate 5MP GigE Vision camera with lighting trigger.',
    category: 'Hardware',
    priority: 'High',
    engineer: 'Siddharth Rao',
    specs: '5MP, 60fps, C-mount',
    expectedOutcome: 'Zero frame drops at 120 packs/min',
    notes: 'Approved in design review',
    status: 'Approved',
    archived: false,
    createdDate: '2026-12-10',
    updatedDate: '2026-12-12',
  },
  {
    id: 'REQ-002',
    title: 'OCR Configuration',
    description: 'Configure batch & expiry OCR reading.',
    category: 'Software',
    priority: 'High',
    engineer: 'Divya Shetty',
    specs: 'Multi-line alphanumeric',
    expectedOutcome: '99.5% read accuracy',
    notes: '',
    status: 'Draft',
    archived: false,
    createdDate: '2026-12-12',
    updatedDate: '2026-12-12',
  },
  {
    id: 'REQ-003',
    title: 'Inspection Logic',
    description: 'Blister foil defect & missing tablet detection.',
    category: 'Functional',
    priority: 'Medium',
    engineer: 'Pranav Gokhale',
    specs: 'ROI masking + threshold',
    expectedOutcome: 'Rejects defective blisters automatically',
    notes: 'Implemented on test bench',
    status: 'Implemented',
    archived: false,
    createdDate: '2026-12-08',
    updatedDate: '2026-12-14',
  },
  {
    id: 'REQ-004',
    title: 'System Testing',
    description: 'End-to-end FAT & validation run.',
    category: 'Testing',
    priority: 'High',
    engineer: 'Kavita Menon',
    specs: '1000-pack continuous run',
    expectedOutcome: 'All QA checks passed',
    notes: 'Verified by QA Lead',
    status: 'Verified',
    archived: false,
    createdDate: '2026-12-05',
    updatedDate: '2026-12-15',
  },
];

export function Requirements() {
  const [reqs, setReqs] = useState<RequirementRecord[]>(INITIAL_REQS);
  const [subtab, setSubtab] = useState<'All Requirements' | 'Implementation' | 'Verification'>('All Requirements');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ReqStatus>('All');
  const [sortBy, setSortBy] = useState<'id_asc' | 'id_desc'>('id_asc');
  const { visible: visibleCols, toggle: toggleCol, show: showCol } = useColumns(ALL_COLUMNS);
  const { spinning, run: runRefresh } = useRefreshSpin();
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);

  // Add / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ReqCategory>('Hardware');
  const [priority, setPriority] = useState<ReqPriority>('Medium');
  const [engineer, setEngineer] = useState('Siddharth Rao');
  const [specs, setSpecs] = useState('');
  const [expectedOutcome, setExpectedOutcome] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  // View Modal
  const [viewReq, setViewReq] = useState<RequirementRecord | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const activeReqs = useMemo(() => reqs.filter((r) => !r.archived), [reqs]);
  const counts = useMemo(
    () => ({
      total: activeReqs.length,
      draft: activeReqs.filter((r) => r.status === 'Draft').length,
      approved: activeReqs.filter((r) => r.status === 'Approved').length,
      rejected: activeReqs.filter((r) => r.status === 'Rejected').length,
      implemented: activeReqs.filter((r) => r.status === 'Implemented').length,
      verified: activeReqs.filter((r) => r.status === 'Verified').length,
    }),
    [activeReqs]
  );

  const schedulingReady =
    activeReqs.length > 0 && counts.draft === 0 && counts.rejected === 0;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = activeReqs.filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (q && !r.id.toLowerCase().includes(q) && !r.title.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) =>
      sortBy === 'id_asc' ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id)
    );
  }, [activeReqs, search, statusFilter, sortBy]);

  const handleSave = () => {
    if (!title.trim() || !description.trim()) {
      setFormError('Requirement Title and Description are mandatory.');
      return;
    }
    if (editingId) {
      setReqs((prev) =>
        prev.map((r) =>
          r.id !== editingId
            ? r
            : {
              ...r,
              title: title.trim(),
              description: description.trim(),
              category,
              priority,
              engineer,
              specs,
              expectedOutcome,
              notes,
              updatedDate: '2026-12-16',
            }
        )
      );
      notify(`Requirement ${editingId} updated.`);
    } else {
      const id = `REQ-${String(reqs.length + 1).padStart(3, '0')}`;
      setReqs((prev) => [
        {
          id,
          title: title.trim(),
          description: description.trim(),
          category,
          priority,
          engineer,
          specs,
          expectedOutcome,
          notes,
          status: 'Draft',
          archived: false,
          createdDate: '2026-12-16',
          updatedDate: '2026-12-16',
        },
        ...prev,
      ]);
      notify(`Requirement ${id} created as Draft.`);
    }
    setFormOpen(false);
    setEditingId(null);
  };

  const transitionStatus = (id: string, nextStatus: ReqStatus) => {
    setReqs((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: nextStatus, updatedDate: '2026-12-16' } : r))
    );
    notify(`Requirement ${id} marked ${nextStatus}.`);
  };

  return (
    <div className="space-y-4">
      {/* Header (no breadcrumbs) */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <ClipboardList className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-bold text-[#003985]">Requirements</h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            setTitle('');
            setDescription('');
            setCategory('Hardware');
            setPriority('Medium');
            setSpecs('');
            setExpectedOutcome('');
            setNotes('');
            setFormError('');
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#d85b14]"
        >
          <Plus size={14} /> Add Requirement
        </button>
      </div>

      {/* 3 Internal Subtabs */}
      <div className="flex flex-wrap gap-1.5 rounded-[14px] border border-[#E6E8EC] bg-white shadow-sm p-2">
        {(['All Requirements', 'Implementation', 'Verification'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setSubtab(t)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${subtab === t ? 'bg-[#ED691D] text-white' : 'text-[#003985] hover:bg-[#F4F6F9]'
              }`}
          >
            {t}
          </button>
        ))}
      </div>

      {subtab === 'All Requirements' && (
        <>
          {/* 6 Summary Cards */}
          <KpiCards
            items={[
              { label: 'Total', value: counts.total, Icon: ListChecks, tone: 'blue', onClick: () => setStatusFilter('All') },
              { label: 'Draft', value: counts.draft, Icon: FileText, tone: 'gray', onClick: () => setStatusFilter('Draft'), active: statusFilter === 'Draft' },
              { label: 'Approved', value: counts.approved, Icon: ThumbsUp, tone: 'green', onClick: () => setStatusFilter('Approved'), active: statusFilter === 'Approved' },
              { label: 'Rejected', value: counts.rejected, Icon: XCircle, tone: 'red', onClick: () => setStatusFilter('Rejected'), active: statusFilter === 'Rejected' },
              { label: 'Implemented', value: counts.implemented, Icon: Wrench, tone: 'orange', onClick: () => setStatusFilter('Implemented'), active: statusFilter === 'Implemented' },
              { label: 'Verified', value: counts.verified, Icon: ShieldCheck, tone: 'purple', onClick: () => setStatusFilter('Verified'), active: statusFilter === 'Verified' },
            ]}
          />

          {/* Scheduling Readiness */}
          <div
            className={`rounded-[8px] border px-4 py-2.5 text-xs ${schedulingReady
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
          >
            <strong>Scheduling Readiness:</strong>{' '}
            {schedulingReady
              ? 'All active requirements are approved. Ready for scheduling.'
              : counts.draft > 0
                ? `${counts.draft} active requirement(s) are still in Draft. Approve or reject before scheduling.`
                : 'Rejected or missing requirements require attention before scheduling.'}
          </div>

          {/* CRM Toolbar */}
          <div className={TOOLBAR_SHELL}>
            <ToolbarSearch value={search} onChange={setSearch} placeholder="Search by Requirement ID or Title..." />
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
              >
                <option value="All">All Statuses</option>
                {(['Draft', 'Approved', 'Rejected', 'Implemented', 'Verified'] as ReqStatus[]).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <RefreshButton
                spinning={spinning}
                onClick={() => runRefresh(() => { setSearch(''); setStatusFilter('All'); })}
              />
              <ColumnsMenu columns={[...ALL_COLUMNS]} visible={visibleCols} onToggle={toggleCol} />
              <SortMenu
                options={[
                  { id: 'id_asc', label: 'Requirement ID (A-Z)', badge: 'ASC' },
                  { id: 'id_desc', label: 'Requirement ID (Z-A)', badge: 'DESC' },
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
                <p className="mt-2 text-sm font-semibold text-[#003985]">No requirements found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] text-left text-xs">
                  <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                    <tr className="divide-x divide-[#D4D4D4]">
                      {showCol('Requirement ID') && <th className="px-3 py-2.5">Requirement ID</th>}
                      {showCol('Requirement Title') && <th className="px-3 py-2.5">Title</th>}
                      {showCol('Category') && <th className="px-3 py-2.5">Category</th>}
                      {showCol('Priority') && <th className="px-3 py-2.5">Priority</th>}
                      {showCol('Assigned Engineer') && <th className="px-3 py-2.5">Engineer</th>}
                      {showCol('Created Date') && <th className="px-3 py-2.5">Created</th>}
                      {showCol('Updated Date') && <th className="px-3 py-2.5">Updated</th>}
                      {showCol('Status') && <th className="px-3 py-2.5">Status</th>}
                      <th className="w-10 px-2 py-2.5"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D4D4D4] bg-[#FFFFFF]">
                    {filtered.map((r) => {
                      const immutable = r.status === 'Verified' || r.status === 'Rejected';
                      return (
                        <tr key={r.id} className="transition hover:bg-[#F4F6F9]/70">
                          {showCol('Requirement ID') && <td className="px-3 py-2.5 font-semibold text-black">{r.id}</td>}
                          {showCol('Requirement Title') && <td className="px-3 py-2.5 font-medium">{r.title}</td>}
                          {showCol('Category') && <td className="px-3 py-2.5 text-black">{r.category}</td>}
                          {showCol('Priority') && <td className="px-3 py-2.5 text-black">{r.priority}</td>}
                          {showCol('Assigned Engineer') && <td className="px-3 py-2.5 text-black">{r.engineer}</td>}
                          {showCol('Created Date') && <td className="px-3 py-2.5 text-black">{r.createdDate}</td>}
                          {showCol('Updated Date') && <td className="px-3 py-2.5 text-black">{r.updatedDate}</td>}
                          {showCol('Status') && (
                            <td className="px-3 py-2.5">
                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[r.status]}`}>
                                {r.status}
                              </span>
                            </td>
                          )}
                          <td className="relative px-2 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => setRowMenuId(rowMenuId === r.id ? null : r.id)}
                              className="rounded p-1 hover:bg-[#EFEFEF]"
                            >
                              <MoreVertical size={14} />
                            </button>
                            {rowMenuId === r.id && (
                              <div className="absolute right-6 top-8 z-30 w-40 rounded-md border border-[#D4D4D4] bg-white py-1 shadow-lg">
                                <button type="button" onClick={() => { setRowMenuId(null); setViewReq(r); }} className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]">
                                  View
                                </button>
                                {!immutable && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRowMenuId(null);
                                      setEditingId(r.id);
                                      setTitle(r.title);
                                      setDescription(r.description);
                                      setCategory(r.category);
                                      setPriority(r.priority);
                                      setEngineer(r.engineer);
                                      setSpecs(r.specs);
                                      setExpectedOutcome(r.expectedOutcome);
                                      setNotes(r.notes);
                                      setFormError('');
                                      setFormOpen(true);
                                    }}
                                    className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]"
                                  >
                                    Edit
                                  </button>
                                )}
                                {r.status === 'Draft' && (
                                  <>
                                    <button type="button" onClick={() => { setRowMenuId(null); transitionStatus(r.id, 'Approved'); }} className="block w-full px-3 py-1.5 text-left text-xs text-emerald-700 hover:bg-emerald-50">
                                      Approve
                                    </button>
                                    <button type="button" onClick={() => { setRowMenuId(null); transitionStatus(r.id, 'Rejected'); }} className="block w-full px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50">
                                      Reject
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRowMenuId(null);
                                    setReqs((prev) => prev.map((x) => (x.id === r.id ? { ...x, archived: true } : x)));
                                    notify(`Requirement ${r.id} archived.`);
                                  }}
                                  className="block w-full px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50"
                                >
                                  Archive
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {subtab === 'Implementation' && (
        <div className="rounded-[14px] border border-[#E6E8EC] bg-white shadow-sm p-4 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-[#003985]">Approved &amp; Implemented Requirements</h3>
          {activeReqs
            .filter((r) => r.status === 'Approved' || r.status === 'Implemented')
            .map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E6E8EC] p-3">
                <div>
                  <div className="font-bold text-[#003985]">{r.id} — {r.title}</div>
                  <div className="text-[#555555]">{r.category} · {r.priority} · {r.engineer}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[r.status]}`}>{r.status}</span>
                  {r.status === 'Approved' && (
                    <button
                      type="button"
                      onClick={() => transitionStatus(r.id, 'Implemented')}
                      className="rounded-lg bg-[#ED691D] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Mark Implemented
                    </button>
                  )}
                </div>
              </div>
            ))}
        </div>
      )}

      {subtab === 'Verification' && (
        <div className="rounded-[14px] border border-[#E6E8EC] bg-white shadow-sm p-4 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-[#003985]">Verification Queue</h3>
          {activeReqs
            .filter((r) => r.status === 'Implemented' || r.status === 'Verified')
            .map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E6E8EC] p-3">
                <div>
                  <div className="font-bold text-[#003985]">{r.id} — {r.title}</div>
                  <div className="text-[#555555]">{r.category} · {r.notes || 'No verification notes'}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[r.status]}`}>{r.status}</span>
                  {r.status === 'Implemented' && (
                    <button
                      type="button"
                      onClick={() => transitionStatus(r.id, 'Verified')}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Verify Requirement
                    </button>
                  )}
                </div>
              </div>
            ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
              <h4 className="text-lg font-bold text-[#003985]">{editingId ? `Edit Requirement — ${editingId}` : 'Add Requirement'}</h4>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close modal" className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#003985]"><X size={16} /></button>
            </div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
              Requirement Information
            </div>
            <div className="space-y-4 px-6 py-5 text-xs">
              {formError && <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-700">{formError}</div>}
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Requirement Title *</span>
                <input value={title} onChange={(e) => setTitle(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]" />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Requirement Description *</span>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="w-full rounded-lg border border-[#DDDBDA] bg-white p-2 text-[#003985] outline-none focus:border-[#003985]" />
              </label>
              <div className="grid grid-cols-3 gap-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Category</span>
                  <select value={category} onChange={(e) => setCategory(e.target.value as ReqCategory)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]">
                    <option value="Hardware">Hardware</option>
                    <option value="Software">Software</option>
                    <option value="Functional">Functional</option>
                    <option value="Testing">Testing</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Priority</span>
                  <select value={priority} onChange={(e) => setPriority(e.target.value as ReqPriority)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]">
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Engineer</span>
                  <input value={engineer} onChange={(e) => setEngineer(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]" />
                </label>
              </div>
              <div className="-mx-6 -mb-5 flex justify-end gap-3 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4">
                <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg px-4 py-2 font-semibold text-slate-600 transition hover:bg-slate-100">Cancel</button>
                <button type="button" onClick={handleSave} className="rounded-lg bg-[#ED691D] px-5 py-2 font-semibold text-white transition hover:brightness-95">Save Requirement</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Modal */}
      {viewReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
              <h4 className="text-lg font-bold text-[#003985]">{viewReq.id} — {viewReq.title}</h4>
              <button type="button" onClick={() => setViewReq(null)} aria-label="Close modal" className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#003985]"><X size={16} /></button>
            </div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
              Requirement Information
            </div>
            <div className="space-y-4 px-6 py-5 text-xs">
              <div className="rounded-lg border border-[#E6E8EC] bg-white p-3 space-y-1">
                <div><strong>Description:</strong> {viewReq.description}</div>
                <div><strong>Category / Priority:</strong> {viewReq.category} · {viewReq.priority}</div>
                <div><strong>Engineer:</strong> {viewReq.engineer}</div>
                <div><strong>Status:</strong> {viewReq.status}</div>
                <div><strong>Notes:</strong> {viewReq.notes || '—'}</div>
              </div>
              <div className="flex justify-end">
                <button type="button" onClick={() => setViewReq(null)} className="rounded-lg px-4 py-2 font-semibold text-slate-600 transition hover:bg-slate-100">Close</button>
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

export default Requirements;