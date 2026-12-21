import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import NetworkBanner from "../../components/NetworkBanner";
import {
  Columns3,
  BarChart3,
  ChevronDown,
  Download,
  Folder,
  IndianRupee,
  Receipt,
  RefreshCw,
  Search,
  Star,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartOptions,
} from "chart.js";
import { Bar, Doughnut, Line, Pie } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler
);

const CrownIcon = ({
  size = 16,
  color = "#fff",
}: {
  size?: number;
  strokeWidth?: number;
  color?: string;
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 9l4 2.5L12 6l4 5.5L20 9l-2 8H6L4 9z" />
    <path d="M6 20h12" />
  </svg>
);

const colors = {
  navy: "#003C87",
  teal: "#06607F",
  orange: "#F26B1D",
  yellow: "#F5A800",
  blue: "#0A6CC2",
  grid: "rgba(128,140,160,0.30)",
  tick: "#7C8CA0",
} as const;

type RangeType = "Month" | "Quarter" | "Year";
type LeadStatus = "New" | "Contacted" | "Qualified" | "Proposal" | "Lost";
type OppStage = "Discovery" | "Proposal" | "Negotiation" | "Closed Won" | "Closed Lost";
type ProjectStatus = "On track" | "At risk" | "Delayed";

interface LeadRecord {
  id: string;
  name: string;
  company: string;
  phone: string;
  source: string;
  status: LeadStatus;
  value: number;
}

interface OppRecord {
  id: string;
  name: string;
  account: string;
  stage: OppStage;
  amount: number;
  closeDate: string;
}

interface ProjectRecord {
  id: string;
  name: string;
  customer: string;
  manager: string;
  status: ProjectStatus;
  budget: number;
  deadline: string;
}

interface Segment {
  value: number;
  color: string;
}

interface Kpi {
  key: "leads" | "customers" | "sales" | "revenue" | "expenses" | "projects";
  label: string;
  value: string;
  delta: string;
  tone: "good" | "bad";
  note: string;
  color: string;
  tint: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number; color?: string }>;
  spark?: number[];
  segments?: Segment[];
}

const MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];

const INITIAL_MONTHLY_REVENUE = [
  4200000, 5100000, 4800000, 6200000, 5900000, 7100000, 6800000, 8200000, 9100000, 7800000,
  8500000, 9800000,
];
const INITIAL_MONTHLY_EXPENSES = [
  2800000, 3200000, 2900000, 3800000, 3500000, 4200000, 3900000, 4800000, 5200000, 4600000,
  5100000, 5600000,
];
const INITIAL_MONTHLY_SALES = [
  3500000, 4200000, 4000000, 5100000, 4900000, 6000000, 5700000, 7100000, 7900000, 6600000,
  7400000, 8600000,
];

const INITIAL_LEADS: LeadRecord[] = [
  { id: "l1", name: "Aarav Mehta", company: "Tata Precision", phone: "+91 98201 11223", source: "Website", status: "Qualified", value: 850000 },
  { id: "l2", name: "Priya Nair", company: "Kochi Marine", phone: "+91 98450 22334", source: "Referral", status: "New", value: 420000 },
  { id: "l3", name: "Rohan Kulkarni", company: "Bharat Forge", phone: "+91 97654 33445", source: "Trade Show", status: "Contacted", value: 1250000 },
  { id: "l4", name: "Sneha Iyer", company: "Apex Semi", phone: "+91 98401 44556", source: "LinkedIn", status: "Proposal", value: 960000 },
  { id: "l5", name: "Vikram Desai", company: "Desai Exports", phone: "+91 98250 55667", source: "Website", status: "Qualified", value: 640000 },
  { id: "l6", name: "Neha Shah", company: "Shah Packaging", phone: "+91 98111 66778", source: "Cold Call", status: "New", value: 310000 },
  { id: "l7", name: "Karan Malhotra", company: "NorthStar Steel", phone: "+91 98100 77889", source: "Partner", status: "Contacted", value: 780000 },
  { id: "l8", name: "Ananya Rao", company: "Deccan Biotech", phone: "+91 98802 88990", source: "Website", status: "Qualified", value: 540000 },
  { id: "l9", name: "Siddharth Joshi", company: "Joshi Textiles", phone: "+91 98220 99001", source: "Referral", status: "Proposal", value: 1120000 },
  { id: "l10", name: "Meera Krishnan", company: "Chennai Motors", phone: "+91 98409 10112", source: "LinkedIn", status: "Lost", value: 290000 },
  { id: "l11", name: "Arjun Verma", company: "Verma Logistics", phone: "+91 98711 21223", source: "Email", status: "New", value: 460000 },
  { id: "l12", name: "Divya Menon", company: "Malabar Foods", phone: "+91 98470 32334", source: "Website", status: "Contacted", value: 590000 },
];

const INITIAL_OPPORTUNITIES: OppRecord[] = [
  { id: "o1", name: "Pune Plant Automation", account: "Pixtron Automation", stage: "Negotiation", amount: 1850000, closeDate: "2026-12-28" },
  { id: "o2", name: "CNC Telemetry Rollout", account: "Bharat Precision", stage: "Proposal", amount: 920000, closeDate: "2027-01-15" },
  { id: "o3", name: "MES & ERP Integration", account: "Apex Semiconductors", stage: "Discovery", amount: 640000, closeDate: "2027-01-30" },
  { id: "o4", name: "Cold-Chain Sensors", account: "Vanguard Pharma", stage: "Closed Won", amount: 540000, closeDate: "2026-11-30" },
  { id: "o5", name: "Warehouse RFID Suite", account: "Meridian Logistics", stage: "Proposal", amount: 1100000, closeDate: "2027-02-10" },
  { id: "o6", name: "Solar SCADA Upgrade", account: "SunGrid Energy", stage: "Negotiation", amount: 1450000, closeDate: "2027-01-05" },
  { id: "o7", name: "Robotics Line 3", account: "Tata Precision", stage: "Closed Won", amount: 2200000, closeDate: "2026-11-18" },
  { id: "o8", name: "Legacy PLC Retrofit", account: "Joshi Textiles", stage: "Closed Lost", amount: 380000, closeDate: "2026-10-22" },
];

const INITIAL_PROJECTS: ProjectRecord[] = [
  { id: "p1", name: "Pune PLC & SCADA", customer: "Pixtron Automation", manager: "Sujal Naik", status: "On track", budget: 1850000, deadline: "2026-12-28" },
  { id: "p2", name: "CNC Telemetry", customer: "Bharat Precision", manager: "Aarav Sharma", status: "At risk", budget: 920000, deadline: "2026-12-18" },
  { id: "p3", name: "MES Integration", customer: "Apex Semiconductors", manager: "Sneha Iyer", status: "On track", budget: 640000, deadline: "2027-01-30" },
  { id: "p4", name: "Cold-Chain Handover", customer: "Vanguard Pharma", manager: "Priya Patel", status: "On track", budget: 540000, deadline: "2026-12-22" },
  { id: "p5", name: "RFID Gateways", customer: "Meridian Logistics", manager: "Rohan Kulkarni", status: "Delayed", budget: 1100000, deadline: "2026-11-30" },
  { id: "p6", name: "Solar SCADA", customer: "SunGrid Energy", manager: "Sujal Naik", status: "On track", budget: 1450000, deadline: "2027-01-12" },
  { id: "p7", name: "Robotics Line 3", customer: "Tata Precision", manager: "Aarav Sharma", status: "On track", budget: 2200000, deadline: "2027-02-05" },
  { id: "p8", name: "Boiler Controls", customer: "Malabar Foods", manager: "Priya Patel", status: "At risk", budget: 480000, deadline: "2026-12-20" },
];

const STORAGE_KEY = "pixtron_dashboard_state_v1";

function formatINR(n: number): string {
  const v = Math.max(0, n);
  if (v >= 10000000) return `₹${(v / 10000000).toFixed(2).replace(/\.?0+$/, "")} Cr`;
  if (v >= 100000) return `₹${(v / 100000).toFixed(1).replace(/\.0$/, "")}L`;
  if (v >= 1000) return `₹${(v / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return `₹${Math.round(v)}`;
}

function getCurrentFY(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth(); // 0-11; Apr is 3
  const startYear = m >= 3 ? y : y - 1;
  const endYearShort = String((startYear + 1) % 100).padStart(2, "0");
  return `FY ${startYear}-${endYearShort}`;
}

function currentTimeHHMM(): string {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}

function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------- SMALL REUSABLE UI COMPONENTS ----------
function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 rounded-lg bg-[#003C87] px-4 py-2 text-xs font-semibold text-white shadow-lg"
    >
      {message}
    </div>
  );
}

function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-2.5 py-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-7 w-full rounded bg-slate-200/80" />
      ))}
    </div>
  );
}

function Modal({
  open,
  title,
  onClose,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`max-h-[88vh] w-full ${maxWidth} overflow-y-auto rounded-xl bg-white p-5 shadow-2xl`}
      >
        <div className="mb-3 flex items-center justify-between border-b border-[#E5E9F0] pb-2.5">
          <h3 className="text-sm font-bold text-[#003C87]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#003C87]"
          >
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Drawer({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-md flex-col rounded-2xl bg-white p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#E5E9F0] pb-3">
          <h3 className="text-base font-bold text-[#003C87]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#003C87]"
          >
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

function Sparkline({ data, color, tint }: { data: number[]; color: string; tint: string }) {
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = max - min || 1;
  const coords = data.map((v, i) => {
    const x = (i / Math.max(data.length - 1, 1)) * 68;
    const y = 22 - ((v - min) / span) * 18;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const pts = coords.join(" ");
  const areaPts = `0,24 ${pts} 68,24`;
  return (
    <svg width="68" height="24" viewBox="0 0 68 24" className="shrink-0" aria-hidden="true">
      <polygon fill={tint} points={areaPts} />
      <polyline fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={pts} />
    </svg>
  );
}

function KpiCard({ kpi, onClick }: { kpi: Kpi; onClick: () => void }) {
  const Icon = kpi.icon;
  const totalSeg = kpi.segments?.reduce((s, seg) => s + seg.value, 0) ?? 0;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      className="cursor-pointer rounded-xl border border-[#E5E9F0] bg-white p-3.5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#003C87]/40 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-[#003C87]"
    >
      <div className="flex items-center gap-2">
        <div
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
          style={{ background: kpi.tint }}
        >
          <Icon size={15} strokeWidth={2} color={kpi.color} />
        </div>
        <p className="truncate text-xs font-medium text-[#5E6E82]">{kpi.label}</p>
      </div>

      <p className="mt-2.5 text-2xl font-bold tracking-tight text-[#0B2A4A]">{kpi.value}</p>

      <div className="mt-2.5 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <span
            className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              kpi.tone === "good" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
            }`}
          >
            {kpi.delta}
          </span>
          <p className="mt-1 truncate text-[11px] text-[#7C8CA0]">{kpi.note}</p>
        </div>

        {kpi.spark && <Sparkline data={kpi.spark} color={kpi.color} tint={kpi.tint} />}

        {kpi.segments && totalSeg > 0 && (
          <div className="flex h-1.5 w-20 shrink-0 gap-0.5">
            {kpi.segments.map((seg, idx) => (
              <div
                key={idx}
                className="h-full rounded-full"
                style={{ width: `${(seg.value / totalSeg) * 100}%`, backgroundColor: seg.color }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface DashCardProps {
  title: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number; color?: string }>;
  iconBg: string;
  showNew?: boolean;
  onNew?: () => void;
  onViewReport?: () => void;
  chartContent?: ReactNode;
  searchValue?: string;
  onSearchChange?: (v: string) => void;
  showSearch?: boolean;
  children: ReactNode;
}

function DashCard({
  title,
  icon: Icon,
  iconBg,
  showNew,
  onNew,
  onViewReport,
  chartContent,
  searchValue = "",
  onSearchChange,
  showSearch = false,
  children,
}: DashCardProps) {
  const [mode, setMode] = useState<"table" | "chart">("table");
  const [menuOpen, setMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(currentTimeHHMM());
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const handleRefresh = () => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
      setUpdatedAt(currentTimeHHMM());
    }, 600);
  };

  return (
    <div className="flex flex-col rounded-xl border border-[#E5E9F0] bg-white p-4 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-7 w-7 items-center justify-center rounded-lg text-white"
            style={{ backgroundColor: iconBg }}
          >
            <Icon size={15} color="#fff" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#003C87]">{title}</h2>
            <p className="text-[11px] text-[#7C8CA0]">As of today at {updatedAt}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {showNew && onNew && (
            <button
              type="button"
              onClick={onNew}
              className="rounded-md bg-[#F26B1D] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#d95b12] focus:outline-none focus:ring-2 focus:ring-[#F26B1D]"
            >
              New
            </button>
          )}
          {onViewReport && (
            <button
              type="button"
              onClick={onViewReport}
              className="rounded-md border border-[#DDE3EA] bg-white px-2.5 py-1 text-[11px] font-medium text-[#003C87] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#003C87]"
            >
              View Report
            </button>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            aria-label={`Refresh ${title}`}
            className="rounded-md border border-[#DDE3EA] p-1.5 text-[#5E6E82] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#003C87]"
          >
            <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
          </button>
            <button type="button" title="Columns" aria-label="Columns" className="inline-flex items-center justify-center rounded-md border border-[#D4D4D4] bg-white p-2 text-[#003985] hover:bg-[#F3F3F3]"><Columns3 size={14} /></button>
          {chartContent && (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((p) => !p)}
                aria-label={`${title} view options`}
                className="rounded-md border border-[#DDE3EA] p-1.5 text-[#5E6E82] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#003C87]"
              >
                <ChevronDown size={13} />
              </button>
              {menuOpen && (
                <div className="absolute right-0 z-20 mt-1 w-32 rounded-lg border border-[#E5E9F0] bg-white py-1 shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("table");
                      setMenuOpen(false);
                    }}
                    className={`block w-full px-3 py-1.5 text-left text-xs ${
                      mode === "table" ? "bg-[#003C87]/10 font-semibold text-[#003C87]" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    View Table
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("chart");
                      setMenuOpen(false);
                    }}
                    className={`block w-full px-3 py-1.5 text-left text-xs ${
                      mode === "chart" ? "bg-[#003C87]/10 font-semibold text-[#003C87]" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    View Chart
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {showSearch && mode === "table" && onSearchChange && (
        <div className="relative mb-2.5">
          <Search size={13} className="absolute left-2.5 top-2 text-slate-400" />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={`Search ${title.toLowerCase()}...`}
            className="w-full rounded-md border border-[#DDE3EA] py-1.5 pl-8 pr-3 text-xs text-slate-700 focus:border-[#003C87] focus:outline-none"
          />
        </div>
      )}

      <div className="flex-1">
        {refreshing ? (
          <Skeleton rows={4} />
        ) : mode === "chart" && chartContent ? (
          chartContent
        ) : (
          children
        )}
      </div>
    </div>
  );
}

// ---------- MAIN DASHBOARD ----------
export function Dashboard() {
  const [range, setRange] = useState<RangeType>("Year");
  const [initialLoading, setInitialLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [leads, setLeads] = useState<LeadRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { leads?: LeadRecord[] };
        if (Array.isArray(parsed.leads)) return parsed.leads;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_LEADS;
  });

  const [opportunities, setOpportunities] = useState<OppRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { opportunities?: OppRecord[] };
        if (Array.isArray(parsed.opportunities)) return parsed.opportunities;
      }
    } catch {
      // ignore
    }
    return INITIAL_OPPORTUNITIES;
  });

  const [projects, setProjects] = useState<ProjectRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { projects?: ProjectRecord[] };
        if (Array.isArray(parsed.projects)) return parsed.projects;
      }
    } catch {
      // ignore
    }
    return INITIAL_PROJECTS;
  });

  const [monthlyRevenue] = useState<number[]>(INITIAL_MONTHLY_REVENUE);
  const [monthlyExpenses] = useState<number[]>(INITIAL_MONTHLY_EXPENSES);
  const [monthlySales] = useState<number[]>(INITIAL_MONTHLY_SALES);

  // Search states
  const [leadSearch, setLeadSearch] = useState("");
  const [oppSearch, setOppSearch] = useState("");
  const [projectSearch, setProjectSearch] = useState("");

  // Modals & Drawers
  const [newModal, setNewModal] = useState<"lead" | "opp" | "project" | null>(null);
  const [reportModal, setReportModal] = useState<"lead" | "opp" | "project" | null>(null);
  const [reportSortCol, setReportSortCol] = useState<string>("name");
  const [reportSortAsc, setReportSortAsc] = useState(true);

  const [kpiDrilldown, setKpiDrilldown] = useState<Kpi["key"] | null>(null);
  const [drawerItem, setDrawerItem] = useState<
    | { kind: "lead"; data: LeadRecord }
    | { kind: "opp"; data: OppRecord }
    | { kind: "project"; data: ProjectRecord }
    | null
  >(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // New form states
  const [newLeadForm, setNewLeadForm] = useState({
    name: "",
    company: "",
    phone: "",
    source: "Website",
    status: "New" as LeadStatus,
    value: "",
  });
  const [newOppForm, setNewOppForm] = useState({
    name: "",
    account: "",
    stage: "Discovery" as OppStage,
    amount: "",
    closeDate: "2027-01-15",
  });
  const [newProjForm, setNewProjForm] = useState({
    name: "",
    customer: "",
    manager: "Sujal Naik",
    status: "On track" as ProjectStatus,
    budget: "",
    deadline: "2027-01-30",
  });
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setInitialLoading(false), 500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ leads, opportunities, projects }));
    } catch {
      // ignore
    }
  }, [leads, opportunities, projects]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2000);
  };

  // Period slicing
  const sliceCount = range === "Month" ? 1 : range === "Quarter" ? 3 : 12;
  const periodMonths = MONTHS.slice(-sliceCount);
  const periodRev = monthlyRevenue.slice(-sliceCount);
  const periodExp = monthlyExpenses.slice(-sliceCount);
  const periodSales = monthlySales.slice(-sliceCount);

  const calcDelta = (series: number[], currentSum: number): { text: string; pct: number } => {
    if (sliceCount === 12) return { text: "▲ 14.0%", pct: 14 };
    const prevSlice = series.slice(-(sliceCount * 2), -sliceCount);
    const prevSum = prevSlice.reduce((a, b) => a + b, 0) || 1;
    const pct = ((currentSum - prevSum) / prevSum) * 100;
    const arrow = pct >= 0 ? "▲" : "▼";
    return { text: `${arrow} ${Math.abs(pct).toFixed(1)}%`, pct };
  };

  const totalRev = periodRev.reduce((a, b) => a + b, 0);
  const totalExp = periodExp.reduce((a, b) => a + b, 0);
  const totalSales = periodSales.reduce((a, b) => a + b, 0);

  const revDelta = calcDelta(monthlyRevenue, totalRev);
  const expDelta = calcDelta(monthlyExpenses, totalExp);
  const salesDelta = calcDelta(monthlySales, totalSales);

  const onTrackCount = projects.filter((p) => p.status === "On track").length;
  const atRiskCount = projects.filter((p) => p.status === "At risk").length;
  const delayedCount = projects.filter((p) => p.status === "Delayed").length;

  const kpis: Kpi[] = [
    {
      key: "leads",
      label: "Total leads",
      value: String(leads.length),
      delta: "▲ 12.4%",
      tone: "good",
      note: "from live leads",
      color: "#B7791F",
      tint: "rgba(251,191,36,0.20)",
      icon: Star,
      spark: [6, 8, 7, 10, 9, 11, leads.length],
    },
    {
      key: "customers",
      label: "Customers",
      value: String(new Set(projects.map((p) => p.customer)).size),
      delta: "▲ 5.1%",
      tone: "good",
      note: "active accounts",
      color: "#06607F",
      tint: "rgba(6,96,127,0.12)",
      icon: Users,
      spark: [4, 5, 5, 6, 7, 8],
    },
    {
      key: "sales",
      label: "Sales",
      value: formatINR(totalSales),
      delta: salesDelta.text,
      tone: salesDelta.pct >= 0 ? "good" : "bad",
      note: range === "Year" ? "full FY" : `last ${sliceCount}m`,
      color: "#1D6FD1",
      tint: "rgba(29,111,209,0.12)",
      icon: TrendingUp,
      spark: periodSales.length > 1 ? periodSales : [totalSales * 0.9, totalSales],
    },
    {
      key: "revenue",
      label: "Revenue",
      value: formatINR(totalRev),
      delta: revDelta.text,
      tone: revDelta.pct >= 0 ? "good" : "bad",
      note: range === "Year" ? "full FY" : `last ${sliceCount}m`,
      color: "#0B8FA8",
      tint: "rgba(11,143,168,0.13)",
      icon: IndianRupee,
      spark: periodRev.length > 1 ? periodRev : [totalRev * 0.9, totalRev],
    },
    {
      key: "expenses",
      label: "Expenses",
      value: formatINR(totalExp),
      delta: expDelta.text,
      tone: expDelta.pct <= 0 ? "good" : "bad",
      note: range === "Year" ? "full FY" : `last ${sliceCount}m`,
      color: "#F26B1D",
      tint: "rgba(242,107,29,0.14)",
      icon: Receipt,
      spark: periodExp.length > 1 ? periodExp : [totalExp * 0.9, totalExp],
    },
    {
      key: "projects",
      label: "Active projects",
      value: String(projects.length),
      delta: `${atRiskCount} at risk`,
      tone: atRiskCount + delayedCount > 0 ? "bad" : "good",
      note: `${onTrackCount} on track, ${delayedCount} delayed`,
      color: "#B7791F",
      tint: "rgba(251,191,36,0.20)",
      icon: Folder,
      segments: [
        { value: onTrackCount, color: "#15803D" },
        { value: atRiskCount, color: "#F5A800" },
        { value: delayedCount, color: "#C62828" },
      ],
    },
  ];

  // Filtered table rows
  const filteredLeads = useMemo(() => {
    const q = leadSearch.trim().toLowerCase();
    if (!q) return leads;
    return leads.filter((l) =>
      [l.name, l.company, l.phone, l.source, l.status].some((v) => v.toLowerCase().includes(q))
    );
  }, [leads, leadSearch]);

  const filteredOpps = useMemo(() => {
    const q = oppSearch.trim().toLowerCase();
    if (!q) return opportunities;
    return opportunities.filter((o) =>
      [o.name, o.account, o.stage, o.closeDate].some((v) => v.toLowerCase().includes(q))
    );
  }, [opportunities, oppSearch]);

  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) =>
      [p.name, p.customer, p.manager, p.status, p.deadline].some((v) =>
        v.toLowerCase().includes(q)
      )
    );
  }, [projects, projectSearch]);

  // Chart data derived from state
  const leadsChartData = useMemo(() => {
    const statuses: LeadStatus[] = ["New", "Contacted", "Qualified", "Proposal", "Lost"];
    return {
      labels: statuses,
      datasets: [
        {
          label: "Leads",
          data: statuses.map((s) => leads.filter((l) => l.status === s).length),
          backgroundColor: [colors.blue, colors.teal, "#15803D", colors.yellow, "#C62828"],
          borderRadius: 6,
        },
      ],
    };
  }, [leads]);

  const oppsPieData = useMemo(() => {
    const stages: OppStage[] = ["Discovery", "Proposal", "Negotiation", "Closed Won", "Closed Lost"];
    return {
      labels: stages,
      datasets: [
        {
          data: stages.map((st) =>
            opportunities.filter((o) => o.stage === st).reduce((sum, o) => sum + o.amount, 0)
          ),
          backgroundColor: [colors.blue, colors.yellow, colors.orange, "#15803D", "#C62828"],
        },
      ],
    };
  }, [opportunities]);

  const projectsDoughnutData = useMemo(
    () => ({
      labels: ["On track", "At risk", "Delayed"],
      datasets: [
        {
          data: [onTrackCount, atRiskCount, delayedCount],
          backgroundColor: ["#15803D", colors.yellow, "#C62828"],
        },
      ],
    }),
    [onTrackCount, atRiskCount, delayedCount]
  );

  const revExpChartData = {
    labels: periodMonths,
    datasets: [
      {
        label: "Revenue (₹L)",
        data: periodRev.map((v) => Math.round(v / 100000)),
        borderColor: colors.teal,
        backgroundColor: "rgba(6,96,127,0.12)",
        fill: true,
        tension: 0.35,
      },
      {
        label: "Expenses (₹L)",
        data: periodExp.map((v) => Math.round(v / 100000)),
        borderColor: colors.orange,
        backgroundColor: "rgba(242,107,29,0.10)",
        fill: true,
        tension: 0.35,
      },
    ],
  };

  const salesBarData = {
    labels: periodMonths,
    datasets: [
      {
        label: "Sales (₹L)",
        data: periodSales.map((v) => Math.round(v / 100000)),
        backgroundColor: colors.navy,
        borderRadius: 5,
      },
    ],
  };

  const barOpts: ChartOptions<"bar"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: "bottom", labels: { boxWidth: 10, font: { size: 11 } } } },
    scales: {
      x: { grid: { display: false }, ticks: { color: colors.tick, font: { size: 11 } } },
      y: { grid: { color: colors.grid }, ticks: { color: colors.tick, font: { size: 11 } } },
    },
  };

  const lineOpts: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        enabled: true,
        mode: "index",
        intersect: false,
        backgroundColor: "#FFFFFF",
        titleColor: "#003985",
        bodyColor: "#1E293B",
        borderColor: "#D4D4D4",
        borderWidth: 1,
        padding: 10,
        cornerRadius: 8,
        usePointStyle: true,
        boxPadding: 5,
        callbacks: {
          label: (ctx) => {
            const name = (ctx.dataset.label ?? "").replace(" (₹L)", "");
            return ` ${name}: ₹${ctx.parsed.y}L`;
          },
        },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: colors.tick, font: { size: 11 } } },
      y: {
        grid: { color: colors.grid },
        ticks: {
          color: colors.tick,
          font: { size: 11 },
          callback: (value) => `₹${value}L`,
        },
      },
    },
  };

  const pieOnlyOpts: ChartOptions<"pie"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: "bottom", labels: { boxWidth: 10, font: { size: 11 } } } },
  };

  const doughnutOpts: ChartOptions<"doughnut"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: "bottom", labels: { boxWidth: 10, font: { size: 11 } } } },
  };

  // Add record handlers
  const handleAddLead = (e: FormEvent) => {
    e.preventDefault();
    if (!newLeadForm.name.trim() || !newLeadForm.company.trim()) {
      setFormError("Name and Company are required.");
      return;
    }
    const created: LeadRecord = {
      id: `l-${Date.now()}`,
      name: newLeadForm.name.trim(),
      company: newLeadForm.company.trim(),
      phone: newLeadForm.phone.trim() || "—",
      source: newLeadForm.source,
      status: newLeadForm.status,
      value: Number(newLeadForm.value) || 0,
    };
    setLeads((prev) => [created, ...prev]);
    setNewModal(null);
    setFormError("");
    setNewLeadForm({ name: "", company: "", phone: "", source: "Website", status: "New", value: "" });
    showToast("Added");
  };

  const handleAddOpp = (e: FormEvent) => {
    e.preventDefault();
    if (!newOppForm.name.trim() || !newOppForm.account.trim()) {
      setFormError("Opportunity Name and Account are required.");
      return;
    }
    const created: OppRecord = {
      id: `o-${Date.now()}`,
      name: newOppForm.name.trim(),
      account: newOppForm.account.trim(),
      stage: newOppForm.stage,
      amount: Number(newOppForm.amount) || 0,
      closeDate: newOppForm.closeDate,
    };
    setOpportunities((prev) => [created, ...prev]);
    setNewModal(null);
    setFormError("");
    setNewOppForm({ name: "", account: "", stage: "Discovery", amount: "", closeDate: "2027-01-15" });
    showToast("Added");
  };

  const handleAddProject = (e: FormEvent) => {
    e.preventDefault();
    if (!newProjForm.name.trim() || !newProjForm.customer.trim()) {
      setFormError("Project Name and Customer are required.");
      return;
    }
    const created: ProjectRecord = {
      id: `p-${Date.now()}`,
      name: newProjForm.name.trim(),
      customer: newProjForm.customer.trim(),
      manager: newProjForm.manager,
      status: newProjForm.status,
      budget: Number(newProjForm.budget) || 0,
      deadline: newProjForm.deadline,
    };
    setProjects((prev) => [created, ...prev]);
    setNewModal(null);
    setFormError("");
    setNewProjForm({ name: "", customer: "", manager: "Sujal Naik", status: "On track", budget: "", deadline: "2027-01-30" });
    showToast("Added");
  };

  const handleUpdateDrawerStatus = (newStatus: string) => {
    if (!drawerItem) return;
    if (drawerItem.kind === "lead") {
      const updated = { ...drawerItem.data, status: newStatus as LeadStatus };
      setLeads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
      setDrawerItem({ kind: "lead", data: updated });
    } else if (drawerItem.kind === "opp") {
      const updated = { ...drawerItem.data, stage: newStatus as OppStage };
      setOpportunities((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setDrawerItem({ kind: "opp", data: updated });
    } else {
      const updated = { ...drawerItem.data, status: newStatus as ProjectStatus };
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setDrawerItem({ kind: "project", data: updated });
    }
  };

  const handleDeleteDrawerItem = () => {
    if (!drawerItem) return;
    if (drawerItem.kind === "lead") {
      setLeads((prev) => prev.filter((l) => l.id !== drawerItem.data.id));
    } else if (drawerItem.kind === "opp") {
      setOpportunities((prev) => prev.filter((o) => o.id !== drawerItem.data.id));
    } else {
      setProjects((prev) => prev.filter((p) => p.id !== drawerItem.data.id));
    }
    setConfirmDelete(false);
    setDrawerItem(null);
  };

  const ranges: RangeType[] = ["Month", "Quarter", "Year"];

  return (
    <div className="space-y-3" style={{ fontFamily: "Ubuntu, sans-serif" } as CSSProperties}>
      <Toast message={toastMsg} />

      {/* Animated Network Welcome Banner */}
      <NetworkBanner userName="Sujal" />

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h1 className="text-xl font-semibold text-[#003C87]">Business overview</h1>
          <p className="text-[13px] text-[#5E6E82]">Pixtron Systems, {getCurrentFY()}</p>
        </div>
        <div className="flex overflow-hidden rounded-full border border-[#DDE3EA] bg-white">
          {ranges.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`px-3.5 py-1.5 text-[13px] focus:outline-none ${
                range === r ? "bg-[#06607F] text-white" : "text-[#5E6E82]"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* KPIs */}
      {initialLoading ? (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-white p-3.5 shadow-xs" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
          {kpis.map((k) => (
            <KpiCard key={k.key} kpi={k} onClick={() => setKpiDrilldown(k.key)} />
          ))}
        </div>
      )}

      {/* Leads & Opportunities */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <DashCard
          title="My Leads"
          icon={Star}
          iconBg={colors.yellow}
          showNew
          onNew={() => {
            setFormError("");
            setNewModal("lead");
          }}
          onViewReport={() => setReportModal("lead")}
          showSearch
          searchValue={leadSearch}
          onSearchChange={setLeadSearch}
          chartContent={
            <div className="h-56">
              <Bar data={leadsChartData} options={barOpts} />
            </div>
          }
        >
          {leads.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              <p>No leads yet. Add your first lead.</p>
              <button
                type="button"
                onClick={() => setNewModal("lead")}
                className="mt-2 rounded-md bg-[#F26B1D] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Add Lead
              </button>
            </div>
          ) : filteredLeads.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">No results</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5E9F0] text-[#5E6E82]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className="py-2 pr-2 font-semibold">Name</th>
                    <th className="py-2 pr-2 font-semibold">Company</th>
                    <th className="py-2 pr-2 font-semibold">Status</th>
                    <th className="py-2 text-right font-semibold">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F2F5]">
                  {filteredLeads.slice(0, 5).map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50">
                      <td className="py-2 pr-2">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDelete(false);
                            setDrawerItem({ kind: "lead", data: l });
                          }}
                          className="font-semibold text-[#0A6CC2] hover:underline focus:outline-none focus:ring-1 focus:ring-[#0A6CC2]"
                        >
                          {l.name}
                        </button>
                      </td>
                      <td className="py-2 pr-2 text-slate-600">{l.company}</td>
                      <td className="py-2 pr-2">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                          {l.status}
                        </span>
                      </td>
                      <td className="py-2 text-right font-medium text-slate-800">
                        {formatINR(l.value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DashCard>

        <DashCard
          title="My Opportunities"
          icon={CrownIcon}
          iconBg={colors.orange}
          showNew
          onNew={() => {
            setFormError("");
            setNewModal("opp");
          }}
          onViewReport={() => setReportModal("opp")}
          showSearch
          searchValue={oppSearch}
          onSearchChange={setOppSearch}
          chartContent={
            <div className="h-56">
              <Pie data={oppsPieData} options={pieOnlyOpts} />
            </div>
          }
        >
          {opportunities.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              <p>No opportunities yet. Add your first opportunity.</p>
              <button
                type="button"
                onClick={() => setNewModal("opp")}
                className="mt-2 rounded-md bg-[#F26B1D] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Add Opportunity
              </button>
            </div>
          ) : filteredOpps.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">No results</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5E9F0] text-[#5E6E82]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className="py-2 pr-2 font-semibold">Opportunity</th>
                    <th className="py-2 pr-2 font-semibold">Account</th>
                    <th className="py-2 pr-2 font-semibold">Stage</th>
                    <th className="py-2 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F2F5]">
                  {filteredOpps.slice(0, 5).map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <td className="py-2 pr-2">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDelete(false);
                            setDrawerItem({ kind: "opp", data: o });
                          }}
                          className="font-semibold text-[#0A6CC2] hover:underline focus:outline-none focus:ring-1 focus:ring-[#0A6CC2]"
                        >
                          {o.name}
                        </button>
                      </td>
                      <td className="py-2 pr-2 text-slate-600">{o.account}</td>
                      <td className="py-2 pr-2">
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          {o.stage}
                        </span>
                      </td>
                      <td className="py-2 text-right font-medium text-slate-800">
                        {formatINR(o.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DashCard>
      </div>

      {/* Revenue vs Expenses (chart-only, no View Chart/Table dropdown) */}
      <div className="grid grid-cols-1 gap-3">
        <DashCard title="Revenue vs Expenses" icon={TrendingUp} iconBg={colors.teal}>
          <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-[minmax(0,1fr)_200px]">
            <div className="h-60">
              <Line data={revExpChartData} options={lineOpts} />
            </div>
            <div className="space-y-3 border-t border-[#E5E9F0] pt-3 lg:border-t-0 lg:border-l lg:pl-5 lg:pt-0">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-medium text-[#5E6E82]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#06607F]" />
                  Revenue
                </span>
                <span className="font-bold text-[#003985]">{formatINR(totalRev)}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-medium text-[#5E6E82]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F26B1D]" />
                  Expenses
                </span>
                <span className="font-bold text-[#003985]">{formatINR(totalExp)}</span>
              </div>
            </div>
          </div>
        </DashCard>
      </div>

      {/* Sales by Month (chart-only) & Active Projects */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[2fr_3fr]">
        <DashCard title="Sales by Month" icon={BarChart3} iconBg={colors.teal}>
          <div className="h-56">
            <Bar data={salesBarData} options={barOpts} />
          </div>
        </DashCard>

        <DashCard
          title="Active Projects"
          icon={Folder}
          iconBg={colors.yellow}
          showNew
          onNew={() => {
            setFormError("");
            setNewModal("project");
          }}
          onViewReport={() => setReportModal("project")}
          showSearch
          searchValue={projectSearch}
          onSearchChange={setProjectSearch}
          chartContent={
            <div className="h-56">
              <Doughnut data={projectsDoughnutData} options={doughnutOpts} />
            </div>
          }
        >
          {projects.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              <p>No projects yet. Add your first project.</p>
              <button
                type="button"
                onClick={() => setNewModal("project")}
                className="mt-2 rounded-md bg-[#F26B1D] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Add Project
              </button>
            </div>
          ) : filteredProjects.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">No results</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5E9F0] text-[#5E6E82]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className="py-2 pr-2 font-semibold">Project</th>
                    <th className="py-2 pr-2 font-semibold">Customer</th>
                    <th className="py-2 pr-2 font-semibold">Status</th>
                    <th className="py-2 text-right font-semibold">Budget</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F2F5]">
                  {filteredProjects.slice(0, 5).map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-2 pr-2">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDelete(false);
                            setDrawerItem({ kind: "project", data: p });
                          }}
                          className="font-semibold text-[#0A6CC2] hover:underline focus:outline-none focus:ring-1 focus:ring-[#0A6CC2]"
                        >
                          {p.name}
                        </button>
                      </td>
                      <td className="py-2 pr-2 text-slate-600">{p.customer}</td>
                      <td className="py-2 pr-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            p.status === "On track"
                              ? "bg-emerald-50 text-emerald-700"
                              : p.status === "At risk"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-2 text-right font-medium text-slate-800">
                        {formatINR(p.budget)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DashCard>
      </div>

      {/* NEW RECORD MODAL */}
      <Modal
        open={newModal !== null}
        title={
          newModal === "lead"
            ? "New Lead"
            : newModal === "opp"
            ? "New Opportunity"
            : "New Project"
        }
        onClose={() => setNewModal(null)}
      >
        {newModal === "lead" && (
          <form onSubmit={handleAddLead} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-[#003C87]">Name *</label>
                <input
                  type="text"
                  value={newLeadForm.name}
                  onChange={(e) => setNewLeadForm({ ...newLeadForm, name: e.target.value })}
                  className="w-full rounded-md border border-[#DDE3EA] px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003C87]">Company *</label>
                <input
                  type="text"
                  value={newLeadForm.company}
                  onChange={(e) => setNewLeadForm({ ...newLeadForm, company: e.target.value })}
                  className="w-full rounded-md border border-[#DDE3EA] px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003C87]">Phone</label>
                <input
                  type="text"
                  value={newLeadForm.phone}
                  onChange={(e) => setNewLeadForm({ ...newLeadForm, phone: e.target.value })}
                  className="w-full rounded-md border border-[#DDE3EA] px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003C87]">Value (₹)</label>
                <input
                  type="number"
                  value={newLeadForm.value}
                  onChange={(e) => setNewLeadForm({ ...newLeadForm, value: e.target.value })}
                  className="w-full rounded-md border border-[#DDE3EA] px-3 py-1.5"
                />
              </div>
            </div>
            {formError && <p className="text-red-600">{formError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewModal(null)} className="rounded-md border px-3 py-1.5">
                Cancel
              </button>
              <button type="submit" className="rounded-md bg-[#F26B1D] px-4 py-1.5 font-semibold text-white">
                Save Lead
              </button>
            </div>
          </form>
        )}

        {newModal === "opp" && (
          <form onSubmit={handleAddOpp} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-[#003C87]">Opportunity Name *</label>
                <input
                  type="text"
                  value={newOppForm.name}
                  onChange={(e) => setNewOppForm({ ...newOppForm, name: e.target.value })}
                  className="w-full rounded-md border border-[#DDE3EA] px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003C87]">Account *</label>
                <input
                  type="text"
                  value={newOppForm.account}
                  onChange={(e) => setNewOppForm({ ...newOppForm, account: e.target.value })}
                  className="w-full rounded-md border border-[#DDE3EA] px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003C87]">Amount (₹)</label>
                <input
                  type="number"
                  value={newOppForm.amount}
                  onChange={(e) => setNewOppForm({ ...newOppForm, amount: e.target.value })}
                  className="w-full rounded-md border border-[#DDE3EA] px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003C87]">Close Date</label>
                <input
                  type="date"
                  value={newOppForm.closeDate}
                  onChange={(e) => setNewOppForm({ ...newOppForm, closeDate: e.target.value })}
                  className="w-full rounded-md border border-[#DDE3EA] px-3 py-1.5"
                />
              </div>
            </div>
            {formError && <p className="text-red-600">{formError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewModal(null)} className="rounded-md border px-3 py-1.5">
                Cancel
              </button>
              <button type="submit" className="rounded-md bg-[#F26B1D] px-4 py-1.5 font-semibold text-white">
                Save Opportunity
              </button>
            </div>
          </form>
        )}

        {newModal === "project" && (
          <form onSubmit={handleAddProject} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-[#003C87]">Project Name *</label>
                <input
                  type="text"
                  value={newProjForm.name}
                  onChange={(e) => setNewProjForm({ ...newProjForm, name: e.target.value })}
                  className="w-full rounded-md border border-[#DDE3EA] px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003C87]">Customer *</label>
                <input
                  type="text"
                  value={newProjForm.customer}
                  onChange={(e) => setNewProjForm({ ...newProjForm, customer: e.target.value })}
                  className="w-full rounded-md border border-[#DDE3EA] px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003C87]">Budget (₹)</label>
                <input
                  type="number"
                  value={newProjForm.budget}
                  onChange={(e) => setNewProjForm({ ...newProjForm, budget: e.target.value })}
                  className="w-full rounded-md border border-[#DDE3EA] px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003C87]">Deadline</label>
                <input
                  type="date"
                  value={newProjForm.deadline}
                  onChange={(e) => setNewProjForm({ ...newProjForm, deadline: e.target.value })}
                  className="w-full rounded-md border border-[#DDE3EA] px-3 py-1.5"
                />
              </div>
            </div>
            {formError && <p className="text-red-600">{formError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewModal(null)} className="rounded-md border px-3 py-1.5">
                Cancel
              </button>
              <button type="submit" className="rounded-md bg-[#F26B1D] px-4 py-1.5 font-semibold text-white">
                Save Project
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* VIEW REPORT MODAL */}
      <Modal
        open={reportModal !== null}
        maxWidth="max-w-3xl"
        title={
          reportModal === "lead"
            ? "Leads Report"
            : reportModal === "opp"
            ? "Opportunities Report"
            : "Active Projects Report"
        }
        onClose={() => setReportModal(null)}
      >
        <div className="mb-3 flex justify-end">
          <button
            type="button"
            onClick={() => {
              if (reportModal === "lead") {
                downloadCSV(
                  "leads-report.csv",
                  ["Name", "Company", "Phone", "Source", "Status", "Value"],
                  leads.map((l) => [l.name, l.company, l.phone, l.source, l.status, l.value])
                );
              } else if (reportModal === "opp") {
                downloadCSV(
                  "opportunities-report.csv",
                  ["Opportunity", "Account", "Stage", "Amount", "Close Date"],
                  opportunities.map((o) => [o.name, o.account, o.stage, o.amount, o.closeDate])
                );
              } else {
                downloadCSV(
                  "projects-report.csv",
                  ["Project", "Customer", "Manager", "Status", "Budget", "Deadline"],
                  projects.map((p) => [p.name, p.customer, p.manager, p.status, p.budget, p.deadline])
                );
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#003C87] px-3 py-1.5 text-xs font-semibold text-white"
          >
            <Download size={13} /> Export CSV
          </button>
        </div>

        <div className="overflow-x-auto rounded-md border border-[#E5E9F0]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F3F3F3] text-[#003C87]">
              <tr className="divide-x divide-[#D4D4D4]">
                <th
                  onClick={() => {
                    setReportSortCol("name");
                    setReportSortAsc((a) => !a);
                  }}
                  className="cursor-pointer px-3 py-2 font-semibold"
                >
                  Name ↕
                </th>
                <th className="px-3 py-2 font-semibold">
                  {reportModal === "lead" ? "Company" : reportModal === "opp" ? "Account" : "Customer"}
                </th>
                <th className="px-3 py-2 font-semibold">Status / Stage</th>
                <th
                  onClick={() => {
                    setReportSortCol("amount");
                    setReportSortAsc((a) => !a);
                  }}
                  className="cursor-pointer px-3 py-2 text-right font-semibold"
                >
                  Amount ↕
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {(reportModal === "lead"
                ? [...leads].sort((a, b) =>
                    reportSortCol === "amount"
                      ? reportSortAsc
                        ? a.value - b.value
                        : b.value - a.value
                      : reportSortAsc
                      ? a.name.localeCompare(b.name)
                      : b.name.localeCompare(a.name)
                  )
                : reportModal === "opp"
                ? [...opportunities].sort((a, b) =>
                    reportSortCol === "amount"
                      ? reportSortAsc
                        ? a.amount - b.amount
                        : b.amount - a.amount
                      : reportSortAsc
                      ? a.name.localeCompare(b.name)
                      : b.name.localeCompare(a.name)
                  )
                : [...projects].sort((a, b) =>
                    reportSortCol === "amount"
                      ? reportSortAsc
                        ? a.budget - b.budget
                        : b.budget - a.budget
                      : reportSortAsc
                      ? a.name.localeCompare(b.name)
                      : b.name.localeCompare(a.name)
                  )
              ).map((row) => (
                <tr key={row.id}>
                  <td className="px-3 py-2 font-medium text-[#003C87]">{row.name}</td>
                  <td className="px-3 py-2">
                    {"company" in row ? row.company : "account" in row ? row.account : row.customer}
                  </td>
                  <td className="px-3 py-2">
                    {"status" in row ? row.status : row.stage}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold">
                    {formatINR("value" in row ? row.value : "amount" in row ? row.amount : row.budget)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>

      {/* KPI DRILLDOWN MODAL */}
      <Modal
        open={kpiDrilldown !== null}
        title={
          kpiDrilldown === "leads"
            ? "All Leads"
            : kpiDrilldown === "projects"
            ? "All Active Projects"
            : kpiDrilldown === "customers"
            ? "Active Customers"
            : "Monthly Financial Breakdown"
        }
        onClose={() => setKpiDrilldown(null)}
      >
        {kpiDrilldown === "leads" ? (
          <ul className="divide-y divide-[#E5E9F0] text-xs">
            {leads.map((l) => (
              <li key={l.id} className="flex justify-between py-2">
                <span className="font-semibold text-[#003C87]">{l.name} ({l.company})</span>
                <span>{l.status} • {formatINR(l.value)}</span>
              </li>
            ))}
          </ul>
        ) : kpiDrilldown === "projects" || kpiDrilldown === "customers" ? (
          <ul className="divide-y divide-[#E5E9F0] text-xs">
            {projects.map((p) => (
              <li key={p.id} className="flex justify-between py-2">
                <span className="font-semibold text-[#003C87]">{p.name} ({p.customer})</span>
                <span>{p.status} • {formatINR(p.budget)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b text-[#003C87]">
              <tr className="divide-x divide-[#D4D4D4]">
                <th className="py-1.5">Month</th>
                <th className="py-1.5 text-right">Sales</th>
                <th className="py-1.5 text-right">Revenue</th>
                <th className="py-1.5 text-right">Expenses</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {periodMonths.map((m, idx) => (
                <tr key={m}>
                  <td className="py-1.5 font-medium">{m}</td>
                  <td className="py-1.5 text-right">{formatINR(periodSales[idx])}</td>
                  <td className="py-1.5 text-right">{formatINR(periodRev[idx])}</td>
                  <td className="py-1.5 text-right">{formatINR(periodExp[idx])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Modal>

      {/* RIGHT-SIDE DETAIL DRAWER */}
      <Drawer
        open={drawerItem !== null}
        title={drawerItem?.data.name ?? "Details"}
        onClose={() => {
          setConfirmDelete(false);
          setDrawerItem(null);
        }}
      >
        {drawerItem && (
          <div className="space-y-4 text-xs">
            <div className="rounded-lg border border-[#E5E9F0] bg-slate-50 p-3 space-y-2">
              <p>
                <span className="text-slate-500">Organization: </span>
                <span className="font-semibold text-slate-800">
                  {drawerItem.kind === "lead"
                    ? drawerItem.data.company
                    : drawerItem.kind === "opp"
                    ? drawerItem.data.account
                    : drawerItem.data.customer}
                </span>
              </p>
              <p>
                <span className="text-slate-500">Amount: </span>
                <span className="font-bold text-[#003C87]">
                  {formatINR(
                    drawerItem.kind === "lead"
                      ? drawerItem.data.value
                      : drawerItem.kind === "opp"
                      ? drawerItem.data.amount
                      : drawerItem.data.budget
                  )}
                </span>
              </p>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#003C87]">Edit status</label>
              <select
                value={
                  drawerItem.kind === "opp" ? drawerItem.data.stage : drawerItem.data.status
                }
                onChange={(e) => handleUpdateDrawerStatus(e.target.value)}
                className="w-full rounded-md border border-[#DDE3EA] px-3 py-2 text-xs"
              >
                {(drawerItem.kind === "lead"
                  ? ["New", "Contacted", "Qualified", "Proposal", "Lost"]
                  : drawerItem.kind === "opp"
                  ? ["Discovery", "Proposal", "Negotiation", "Closed Won", "Closed Lost"]
                  : ["On track", "At risk", "Delayed"]
                ).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="border-t border-[#E5E9F0] pt-4">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-2 font-semibold text-red-700 hover:bg-red-100"
                >
                  <Trash2 size={14} /> Delete
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDeleteDrawerItem}
                    className="rounded-md bg-red-600 px-3 py-2 font-semibold text-white"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-md border px-3 py-2 text-slate-600"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}

export default Dashboard;

// ---------- API REPLACEMENT GUIDE ----------
// 1. Leads: replace INITIAL_LEADS + localStorage with fetchLeads() / createLead(payload)
// 2. Opportunities: replace INITIAL_OPPORTUNITIES + localStorage with fetchOpportunities() / createOpportunity(payload)
// 3. Projects: replace INITIAL_PROJECTS + localStorage with fetchProjects() / createProject(payload)
// 4. Financials: replace INITIAL_MONTHLY_REVENUE / EXPENSES / SALES with fetchMonthlyFinancials(range)
// 5. Mutations: replace handleUpdateDrawerStatus & handleDeleteDrawerItem with updateEntityStatus(id, status) & deleteEntity(id)
