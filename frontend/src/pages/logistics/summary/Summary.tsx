import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  IndianRupee,
  LayoutDashboard,
  Package,
  RefreshCw,
  Repeat,
  Send,
  TrendingUp,
  Truck,
  Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { INITIAL_SHIPMENTS } from '../shipment-board/shipmentBoardData';

/* ---------- KPI cards (Employees / Planning Overview design) ---------- */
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
}

const GRID: Record<number, string> = {
  4: 'sm:grid-cols-2 lg:grid-cols-4',
  5: 'sm:grid-cols-3 lg:grid-cols-5',
};

function KpiCards({ items }: { items: KpiItem[] }) {
  return (
    <div className={`grid grid-cols-1 gap-4 ${GRID[items.length] ?? GRID[4]}`}>
      {items.map(({ label, value, Icon, tone }) => {
        const [bg, fg] = TONES[tone];
        return (
          <div
            key={label}
            style={{ background: bg, color: fg }}
            className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-[14px] border-2 border-transparent p-5 shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-3 -right-2 opacity-15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-30 motion-reduce:transition-none">
              <Icon className="h-20 w-20" />
            </span>
            <div className={`font-bold leading-tight tabular-nums ${typeof value === 'number' ? 'text-3xl' : 'text-xl'}`}>{value}</div>
            <div className="mt-2 text-xs font-semibold">{label}</div>
          </div>
        );
      })}
    </div>
  );
}

function Panel({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`rounded-2xl border border-[#E6E8EC] bg-white p-5 text-xs shadow-sm transition-shadow hover:shadow-md ${className}`}>
      {children}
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

function StatTiles({ items, cols = 3 }: { items: [string, number | string, keyof typeof TONES][]; cols?: 2 | 3 }) {
  return (
    <div className={`grid gap-2 ${cols === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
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

// Static demo figures (same values as before)
const EXCEPTION_STATS = { total: 5, open: 4, resolved: 1 };
const FREIGHT_STATS = { inrTotal: 7500, submittedCount: 1, submittedAmount: 1800, draftCount: 2, draftAmount: 5700 };
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export function Summary() {
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('2026-12-16 11:05:00');

  const handleRefresh = () => {
    setRefreshing(true);
    setTimeout(() => {
      setLastUpdated(new Date().toLocaleString('en-IN'));
      setRefreshing(false);
    }, 500);
  };

  const totalShipments = INITIAL_SHIPMENTS.length;
  const outboundCount = INITIAL_SHIPMENTS.filter((s) => s.shipmentType === 'Outbound').length;
  const inboundCount = INITIAL_SHIPMENTS.filter((s) => s.shipmentType === 'Inbound').length;
  const transferCount = INITIAL_SHIPMENTS.filter((s) => s.shipmentType === 'Inter-Warehouse').length;
  const serviceCount = INITIAL_SHIPMENTS.filter((s) => s.shipmentType === 'Service Parts').length;
  const lateCount = INITIAL_SHIPMENTS.filter((s) => s.isLate).length;
  const shipmentExceptions = INITIAL_SHIPMENTS.reduce((n, s) => n + s.openExceptions, 0);

  const statusCounts = INITIAL_SHIPMENTS.reduce<Record<string, number>>((acc, s) => {
    acc[s.status] = (acc[s.status] ?? 0) + 1;
    return acc;
  }, {});

  const pendingHandoffs = INITIAL_SHIPMENTS.filter(
    (s) => s.pendingHandoff && s.pendingHandoff !== 'None'
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <LayoutDashboard className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Logistics Summary</h1>
            <p className="text-xs text-[#5C5C5C]">
              Monitor shipment operations, transportation performance, exceptions, freight costs and pending handoffs.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 text-[11px] text-[#5C5C5C]">
            <Clock size={12} /> Last Updated: {lastUpdated}
          </span>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#F3F3F3] hover:shadow-md active:translate-y-0 active:scale-95 disabled:opacity-50"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Shipment Overview */}
      <KpiCards
        items={[
          { label: 'Total Shipments', value: totalShipments, Icon: Truck, tone: 'blue' },
          { label: 'Outbound Shipments', value: outboundCount, Icon: ArrowUpRight, tone: 'green' },
          { label: 'Inbound Shipments', value: inboundCount, Icon: ArrowDownLeft, tone: 'orange' },
          { label: 'Inventory Transfers', value: transferCount, Icon: Repeat, tone: 'purple' },
          { label: 'Service Part Shipments', value: serviceCount, Icon: Wrench, tone: 'gray' },
        ]}
      />

      {/* Shipment Analytics */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel className="lg:col-span-7">
          <PanelTitle Icon={TrendingUp} tone="blue" title="Shipment Status Distribution" />
          <div className="space-y-3">
            {Object.entries(statusCounts).map(([status, count]) => {
              const pct = Math.round((count / Math.max(1, totalShipments)) * 100);
              return (
                <div key={status}>
                  <div className="mb-1 flex justify-between">
                    <span className="font-semibold text-[#003985]">{status}</span>
                    <span className="text-[#6B7280]">{count} ({pct}%)</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#F4F6F9]">
                    <div className="h-2 rounded-full bg-[#003985] transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel className="space-y-3 lg:col-span-5">
          <PanelTitle Icon={Package} tone="purple" title="Shipment Type Distribution" />
          <StatTiles
            cols={2}
            items={[
              ['Outbound (Sales)', outboundCount, 'green'],
              ['Inbound (Purchase)', inboundCount, 'orange'],
              ['Inventory Transfers', transferCount, 'purple'],
              ['Service Parts', serviceCount, 'gray'],
            ]}
          />
        </Panel>
      </div>

      {/* Operational Monitoring: Exceptions + Pending Handoffs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel className="space-y-3 lg:col-span-5">
          <PanelTitle Icon={AlertTriangle} tone="orange" title="Exception Summary" />
          <StatTiles
            items={[
              ['Total', EXCEPTION_STATS.total, 'blue'],
              ['Open', EXCEPTION_STATS.open, 'red'],
              ['Resolved', EXCEPTION_STATS.resolved, 'green'],
            ]}
          />
          <Rows
            items={[
              ['Late Shipments', lateCount],
              ['Open Exceptions on Shipments', shipmentExceptions],
            ]}
          />
        </Panel>

        <Panel className="lg:col-span-7">
          <PanelTitle Icon={Send} tone="blue" title="Pending Handoffs" />
          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table className="w-full min-w-[480px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2.5">Shipment Ref</th>
                  <th className="px-3 py-2.5">Source Module</th>
                  <th className="px-3 py-2.5">Source Ref</th>
                  <th className="px-3 py-2.5">Pending Handoff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {pendingHandoffs.map((h) => (
                  <tr key={h.id} className="transition hover:bg-[#F4F6F9]/80">
                    <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-black">{h.shipmentReference}</td>
                    <td className="px-3 py-2.5 text-black">{h.sourceModule}</td>
                    <td className="px-3 py-2.5 text-black">{h.sourceReference}</td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D4D4] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#333333]">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        {h.pendingHandoff}
                      </span>
                    </td>
                  </tr>
                ))}
                {pendingHandoffs.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-[#6B7280]">No pending handoffs.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      {/* Financial Overview: Freight Cost Summary */}
      <Panel className="space-y-3">
        <PanelTitle Icon={IndianRupee} tone="green" title="Freight Cost Summary (Currency-wise)" />
        <StatTiles
          items={[
            ['INR Recorded Freight', inr(FREIGHT_STATS.inrTotal), 'blue'],
            [`Submitted to Finance (${FREIGHT_STATS.submittedCount} Record)`, inr(FREIGHT_STATS.submittedAmount), 'green'],
            [`Draft / Pending Submission (${FREIGHT_STATS.draftCount} Records)`, inr(FREIGHT_STATS.draftAmount), 'orange'],
          ]}
        />
      </Panel>

      {/* Traceability Note */}
      <div className="flex items-center gap-3 rounded-2xl border border-[#E6E8EC] bg-white p-4 text-xs text-[#555555] shadow-sm">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E6F1FB] text-[#0C447C]">
          <CheckCircle2 size={16} />
        </span>
        <span>
          For shipment-specific chronological history and owner-module traceability, open any shipment in{' '}
          <strong className="text-[#003985]">Shipment Board → Shipment Workspace</strong>.
        </span>
      </div>
    </div>
  );
}

export default Summary;