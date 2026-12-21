import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Columns3,
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  Eye,
  Gauge,
  Lock,
  MoreVertical,
  Printer,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type { CompanyProfileData } from './Settings';
import { LiveSettingsPanel } from './LiveSettings';

/* ==========================================================================
   SAMPLE CONFIGURATION
   All plans, prices, limits, usage and invoices below are ILLUSTRATIVE SAMPLE
   DATA. They are not actual Pixtron commercial terms. Edit freely.
   ========================================================================== */

type PlanId = 'basic' | 'professional' | 'enterprise';
type Cycle = 'monthly' | 'yearly';
type ResourceKey = 'users' | 'storage' | 'projects' | 'leads' | 'contacts';
type PayStatus = 'Paid' | 'Pending' | 'Failed' | 'Refunded';
type SubStatus = 'Active' | 'Expiring Soon' | 'Expired' | 'Suspended' | 'Cancelled';
type Role = 'Company Administrator' | 'Finance Manager' | 'Sales Executive';

interface Plan {
  id: PlanId;
  name: string;
  rank: number;
  tagline: string;
  price: Record<Cycle, number>;
  limits: Record<ResourceKey, number>;
  features: Record<string, boolean | string>;
}

const GST_RATE = 0.18; // sample tax rate

const FEATURES = [
  'CRM Access',
  'Lead Management',
  'Sales Management',
  'Quotations',
  'Sales Orders',
  'Inventory',
  'Project Management',
  'HR Management',
  'Reports',
  'Document Storage',
  'Support',
];

const PLANS: Record<PlanId, Plan> = {
  basic: {
    id: 'basic',
    name: 'Basic',
    rank: 1,
    tagline: 'Core CRM for small teams getting started with leads and quotations.',
    price: { monthly: 800, yearly: 8000 },
    limits: { users: 10, storage: 25, projects: 10, leads: 300, contacts: 2000 },
    features: {
      'CRM Access': true,
      'Lead Management': 'Limited',
      'Sales Management': true,
      Quotations: true,
      'Sales Orders': false,
      Inventory: false,
      'Project Management': false,
      'HR Management': false,
      Reports: 'Basic',
      'Document Storage': true,
      Support: 'Standard',
    },
  },
  professional: {
    id: 'professional',
    name: 'Professional',
    rank: 2,
    tagline: 'Full sales, inventory, project and HR workflows for growing companies.',
    price: { monthly: 2500, yearly: 24000 },
    limits: { users: 50, storage: 100, projects: 30, leads: 1000, contacts: 10000 },
    features: {
      'CRM Access': true,
      'Lead Management': true,
      'Sales Management': true,
      Quotations: true,
      'Sales Orders': true,
      Inventory: true,
      'Project Management': true,
      'HR Management': true,
      Reports: 'Advanced',
      'Document Storage': true,
      Support: 'Priority',
    },
  },
  enterprise: {
    id: 'enterprise',
    name: 'Enterprise',
    rank: 3,
    tagline: 'High-capacity plan for large organizations with dedicated support.',
    price: { monthly: 6000, yearly: 60000 },
    limits: { users: 200, storage: 500, projects: 150, leads: 5000, contacts: 50000 },
    features: {
      'CRM Access': true,
      'Lead Management': true,
      'Sales Management': true,
      Quotations: true,
      'Sales Orders': true,
      Inventory: true,
      'Project Management': true,
      'HR Management': true,
      Reports: 'Advanced',
      'Document Storage': 'Extended',
      Support: 'Dedicated',
    },
  },
};
const PLAN_ORDER: PlanId[] = ['basic', 'professional', 'enterprise'];

const RESOURCES: { key: ResourceKey; label: string; unit: string }[] = [
  { key: 'users', label: 'User Accounts', unit: 'users' },
  { key: 'storage', label: 'Storage Capacity', unit: 'GB' },
  { key: 'projects', label: 'Active Projects', unit: 'projects' },
  { key: 'leads', label: 'Monthly Leads', unit: 'leads' },
  { key: 'contacts', label: 'Contacts', unit: 'contacts' },
];

/** Current consumption (sample, configurable). */
const SAMPLE_USAGE: Record<ResourceKey, number> = {
  users: 25,
  storage: 75,
  projects: 18,
  leads: 800,
  contacts: 6200,
};

const WARN: Record<ResourceKey, { near: string; limit: string }> = {
  users: {
    near: 'Your user allocation is approaching its limit.',
    limit: 'You have reached your user limit.',
  },
  storage: {
    near: 'Your storage usage is above 90%.',
    limit: 'Your storage is full.',
  },
  projects: {
    near: 'Your active project count is approaching its limit.',
    limit: 'You have reached your active project limit.',
  },
  leads: {
    near: 'Your monthly lead usage is approaching its limit.',
    limit: 'You have reached your monthly lead limit.',
  },
  contacts: {
    near: 'Your contact count is approaching its limit.',
    limit: 'You have reached your contact limit.',
  },
};

const PERMS: Record<Role, { view: boolean; billing: boolean; manage: boolean }> = {
  'Company Administrator': { view: true, billing: true, manage: true },
  'Finance Manager': { view: true, billing: true, manage: false },
  'Sales Executive': { view: false, billing: false, manage: false },
};

interface Sub {
  id: string;
  planId: PlanId;
  cycle: Cycle;
  start: string;
  expiry: string;
  autoRenew: boolean;
  flag: 'ok' | 'suspended' | 'cancelled';
}

interface Invoice {
  id: string;
  date: string;
  planName: string;
  cycle: Cycle;
  amount: number;
  tax: number;
  total: number;
  method: string;
  status: PayStatus;
  txn: string;
  paidOn: string;
  periodStart: string;
  periodEnd: string;
}

const INITIAL_SUB: Sub = {
  id: 'SUB-SAMPLE-0001',
  planId: 'professional',
  cycle: 'yearly',
  start: '2026-04-01',
  expiry: '2027-03-31',
  autoRenew: true,
  flag: 'ok',
};

/* ==========================================================================
   HELPERS
   ========================================================================== */

const pad = (n: number, l = 2) => String(n).padStart(l, '0');
const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (iso: string) => new Date(`${iso}T00:00:00`);
const todayIso = () => toIso(new Date());
const addDays = (iso: string, n: number) => {
  const d = parse(iso);
  d.setDate(d.getDate() + n);
  return toIso(d);
};
const diffDays = (a: string, b: string) =>
  Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
const addPeriod = (start: string, cycle: Cycle) => {
  const d = parse(start);
  if (cycle === 'yearly') d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  d.setDate(d.getDate() - 1);
  return toIso(d);
};
const fmt = (iso?: string) =>
  iso ? parse(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const cycleLabel = (c: Cycle) => (c === 'yearly' ? 'Yearly' : 'Monthly');
const pct = (used: number, total: number) => (total > 0 ? Math.min(100, (used / total) * 100) : 0);

type UsageLevel = 'normal' | 'high' | 'near' | 'limit';
const levelOf = (p: number): UsageLevel => (p >= 100 ? 'limit' : p >= 90 ? 'near' : p >= 75 ? 'high' : 'normal');
const LEVEL_UI: Record<UsageLevel, { label: string; bar: string; text: string }> = {
  normal: { label: 'Normal Usage', bar: 'bg-[#003985]', text: 'text-[#003985]' },
  high: { label: 'High Usage', bar: 'bg-amber-500', text: 'text-amber-600' },
  near: { label: 'Near Limit', bar: 'bg-[#ED691D]', text: 'text-[#ED691D]' },
  limit: { label: 'Limit Reached', bar: 'bg-red-600', text: 'text-red-600' },
};

const featureLabel = (v: boolean | string) => (v === true ? 'Included' : v === false ? 'Not included' : v);

const STATUS_UI: Record<SubStatus, string> = {
  Active: 'bg-emerald-100 text-emerald-700',
  'Expiring Soon': 'bg-amber-100 text-amber-700',
  Expired: 'bg-red-100 text-red-700',
  Suspended: 'bg-purple-100 text-purple-700',
  Cancelled: 'bg-slate-200 text-slate-700',
};
const STATUS_INFO: Record<SubStatus, string> = {
  Active: 'Subscription is currently valid.',
  'Expiring Soon': 'Subscription is approaching its expiry date.',
  Expired: 'The subscription validity has ended.',
  Suspended: 'Access has been suspended according to the subscription policy.',
  Cancelled: 'The subscription has been cancelled. Access continues until expiry.',
};
const PAY_UI: Record<PayStatus, string> = {
  Paid: 'bg-emerald-100 text-emerald-700',
  Pending: 'bg-amber-100 text-amber-700',
  Failed: 'bg-red-100 text-red-700',
  Refunded: 'bg-sky-100 text-sky-700',
};

function deriveStatus(sub: Sub, days: number, alertDays: number): SubStatus {
  if (sub.flag === 'suspended') return 'Suspended';
  if (days < 0) return 'Expired';
  if (sub.flag === 'cancelled') return 'Cancelled';
  if (days <= alertDays) return 'Expiring Soon';
  return 'Active';
}

function buildSampleInvoices(): Invoice[] {
  const list: Invoice[] = [];
  const methods = ['UPI', 'Credit Card', 'Net Banking', 'Bank Transfer'];
  let n = 1;
  const push = (date: string, planId: PlanId, cycle: Cycle, status: PayStatus) => {
    const amount = PLANS[planId].price[cycle];
    const tax = Math.round(amount * GST_RATE);
    const compact = date.replace(/-/g, '');
    const settled = status === 'Paid' || status === 'Refunded';
    list.push({
      id: `SUB-INV-${pad(n, 4)}`,
      date,
      planName: PLANS[planId].name,
      cycle,
      amount,
      tax,
      total: amount + tax,
      method: methods[n % methods.length],
      status,
      txn: settled ? `TXN${compact}${pad(n, 3)}` : '',
      paidOn: settled ? date : '',
      periodStart: date,
      periodEnd: addPeriod(date, cycle),
    });
    n += 1;
  };
  const months = ['2025-06', '2025-07', '2025-08', '2025-09', '2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03'];
  months.forEach((m) => {
    const status: PayStatus = m === '2025-09' ? 'Failed' : m === '2025-12' ? 'Refunded' : m === '2026-03' ? 'Pending' : 'Paid';
    push(`${m}-01`, 'basic', 'monthly', status);
  });
  push('2026-04-01', 'professional', 'yearly', 'Paid');
  return list.reverse();
}

/* Minimal dependency-free PDF writer (text only) */
type PdfLine = { t: string; x: number; y: number; s?: number; b?: boolean } | { raw: string };
function makePdf(lines: PdfLine[]): Blob {
  const esc = (t: string) => t.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const content = lines
    .map((l) =>
      'raw' in l ? l.raw : `BT /${l.b ? 'F2' : 'F1'} ${l.s ?? 10} Tf ${l.x} ${l.y} Td (${esc(l.t)}) Tj ET`,
    )
    .join('\n');
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offs: number[] = [];
  objs.forEach((o, i) => {
    offs.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  pdf += offs.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function companyAddress(c: CompanyProfileData) {
  return [c.addressLine1, c.addressLine2, `${c.city}${c.pinCode ? ' - ' + c.pinCode : ''}`, c.state, c.country]
    .filter(Boolean)
    .join(', ');
}

function downloadInvoicePdf(inv: Invoice, c: CompanyProfileData) {
  const t = (s: string) =>
    s.replace(/₹/g, 'Rs. ').replace(/[–—]/g, '-').replace(/[^\x20-\x7E]/g, '');
  const L: PdfLine[] = [];
  let y = 790;
  L.push({ t: t(c.companyName), x: 50, y, s: 16, b: true });
  L.push({ t: 'SUBSCRIPTION INVOICE', x: 380, y, s: 14, b: true });
  y -= 16;
  L.push({ t: t(companyAddress(c)).slice(0, 80), x: 50, y, s: 9 });
  L.push({ t: `Invoice No: ${inv.id}`, x: 380, y, s: 10 });
  y -= 13;
  if (c.gstin) L.push({ t: `GSTIN: ${c.gstin}`, x: 50, y, s: 9 });
  L.push({ t: `Invoice Date: ${t(fmt(inv.date))}`, x: 380, y, s: 10 });
  y -= 13;
  L.push({ t: t(`${c.primaryPhone}  |  ${c.primaryEmail}`), x: 50, y, s: 9 });
  y -= 18;
  L.push({ raw: `0.8 w 50 ${y} m 545 ${y} l S` });
  y -= 24;
  L.push({ t: 'Subscription Details', x: 50, y, s: 11, b: true });
  y -= 18;
  const rows: [string, string][] = [
    ['Plan', `${inv.planName} Plan`],
    ['Billing Cycle', cycleLabel(inv.cycle)],
    ['Subscription Period', `${fmt(inv.periodStart)} to ${fmt(inv.periodEnd)}`],
    ['Plan Amount', inr(inv.amount)],
    ['GST (18%, sample)', inr(inv.tax)],
    ['Total Amount', inr(inv.total)],
  ];
  rows.forEach(([k, v]) => {
    L.push({ t: t(k), x: 50, y, s: 10 });
    L.push({ t: t(v), x: 230, y, s: 10, b: k === 'Total Amount' });
    y -= 16;
  });
  y -= 10;
  L.push({ t: 'Payment Information', x: 50, y, s: 11, b: true });
  y -= 18;
  const pay: [string, string][] = [
    ['Payment Status', inv.status],
    ['Payment Method', inv.method],
    ['Payment Date', inv.paidOn ? fmt(inv.paidOn) : '-'],
    ['Transaction Reference', inv.txn || '-'],
  ];
  pay.forEach(([k, v]) => {
    L.push({ t: t(k), x: 50, y, s: 10 });
    L.push({ t: t(v), x: 230, y, s: 10 });
    y -= 16;
  });
  y -= 20;
  L.push({ t: 'Illustrative sample invoice - not an actual commercial document.', x: 50, y, s: 8 });
  downloadBlob(makePdf(L), `${inv.id}.pdf`);
}

/* ==========================================================================
   SMALL UI PIECES
   ========================================================================== */

const btnOrange =
  'inline-flex items-center justify-center gap-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003985]/40 bg-[#ED691D] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#d65b15] disabled:cursor-not-allowed disabled:opacity-50';
const btnBlue =
  'inline-flex items-center justify-center gap-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003985]/40 bg-[#003985] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#002d6b] disabled:cursor-not-allowed disabled:opacity-50';
const btnGhost =
  'inline-flex items-center justify-center gap-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003985]/40 border border-[#E1E6EF] bg-white px-4 py-2 text-sm font-semibold text-[#003985] transition hover:bg-[#F3F6FB] disabled:cursor-not-allowed disabled:opacity-50';
const inputCls =
  'h-10 w-full rounded-md border border-[#E1E6EF] bg-white px-3 text-sm text-[#1F2A44] focus:border-[#003985] focus:outline-none focus:ring-2 focus:ring-[#003985]/10';

function Modal({
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: 'md' | 'lg' | 'xl';
}) {
  const w = wide === 'xl' ? 'max-w-5xl' : wide === 'lg' ? 'max-w-3xl' : 'max-w-md';
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-3 sm:p-4">
      <div className={`flex max-h-[92vh] w-full ${w} flex-col rounded-xl bg-white shadow-2xl`}>
        <div className="flex shrink-0 items-center justify-between border-b border-[#E1E6EF] px-5 py-3">
          <h3 className="text-sm font-bold text-[#003985]">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-slate-500 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
        {footer && (
          <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-[#E1E6EF] px-5 py-3">{footer}</div>
        )}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: SubStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_UI[status]}`}>
      {status}
    </span>
  );
}

function PayBadge({ status }: { status: PayStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${PAY_UI[status]}`}>
      {status}
    </span>
  );
}

function KV({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-[#5C6B85]">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-medium text-[#1F2A44]">{children || '—'}</dd>
    </div>
  );
}

function SectionCard({
  title,
  icon: Icon,
  action,
  children,
}: {
  title: string;
  icon: typeof Building2;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm">
      <header className="flex items-center justify-between gap-2 border-b border-[#E1E6EF] px-5 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#003985]/10 text-[#003985]">
            <Icon className="h-4 w-4" />
          </span>
          <h3 className="text-sm font-bold text-[#003985]">{title}</h3>
        </div>
        {action}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

function ProgressBar({ value, level }: { value: number; level: UsageLevel }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full transition-all ${LEVEL_UI[level].bar}`} style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  );
}

function Alert({ tone, children }: { tone: 'amber' | 'red' | 'blue' | 'slate'; children: ReactNode }) {
  const map = {
    amber: 'border-amber-200 bg-amber-50 text-amber-800',
    red: 'border-red-200 bg-red-50 text-red-800',
    blue: 'border-[#C9D3E4] bg-[#E6F1FB] text-[#003985]',
    slate: 'border-slate-200 bg-slate-50 text-slate-700',
  };
  return (
    <div className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm ${map[tone]}`}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function RowMenu({ items }: { items: { label: string; icon: typeof Eye; onClick: () => void }[] }) {
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number } | null>(null);
  return (
    <>
      <button
        type="button"
        aria-label="Row options"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const left = Math.max(8, r.right - 190);
          if (r.bottom + 150 > window.innerHeight) setPos({ bottom: window.innerHeight - r.top + 4, left });
          else setPos({ top: r.bottom + 4, left });
        }}
        className="rounded p-1.5 text-[#5C6B85] hover:bg-[#E6F1FB] hover:text-[#003985]"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {pos && (
        <>
          <div className="fixed inset-0 z-[110]" onClick={() => setPos(null)} />
          <div
            style={{ top: pos.top, bottom: pos.bottom, left: pos.left }}
            className="fixed z-[111] w-[190px] rounded-lg border border-[#E1E6EF] bg-white py-1 shadow-xl"
          >
            {items.map((it) => (
              <button
                key={it.label}
                type="button"
                onClick={() => {
                  setPos(null);
                  it.onClick();
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-[#1F2A44] hover:bg-[#E6F1FB]"
              >
                <it.icon className="h-4 w-4 text-[#003985]" />
                {it.label}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}

/* ==========================================================================
   PLAN DETAILS + COMPARISON MODALS
   ========================================================================== */

function PlanDetailsModal({
  plan,
  isCurrent,
  sub,
  onClose,
}: {
  plan: Plan;
  isCurrent: boolean;
  sub: Sub;
  onClose: () => void;
}) {
  return (
    <Modal
      title={`${plan.name} Plan`}
      onClose={onClose}
      wide="lg"
      footer={
        <button type="button" onClick={onClose} className={btnGhost}>
          Close
        </button>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="max-w-lg text-sm text-[#5C6B85]">{plan.tagline}</p>
          {isCurrent && <span className="rounded-full bg-[#003985] px-3 py-0.5 text-xs font-bold text-white">Current plan</span>}
        </div>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <KV label="Monthly price">{inr(plan.price.monthly)} + GST</KV>
          <KV label="Yearly price">{inr(plan.price.yearly)} + GST</KV>
          {isCurrent && <KV label="Billing cycle">{cycleLabel(sub.cycle)}</KV>}
          {isCurrent && <KV label="Valid till">{fmt(sub.expiry)}</KV>}
        </dl>
        <div>
          <h4 className="mb-2 text-sm font-bold text-[#003985]">Usage limits</h4>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {RESOURCES.map((r) => (
              <div key={r.key} className="rounded-lg border border-[#E1E6EF] bg-[#F8FAFD] p-3">
                <p className="text-xs text-[#5C6B85]">{r.label}</p>
                <p className="text-sm font-bold text-[#1F2A44]">
                  {plan.limits[r.key].toLocaleString('en-IN')} {r.unit}
                </p>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h4 className="mb-2 text-sm font-bold text-[#003985]">Included features</h4>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {FEATURES.map((f) => {
              const v = plan.features[f];
              return (
                <li key={f} className="flex items-center gap-2 text-sm">
                  {v ? <Check className="h-4 w-4 text-emerald-600" /> : <X className="h-4 w-4 text-slate-300" />}
                  <span className={v ? 'text-[#1F2A44]' : 'text-slate-400'}>{f}</span>
                  {typeof v === 'string' && (
                    <span className="rounded bg-[#E6F1FB] px-1.5 py-0.5 text-[11px] font-semibold text-[#003985]">{v}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        <p className="text-xs text-slate-400">Illustrative sample plan values, not actual Pixtron pricing or limits.</p>
      </div>
    </Modal>
  );
}

function CompareModal({
  currentId,
  canManage,
  onClose,
  onView,
  onChange,
}: {
  currentId: PlanId;
  canManage: boolean;
  onClose: () => void;
  onView: (id: PlanId) => void;
  onChange: (mode: 'upgrade' | 'downgrade', id: PlanId) => void;
}) {
  const cur = PLANS[currentId];
  const head = (p: Plan) => `${p.id === currentId ? 'bg-[#003985] text-white' : 'bg-[#F1F4FA] text-[#003985]'}`;
  return (
    <Modal
      title="Compare Plans"
      onClose={onClose}
      wide="xl"
      footer={
        <button type="button" onClick={onClose} className={btnGhost}>
          Close
        </button>
      }
    >
      <div className="space-y-3">
        <div className="overflow-x-auto rounded-xl border border-[#E1E6EF]">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="divide-x divide-[#D4D4D4]">
                <th className="w-52 bg-[#F8FAFD] px-4 py-3 text-left text-xs font-semibold text-[#5C6B85]">Feature</th>
                {PLAN_ORDER.map((id) => (
                  <th key={id} className={`px-4 py-3 text-left ${head(PLANS[id])}`}>
                    <p className="text-sm font-bold">{PLANS[id].name}</p>
                    <p className="text-xs font-medium opacity-80">
                      {inr(PLANS[id].price.monthly)}/mo · {inr(PLANS[id].price.yearly)}/yr
                    </p>
                    {id === currentId && <p className="mt-0.5 text-[11px] font-bold text-[#FBBB0D]">Your current plan</p>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E6EF]">
              {RESOURCES.map((r) => (
                <tr key={r.key}>
                  <td className="bg-[#F8FAFD] px-4 py-2.5 font-medium text-[#1F2A44]">{r.label}</td>
                  {PLAN_ORDER.map((id) => (
                    <td key={id} className={`px-4 py-2.5 ${id === currentId ? 'bg-[#E6F1FB]/60 font-semibold' : ''}`}>
                      {PLANS[id].limits[r.key].toLocaleString('en-IN')} {r.unit}
                    </td>
                  ))}
                </tr>
              ))}
              {FEATURES.map((f) => (
                <tr key={f}>
                  <td className="bg-[#F8FAFD] px-4 py-2.5 font-medium text-[#1F2A44]">{f}</td>
                  {PLAN_ORDER.map((id) => {
                    const v = PLANS[id].features[f];
                    return (
                      <td key={id} className={`px-4 py-2.5 ${id === currentId ? 'bg-[#E6F1FB]/60' : ''}`}>
                        {v === true ? (
                          <Check className="h-4 w-4 text-emerald-600" />
                        ) : v === false ? (
                          <X className="h-4 w-4 text-slate-300" />
                        ) : (
                          <span className="font-semibold text-[#003985]">{v}</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr>
                <td className="bg-[#F8FAFD] px-4 py-3" />
                {PLAN_ORDER.map((id) => {
                  const p = PLANS[id];
                  return (
                    <td key={id} className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => onView(id)} className="rounded-md border border-[#E1E6EF] px-2.5 py-1 text-xs font-semibold text-[#003985] hover:bg-[#F3F6FB]">
                          View Plan
                        </button>
                        {id === currentId ? (
                          <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">Current</span>
                        ) : p.rank > cur.rank ? (
                          <button
                            type="button"
                            disabled={!canManage}
                            title={canManage ? '' : 'Only a Company Administrator can change plans.'}
                            onClick={() => onChange('upgrade', id)}
                            className="rounded-md bg-[#ED691D] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#d65b15] disabled:opacity-50"
                          >
                            Upgrade
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canManage}
                            title={canManage ? '' : 'Only a Company Administrator can change plans.'}
                            onClick={() => onChange('downgrade', id)}
                            className="rounded-md bg-[#003985] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#002d6b] disabled:opacity-50"
                          >
                            Select Plan
                          </button>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-400">All plan names, prices, limits and features are illustrative sample data.</p>
      </div>
    </Modal>
  );
}

/* ==========================================================================
   RENEW / UPGRADE / DOWNGRADE FLOW
   ========================================================================== */

type FlowMode = 'renew' | 'upgrade' | 'downgrade';
interface Quote {
  lines: { label: string; amount: number }[];
  subtotal: number;
  tax: number;
  total: number;
  newStart: string;
  newExpiry: string;
}
interface FlowResult {
  ok: boolean;
  msg: string;
  sub?: Sub;
  invoice?: Invoice;
}

function makeQuote(mode: FlowMode, sub: Sub, cur: Plan, target: Plan, cycle: Cycle, today: string): Quote {
  const expired = diffDays(today, sub.expiry) < 0;
  if (mode === 'renew') {
    const newStart = expired ? today : addDays(sub.expiry, 1);
    const price = target.price[cycle];
    const tax = Math.round(price * GST_RATE);
    return {
      lines: [{ label: `${target.name} plan – ${cycleLabel(cycle)} renewal`, amount: price }],
      subtotal: price,
      tax,
      total: price + tax,
      newStart,
      newExpiry: addPeriod(newStart, cycle),
    };
  }
  const remaining = Math.max(0, diffDays(today, sub.expiry));
  const termDays = Math.max(1, diffDays(sub.start, sub.expiry) + 1);
  const ratio = Math.min(1, remaining / termDays);
  if (cycle === sub.cycle) {
    const diff = Math.max(0, Math.round((target.price[cycle] - cur.price[cycle]) * ratio));
    const tax = Math.round(diff * GST_RATE);
    return {
      lines: [{ label: `Price difference (prorated, ${remaining} days remaining)`, amount: diff }],
      subtotal: diff,
      tax,
      total: diff + tax,
      newStart: sub.start,
      newExpiry: sub.expiry,
    };
  }
  const credit = Math.round(cur.price[sub.cycle] * ratio);
  const base = target.price[cycle];
  const subtotal = Math.max(0, base - credit);
  const tax = Math.round(subtotal * GST_RATE);
  return {
    lines: [
      { label: `${target.name} plan – ${cycleLabel(cycle)} (new term from today)`, amount: base },
      { label: 'Unused credit from current term', amount: -credit },
    ],
    subtotal,
    tax,
    total: subtotal + tax,
    newStart: today,
    newExpiry: addPeriod(today, cycle),
  };
}

function ChangeFlow({
  mode,
  sub,
  usage,
  initialPlan,
  initialCycle,
  nextInvoiceNo,
  onClose,
  onDone,
}: {
  mode: FlowMode;
  sub: Sub;
  usage: Record<ResourceKey, number>;
  initialPlan?: PlanId;
  initialCycle?: Cycle;
  nextInvoiceNo: number;
  onClose: () => void;
  onDone: (r: FlowResult) => void;
}) {
  const today = todayIso();
  const cur = PLANS[sub.planId];
  const [step, setStep] = useState<'select' | 'review' | 'processing' | 'result'>('select');
  const [targetId, setTargetId] = useState<PlanId | null>(mode === 'renew' ? sub.planId : initialPlan ?? null);
  const [cycle, setCycle] = useState<Cycle>(initialCycle ?? sub.cycle);
  const [method, setMethod] = useState('UPI');
  const [simFail, setSimFail] = useState(false);
  const [ack, setAck] = useState(false);
  const [result, setResult] = useState<FlowResult | null>(null);

  const candidates = PLAN_ORDER.map((id) => PLANS[id]).filter((p) =>
    mode === 'upgrade' ? p.rank >= cur.rank : mode === 'downgrade' ? p.rank <= cur.rank : p.id === cur.id,
  );
  const target = targetId ? PLANS[targetId] : null;
  const quote = target ? makeQuote(mode, sub, cur, target, cycle, today) : null;

  const overLimit = target ? RESOURCES.filter((r) => usage[r.key] > target.limits[r.key]) : [];
  const changedFeatures = target ? FEATURES.filter((f) => featureLabel(cur.features[f]) !== featureLabel(target.features[f])) : [];
  const needsAck = mode === 'downgrade' && (overLimit.length > 0 || changedFeatures.length > 0);

  useEffect(() => {
    if (step !== 'processing' || !target || !quote) return;
    const timer = window.setTimeout(() => {
      const success = !simFail;
      const compact = today.replace(/-/g, '');
      const inv: Invoice | undefined =
        quote.total > 0 || mode === 'renew'
          ? {
            id: `SUB-INV-${pad(nextInvoiceNo, 4)}`,
            date: today,
            planName: target.name,
            cycle,
            amount: quote.subtotal,
            tax: quote.tax,
            total: quote.total,
            method,
            status: success ? 'Paid' : 'Failed',
            txn: success ? `TXN${compact}${Math.floor(1000 + Math.random() * 9000)}` : '',
            paidOn: success ? today : '',
            periodStart: quote.newStart === sub.start && mode !== 'renew' ? today : quote.newStart,
            periodEnd: quote.newExpiry,
          }
          : undefined;
      let r: FlowResult;
      if (!success) {
        r = {
          ok: false,
          invoice: inv,
          msg: 'Payment failed in the simulated gateway. Your subscription was not changed.',
        };
      } else {
        const expired = diffDays(today, sub.expiry) < 0;
        const next: Sub =
          mode === 'renew'
            ? { ...sub, cycle, expiry: quote.newExpiry, start: expired ? quote.newStart : sub.start, flag: 'ok' }
            : { ...sub, planId: target.id, cycle, start: quote.newStart, expiry: quote.newExpiry, flag: 'ok' };
        r = {
          ok: true,
          sub: next,
          invoice: inv,
          msg:
            mode === 'renew'
              ? `Subscription renewed until ${fmt(quote.newExpiry)}.`
              : mode === 'upgrade'
                ? `Plan upgraded to ${target.name}.`
                : `Plan changed to ${target.name}.`,
        };
      }
      setResult(r);
      setStep('result');
      onDone(r);
    }, 1600);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const title = mode === 'renew' ? 'Renew Subscription' : mode === 'upgrade' ? 'Upgrade Plan' : 'Downgrade Plan';

  /* --- step: select --- */
  const selectBody =
    mode === 'renew' ? (
      <div className="space-y-4">
        <div className="rounded-lg border border-[#E1E6EF] bg-[#F8FAFD] p-4">
          <p className="text-xs font-semibold text-[#5C6B85]">Current subscription</p>
          <p className="text-base font-bold text-[#003985]">{cur.name} Plan</p>
          <p className="text-sm text-[#5C6B85]">
            {inr(cur.price[sub.cycle])} / {sub.cycle === 'yearly' ? 'year' : 'month'} · expires {fmt(sub.expiry)}
          </p>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold text-[#5C6B85]">Renewal option</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(['monthly', 'yearly'] as Cycle[]).map((c) => (
              <label
                key={c}
                className={`cursor-pointer rounded-lg border p-3 ${cycle === c ? 'border-[#003985] bg-[#E6F1FB]' : 'border-[#E1E6EF] bg-white'}`}
              >
                <span className="flex items-center gap-2 text-sm font-bold text-[#003985]">
                  <input type="radio" name="renewCycle" checked={cycle === c} onChange={() => setCycle(c)} className="accent-[#003985]" />
                  {cycleLabel(c)} Renewal
                </span>
                <span className="ml-6 text-sm text-[#5C6B85]">{inr(cur.price[c])} + GST</span>
              </label>
            ))}
          </div>
        </div>
        {quote && <QuoteTable quote={quote} showPeriod />}
      </div>
    ) : (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-[#5C6B85]">
            {mode === 'upgrade' ? 'Choose a higher plan.' : 'Choose a lower plan.'} Your current plan is shown for comparison.
          </p>
          <div className="flex rounded-lg bg-[#F1F4FA] p-1">
            {(['monthly', 'yearly'] as Cycle[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCycle(c)}
                className={`rounded-md px-3 py-1 text-xs font-semibold ${cycle === c ? 'bg-[#003985] text-white' : 'text-[#003985]'}`}
              >
                {cycleLabel(c)}
              </button>
            ))}
          </div>
        </div>
        {candidates.length === 1 && (
          <Alert tone="slate">There is no {mode === 'upgrade' ? 'higher' : 'lower'} plan available.</Alert>
        )}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {candidates.map((p) => {
            const isCur = p.id === cur.id;
            const sel = targetId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                disabled={isCur}
                onClick={() => setTargetId(p.id)}
                className={`rounded-xl border p-4 text-left transition ${isCur ? 'cursor-default border-[#C9D3E4] bg-[#F8FAFD]' : sel ? 'border-[#ED691D] ring-2 ring-[#ED691D]/20' : 'border-[#E1E6EF] hover:border-[#003985]'
                  }`}
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-[#003985]">{p.name}</p>
                  {isCur && <span className="rounded-full bg-[#003985] px-2 py-0.5 text-[10px] font-bold text-white">Current</span>}
                  {sel && !isCur && <CheckCircle2 className="h-4 w-4 text-[#ED691D]" />}
                </div>
                <p className="mt-0.5 text-xs text-[#5C6B85]">{p.tagline}</p>
                <p className="mt-2 text-base font-bold text-[#1F2A44]">
                  {inr(p.price[cycle])}
                  <span className="text-xs font-medium text-[#5C6B85]"> /{cycle === 'yearly' ? 'yr' : 'mo'} + GST</span>
                </p>
                <ul className="mt-2 space-y-0.5 text-xs text-[#5C6B85]">
                  {RESOURCES.slice(0, 4).map((r) => (
                    <li key={r.key}>
                      {p.limits[r.key].toLocaleString('en-IN')} {r.unit}
                    </li>
                  ))}
                  <li className="font-semibold text-[#003985]">
                    {FEATURES.filter((f) => p.features[f]).length} of {FEATURES.length} features
                  </li>
                </ul>
              </button>
            );
          })}
        </div>
      </div>
    );

  /* --- step: review --- */
  const reviewBody =
    target && quote ? (
      <div className="space-y-4">
        {mode === 'renew' ? (
          <p className="text-sm text-[#5C6B85]">
            You are renewing the <strong className="text-[#003985]">{target.name}</strong> plan for a{' '}
            <strong className="text-[#003985]">{cycleLabel(cycle).toLowerCase()}</strong> term. Please review and confirm.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[#E1E6EF]">
            <table className="w-full text-sm">
              <thead className="bg-[#F1F4FA] text-left text-xs font-semibold text-[#5C6B85]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2" />
                  <th className="px-3 py-2">Current</th>
                  <th className="px-3 py-2">New</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E6EF]">
                <tr>
                  <td className="px-4 py-3 text-[#5C6B85]">Plan</td>
                  <td className="px-3 py-2">{cur.name}</td>
                  <td className="px-4 py-3 font-semibold text-[#003985]">{target.name}</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 text-[#5C6B85]">Billing cycle</td>
                  <td className="px-3 py-2">{cycleLabel(sub.cycle)}</td>
                  <td className="px-4 py-3 font-semibold text-[#003985]">{cycleLabel(cycle)}</td>
                </tr>
                {RESOURCES.map((r) => (
                  <tr key={r.key}>
                    <td className="px-4 py-3 text-[#5C6B85]">{r.label}</td>
                    <td className="px-3 py-2">{cur.limits[r.key].toLocaleString('en-IN')}</td>
                    <td
                      className={`px-3 py-2 font-semibold ${target.limits[r.key] < cur.limits[r.key] ? 'text-red-600' : target.limits[r.key] > cur.limits[r.key] ? 'text-emerald-600' : 'text-[#1F2A44]'
                        }`}
                    >
                      {target.limits[r.key].toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {mode !== 'renew' && changedFeatures.length > 0 && (
          <div>
            <p className="mb-1.5 text-xs font-semibold text-[#5C6B85]">
              {mode === 'upgrade' ? 'Additional / improved features' : 'Features that will be reduced'}
            </p>
            <ul className="space-y-1 text-sm">
              {changedFeatures.map((f) => (
                <li key={f} className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium text-[#1F2A44]">{f}:</span>
                  <span className="text-slate-500">{featureLabel(cur.features[f])}</span>→
                  <span className={mode === 'upgrade' ? 'font-semibold text-emerald-600' : 'font-semibold text-red-600'}>
                    {featureLabel(target.features[f])}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {mode === 'downgrade' && overLimit.length > 0 && (
          <Alert tone="amber">
            <p className="font-semibold">Current usage exceeds the {target.name} plan limits:</p>
            <ul className="mt-1 list-disc pl-5">
              {overLimit.map((r) => (
                <li key={r.key}>
                  Your current {r.label.toLowerCase()} ({usage[r.key].toLocaleString('en-IN')}) exceeds the selected plan&apos;s limit (
                  {target.limits[r.key].toLocaleString('en-IN')}).
                </li>
              ))}
            </ul>
            <p className="mt-1">No users, records or files will be removed. You will need to reduce usage before adding more.</p>
          </Alert>
        )}

        <QuoteTable quote={quote} showPeriod />

        {quote.total > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#5C6B85]">Payment method (simulated)</label>
              <select value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls}>
                {['UPI', 'Credit Card', 'Net Banking', 'Bank Transfer'].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>
            <label className="flex items-end gap-2 pb-2 text-xs text-[#5C6B85]">
              <input type="checkbox" checked={simFail} onChange={(e) => setSimFail(e.target.checked)} className="accent-[#ED691D]" />
              Demo: simulate a failed payment
            </label>
          </div>
        )}
        {quote.total === 0 && mode !== 'renew' && (
          <Alert tone="blue">No additional charge applies. No refund is issued for the unused balance.</Alert>
        )}

        {needsAck && (
          <label className="flex items-start gap-2 text-sm text-[#1F2A44]">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 accent-[#003985]" />
            I understand the reduced features and limits, and that my existing data will be kept.
          </label>
        )}
      </div>
    ) : null;

  const footer =
    step === 'select' ? (
      <>
        <button type="button" onClick={onClose} className={btnGhost}>
          Cancel
        </button>
        <button type="button" disabled={!target} onClick={() => setStep('review')} className={btnOrange}>
          {mode === 'renew' ? 'Confirm Renewal' : 'Review Changes'}
        </button>
      </>
    ) : step === 'review' ? (
      <>
        <button type="button" onClick={() => setStep('select')} className={btnGhost}>
          Back
        </button>
        <button type="button" disabled={needsAck && !ack} onClick={() => setStep('processing')} className={btnOrange}>
          {mode === 'renew' ? 'Confirm & Pay' : mode === 'upgrade' ? 'Confirm Upgrade' : 'Confirm Downgrade'}
        </button>
      </>
    ) : step === 'result' ? (
      <>
        {result && !result.ok && (
          <button type="button" onClick={() => setStep('review')} className={btnGhost}>
            Try again
          </button>
        )}
        <button type="button" onClick={onClose} className={btnBlue}>
          Done
        </button>
      </>
    ) : undefined;

  return (
    <Modal title={title} onClose={step === 'processing' ? () => undefined : onClose} wide="lg" footer={footer}>
      {step === 'select' && selectBody}
      {step === 'review' && reviewBody}
      {step === 'processing' && (
        <div className="flex flex-col items-center py-12 text-center">
          <RefreshCw className="h-8 w-8 animate-spin text-[#003985]" />
          <p className="mt-3 text-sm font-semibold text-[#003985]">Processing simulated payment…</p>
          <p className="text-xs text-[#5C6B85]">Please do not close this window.</p>
        </div>
      )}
      {step === 'result' && result && (
        <div className="flex flex-col items-center py-10 text-center">
          {result.ok ? <CheckCircle2 className="h-10 w-10 text-emerald-600" /> : <AlertCircle className="h-10 w-10 text-red-600" />}
          <p className="mt-3 text-base font-bold text-[#003985]">{result.ok ? 'Success' : 'Payment failed'}</p>
          <p className="mt-1 max-w-sm text-sm text-[#5C6B85]">{result.msg}</p>
          {result.invoice && (
            <p className="mt-2 text-xs text-slate-400">
              Invoice {result.invoice.id} recorded as {result.invoice.status}.
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}

function QuoteTable({ quote, showPeriod }: { quote: Quote; showPeriod?: boolean }) {
  return (
    <div className="rounded-lg border border-[#E1E6EF]">
      <dl className="divide-y divide-[#E1E6EF] text-sm">
        {showPeriod && (
          <div className="flex justify-between gap-3 px-4 py-2">
            <dt className="text-[#5C6B85]">Term</dt>
            <dd className="font-medium text-[#1F2A44]">
              {fmt(quote.newStart)} – {fmt(quote.newExpiry)}
            </dd>
          </div>
        )}
        {quote.lines.map((l) => (
          <div key={l.label} className="flex justify-between gap-3 px-4 py-2">
            <dt className="text-[#5C6B85]">{l.label}</dt>
            <dd className="font-medium text-[#1F2A44]">{l.amount < 0 ? `− ${inr(-l.amount)}` : inr(l.amount)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-3 px-4 py-2">
          <dt className="text-[#5C6B85]">GST 18% (sample)</dt>
          <dd className="font-medium text-[#1F2A44]">{inr(quote.tax)}</dd>
        </div>
        <div className="flex justify-between gap-3 bg-[#F8FAFD] px-4 py-2.5">
          <dt className="font-bold text-[#003985]">Final amount</dt>
          <dd className="text-base font-bold text-[#003985]">{inr(quote.total)}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ==========================================================================
   INVOICE + PAYMENT MODALS
   ========================================================================== */

function InvoiceModal({
  inv,
  company,
  onClose,
  onNotify,
}: {
  inv: Invoice;
  company: CompanyProfileData;
  onClose: () => void;
  onNotify: (t: string) => void;
}) {
  return (
    <Modal
      title={`Invoice ${inv.id}`}
      onClose={onClose}
      wide="lg"
      footer={
        <>
          <button
            type="button"
            onClick={() => {
              downloadInvoicePdf(inv, company);
              onNotify(`Invoice ${inv.id} downloaded.`);
            }}
            className={btnBlue}
          >
            <Download className="h-4 w-4" />
            Download Invoice PDF
          </button>
          <button type="button" title="Columns" aria-label="Columns" className="inline-flex items-center justify-center rounded-md border border-[#E1E6EF] bg-white p-2 text-[#003985] hover:bg-[#F3F3F3]"><Columns3 size={14} /></button>
          <button type="button" onClick={() => window.print()} className={btnGhost}>
            <Printer className="h-4 w-4" />
            Print Invoice
          </button>
          <button type="button" onClick={onClose} className={btnGhost}>
            Close Preview
          </button>
        </>
      }
    >
      <style>{`@media print { body * { visibility: hidden !important; } #sub-invoice-print, #sub-invoice-print * { visibility: visible !important; } #sub-invoice-print { position: fixed; left: 0; top: 0; width: 100%; padding: 24px; background: #fff; } }`}</style>
      <div id="sub-invoice-print" className="rounded-lg border border-[#E1E6EF] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E1E6EF] pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-14 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E1E6EF] bg-[#F8FAFC] p-1">
              {company.logoUrl ? (
                <img src={company.logoUrl} alt="Company logo" className="max-h-full max-w-full object-contain" />
              ) : (
                <Building2 className="h-6 w-6 text-[#003985]/50" />
              )}
            </div>
            <div className="text-xs leading-relaxed text-[#5C6B85]">
              <p className="text-sm font-bold text-[#003985]">{company.companyName}</p>
              <p>{companyAddress(company)}</p>
              {company.gstin && <p>GSTIN: {company.gstin}</p>}
              <p>
                {company.primaryPhone} · {company.primaryEmail}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-base font-bold uppercase tracking-wide text-[#ED691D]">Subscription Invoice</p>
            <p className="text-xs text-[#5C6B85]">No. {inv.id}</p>
            <p className="text-xs text-[#5C6B85]">Date: {fmt(inv.date)}</p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-4 py-4 sm:grid-cols-4">
          <KV label="Subscription plan">{inv.planName} Plan</KV>
          <KV label="Billing cycle">{cycleLabel(inv.cycle)}</KV>
          <KV label="Subscription period">
            {fmt(inv.periodStart)} – {fmt(inv.periodEnd)}
          </KV>
          <KV label="Payment status">
            <PayBadge status={inv.status} />
          </KV>
        </dl>

        <table className="w-full text-sm">
          <thead className="bg-[#F1F4FA] text-left text-xs font-semibold text-[#5C6B85]">
            <tr className="divide-x divide-[#D4D4D4]">
              <th className="px-3 py-2">Description</th>
              <th className="px-4 py-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E1E6EF]">
            <tr>
              <td className="px-3 py-2">
                {inv.planName} Plan – {cycleLabel(inv.cycle)} subscription
              </td>
              <td className="px-4 py-3 text-right">{inr(inv.amount)}</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-[#5C6B85]">GST 18% (sample)</td>
              <td className="px-4 py-3 text-right">{inr(inv.tax)}</td>
            </tr>
            <tr className="bg-[#F8FAFD]">
              <td className="px-3 py-2.5 font-bold text-[#003985]">Total amount</td>
              <td className="px-3 py-2.5 text-right text-base font-bold text-[#003985]">{inr(inv.total)}</td>
            </tr>
          </tbody>
        </table>

        <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-[#E1E6EF] pt-4 sm:grid-cols-3">
          <KV label="Payment method">{inv.method}</KV>
          <KV label="Payment date">{inv.paidOn ? fmt(inv.paidOn) : '—'}</KV>
          <KV label="Transaction reference">{inv.txn || '—'}</KV>
        </dl>
        <p className="mt-4 text-[11px] text-slate-400">Illustrative sample invoice. Not an actual commercial document.</p>
      </div>
    </Modal>
  );
}

function PaymentModal({ inv, onClose }: { inv: Invoice; onClose: () => void }) {
  return (
    <Modal
      title="Payment Details"
      onClose={onClose}
      footer={
        <button type="button" onClick={onClose} className={btnGhost}>
          Close
        </button>
      }
    >
      <dl className="grid grid-cols-2 gap-4">
        <KV label="Invoice ID">{inv.id}</KV>
        <KV label="Billing date">{fmt(inv.date)}</KV>
        <KV label="Plan name">{inv.planName}</KV>
        <KV label="Amount">{inr(inv.total)}</KV>
        <KV label="Payment method">{inv.method}</KV>
        <KV label="Transaction reference">{inv.txn || '—'}</KV>
        <KV label="Payment date">{inv.paidOn ? fmt(inv.paidOn) : '—'}</KV>
        <KV label="Payment status">
          <PayBadge status={inv.status} />
        </KV>
      </dl>
    </Modal>
  );
}

/* ==========================================================================
   TABS
   ========================================================================== */

interface TabCtx {
  sub: Sub;
  plan: Plan;
  status: SubStatus;
  days: number;
  nextRenewal: string;
  usage: Record<ResourceKey, number>;
  overall: number;
  canManage: boolean;
  go: (t: SubTab) => void;
  open: (m: ModalState) => void;
}

type SubTab = 'Overview' | 'Plan & Usage' | 'Billing History' | 'Renewal' | 'Subscription Details';
const SUB_TABS: SubTab[] = ['Overview', 'Plan & Usage', 'Billing History', 'Renewal', 'Subscription Details'];

type ModalState =
  | { type: 'plan'; id: PlanId }
  | { type: 'compare' }
  | { type: 'flow'; mode: FlowMode; planId?: PlanId; cycle?: Cycle }
  | { type: 'invoice'; inv: Invoice }
  | { type: 'payment'; inv: Invoice }
  | { type: 'autorenew' }
  | { type: 'cancel' }
  | null;

const NO_ACCESS = 'Only a Company Administrator can make subscription changes.';

function OverviewTab({ c }: { c: TabCtx }) {
  const { sub, plan, status, days, nextRenewal, usage, canManage } = c;
  const [cycle, setCycle] = useState<Cycle>(sub.cycle);

  return (
    <div className="space-y-5 p-5 md:p-6">
      <dl className="grid grid-cols-2 gap-4 rounded-xl border border-[#E1E6EF] bg-[#F8FAFD] px-5 py-4 md:grid-cols-5">
        <KV label="Current plan">{plan.name}</KV>
        <KV label="Valid from">{fmt(sub.start)}</KV>
        <KV label="Valid till">{fmt(sub.expiry)}</KV>
        <KV label="Next renewal">{fmt(nextRenewal)}</KV>
        <KV label="Auto-renewal">{sub.autoRenew ? 'Enabled' : 'Disabled'}</KV>
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-[#003985]">Plans</h2>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => c.open({ type: 'compare' })} className="text-sm font-semibold text-[#0176D3] hover:underline">
            Compare all features
          </button>
          <div className="flex rounded-lg bg-[#F1F4FA] p-1">
            {(['monthly', 'yearly'] as Cycle[]).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={cycle === value}
                onClick={() => setCycle(value)}
                className={`rounded-md px-4 py-1.5 text-xs font-semibold transition ${cycle === value ? 'bg-[#003985] text-white' : 'text-[#003985]'}`}
              >
                {cycleLabel(value)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {PLAN_ORDER.map((id) => {
          const p = PLANS[id];
          const current = p.id === plan.id;
          const mode: FlowMode = current ? 'renew' : p.rank > plan.rank ? 'upgrade' : 'downgrade';
          const saving = p.price.monthly * 12 - p.price.yearly;
          return (
            <article
              key={p.id}
              className={`flex flex-col overflow-hidden rounded-[14px] border-2 bg-white transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${current ? 'border-[#003985] shadow-md' : 'border-[#E1E6EF]'
                }`}
            >
              <header className={`p-5 ${current ? 'bg-[#003985] text-white' : 'bg-[#E6F1FB] text-[#003985]'}`}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold">{p.name}</h3>
                  {current && <StatusBadge status={status} />}
                </div>
                <p className={`mt-1 min-h-[40px] text-sm ${current ? 'text-white/80' : 'text-[#5C6B85]'}`}>{p.tagline}</p>
                <p className="mt-3 text-3xl font-bold tabular-nums">
                  {inr(p.price[cycle])}
                  <span className="text-sm font-medium opacity-80"> /{cycle === 'yearly' ? 'year' : 'month'} + GST</span>
                </p>
                <p className="mt-1 min-h-[16px] text-xs font-semibold">
                  {cycle === 'yearly' && saving > 0 ? `Save ${inr(saving)} compared with monthly` : ''}
                </p>
              </header>

              <div className="flex flex-1 flex-col gap-4 p-5">
                <button
                  type="button"
                  disabled={!canManage}
                  title={canManage ? '' : NO_ACCESS}
                  onClick={() => c.open({ type: 'flow', mode, planId: p.id, cycle })}
                  className={`w-full ${mode === 'downgrade' ? btnGhost : btnOrange}`}
                >
                  {mode === 'renew' ? 'Renew plan' : mode === 'upgrade' ? `Upgrade to ${p.name}` : `Downgrade to ${p.name}`}
                </button>
                <p className="text-center text-xs text-[#5C6B85]">
                  {current ? (days < 0 ? `Expired on ${fmt(sub.expiry)}` : `${days} days left in your current term`) : 'Changes apply only after you confirm'}
                </p>

                <ul className="space-y-2.5 border-t border-[#E1E6EF] pt-4">
                  {RESOURCES.map((r) => {
                    const limit = p.limits[r.key];
                    const percent = pct(usage[r.key], limit);
                    return (
                      <li key={r.key}>
                        <div className="flex justify-between gap-2 text-sm">
                          <span className="text-[#5C6B85]">{r.label}</span>
                          <strong className="text-[#1F2A44]">
                            {current ? `${usage[r.key].toLocaleString('en-IN')} / ` : ''}
                            {limit.toLocaleString('en-IN')}
                            {r.key === 'storage' ? ' GB' : ''}
                          </strong>
                        </div>
                        {current && (
                          <div className="mt-1">
                            <ProgressBar value={percent} level={levelOf(percent)} />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>

                <ul className="space-y-1.5 border-t border-[#E1E6EF] pt-4">
                  {FEATURES.map((f) => {
                    const v = p.features[f];
                    return (
                      <li key={f} className="flex items-center gap-2 text-sm">
                        {v ? <Check className="h-4 w-4 shrink-0 text-emerald-600" /> : <X className="h-4 w-4 shrink-0 text-slate-300" />}
                        <span className={v ? 'text-[#1F2A44]' : 'text-slate-400'}>
                          {f}
                          {typeof v === 'string' ? ` (${v})` : ''}
                          {!v && <span className="sr-only"> not included</span>}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <button type="button" onClick={() => c.open({ type: 'plan', id: p.id })} className="mt-auto text-sm font-semibold text-[#0176D3] hover:underline">
                  View plan details
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function PlanUsageTab({ c }: { c: TabCtx }) {
  const { sub, plan, status, usage, canManage } = c;
  const warnings = RESOURCES.map((r) => {
    const p = pct(usage[r.key], plan.limits[r.key]);
    const lv = levelOf(p);
    return { r, p, lv };
  }).filter((x) => x.lv !== 'normal');
  const hasLimit = warnings.some((w) => w.lv === 'limit');
  return (
    <div className="space-y-5 p-5 md:p-6">
      <SectionCard
        title="Current Plan Details"
        icon={CreditCard}
        action={
          <button type="button" onClick={() => c.open({ type: 'compare' })} className={btnGhost}>
            Compare Plans
          </button>
        }
      >
        <div className="space-y-4">
          <div>
            <p className="text-base font-bold text-[#003985]">{plan.name} Plan</p>
            <p className="text-sm text-[#5C6B85]">{plan.tagline}</p>
          </div>
          <dl className="grid grid-cols-2 gap-4 md:grid-cols-5">
            <KV label="Billing cycle">{cycleLabel(sub.cycle)}</KV>
            <KV label="Subscription price">{inr(plan.price[sub.cycle])} + GST</KV>
            <KV label="Start date">{fmt(sub.start)}</KV>
            <KV label="Expiry date">{fmt(sub.expiry)}</KV>
            <KV label="Status">
              <StatusBadge status={status} />
            </KV>
          </dl>
          <div>
            <p className="mb-2 text-xs font-semibold text-[#5C6B85]">Plan features</p>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => {
                const v = plan.features[f];
                return (
                  <li key={f} className="flex items-center gap-2 text-sm">
                    {v ? <Check className="h-4 w-4 shrink-0 text-emerald-600" /> : <X className="h-4 w-4 shrink-0 text-slate-300" />}
                    <span className={v ? 'text-[#1F2A44]' : 'text-slate-400'}>{f}</span>
                    {typeof v === 'string' && (
                      <span className="rounded bg-[#E6F1FB] px-1.5 py-0.5 text-[11px] font-semibold text-[#003985]">{v}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
          <button type="button" onClick={() => c.open({ type: 'plan', id: plan.id })} className="text-sm font-semibold text-[#0176D3] hover:underline">
            View Full Plan Details
          </button>
        </div>
      </SectionCard>

      <SectionCard title="Subscription Usage" icon={Gauge}>
        <div className="space-y-4">
          {warnings.length > 0 && (
            <div className="space-y-2">
              {warnings.map(({ r, p, lv }) => (
                <Alert key={r.key} tone={lv === 'limit' ? 'red' : lv === 'near' ? 'amber' : 'blue'}>
                  {lv === 'limit' ? WARN[r.key].limit : lv === 'near' ? WARN[r.key].near : `${r.label} usage is high (${Math.round(p)}%).`}
                </Alert>
              ))}
              {hasLimit && (
                <button
                  type="button"
                  disabled={!canManage || plan.rank === 3}
                  title={!canManage ? NO_ACCESS : ''}
                  onClick={() => c.open({ type: 'compare' })}
                  className={btnOrange}
                >
                  View Plans / Upgrade
                </button>
              )}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {RESOURCES.map((r) => {
              const total = plan.limits[r.key];
              const used = usage[r.key];
              const p = pct(used, total);
              const lv = levelOf(p);
              return (
                <div key={r.key} className="rounded-xl border border-[#E1E6EF] p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[#003985]">{r.label}</p>
                    <span className={`text-xs font-bold ${LEVEL_UI[lv].text}`}>{LEVEL_UI[lv].label}</span>
                  </div>
                  <ProgressBar value={p} level={lv} />
                  <div className="mt-2 flex flex-wrap justify-between gap-x-3 text-xs text-[#5C6B85]">
                    <span>
                      <strong className="text-[#1F2A44]">{used.toLocaleString('en-IN')}</strong> / {total.toLocaleString('en-IN')} {r.unit} ({Math.round(p)}%)
                    </span>
                    <span>Remaining: {Math.max(0, total - used).toLocaleString('en-IN')}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-slate-400">
            Usage thresholds: Normal below 75% · High 75–89% · Near limit 90–99% · Limit reached 100%. Usage values are sample data. Plans are never upgraded automatically.
          </p>
        </div>
      </SectionCard>
    </div>
  );
}

type SortKey = 'id' | 'date' | 'planName' | 'amount' | 'status';

function BillingTab({
  invoices,
  onView,
  onDownload,
  onPayment,
  onExport,
}: {
  invoices: Invoice[];
  onView: (i: Invoice) => void;
  onDownload: (i: Invoice) => void;
  onPayment: (i: Invoice) => void;
  onExport: (rows: Invoice[]) => void;
}) {
  const [q, setQ] = useState('');
  const [period, setPeriod] = useState<'all' | 'current' | 'previous' | 'custom'>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [cycleF, setCycleF] = useState<'all' | Cycle>('all');
  const [statusF, setStatusF] = useState<'all' | PayStatus>('all');
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [pageSize, setPageSize] = useState(5);
  const [page, setPage] = useState(1);
  const year = new Date().getFullYear();

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const rows = invoices.filter((i) => {
      if (s && !i.id.toLowerCase().includes(s) && !i.planName.toLowerCase().includes(s)) return false;
      if (period === 'current' && !i.date.startsWith(String(year))) return false;
      if (period === 'previous' && !i.date.startsWith(String(year - 1))) return false;
      if (period === 'custom') {
        if (from && i.date < from) return false;
        if (to && i.date > to) return false;
      }
      if (cycleF !== 'all' && i.cycle !== cycleF) return false;
      if (statusF !== 'all' && i.status !== statusF) return false;
      return true;
    });
    const dir = sortDir === 'asc' ? 1 : -1;
    return rows.sort((a, b) => {
      const av = a[sortKey === 'amount' ? 'total' : sortKey];
      const bv = b[sortKey === 'amount' ? 'total' : sortKey];
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });
  }, [invoices, q, period, from, to, cycleF, statusF, sortKey, sortDir, year]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const rows = filtered.slice(start, start + pageSize);

  const billed = filtered.filter((i) => i.status !== 'Failed').reduce((s, i) => s + i.total, 0);
  const paid = filtered.filter((i) => i.status === 'Paid').reduce((s, i) => s + i.total, 0);
  const pending = filtered.filter((i) => i.status === 'Pending').reduce((s, i) => s + i.total, 0);
  const lastPaid = [...filtered].filter((i) => i.status === 'Paid').sort((a, b) => b.paidOn.localeCompare(a.paidOn))[0];

  const sortBy = (k: SortKey) => {
    if (sortKey === k) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(k);
      setSortDir('asc');
    }
    setPage(1);
  };
  const Th = ({ k, children, right }: { k: SortKey; children: ReactNode; right?: boolean }) => (
    <th className={`px-4 py-2.5 ${right ? 'text-right' : ''}`}>
      <button type="button" onClick={() => sortBy(k)} className="inline-flex items-center gap-1 font-semibold hover:text-[#003985]">
        {children}
        {sortKey === k ? (
          sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-40" />
        )}
      </button>
    </th>
  );

  const pageButtons = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1,
  );

  return (
    <div className="space-y-5 p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#003985]">Billing History</h2>
          <p className="text-sm text-[#5C6B85]">Subscription invoices and payment records. Historical records are never deleted.</p>
        </div>
        <button type="button" onClick={() => onExport(filtered)} disabled={filtered.length === 0} className={btnGhost}>
          <Download className="h-4 w-4" />
          Export
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { l: 'Total Billed', Icon: CreditCard, bg: '#E6F1FB', fg: '#0C447C', v: inr(billed), s: 'Excludes failed attempts' },
          { l: 'Total Paid', Icon: CheckCircle2, bg: '#E7F6EC', fg: '#166534', v: inr(paid), s: 'Successful payments' },
          { l: 'Pending Amount', Icon: AlertCircle, bg: '#FDF0E6', fg: '#9A4A0B', v: inr(pending), s: 'Awaiting payment' },
          { l: 'Last Payment', Icon: CalendarClock, bg: '#F1ECFB', fg: '#5B21B6', v: lastPaid ? inr(lastPaid.total) : '—', s: lastPaid ? fmt(lastPaid.paidOn) : 'No payments' },
        ].map((s) => (
          <div key={s.l} style={{ background: s.bg, color: s.fg }} className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-[14px] border-2 p-5 text-left shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0 border-transparent">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-3 -right-2 opacity-15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-30 motion-reduce:transition-none"
            >
              <s.Icon className="h-20 w-20" />
            </span>
            <p className="text-2xl font-bold leading-tight tabular-nums">{s.v}</p>
            <div className="mt-2">
              <p className="text-xs font-semibold">{s.l}</p>
              <p className="text-xs opacity-80">{s.s}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search invoice ID or plan"
            className={`${inputCls} pl-9`}
          />
        </div>
        <select
          value={period}
          onChange={(e) => {
            setPeriod(e.target.value as typeof period);
            setPage(1);
          }}
          className={`${inputCls} w-auto`}
          aria-label="Period"
        >
          <option value="all">All periods</option>
          <option value="current">Current Year</option>
          <option value="previous">Previous Year</option>
          <option value="custom">Custom Date Range</option>
        </select>
        <select
          value={cycleF}
          onChange={(e) => {
            setCycleF(e.target.value as typeof cycleF);
            setPage(1);
          }}
          className={`${inputCls} w-auto`}
          aria-label="Billing period"
        >
          <option value="all">Monthly &amp; Yearly</option>
          <option value="monthly">Monthly Billing</option>
          <option value="yearly">Yearly Billing</option>
        </select>
        <select
          value={statusF}
          onChange={(e) => {
            setStatusF(e.target.value as typeof statusF);
            setPage(1);
          }}
          className={`${inputCls} w-auto`}
          aria-label="Payment status"
        >
          <option value="all">All statuses</option>
          {(['Paid', 'Pending', 'Failed', 'Refunded'] as PayStatus[]).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {period === 'custom' && (
          <>
            <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className={`${inputCls} w-auto`} aria-label="From date" />
            <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className={`${inputCls} w-auto`} aria-label="To date" />
          </>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E1E6EF]">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-[#F1F4FA] text-left text-xs text-[#5C6B85]">
            <tr className="divide-x divide-[#D4D4D4]">
              <th className="w-16 px-4 py-2.5 font-semibold">Sr. No.</th>
              <Th k="id">Invoice ID</Th>
              <Th k="date">Billing Date</Th>
              <Th k="planName">Plan Name</Th>
              <th className="px-4 py-2.5 font-semibold">Billing Period</th>
              <Th k="amount" right>
                Amount
              </Th>
              <th className="px-4 py-2.5 font-semibold">Payment Method</th>
              <Th k="status">Payment Status</Th>
              <th className="w-10 px-2 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E1E6EF]">
            {rows.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-12 text-center text-sm text-[#5C6B85]">
                  No invoices match your filters.
                </td>
              </tr>
            )}
            {rows.map((i, idx) => (
              <tr key={i.id} className="hover:bg-[#F8FAFD]">
                <td className="px-4 py-2.5 text-[#5C6B85]">{start + idx + 1}</td>
                <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#003985]">{i.id}</td>
                <td className="px-4 py-2.5">{fmt(i.date)}</td>
                <td className="px-4 py-2.5">{i.planName}</td>
                <td className="px-4 py-2.5">{cycleLabel(i.cycle)}</td>
                <td className="px-4 py-2.5 text-right font-medium">{inr(i.total)}</td>
                <td className="px-4 py-2.5">{i.method}</td>
                <td className="px-4 py-2.5">
                  <PayBadge status={i.status} />
                </td>
                <td className="px-2 py-2.5">
                  <RowMenu
                    items={[
                      { label: 'View Invoice', icon: Eye, onClick: () => onView(i) },
                      { label: 'Download Invoice', icon: Download, onClick: () => onDownload(i) },
                      { label: 'View Payment Details', icon: CreditCard, onClick: () => onPayment(i) },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <div className="flex items-center gap-2 text-[#5C6B85]">
          <span>Records per page</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[#E1E6EF] bg-white focus:border-[#003985] focus:outline-none focus:ring-2 focus:ring-[#003985]/10 bg-white px-2 text-sm"
          >
            {[5, 10, 25, 50].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <span>
            {filtered.length === 0 ? 0 : start + 1}–{Math.min(start + pageSize, filtered.length)} of {filtered.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" disabled={safePage === 1} onClick={() => setPage(safePage - 1)} className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E1E6EF] px-2.5 text-xs font-semibold text-[#003985] hover:bg-[#F3F6FB] disabled:opacity-40">
            <ChevronLeft className="h-3.5 w-3.5" />
            Previous
          </button>
          {pageButtons.map((p, i) => (
            <span key={p} className="flex items-center gap-1">
              {i > 0 && pageButtons[i - 1] !== p - 1 && <span className="text-slate-400">…</span>}
              <button
                type="button"
                onClick={() => setPage(p)}
                className={`h-8 min-w-8 rounded-md px-2 text-xs font-semibold ${p === safePage ? 'bg-[#003985] text-white' : 'border border-[#E1E6EF] text-[#003985] hover:bg-[#F3F6FB]'}`}
              >
                {p}
              </button>
            </span>
          ))}
          <button type="button" disabled={safePage === totalPages} onClick={() => setPage(safePage + 1)} className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E1E6EF] px-2.5 text-xs font-semibold text-[#003985] hover:bg-[#F3F6FB] disabled:opacity-40">
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function RenewalTab({
  c,
  alertDays,
  setAlertDays,
}: {
  c: TabCtx;
  alertDays: number;
  setAlertDays: (n: number) => void;
}) {
  const { sub, plan, status, days, nextRenewal, canManage } = c;
  const cancelled = sub.flag === 'cancelled';
  const dis = (extra = false) => !canManage || extra;
  return (
    <div className="space-y-5 p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#003985]">Renewal</h2>
          <p className="text-sm text-[#5C6B85]">Renew, change plan, and manage your renewal preferences.</p>
        </div>
        <button type="button" disabled={dis()} title={!canManage ? NO_ACCESS : ''} onClick={() => c.open({ type: 'flow', mode: 'renew' })} className={btnOrange}>
          <RefreshCw className="h-4 w-4" />
          Renew Subscription
        </button>
      </div>

      {!canManage && <Alert tone="slate">{NO_ACCESS} You can view this information.</Alert>}
      {(status === 'Expiring Soon' || status === 'Expired') && (
        <Alert tone={status === 'Expired' ? 'red' : 'amber'}>
          {status === 'Expired'
            ? `Your ${plan.name} subscription has expired. Renew to continue using your CRM plan.`
            : `Your ${plan.name} subscription is expiring soon. Renew to continue using your CRM plan.`}
        </Alert>
      )}

      <SectionCard title="Renewal Overview" icon={CalendarClock}>
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <KV label="Current plan">{plan.name} Plan</KV>
          <KV label="Subscription status">
            <StatusBadge status={status} />
          </KV>
          <KV label="Current expiry date">{fmt(sub.expiry)}</KV>
          <KV label="Remaining validity">{days < 0 ? 'Expired' : `${days} days`}</KV>
          <KV label="Next renewal date">{fmt(nextRenewal)}</KV>
          <KV label="Billing cycle">{cycleLabel(sub.cycle)}</KV>
          <KV label="Subscription amount">{inr(plan.price[sub.cycle])} + GST</KV>
          <KV label="Auto-renewal">{sub.autoRenew ? 'Enabled' : 'Disabled'}</KV>
        </dl>
      </SectionCard>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <SectionCard title="Change Plan" icon={Gauge}>
          <p className="mb-3 text-sm text-[#5C6B85]">Move to a higher or lower plan. Changes apply only after you confirm.</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={dis(plan.rank === 3)}
              title={!canManage ? NO_ACCESS : plan.rank === 3 ? 'You are on the highest plan.' : ''}
              onClick={() => c.open({ type: 'flow', mode: 'upgrade' })}
              className={btnBlue}
            >
              Upgrade Plan
            </button>
            <button
              type="button"
              disabled={dis(plan.rank === 1)}
              title={!canManage ? NO_ACCESS : plan.rank === 1 ? 'You are on the lowest plan.' : ''}
              onClick={() => c.open({ type: 'flow', mode: 'downgrade' })}
              className={btnGhost}
            >
              Downgrade Plan
            </button>
            <button type="button" onClick={() => c.open({ type: 'compare' })} className={btnGhost}>
              Compare Plans
            </button>
          </div>
        </SectionCard>

        <SectionCard title="Auto-Renewal" icon={RefreshCw}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#1F2A44]">Auto-renewal is {sub.autoRenew ? 'enabled' : 'disabled'}</p>
              <p className="text-xs text-[#5C6B85]">
                Renewal date {fmt(nextRenewal)} · {cycleLabel(sub.cycle)} billing
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={sub.autoRenew}
              disabled={dis(cancelled)}
              title={!canManage ? NO_ACCESS : cancelled ? 'Subscription is cancelled.' : ''}
              onClick={() => c.open({ type: 'autorenew' })}
              className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${sub.autoRenew ? 'bg-[#003985]' : 'bg-slate-300'}`}
            >
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${sub.autoRenew ? 'left-[22px]' : 'left-0.5'}`} />
            </button>
          </div>
          <div className="mt-4 border-t border-[#E1E6EF] pt-3">
            <label className="mb-1.5 block text-xs font-semibold text-[#5C6B85]">Expiry alert threshold</label>
            <select value={alertDays} onChange={(e) => setAlertDays(Number(e.target.value))} className={`${inputCls} max-w-[220px]`}>
              {[30, 15, 7].map((d) => (
                <option key={d} value={d}>
                  {d} days before expiry
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-400">Status turns to “Expiring Soon” and alerts appear within this window.</p>
          </div>
        </SectionCard>
      </div>

      <section className="rounded-xl border border-red-200 bg-white p-5">
        <h3 className="text-sm font-bold text-red-700">Cancel Subscription</h3>
        <p className="mt-1 text-sm text-[#5C6B85]">
          {cancelled
            ? `This subscription is cancelled. Access continues until ${fmt(sub.expiry)}. You can renew at any time to reactivate it.`
            : 'Cancelling stops renewals. Access continues until the expiry date, and your billing history is kept.'}
        </p>
        <button
          type="button"
          disabled={dis(cancelled)}
          title={!canManage ? NO_ACCESS : ''}
          onClick={() => c.open({ type: 'cancel' })}
          className="mt-3 inline-flex items-center rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          Cancel Subscription
        </button>
      </section>
    </div>
  );
}

function DetailsTab({ c, company, onOpenCompany }: { c: TabCtx; company: CompanyProfileData; onOpenCompany?: () => void }) {
  const { sub, plan, status, days, nextRenewal } = c;
  return (
    <div className="space-y-5 p-5 md:p-6">
      <SectionCard title="Plan Information" icon={CreditCard}>
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <KV label="Subscription ID">{sub.id}</KV>
            <KV label="Plan name">{plan.name} Plan</KV>
            <KV label="Billing cycle">{cycleLabel(sub.cycle)}</KV>
            <KV label="Subscription price">{inr(plan.price[sub.cycle])} + GST</KV>
          </dl>
          <p className="text-sm text-[#5C6B85]">{plan.tagline}</p>
          <div className="flex flex-wrap gap-1.5">
            {FEATURES.filter((f) => plan.features[f]).map((f) => (
              <span key={f} className="rounded-full bg-[#E6F1FB] px-2.5 py-1 text-xs font-semibold text-[#003985]">
                {f}
                {typeof plan.features[f] === 'string' ? ` · ${plan.features[f]}` : ''}
              </span>
            ))}
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Validity Information" icon={CalendarClock}>
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-5">
          <KV label="Start date">{fmt(sub.start)}</KV>
          <KV label="Expiry date">{fmt(sub.expiry)}</KV>
          <KV label="Remaining validity">{days < 0 ? 'Expired' : `${days} days`}</KV>
          <KV label="Next renewal date">{fmt(nextRenewal)}</KV>
          <KV label="Auto-renewal">{sub.autoRenew ? 'Enabled' : 'Disabled'}</KV>
        </dl>
      </SectionCard>

      <SectionCard
        title="Company Billing Information"
        icon={Building2}
        action={
          onOpenCompany && (
            <button type="button" onClick={onOpenCompany} className="text-xs font-semibold text-[#0176D3] hover:underline">
              Edit in Company Profile
            </button>
          )
        }
      >
        <dl className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <KV label="Company name">{company.companyName}</KV>
          <KV label="Company account ID">Not available</KV>
          <KV label="Company email">{company.primaryEmail}</KV>
          <KV label="Billing contact">
            {company.primaryPhone}
            {company.alternatePhone ? ` / ${company.alternatePhone}` : ''}
          </KV>
          <KV label="Billing address">{companyAddress(company)}</KV>
          <KV label="GSTIN">{company.gstin}</KV>
        </dl>
        <p className="mt-3 text-xs text-slate-400">This information comes from Settings → Company Profile and is not edited here.</p>
      </SectionCard>

      <SectionCard title="Subscription Status" icon={Gauge}>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(Object.keys(STATUS_INFO) as SubStatus[]).map((s) => (
            <div key={s} className={`flex items-start gap-3 rounded-lg border p-3 ${s === status ? 'border-[#003985] bg-[#E6F1FB]/50' : 'border-[#E1E6EF]'}`}>
              <StatusBadge status={s} />
              <p className="text-xs text-[#5C6B85]">{STATUS_INFO[s]}</p>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

/* ==========================================================================
   MAIN COMPONENT
   ========================================================================== */

interface SubscriptionProps {
  /** Saved Company Profile (passed in from Settings so invoices use real company data). */
  company: CompanyProfileData;
  /** Optional: jump to Settings → Company Profile. */
  onOpenCompanyProfile?: () => void;
  /** Optional: tab to open first (e.g. from the Settings hub). */
  initialTab?: string;
}

export function Subscription({ company, onOpenCompanyProfile, initialTab }: SubscriptionProps) {
  const [role, setRole] = useState<Role>('Company Administrator');
  const perms = PERMS[role];
  const [tab, setTab] = useState<SubTab>(SUB_TABS.includes(initialTab as SubTab) ? (initialTab as SubTab) : 'Overview');
  const [sub, setSub] = useState<Sub>(INITIAL_SUB);
  const [invoices, setInvoices] = useState<Invoice[]>(() => buildSampleInvoices());
  const [alertDays, setAlertDays] = useState(30);
  const [modal, setModal] = useState<ModalState>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const notify = (text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 3000);
  };

  const plan = PLANS[sub.planId];
  const today = todayIso();
  const days = diffDays(today, sub.expiry);
  const status = deriveStatus(sub, days, alertDays);
  const nextRenewal = addDays(sub.expiry, 1);
  const overall = useMemo(
    () => RESOURCES.reduce((s, r) => s + pct(SAMPLE_USAGE[r.key], plan.limits[r.key]), 0) / RESOURCES.length,
    [plan],
  );

  const ctx: TabCtx = {
    sub,
    plan,
    status,
    days,
    nextRenewal,
    usage: SAMPLE_USAGE,
    overall,
    canManage: perms.manage,
    go: setTab,
    open: setModal,
  };

  const applyResult = (r: FlowResult) => {
    if (r.invoice) setInvoices((p) => [r.invoice as Invoice, ...p]);
    if (r.ok && r.sub) setSub(r.sub);
    notify(r.msg, r.ok ? 'success' : 'error');
  };

  const exportCsv = (rows: Invoice[]) => {
    const head = ['Invoice ID', 'Billing Date', 'Plan', 'Billing Period', 'Amount (incl. tax)', 'Payment Method', 'Payment Status'];
    const body = rows.map((i) => [i.id, i.date, i.planName, cycleLabel(i.cycle), i.total, i.method, i.status]);
    const csv = [head, ...body].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    downloadBlob(new Blob([csv], { type: 'text/csv' }), 'billing-history.csv');
    notify(`Exported ${rows.length} invoice${rows.length === 1 ? '' : 's'}.`);
  };

  const roleSelect = (
    <label className="flex items-center gap-2 text-xs text-[#5C6B85]">
      <span className="hidden sm:inline">Viewing as (sample role)</span>
      <select value={role} onChange={(e) => setRole(e.target.value as Role)} className="h-9 rounded-lg border border-[#E1E6EF] bg-white focus:border-[#003985] focus:outline-none focus:ring-2 focus:ring-[#003985]/10 bg-white px-2 text-xs font-semibold text-[#003985]">
        {(Object.keys(PERMS) as Role[]).map((r) => (
          <option key={r}>{r}</option>
        ))}
      </select>
    </label>
  );

  if (import.meta.env.VITE_AUTH_MODE !== 'demo') {
    const view = tab === 'Billing History' ? 'Billing History' : tab === 'Renewal' ? 'Renewal Requests' : 'Current Plan';
    return <div className="space-y-4">
      <div className="rounded-xl border border-[#E1E6EF] bg-white p-5 shadow-sm"><h2 className="text-lg font-bold text-[#003985]">Subscription Management</h2><p className="text-xs text-[#5C6B85]">Current plan, actual usage, billing availability and renewal requests</p></div>
      <div className="overflow-hidden rounded-xl border border-[#E1E6EF] bg-white shadow-sm">
        <div className="flex overflow-x-auto border-b border-[#E1E6EF] px-2 sm:px-4">
          {SUB_TABS.map((item) => <button key={item} type="button" onClick={() => setTab(item)} className={`inline-flex shrink-0 items-center gap-2 border-b-[3px] px-3 py-3 text-sm ${tab === item ? 'border-[#ED691D] font-bold text-[#003985]' : 'border-transparent font-medium text-[#5C6B85]'}`}>{item}</button>)}
        </div>
        <div className="p-4"><LiveSettingsPanel section="Subscription" view={view} /></div>
      </div>
    </div>;
  }

  if (!perms.view) {
    return (
      <div className="mx-auto max-w-3xl space-y-3">
        <div className="flex justify-end">{roleSelect}</div>
        <div className="rounded-xl border border-[#E1E6EF] bg-white p-10 text-center">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#E6F1FB] text-[#003985]">
            <Lock className="h-6 w-6" />
          </span>
          <h2 className="text-lg font-bold text-[#003985]">Access restricted</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#5C6B85]">
            Subscription and billing information is visible only to users with explicit permission. Contact your Company Administrator.
          </p>
        </div>
      </div>
    );
  }

  const showBanner = status === 'Expired' || status === 'Expiring Soon' || status === 'Cancelled';

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E1E6EF] bg-white px-5 py-4 shadow-sm">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-bold text-[#003985]">Subscription</h1>
            <StatusBadge status={status} />
          </div>
          <p className="text-sm text-[#5C6B85]">Manage your CRM subscription, plan, usage, and billing.</p>
          <p className="text-xs text-slate-400">Plans, prices, limits and invoices shown are illustrative sample data.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {roleSelect}
          <button type="button" onClick={() => setModal({ type: 'compare' })} className={btnBlue}>
            View Plans
          </button>
        </div>
      </div>

      {showBanner && (
        <div className="mb-3">
          <Alert tone={status === 'Expired' ? 'red' : status === 'Cancelled' ? 'slate' : 'amber'}>
            {status === 'Expired' && `Your ${plan.name} subscription expired on ${fmt(sub.expiry)}. Renew to continue using your CRM plan.`}
            {status === 'Expiring Soon' && `Your ${plan.name} subscription is expiring soon (${days} day${days === 1 ? '' : 's'} left). Renew to continue using your CRM plan.`}
            {status === 'Cancelled' && `Your subscription is cancelled. Access continues until ${fmt(sub.expiry)}.`}
            {perms.manage && status !== 'Cancelled' && (
              <button type="button" onClick={() => setModal({ type: 'flow', mode: 'renew' })} className="ml-2 font-bold underline">
                Renew now
              </button>
            )}
          </Alert>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-[#E1E6EF] bg-white shadow-sm">
        <div className="flex overflow-x-auto border-b border-[#E1E6EF] px-2 sm:px-4">
          {SUB_TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`inline-flex shrink-0 items-center gap-2 border-b-[3px] px-3 py-3 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003985]/40 ${tab === t ? 'border-[#ED691D] font-bold text-[#003985]' : 'border-transparent font-medium text-[#5C6B85] hover:border-[#C9D3E4] hover:text-[#003985]'
                }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'Overview' && <OverviewTab c={ctx} />}
        {tab === 'Plan & Usage' && <PlanUsageTab c={ctx} />}
        {tab === 'Billing History' && (
          <BillingTab
            invoices={invoices}
            onView={(inv) => setModal({ type: 'invoice', inv })}
            onDownload={(inv) => {
              downloadInvoicePdf(inv, company);
              notify(`Invoice ${inv.id} downloaded.`);
            }}
            onPayment={(inv) => setModal({ type: 'payment', inv })}
            onExport={exportCsv}
          />
        )}
        {tab === 'Renewal' && <RenewalTab c={ctx} alertDays={alertDays} setAlertDays={setAlertDays} />}
        {tab === 'Subscription Details' && <DetailsTab c={ctx} company={company} onOpenCompany={onOpenCompanyProfile} />}
      </div>

      {/* ---- Modals ---- */}
      {modal?.type === 'plan' && (
        <PlanDetailsModal plan={PLANS[modal.id]} isCurrent={modal.id === sub.planId} sub={sub} onClose={() => setModal(null)} />
      )}
      {modal?.type === 'compare' && (
        <CompareModal
          currentId={sub.planId}
          canManage={perms.manage}
          onClose={() => setModal(null)}
          onView={(id) => setModal({ type: 'plan', id })}
          onChange={(mode, id) => setModal({ type: 'flow', mode, planId: id })}
        />
      )}
      {modal?.type === 'flow' && (
        <ChangeFlow
          key={`${modal.mode}-${modal.planId ?? ''}`}
          mode={modal.mode}
          sub={sub}
          usage={SAMPLE_USAGE}
          initialPlan={modal.planId}
          initialCycle={modal.cycle}
          nextInvoiceNo={invoices.length + 1}
          onClose={() => setModal(null)}
          onDone={applyResult}
        />
      )}
      {modal?.type === 'invoice' && (
        <InvoiceModal inv={modal.inv} company={company} onClose={() => setModal(null)} onNotify={notify} />
      )}
      {modal?.type === 'payment' && <PaymentModal inv={modal.inv} onClose={() => setModal(null)} />}

      {modal?.type === 'autorenew' && (
        <Modal
          title={sub.autoRenew ? 'Disable auto-renewal?' : 'Enable auto-renewal?'}
          onClose={() => setModal(null)}
          footer={
            <>
              <button type="button" onClick={() => setModal(null)} className={btnGhost}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setSub((s) => ({ ...s, autoRenew: !s.autoRenew }));
                  setModal(null);
                  notify(sub.autoRenew ? 'Auto-renewal disabled.' : 'Auto-renewal enabled.');
                }}
                className={btnOrange}
              >
                {sub.autoRenew ? 'Disable' : 'Enable'}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#5C6B85]">
            {sub.autoRenew
              ? `Your ${plan.name} subscription will not renew automatically on ${fmt(nextRenewal)}. You will need to renew it manually before ${fmt(sub.expiry)}.`
              : `Your ${plan.name} subscription will be flagged to renew on ${fmt(nextRenewal)} at the ${cycleLabel(sub.cycle).toLowerCase()} rate. This is a sample preference; no real payment mandate is created.`}
          </p>
        </Modal>
      )}

      {modal?.type === 'cancel' && (
        <Modal
          title="Cancel subscription?"
          onClose={() => setModal(null)}
          footer={
            <>
              <button type="button" onClick={() => setModal(null)} className={btnGhost}>
                Keep subscription
              </button>
              <button
                type="button"
                onClick={() => {
                  setSub((s) => ({ ...s, flag: 'cancelled', autoRenew: false }));
                  setModal(null);
                  notify('Subscription cancelled. Access continues until expiry.');
                }}
                className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                Confirm Cancellation
              </button>
            </>
          }
        >
          <div className="space-y-3 text-sm text-[#5C6B85]">
            <dl className="grid grid-cols-2 gap-3 rounded-lg border border-[#E1E6EF] bg-[#F8FAFD] p-3">
              <KV label="Current plan">{plan.name} Plan</KV>
              <KV label="Expiry date">{fmt(sub.expiry)}</KV>
            </dl>
            <p>
              Your subscription will not renew. You keep access until <strong className="text-[#1F2A44]">{fmt(sub.expiry)}</strong>. Your billing history and records are not deleted.
            </p>
          </div>
        </Modal>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-[130] flex max-w-sm items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-lg ${toast.tone === 'error' ? 'bg-red-600' : 'bg-[#003985]'}`}
        >
          {toast.tone === 'error' ? <AlertCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0 text-[#ED691D]" />}
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default Subscription;
