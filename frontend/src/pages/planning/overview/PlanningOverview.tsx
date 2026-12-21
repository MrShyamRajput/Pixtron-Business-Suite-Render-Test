import { useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  RefreshCw,
  Ban,
  TrendingUp,
  Layers,
  LayoutDashboard,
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

function PanelTitle({ Icon, title, tone }: { Icon: LucideIcon; title: string; tone: keyof typeof TONES }) {
  const [bg, fg] = TONES[tone];
  return (
    <div className="mb-3 flex items-center gap-2.5 border-b border-[#EEF0F3] pb-3">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: bg, color: fg }}>
        <Icon className="h-4 w-4" />
      </span>
      <h3 className="text-sm font-bold text-[#003985]">{title}</h3>
    </div>
  );
}

function StatTiles({ items }: { items: [string, number, keyof typeof TONES][] }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map(([label, value, tone]) => (
        <div key={label} className="rounded-xl px-2 py-2.5 text-center" style={{ background: TONES[tone][0], color: TONES[tone][1] }}>
          <div className="text-xl font-bold tabular-nums">{value}</div>
          <div className="text-[10px] font-semibold">{label}</div>
        </div>
      ))}
    </div>
  );
}

function Rows({ items }: { items: [string, string | number][] }) {
  return (
    <dl className="divide-y divide-[#F0F2F5]">
      {items.map(([label, value]) => (
        <div key={label} className="flex items-center justify-between gap-3 py-2">
          <dt className="text-[#6B7280]">{label}</dt>
          <dd className="text-right font-semibold text-[#003985]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

type WorkflowType = 'New Project' | 'Existing Serialized Product';

export function PlanningOverview() {
  const [workflowType, setWorkflowType] = useState<WorkflowType>('New Project');
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 450);
  };

  // Sample demonstration data
  const plan = {
    id: 'PLAN-001',
    name: 'Camera Inspection System',
    status: 'In Progress',
    salesOrder: 'SO-2026-001',
    customer: 'ABC Manufacturing',
    product: 'Inspectra',
    serialNumber: workflowType === 'Existing Serialized Product' ? 'SN-INS-2026-041' : undefined,
    createdDate: '2026-12-01',
    plannedStart: '2026-12-05',
    targetDeadline: '2026-12-28',
    workingDays: 18,
    swCapacityHrs: 8,
    hwCapacityHrs: 6,
    scheduleStatus: 'Active',
  };

  const reqs = { total: 6, draft: 1, approved: 2, rejected: 0, implemented: 2, verified: 1 };
  const work = { total: 10, planned: 2, inProgress: 3, blocked: 1, completed: 4, cancelled: 0 };
  const progressPct = Math.round((work.completed / Math.max(1, work.total - work.cancelled)) * 100);

  const stages =
    workflowType === 'Existing Serialized Product'
      ? ['Customization', 'Requirements', 'Schedule', 'Daily Work', 'Completion']
      : ['Requirements', 'Schedule', 'Daily Work', 'Completion'];

  const alerts = [
    ...(reqs.draft > 0
      ? [{ stage: 'Requirements', text: `${reqs.draft} requirement(s) still in Draft — approval pending before scheduling.` }]
      : []),
    ...(work.blocked > 0
      ? [{ stage: 'Daily Work', text: `${work.blocked} work item is Blocked (awaiting optical sensor delivery).` }]
      : []),
    { stage: 'Completion', text: 'Completion criteria not fulfilled: all active work items must be completed and requirements verified.' },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <LayoutDashboard className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-bold text-[#003985]">Planning Overview</h1>
          <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#003985]">{plan.id}</span>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">{plan.status}</span>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={workflowType}
            onChange={(e) => setWorkflowType(e.target.value as WorkflowType)}
            className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2 text-xs font-semibold text-[#003985]"
          >
            <option value="New Project">Workflow: New Project</option>
            <option value="Existing Serialized Product">Workflow: Existing Serialized Product</option>
          </select>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3]"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      <KpiCards
        items={[
          { label: 'Total Requirements', value: reqs.total, Icon: ClipboardList, tone: 'blue' },
          { label: 'Work Items', value: work.total, Icon: Layers, tone: 'gray' },
          { label: 'Blocked Work', value: work.blocked, Icon: Ban, tone: 'red' },
          { label: 'Overall Progress', value: `${progressPct}%`, Icon: TrendingUp, tone: 'green' },
        ]}
      />

      {/* Plan Information + Workflow Progress */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E6E8EC] bg-white p-5 shadow-sm transition-shadow hover:shadow-md text-xs lg:col-span-7">
          <PanelTitle Icon={ClipboardList} tone="blue" title="Plan Information" />
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {[
              ['Plan Reference', plan.id],
              ['Plan Name', plan.name],
              ['Workflow Type', workflowType],
              ['Sales Order', plan.salesOrder],
              ['Customer', plan.customer],
              ['Product', plan.product],
              ...(plan.serialNumber ? [['Serial Number', plan.serialNumber]] : []),
              ['Planned Start', plan.plannedStart],
              ['Target Deadline', plan.targetDeadline],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-[#F6F8FC] px-3 py-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280]">{label}</div>
                <div className="mt-0.5 font-bold text-[#003985]">{value}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6E8EC] bg-white p-5 shadow-sm transition-shadow hover:shadow-md text-xs lg:col-span-5">
          <PanelTitle Icon={TrendingUp} tone="purple" title="Workflow Progress" />
          <div className="space-y-2">
            {stages.map((st, idx) => {
              const done = idx < stages.length - 2;
              const current = idx === stages.length - 2;
              return (
                <div key={st} className="flex items-center justify-between rounded-xl border border-[#E6E8EC] px-3 py-2">
                  <span className="flex items-center gap-2.5 font-semibold text-[#003985]">
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${done ? 'bg-emerald-600 text-white' : current ? 'bg-[#ED691D] text-white' : 'bg-slate-200 text-slate-600'}`}>
                      {done ? '✓' : idx + 1}
                    </span>
                    {st}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${done ? 'bg-emerald-100 text-emerald-700' : current ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-500'
                      }`}
                  >
                    {done ? 'Completed' : current ? 'Current' : 'Pending'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Requirements + Schedule + Daily Work */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E6E8EC] bg-white p-5 shadow-sm transition-shadow hover:shadow-md text-xs space-y-3">
          <PanelTitle Icon={ClipboardList} tone="blue" title="Requirements Summary" />
          <StatTiles
            items={[
              ['Total', reqs.total, 'blue'], ['Draft', reqs.draft, 'gray'], ['Approved', reqs.approved, 'green'],
              ['Rejected', reqs.rejected, 'red'], ['Implemented', reqs.implemented, 'orange'], ['Verified', reqs.verified, 'purple'],
            ]}
          />
        </div>

        <div className="rounded-2xl border border-[#E6E8EC] bg-white p-5 shadow-sm transition-shadow hover:shadow-md text-xs space-y-2">
          <PanelTitle Icon={CalendarDays} tone="orange" title="Schedule Summary" />
          <Rows
            items={[
              ['Planned Start', plan.plannedStart], ['Target Deadline', plan.targetDeadline], ['Working Days', `${plan.workingDays} days`],
              ['Software Capacity', `${plan.swCapacityHrs} hrs/day`], ['Hardware Capacity', `${plan.hwCapacityHrs} hrs/day`], ['Schedule Status', plan.scheduleStatus],
            ]}
          />
        </div>

        <div className="rounded-2xl border border-[#E6E8EC] bg-white p-5 shadow-sm transition-shadow hover:shadow-md text-xs space-y-3">
          <PanelTitle Icon={Clock} tone="green" title="Daily Work Summary" />
          <StatTiles
            items={[
              ['Total', work.total, 'blue'], ['Planned', work.planned, 'gray'], ['In Progress', work.inProgress, 'orange'],
              ['Blocked', work.blocked, 'red'], ['Completed', work.completed, 'green'], ['Cancelled', work.cancelled, 'purple'],
            ]}
          />
          <div>
            <div className="mb-1 flex justify-between text-[11px] font-semibold">
              <span>Overall Progress</span>
              <span>{progressPct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#F4F6F9]">
              <div className="h-2 rounded-full bg-[#ED691D]" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Pending Actions & Completion Readiness */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 text-xs">
        <div className="rounded-2xl border border-[#E6E8EC] bg-white p-5 shadow-sm transition-shadow hover:shadow-md space-y-2">
          <PanelTitle Icon={AlertTriangle} tone="orange" title="Pending Actions & Alerts" />
          {alerts.map((a, i) => (
            <div key={i} className="rounded-xl border-l-4 border-l-[#ED691D] bg-amber-50 px-3 py-2.5 text-amber-900">
              <strong>{a.stage}:</strong> {a.text}
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-[#E6E8EC] bg-white p-5 shadow-sm transition-shadow hover:shadow-md space-y-2">
          <PanelTitle Icon={CheckCircle2} tone="green" title="Completion Readiness" />
          <div className="space-y-1.5">
            <div className="rounded-xl bg-emerald-50 px-3 py-2.5 text-emerald-800">✓ At least one active work item exists ({work.total})</div>
            <div className="rounded-xl bg-amber-50 px-3 py-2.5 text-amber-800">✕ All active work items completed ({work.completed} / {work.total})</div>
            <div className="rounded-xl bg-amber-50 px-3 py-2.5 text-amber-800">✕ All active requirements verified ({reqs.verified} / {reqs.total})</div>
            <div className="rounded-xl bg-amber-50 px-3 py-2.5 text-amber-800">✕ Completion summary pending</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PlanningOverview;