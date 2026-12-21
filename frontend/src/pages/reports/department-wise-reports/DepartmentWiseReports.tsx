import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Boxes,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Columns3,
  Download,
  Factory,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  IndianRupee,
  Layers,
  Megaphone,
  Package,
  Receipt,
  RefreshCw,
  Search,
  ShoppingCart,
  TrendingUp,
  Truck,
  Users,
  Warehouse,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import { buildSampleRows, DEPARTMENTS_DATA, type DepartmentMeta } from './reportsData';

const DEPT_ICONS: Record<string, LucideIcon> = {
  crm: Users,
  sales: TrendingUp,
  marketing: Megaphone,
  purchase: ShoppingCart,
  inventory: Boxes,
  planning: Calendar,
  manufacturing: Factory,
  projects: FolderKanban,
  finance: IndianRupee,
  hr: Building2,
  resources: Layers,
  procurement: ClipboardList,
  storage: Warehouse,
  logistics: Truck,
  service: Wrench,
  gst: Receipt,
  documents: FileText,
};

const DATE_RANGES = [
  'Today',
  'This Week',
  'This Month',
  'Last Month',
  'This Quarter',
  'This Year',
  'Custom Date Range',
] as const;

/** Same tints as the KPI cards in the other modules. */
const TINTS = [
  { bg: '#E6F1FB', fg: '#0C447C' },
  { bg: '#E1F5EE', fg: '#085041' },
  { bg: '#FEF3C7', fg: '#92400E' },
  { bg: '#FDEBDD', fg: '#9A3F10' },
  { bg: '#EEF0FB', fg: '#3730A3' },
];
const tintOf = (id: string) => TINTS[Math.max(0, DEPARTMENTS_DATA.findIndex((d) => d.id === id)) % TINTS.length];

const STATUS_STYLE: Record<string, { badge: string; bar: string }> = {
  Completed: { badge: 'bg-emerald-100 text-emerald-700', bar: 'bg-emerald-500' },
  Approved: { badge: 'bg-[#E6F1FB] text-[#003985]', bar: 'bg-[#003985]' },
  'In Progress': { badge: 'bg-sky-100 text-sky-700', bar: 'bg-sky-500' },
  Pending: { badge: 'bg-[#FDEBDD] text-[#9A3F10]', bar: 'bg-[#ED691D]' },
};
const STATUSES = Object.keys(STATUS_STYLE);

const btnMotion =
  'transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0';
const btnGhost = `inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#003985] hover:bg-slate-50 ${btnMotion}`;
const fieldCls =
  'rounded-md border border-[#D4D4D4] bg-white px-2.5 py-2 text-xs text-slate-700 outline-none focus:border-[#003985] focus:ring-2 focus:ring-[#003985]/10';

/** Same design and hover animation as the summary cards in Employees.tsx. */
function KpiCard({ label, value, bg, fg, Icon }: { label: string; value: ReactNode; bg: string; fg: string; Icon: LucideIcon }) {
  return (
    <div
      style={{ background: bg, color: fg }}
      className="group relative flex min-h-[104px] flex-col justify-between overflow-hidden rounded-[14px] border-2 border-transparent p-5 shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-3 -right-2 opacity-15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-30 motion-reduce:transition-none"
      >
        <Icon className="h-20 w-20" />
      </span>
      <div className="truncate text-3xl font-bold leading-tight tabular-nums">{value}</div>
      <div className="mt-2 text-xs font-semibold">{label}</div>
    </div>
  );
}

function PageTitle({ icon: Icon, title, subtitle, tint }: { icon: LucideIcon; title: string; subtitle: string; tint?: { bg: string; fg: string } }) {
  return (
    <div className="flex items-center gap-3">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${tint ? '' : 'bg-[#005e85] text-white'}`}
        style={tint ? { background: tint.bg, color: tint.fg } : undefined}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <h1 className="text-lg font-bold text-[#003985]">{title}</h1>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
    </div>
  );
}

function SearchBox({ value, onChange, placeholder, className = '' }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full rounded-md border border-[#D4D4D4] bg-white py-2 pl-8 pr-3 text-xs outline-none focus:border-[#003985] focus:ring-2 focus:ring-[#003985]/10"
      />
    </div>
  );
}

function Crumbs({ items }: { items: { label: string; onClick?: () => void }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
      {items.map((it, i) => (
        <span key={it.label} className="flex items-center gap-1.5">
          {i > 0 && <ChevronRight size={12} className="text-slate-300" />}
          {it.onClick ? (
            <button type="button" onClick={it.onClick} className="hover:text-[#003985] hover:underline">
              {it.label}
            </button>
          ) : (
            <span className="font-semibold text-[#003985]">{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

function NoResults({ title, message }: { title: string; message: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white py-12 text-center">
      <EmptyBoxIllustration size={84} />
      <p className="mt-2 text-sm font-semibold text-[#003985]">{title}</p>
      <p className="mt-1 text-xs text-slate-500">{message}</p>
    </div>
  );
}

export default function DepartmentWiseReports() {
  const [selectedDept, setSelectedDept] = useState<DepartmentMeta | null>(null);
  const [selectedReport, setSelectedReport] = useState<string | null>(null);
  const [deptSearch, setDeptSearch] = useState('');
  const [reportSearch, setReportSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // Report details state
  const [dateRange, setDateRange] = useState<string>('This Month');
  const [statusFilter, setStatusFilter] = useState('All');
  const [tableSearch, setTableSearch] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [hiddenCols, setHiddenCols] = useState<string[]>([]);
  const [showCols, setShowCols] = useState(false);

  const q = deptSearch.trim().toLowerCase();
  const filteredDepts = useMemo(() => {
    if (!q) return DEPARTMENTS_DATA;
    return DEPARTMENTS_DATA.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.reports.some((r) => r.toLowerCase().includes(q)),
    );
  }, [q]);

  const reportData = useMemo(() => {
    if (!selectedDept || !selectedReport) return null;
    return buildSampleRows(selectedDept.name, selectedReport);
  }, [selectedDept, selectedReport]);

  // Rows after search only, so the status bar keeps showing every status.
  const searchedRows = useMemo(() => {
    if (!reportData) return [];
    const s = tableSearch.trim().toLowerCase();
    return reportData.rows.filter((r) => !s || Object.values(r).some((v) => String(v).toLowerCase().includes(s)));
  }, [reportData, tableSearch]);
  const filteredRows = useMemo(
    () => searchedRows.filter((r) => statusFilter === 'All' || String(r.Status) === statusFilter),
    [searchedRows, statusFilter],
  );

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((safePage - 1) * perPage, safePage * perPage);
  const visibleCols = reportData ? reportData.columns.filter((c) => !hiddenCols.includes(c)) : [];

  const exportExcel = () => {
    if (!reportData || !selectedReport) return;
    const headers = visibleCols.join(',');
    const lines = filteredRows.map((row) =>
      visibleCols.map((c) => `"${String(row[c] ?? '').replace(/"/g, '""')}"`).join(','),
    );
    const csv = [headers, ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedReport.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${selectedReport} to Excel (CSV).`);
  };

  const exportPdf = () => {
    if (!selectedReport) return;
    window.print();
    notify(`Prepared PDF export for ${selectedReport}.`);
  };

  const toReports = () => {
    setSelectedDept(null);
    setSelectedReport(null);
  };

  // 3. Report Details Page
  if (selectedDept && selectedReport && reportData) {
    const tint = tintOf(selectedDept.id);
    const Icon = DEPT_ICONS[selectedDept.id] ?? Package;
    const countOf = (s: string) => searchedRows.filter((r) => r.Status === s).length;
    const completedCount = filteredRows.filter((r) => r.Status === 'Completed' || r.Status === 'Approved').length;
    const pendingCount = filteredRows.filter((r) => r.Status === 'Pending' || r.Status === 'In Progress').length;
    const totalValue = filteredRows.reduce((s, r) => s + (Number(String(r['Value / Qty'] ?? '').replace(/[^\d]/g, '')) || 0), 0);

    return (
      <div className="space-y-4">
        {toast && (
          <div role="status" className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg bg-[#003985] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
            <CheckCircle2 size={15} className="text-[#ED691D]" />
            <span>{toast}</span>
          </div>
        )}

        <Crumbs
          items={[
            { label: 'Reports', onClick: toReports },
            { label: 'Department-wise Reports', onClick: toReports },
            { label: selectedDept.name, onClick: () => setSelectedReport(null) },
            { label: selectedReport },
          ]}
        />

        {/* Report Header */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="h-1.5" style={{ background: `linear-gradient(90deg, #003985, ${tint.fg} 60%, #ED691D)` }} />
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setSelectedReport(null)} className={btnGhost}>
                <ArrowLeft size={14} /> Back
              </button>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ background: tint.bg, color: tint.fg }}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-[#003985]">{selectedReport}</h1>
                <p className="text-xs text-slate-500">
                  {selectedDept.name} Department · Sample demonstration data · Date range: {dateRange}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => notify('Report refreshed.')} className={btnGhost}>
                <RefreshCw size={14} /> Refresh
              </button>
              <div className="relative">
                <button
                  type="button"
                  title="Columns"
                  aria-label="Columns"
                  aria-expanded={showCols}
                  onClick={() => setShowCols((v) => !v)}
                  className={`inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white p-2 text-[#003985] hover:bg-slate-50 ${btnMotion}`}
                >
                  <Columns3 size={14} />
                </button>
                {showCols && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setShowCols(false)} />
                    <div className="absolute right-0 z-40 mt-2 w-48 rounded-lg border border-slate-200 bg-white p-2 shadow-xl">
                      <p className="px-2 pb-1 text-[11px] font-semibold text-slate-500">Show columns</p>
                      {reportData.columns.map((col) => (
                        <label key={col} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs text-slate-700 hover:bg-[#E6F1FB]">
                          <input
                            type="checkbox"
                            className="accent-[#003985]"
                            checked={!hiddenCols.includes(col)}
                            disabled={!hiddenCols.includes(col) && visibleCols.length === 1}
                            onChange={() => setHiddenCols((h) => (h.includes(col) ? h.filter((x) => x !== col) : [...h, col]))}
                          />
                          {col}
                        </label>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={exportPdf}
                className={`inline-flex items-center gap-1.5 rounded-lg border border-[#003985] bg-white px-3 py-2 text-xs font-semibold text-[#003985] hover:bg-[#003985]/5 ${btnMotion}`}
              >
                <Download size={14} /> Export PDF
              </button>
              <button
                type="button"
                onClick={exportExcel}
                className={`inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#d85a12] ${btnMotion}`}
              >
                <FileSpreadsheet size={14} /> Export Excel
              </button>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <KpiCard label="Total Records" value={filteredRows.length} bg="#E6F1FB" fg="#0C447C" Icon={FileText} />
          <KpiCard label="Completed / Approved" value={completedCount} bg="#E1F5EE" fg="#085041" Icon={CheckCircle2} />
          <KpiCard label="Pending / In Progress" value={pendingCount} bg="#FDEBDD" fg="#9A3F10" Icon={Clock} />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#DDDBDA] bg-white p-3 shadow-xs">
          <SearchBox
            value={tableSearch}
            onChange={(v) => {
              setTableSearch(v);
              setPage(1);
            }}
            placeholder="Search report records..."
            className="w-full sm:w-64"
          />
          <select aria-label="Date range" value={dateRange} onChange={(e) => setDateRange(e.target.value)} className={fieldCls}>
            {DATE_RANGES.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select
            aria-label="Status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={fieldCls}
          >
            <option value="All">All Statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button
            type="button"
            onClick={() => {
              setDateRange('This Month');
              setStatusFilter('All');
              setTableSearch('');
              setPage(1);
            }}
            className="text-xs font-semibold text-[#ED691D] hover:underline"
          >
            Reset
          </button>
        </div>

        {/* Status split (click a status to filter the table) */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="mb-3 flex items-center gap-2 text-xs font-bold text-[#003985]">
            <BarChart3 size={15} /> Status split
          </h3>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100" role="img" aria-label="Records by status">
            {STATUSES.map((s) => {
              const n = countOf(s);
              return n > 0 ? (
                <div
                  key={s}
                  className={`${STATUS_STYLE[s].bar} transition-all duration-500 motion-reduce:transition-none`}
                  style={{ width: `${(n / searchedRows.length) * 100}%` }}
                  title={`${s}: ${n}`}
                />
              ) : null;
            })}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {STATUSES.map((s) => {
              const active = statusFilter === s;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setStatusFilter(active ? 'All' : s);
                    setPage(1);
                  }}
                  className={`flex items-center justify-between rounded-lg border-2 px-3 py-2 text-xs transition hover:-translate-y-0.5 hover:shadow-sm motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${active ? 'border-[#003985] bg-[#E6F1FB]' : 'border-transparent bg-slate-50'
                    }`}
                >
                  <span className="flex items-center gap-2 font-medium text-slate-600">
                    <span className={`h-2.5 w-2.5 rounded-full ${STATUS_STYLE[s].bar}`} />
                    {s}
                  </span>
                  <span className="font-bold text-[#003985]">{countOf(s)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Report Table */}
        <div className="overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
          {filteredRows.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <EmptyBoxIllustration size={84} />
              <p className="mt-2 text-sm font-semibold text-[#003985]">No records found</p>
              <p className="mt-1 text-xs text-slate-500">Try adjusting your filters.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    {visibleCols.map((col) => (
                      <th key={col} className="whitespace-nowrap px-3 py-2.5 text-left">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {pageRows.map((row, idx) => (
                    <tr key={idx} className="transition-colors odd:bg-white even:bg-[#FAFBFD] hover:bg-[#E6F1FB]/60">
                      {visibleCols.map((col) => (
                        <td key={col} className="px-3 py-2.5 text-slate-700">
                          {col === 'Status' ? (
                            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${STATUS_STYLE[String(row[col])]?.badge ?? 'bg-slate-100 text-[#003985]'}`}>
                              {String(row[col])}
                            </span>
                          ) : col === 'Reference' ? (
                            <span className="font-semibold text-[#003985]">{String(row[col])}</span>
                          ) : col === 'Value / Qty' ? (
                            <span className="whitespace-nowrap font-semibold tabular-nums text-[#1F2A44]">{String(row[col])}</span>
                          ) : (
                            String(row[col] ?? '')
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-[#FAFBFD] px-4 py-2.5 text-xs text-slate-600">
            <span>
              Showing {filteredRows.length === 0 ? 0 : (safePage - 1) * perPage + 1}–
              {Math.min(safePage * perPage, filteredRows.length)} of {filteredRows.length} records
            </span>
            <div className="flex items-center gap-2">
              <select
                aria-label="Rows per page"
                value={perPage}
                onChange={(e) => {
                  setPerPage(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                {[5, 10, 25, 50].map((n) => <option key={n} value={n}>{n} / page</option>)}
              </select>
              <button type="button" aria-label="Previous page" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded border border-slate-300 bg-white p-1 text-[#003985] hover:bg-[#E6F1FB] disabled:opacity-40">
                <ChevronLeft size={14} />
              </button>
              <span>Page {safePage} of {totalPages}</span>
              <button type="button" aria-label="Next page" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="rounded border border-slate-300 bg-white p-1 text-[#003985] hover:bg-[#E6F1FB] disabled:opacity-40">
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. Department-specific Reports List
  if (selectedDept) {
    const tint = tintOf(selectedDept.id);
    const Icon = DEPT_ICONS[selectedDept.id] ?? Package;
    const rs = reportSearch.trim().toLowerCase();
    const reports = selectedDept.reports.filter((r) => !rs || r.toLowerCase().includes(rs));
    return (
      <div className="space-y-4">
        <Crumbs
          items={[
            { label: 'Reports', onClick: toReports },
            { label: 'Department-wise Reports', onClick: toReports },
            { label: selectedDept.name },
          ]}
        />

        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-6 right-2 opacity-10" style={{ color: tint.fg }}>
            <Icon className="h-32 w-32" />
          </span>
          <div className="relative flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button type="button" onClick={toReports} className={btnGhost}>
                <ArrowLeft size={14} /> Back
              </button>
              <PageTitle icon={Icon} tint={tint} title={`${selectedDept.name} Reports`} subtitle={selectedDept.description} />
            </div>
            <SearchBox value={reportSearch} onChange={setReportSearch} placeholder="Search reports..." className="w-full sm:w-64" />
          </div>
        </div>

        <p className="text-xs font-semibold text-slate-500">
          {reports.length} of {selectedDept.reports.length} reports
        </p>

        {reports.length === 0 ? (
          <NoResults title="No reports found" message="Try a different search." />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {reports.map((rep) => (
              <button
                key={rep}
                type="button"
                onClick={() => {
                  setSelectedReport(rep);
                  setStatusFilter('All');
                  setTableSearch('');
                  setHiddenCols([]);
                  setShowCols(false);
                  setPage(1);
                }}
                className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#003985]/40 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ background: tint.bg, color: tint.fg }}>
                  <FileText size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-[#003985]">{rep}</span>
                  <span className="mt-0.5 block text-[11px] text-slate-500">{selectedDept.name} · View &amp; Export</span>
                </span>
                <ArrowRight size={16} className="shrink-0 text-[#ED691D] transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none" />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 1. Main Page: Department Cards
  const largest = DEPARTMENTS_DATA.reduce((a, b) => (b.reports.length > a.reports.length ? b : a));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle
          icon={BarChart3}
          title="Department-wise Reports"
          subtitle={`Centralized analytics, summaries, and exportable reports across all ${DEPARTMENTS_DATA.length} departments`}
        />
        <SearchBox value={deptSearch} onChange={setDeptSearch} placeholder="Search department or report..." className="w-full sm:w-72" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label="Departments" value={filteredDepts.length} bg="#E6F1FB" fg="#0C447C" Icon={Building2} />
        <KpiCard label="Reports available" value={filteredDepts.reduce((s, d) => s + d.reports.length, 0)} bg="#E1F5EE" fg="#085041" Icon={FileText} />
        <KpiCard label={`Largest department · ${largest.reports.length} reports`} value={largest.name} bg="#FEF3C7" fg="#92400E" Icon={Layers} />
      </div>

      {filteredDepts.length === 0 ? (
        <NoResults title="No departments found" message="Try a different department or report name." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredDepts.map((dept) => {
            const Icon = DEPT_ICONS[dept.id] ?? Package;
            const tint = tintOf(dept.id);
            const matches = q ? dept.reports.filter((r) => r.toLowerCase().includes(q)) : [];
            const preview = (matches.length > 0 ? matches : dept.reports).slice(0, 3);
            return (
              <button
                key={dept.id}
                type="button"
                onClick={() => {
                  setSelectedDept(dept);
                  setReportSearch('');
                }}
                className="group relative flex flex-col justify-between overflow-hidden rounded-[14px] border border-slate-200 bg-white p-4 text-left shadow-xs transition duration-300 hover:-translate-y-1 hover:border-[#003985]/40 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-4 -right-3 opacity-10 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-20 motion-reduce:transition-none"
                  style={{ color: tint.fg }}
                >
                  <Icon className="h-24 w-24" />
                </span>
                <span className="relative block">
                  <span className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ background: tint.bg, color: tint.fg }}>
                      <Icon size={20} />
                    </span>
                    <span className="rounded-full px-2.5 py-0.5 text-[11px] font-bold" style={{ background: tint.bg, color: tint.fg }}>
                      {dept.reports.length} Reports
                    </span>
                  </span>
                  <span className="mt-3 block text-sm font-bold text-[#003985]">{dept.name}</span>
                  <span className="mt-1 block text-xs text-slate-500">{dept.description}</span>
                  <span className="mt-3 flex flex-wrap gap-1.5">
                    {preview.map((r) => (
                      <span key={r} className="max-w-full truncate rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                        {r.replace(/ Report$/, '')}
                      </span>
                    ))}
                    {!matches.length && dept.reports.length > 3 && (
                      <span className="rounded-md px-1 py-0.5 text-[10px] font-semibold text-slate-400">+{dept.reports.length - 3} more</span>
                    )}
                  </span>
                </span>

                <span className="relative mt-4 flex items-center gap-1 text-xs font-semibold text-[#ED691D]">
                  <span>View Reports</span>
                  <ArrowRight size={13} className="transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none" />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}