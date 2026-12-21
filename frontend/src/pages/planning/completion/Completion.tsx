import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Factory,
  FolderKanban,
  X,
  ShieldCheck,
  Hourglass,
  TrendingUp,
  ClipboardList,
  Layers,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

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

type PlanType = 'New Project' | 'Existing Serialized Product';

export function Completion() {
  const [planType, setPlanType] = useState<PlanType>('New Project');
  const [testMode, setTestMode] = useState<'ready' | 'incomplete'>('ready');
  const [planStatus, setPlanStatus] = useState<'In Progress' | 'Completed'>('In Progress');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const reqs =
    testMode === 'ready'
      ? [
        { id: 'REQ-001', title: 'Camera Integration', category: 'Hardware', status: 'Verified' },
        { id: 'REQ-002', title: 'OCR Configuration', category: 'Software', status: 'Verified' },
        { id: 'REQ-003', title: 'Inspection Logic', category: 'Functional', status: 'Verified' },
        { id: 'REQ-004', title: 'Sensor Mounting', category: 'Hardware', status: 'Verified' },
        { id: 'REQ-005', title: 'System Testing', category: 'Testing', status: 'Verified' },
      ]
      : [
        { id: 'REQ-001', title: 'Camera Integration', category: 'Hardware', status: 'Verified' },
        { id: 'REQ-002', title: 'OCR Configuration', category: 'Software', status: 'Verified' },
        { id: 'REQ-003', title: 'Inspection Logic', category: 'Functional', status: 'Implemented' },
        { id: 'REQ-004', title: 'Sensor Mounting', category: 'Hardware', status: 'Verified' },
        { id: 'REQ-005', title: 'System Testing', category: 'Testing', status: 'Verified' },
      ];

  const workItems =
    testMode === 'ready'
      ? [
        { id: 'WI-001', title: 'Camera Installation', discipline: 'Hardware', plannedHrs: 3, actualHrs: 3, status: 'Completed' },
        { id: 'WI-002', title: 'PLC Integration', discipline: 'Software', plannedHrs: 4, actualHrs: 4, status: 'Completed' },
        { id: 'WI-003', title: 'Inspection Logic Development', discipline: 'Software', plannedHrs: 3, actualHrs: 3, status: 'Completed' },
        { id: 'WI-004', title: 'Sensor Installation', discipline: 'Hardware', plannedHrs: 2, actualHrs: 2, status: 'Completed' },
        { id: 'WI-005', title: 'System Testing', discipline: 'Software', plannedHrs: 4, actualHrs: 4, status: 'Completed' },
      ]
      : [
        { id: 'WI-001', title: 'Camera Installation', discipline: 'Hardware', plannedHrs: 3, actualHrs: 3, status: 'Completed' },
        { id: 'WI-002', title: 'PLC Integration', discipline: 'Software', plannedHrs: 4, actualHrs: undefined, status: 'In Progress' },
        { id: 'WI-003', title: 'Inspection Logic Development', discipline: 'Software', plannedHrs: 3, actualHrs: 3, status: 'Completed' },
        { id: 'WI-004', title: 'Sensor Installation', discipline: 'Hardware', plannedHrs: 2, actualHrs: undefined, status: 'Blocked' },
        { id: 'WI-005', title: 'System Testing', discipline: 'Software', plannedHrs: 4, actualHrs: 4, status: 'Completed' },
      ];

  const verifiedReqs = reqs.filter((r) => r.status === 'Verified').length;
  const completedWork = workItems.filter((w) => w.status === 'Completed').length;
  const pendingWork = workItems.filter((w) => w.status !== 'Completed').length;

  const condWorkExists = workItems.length > 0;
  const condAllWorkDone = condWorkExists && pendingWork === 0;
  const condAllReqsVerified = reqs.length > 0 && verifiedReqs === reqs.length;
  const isReady = condWorkExists && condAllWorkDone && condAllReqsVerified;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-bold text-[#003985]">Completion</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={planType}
            onChange={(e) => setPlanType(e.target.value as PlanType)}
            className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2 text-xs font-semibold text-[#003985]"
          >
            <option value="New Project">New Project</option>
            <option value="Existing Serialized Product">Existing Serialized Product</option>
          </select>
          <select
            value={testMode}
            onChange={(e) => {
              setTestMode(e.target.value as 'ready' | 'incomplete');
              setPlanStatus('In Progress');
            }}
            className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2 text-xs font-semibold text-[#003985]"
          >
            <option value="ready">Demo: Ready State</option>
            <option value="incomplete">Demo: Incomplete State</option>
          </select>
          {planStatus !== 'Completed' && (
            <button
              type="button"
              disabled={!isReady}
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#d85b14] disabled:opacity-50"
            >
              <ClipboardCheck size={14} /> Complete Plan
            </button>
          )}
        </div>
      </div>

      {planStatus === 'Completed' && (
        <div className="flex items-center gap-2 rounded-[8px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 size={16} /> Planning Plan successfully completed.
        </div>
      )}

      {/* 6 Overview Cards */}
      <KpiCards
        items={[
          { label: 'Active Requirements', value: reqs.length, Icon: ClipboardList, tone: 'blue' },
          { label: 'Verified Requirements', value: verifiedReqs, Icon: ShieldCheck, tone: 'purple' },
          { label: 'Active Work Items', value: workItems.length, Icon: Layers, tone: 'gray' },
          { label: 'Completed Work', value: completedWork, Icon: CheckCircle2, tone: 'green' },
          { label: 'Pending Work', value: pendingWork, Icon: Hourglass, tone: 'orange' },
          { label: 'Readiness', value: isReady ? 'Ready' : 'Not Ready', Icon: TrendingUp, tone: isReady ? 'green' : 'red' },
        ]}
      />

      {/* Completion Checklist */}
      <div className="rounded-[14px] border border-[#E6E8EC] bg-white shadow-sm p-4 text-xs space-y-2">
        <h3 className="text-sm font-bold text-[#003985]">Completion Checklist</h3>
        {[
          { label: 'At least one active work item exists', ok: condWorkExists, detail: `${workItems.length} active` },
          { label: 'All active work items are Completed', ok: condAllWorkDone, detail: `${completedWork} / ${workItems.length} completed` },
          { label: 'All active requirements are Verified', ok: condAllReqsVerified, detail: `${verifiedReqs} / ${reqs.length} verified` },
        ].map((row) => (
          <div key={row.label} className="flex items-center justify-between rounded-lg border border-[#E6E8EC] px-3 py-2">
            <span className="font-semibold text-[#003985]">{row.label}</span>
            <div className="flex items-center gap-2">
              <span className="text-[#555555]">{row.detail}</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${row.ok ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                  }`}
              >
                {row.ok ? <CheckCircle2 size={10} /> : <AlertTriangle size={10} />}
                {row.ok ? 'Satisfied' : 'Incomplete'}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Requirements & Daily Work Preview Tables */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
          <div className="border-b border-[#D4D4D4] bg-white px-4 py-2.5 text-sm font-bold text-[#003985]">
            Requirements Completion
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
              <tr className="divide-x divide-[#D4D4D4]">
                <th className="px-3 py-2.5">ID</th>
                <th className="px-3 py-2.5">Title</th>
                <th className="px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4D4D4] bg-[#FFFFFF]">
              {reqs.map((r) => (
                <tr key={r.id} className="transition hover:bg-[#F4F6F9]/70">
                  <td className="px-3 py-2.5 font-semibold text-black">{r.id}</td>
                  <td className="px-3 py-2.5">{r.title}</td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${r.status === 'Verified' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
          <div className="border-b border-[#D4D4D4] bg-white px-4 py-2.5 text-sm font-bold text-[#003985]">
            Daily Work Completion
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
              <tr className="divide-x divide-[#D4D4D4]">
                <th className="px-3 py-2.5">ID</th>
                <th className="px-3 py-2.5">Work Item</th>
                <th className="px-3 py-2.5">Actual Hrs</th>
                <th className="px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4D4D4] bg-[#FFFFFF]">
              {workItems.map((w) => (
                <tr key={w.id} className="transition hover:bg-[#F4F6F9]/70">
                  <td className="px-3 py-2.5 font-semibold text-black">{w.id}</td>
                  <td className="px-3 py-2.5">{w.title}</td>
                  <td className="px-3 py-2.5 text-black">{w.actualHrs !== undefined ? `${w.actualHrs}h` : '—'}</td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${w.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                      {w.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Handoff Information */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 text-xs">
        {planType === 'New Project' ? (
          <div className="rounded-[14px] border border-[#E6E8EC] bg-white shadow-sm p-4 space-y-1.5">
            <h3 className="text-sm font-bold text-[#003985] flex items-center gap-1.5">
              <FolderKanban size={15} /> Project Handoff
            </h3>
            <p className="text-[#555555]">
              After successful Planning completion, the corresponding Projects record is created or reused.
            </p>
            <div><strong>Plan Reference:</strong> PLAN-2026-001</div>
            <div><strong>Handoff Status:</strong> {planStatus === 'Completed' ? 'Completed (Demo)' : 'Pending Plan Completion'}</div>
            {planStatus === 'Completed' && <div><strong>Returned Project ID:</strong> PRJ-2026-019</div>}
          </div>
        ) : (
          <div className="rounded-[14px] border border-[#E6E8EC] bg-white shadow-sm p-4 space-y-1.5">
            <h3 className="text-sm font-bold text-[#003985]">Existing Serialized Product Workflow</h3>
            <p className="text-[#555555]">
              This Planning Plan belongs to an existing serialized product workflow. A standalone Project record is not created through this completion handoff.
            </p>
          </div>
        )}

        <div className="rounded-[14px] border border-[#E6E8EC] bg-white shadow-sm p-4 space-y-1.5">
          <h3 className="text-sm font-bold text-[#003985] flex items-center gap-1.5">
            <Factory size={15} /> Manufacturing Handoff (Informational)
          </h3>
          <p className="text-[#555555]">
            Once this Planning Plan is completed and eligible, it can be selected as a source when creating a Production Order in Manufacturing.
          </p>
          <div><strong>Plan Reference:</strong> PLAN-2026-001 · <strong>Status:</strong> {planStatus}</div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
              <h4 className="text-lg font-bold text-[#003985]">Complete Planning Plan?</h4>
              <button type="button" onClick={() => setConfirmOpen(false)} aria-label="Close modal" className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#003985]"><X size={16} /></button>
            </div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
              Plan Information
            </div>
            <div className="space-y-4 px-6 py-5 text-xs">
              <div className="rounded-lg border border-[#E6E8EC] bg-white p-3 space-y-1">
                <div><strong>Plan:</strong> PLAN-2026-001 · Inspection Machine Configuration</div>
                <div><strong>Plan Type:</strong> {planType}</div>
                <div><strong>Requirements Verified:</strong> {verifiedReqs} / {reqs.length}</div>
                <div><strong>Work Items Completed:</strong> {completedWork} / {workItems.length}</div>
              </div>
              <p>All mandatory Planning completion conditions have been satisfied. Are you sure you want to complete this plan?</p>
              <div className="-mx-6 -mb-5 flex justify-end gap-3 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4">
                <button type="button" onClick={() => setConfirmOpen(false)} className="rounded-lg px-4 py-2 font-semibold text-slate-600 transition hover:bg-slate-100">Cancel</button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isReady) return;
                    setPlanStatus('Completed');
                    setConfirmOpen(false);
                  }}
                  className="rounded-lg bg-emerald-600 px-5 py-2 font-semibold text-white transition hover:brightness-95"
                >
                  Confirm Completion
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Completion;