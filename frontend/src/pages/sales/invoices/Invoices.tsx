import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  Calendar,
  Check,
  ChevronDown,
  ChevronsUpDown,
  Clock,
  Columns3,
  Eye,
  FileText,
  IndianRupee,
  MoreVertical,
  Package,
  Pencil,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Settings,
  Star,
  Tag,
  Trash2,
  Truck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';

type Status = 'Pending' | 'Draft' | 'Paid' | 'Partial Paid' | 'Cancelled';
type Line = { name: string; qty: number; price: number; disc: number; gst: number };
type Invoice = {
  id: string; number: string; customer: string; type: string; issued: string; due: string;
  status: Status; paid: number; lines: Line[]; taxMode: string; taxRate: number;
  extra: number; roundOff: boolean; bank: string; notes: string; terms: string;
};
type Opt = { id: string; label: string };
type Sel = { status: string[]; parties: string[]; issued: string[]; due: string[]; amount: string[] };
type Kpi = '' | 'overdue' | 'tomorrow' | 'month';

const STATUSES: Status[] = ['Pending', 'Draft', 'Paid', 'Partial Paid', 'Cancelled'];
const BADGE: Record<Status, string> = {
  Pending: 'bg-amber-100 text-amber-800', Draft: 'bg-slate-200 text-slate-700',
  Paid: 'bg-emerald-100 text-emerald-700', 'Partial Paid': 'bg-blue-100 text-blue-800',
  Cancelled: 'bg-red-100 text-red-700',
};
const CUSTOMERS = ['Acme Traders', 'Nova Infotech', 'Shree Engineering'];
const TEMPLATES = ['Basic Template', 'Invoice Template 1', 'Invoice Template 2', 'Invoice Template 3'];
const COLUMNS = ['Invoice Number', 'Customer', 'Amount', 'Issued Date', 'Due Date', 'Status'];
const COLUMN_OPTIONS: Opt[] = COLUMNS.map((c) => ({ id: c, label: c }));

// Amount bands (upper bound inclusive, lower bound exclusive except the first band)
const AMOUNT_BANDS: { id: string; label: string; min: number; max: number }[] = [
  { id: 'a1', label: '₹0 - ₹5,000', min: -1, max: 5000 },
  { id: 'a2', label: '₹5,001 - ₹10,000', min: 5000, max: 10000 },
  { id: 'a3', label: '₹10,001 - ₹50,000', min: 10000, max: 50000 },
  { id: 'a4', label: '₹50,001 - ₹1,00,000', min: 50000, max: 100000 },
  { id: 'a5', label: '₹1,00,001 - ₹2,00,000', min: 100000, max: 200000 },
  { id: 'a6', label: '₹2,00,001 - ₹5,00,000', min: 200000, max: 500000 },
  { id: 'a7', label: '₹5,00,001 and above', min: 500000, max: Infinity },
];

const ANIM =
  'transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100';
const INPUT = 'h-8 w-full rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985] outline-none focus:border-[#003985]';
const BTN = `inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${ANIM}`;
const PRIMARY = `${BTN} bg-[#ED691D] text-white hover:bg-[#d85b14]`;
const OUTLINE = `${BTN} border border-[#D4D4D4] bg-white text-[#003985] hover:bg-[#F4F6F9] disabled:opacity-40`;
const ROUND = `flex h-9 w-9 items-center justify-center rounded-full border border-[#D4D4D4] bg-white text-[#005e85] hover:bg-[#F4F6F9] ${ANIM}`;
const TOOL = `inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9] ${ANIM}`;
const CARD = 'rounded-[8px] border border-[#D4D4D4] bg-white p-4';

const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const addDays = (n: number) => iso(new Date(Date.now() + n * 86400000));
const nice = (s: string) => new Date(`${s}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const inr = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const lineTotal = (l: Line) => l.qty * l.price * (1 - l.disc / 100) * (1 + l.gst / 100);

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Date presets (Indian financial year: April – March). Built from today's date.
function buildDatePresets() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const fyStart = m >= 3 ? y : y - 1;
  const q = Math.floor(((m + 9) % 12) / 3);
  const fyLabel = (s: number) => `FY ${String(s).slice(2)}-${String(s + 1).slice(2)}`;
  const month = (offset: number) => {
    const from = new Date(y, m + offset, 1);
    const to = new Date(y, m + offset + 1, 0);
    return { from: iso(from), to: iso(to), label: `${MONTH_NAMES[from.getMonth()]} ${from.getFullYear()}` };
  };
  const quarter = (offset: number) => {
    const qi = q + offset;
    const from = new Date(fyStart, 3 + qi * 3, 1);
    const to = new Date(fyStart, 3 + qi * 3 + 3, 0);
    const fy = qi < 0 ? fyStart - 1 : fyStart;
    return { from: iso(from), to: iso(to), label: `Q${((qi % 4) + 4) % 4 + 1} ${fyLabel(fy)}` };
  };
  const year = (s: number) => ({ from: iso(new Date(s, 3, 1)), to: iso(new Date(s + 1, 3, 0)), label: fyLabel(s) });

  const list = [
    { id: 'today', label: 'Today', from: addDays(0), to: addDays(0) },
    { id: 'l7', label: 'Last 7 Days', from: addDays(-6), to: addDays(0) },
    { id: 'l15', label: 'Last 15 Days', from: addDays(-14), to: addDays(0) },
    { id: 'm0', ...month(0) },
    { id: 'm1', ...month(-1) },
    { id: 'q0', ...quarter(0) },
    { id: 'q1', ...quarter(-1) },
    { id: 'fy0', ...year(fyStart) },
    { id: 'fy1', ...year(fyStart - 1) },
  ];
  const ranges: Record<string, [string, string]> = {};
  list.forEach((p) => { ranges[p.id] = [p.from, p.to]; });
  return { options: list.map(({ id, label }): Opt => ({ id, label })), ranges };
}

const KPI_TESTS: Record<Exclude<Kpi, ''>, (due: string) => boolean> = {
  overdue: (d) => d < addDays(0),
  tomorrow: (d) => d === addDays(1),
  month: (d) => d >= addDays(0) && d <= addDays(30),
};

function totals(i: Invoice) {
  const taxable = i.lines.reduce((s, l) => s + l.qty * l.price * (1 - l.disc / 100), 0);
  const gst = i.lines.reduce((s, l) => s + lineTotal(l), 0) - taxable;
  const tax = i.taxMode ? (taxable * i.taxRate) / 100 * (i.taxMode.endsWith('TDS') ? -1 : 1) : 0;
  const raw = Math.max(0, taxable + gst + tax - i.extra);
  return { taxable, gst, tax, total: i.roundOff ? Math.round(raw) : raw };
}
const balance = (i: Invoice) =>
  i.status === 'Pending' || i.status === 'Partial Paid' ? Math.max(0, totals(i).total - i.paid) : 0;

const emptyLine = (name = '', qty = 1): Line => ({ name, qty, price: 0, disc: 0, gst: 18 });

const sample = (n: number, customer: string, status: Status, dueIn: number, price: number): Invoice => ({
  id: `inv-${n}`, number: `INV-26-27-${n}`, customer, type: 'Regular', issued: addDays(dueIn - 10),
  due: addDays(dueIn), status, paid: status === 'Partial Paid' ? price / 2 : 0,
  lines: [{ name: 'Consulting services', qty: 1, price, disc: 0, gst: 18 }],
  taxMode: '', taxRate: 0, extra: 0, roundOff: false, bank: 'Cash Account', notes: '', terms: '',
});


const FIELD =
  'h-9 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 text-xs text-[#1E293B] outline-none transition-colors placeholder:text-slate-400 focus:border-[#0176D3] focus:ring-2 focus:ring-[#0176D3]/10';
const TEXTAREA = FIELD.replace('h-9 ', 'min-h-[84px] py-2 ');
const NUM = '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';
const FORM_CARD = 'rounded-xl border border-[#E2E8F0] bg-white p-5';
const NAVY = `${BTN} justify-center bg-[#003985] text-white hover:bg-[#002d6b]`;
const NAVY_OUTLINE = `${BTN} justify-center border border-[#003985] bg-white text-[#003985] hover:bg-[#003985]/5`;

function SectionTitle({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E6F1FB] text-[#0176D3]">{icon}</span>
      <h2 className="text-sm font-bold text-[#003985]">{title}</h2>
    </div>
  );
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200 ${checked ? 'bg-[#003985]' : 'bg-slate-300'}`}
    >
      <span className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform duration-200 ${checked ? 'translate-x-4' : ''}`} />
    </button>
  );
}

function SelectBox({
  value, options, onChange, placeholder = 'Select', searchable = false, emptyText = 'No options', disabled = false,
}: {
  value: string; options: Opt[]; onChange: (v: string) => void; placeholder?: string; searchable?: boolean; emptyText?: string; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useDismiss(open, () => { setOpen(false); setQ(''); });
  const current = options.find((o) => o.id === value);
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 text-left text-xs transition-colors disabled:opacity-50 ${open ? 'border-[#0176D3] ring-2 ring-[#0176D3]/10' : 'border-[#D4D4D4]'
          }`}
      >
        <span className={`truncate ${current ? 'text-[#1E293B]' : 'text-slate-400'}`}>{current?.label ?? placeholder}</span>
        {searchable ? <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" /> : <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />}
      </button>
      {open && (
        <div className="absolute left-0 top-full z-40 mt-1 w-full min-w-[11rem] rounded-xl border border-[#DDDBDA] bg-white p-1 shadow-xl">
          {searchable && (
            <div className="relative mb-1 border-b border-[#ECEBEA] pb-1">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search..." className="h-7 w-full bg-transparent pl-8 text-xs outline-none placeholder:text-slate-400" />
            </div>
          )}
          <div role="listbox" className="max-h-60 overflow-y-auto">
            {shown.length === 0 && <p className="px-3 py-3 text-center text-xs text-slate-400">{emptyText}</p>}
            {shown.map((o) => {
              const on = o.id === value;
              return (
                <button
                  key={o.id}
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => { onChange(o.id); setOpen(false); setQ(''); }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs ${on ? 'bg-[#E6F1FB] font-semibold text-[#0176D3]' : 'text-slate-700 hover:bg-[#F4F6F9]'}`}
                >
                  <span className="truncate">{o.label}</span>
                  {on && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function DateField({ value, onChange, min, label }: { value: string; onChange: (v: string) => void; min?: string; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [y, m, d] = value.split('-').map(Number);
  const text = y && m && d ? `${String(d).padStart(2, '0')} ${MON[m - 1]}, ${y}` : 'Select date';
  return (
    <div className="relative flex h-9 items-center justify-between rounded-lg border border-[#D4D4D4] bg-white px-3 text-xs">
      <span className={value ? 'text-[#1E293B]' : 'text-slate-400'}>{text}</span>
      <Calendar className="h-4 w-4 text-slate-500" />
      <input
        ref={ref}
        type="date"
        value={value}
        min={min}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        onClick={() => {
          try {
            (ref.current as (HTMLInputElement & { showPicker?: () => void }) | null)?.showPicker?.();
          } catch {
            /* picker blocked */
          }
        }}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </div>
  );
}

const opts = (list: string[]): Opt[] => list.map((x) => ({ id: x, label: x }));

const Field = ({ label, children }: { label: string; children: ReactNode }) => {
  const required = label.endsWith(' *');
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-[#003985]">
        {required ? label.slice(0, -2) : label}
        {required && <span className="text-red-500"> *</span>}
      </span>
      {children}
    </label>
  );
};

/** Closes a dropdown on outside click / Escape. Attach the returned ref to the wrapper element. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) closeRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return ref;
}

/** Dropdown panel shared by every filter pill AND the column picker: search box + checkbox list + footer. */
function CheckPanel({
  open, label, options, selected, onToggle, footer, pos,
}: {
  open: boolean; label: string; options: Opt[]; selected: string[];
  onToggle: (id: string) => void; footer?: ReactNode; pos: string;
}) {
  const [q, setQ] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) searchRef.current?.focus();
    else setQ('');
  }, [open]);
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div
      aria-hidden={!open}
      className={`absolute ${pos} z-40 w-64 rounded-xl border border-[#DDDBDA] bg-white shadow-xl transition-all duration-200 ease-out motion-reduce:transition-none ${open ? 'visible translate-y-0 scale-100 opacity-100' : 'invisible -translate-y-1 scale-95 opacity-0'
        }`}
    >
      <div className="relative border-b border-[#ECEBEA] px-3 py-2.5">
        <Search className="pointer-events-none absolute left-5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          ref={searchRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={label}
          aria-label={`Search ${label}`}
          className="h-7 w-full bg-transparent pl-6 text-sm text-[#003985] outline-none placeholder:text-slate-400"
        />
      </div>

      <div role="listbox" aria-multiselectable="true" className="max-h-72 space-y-0.5 overflow-y-auto p-1.5 [scrollbar-width:thin]">
        {shown.length === 0 && <p className="px-3 py-4 text-center text-xs text-slate-400">No matches found</p>}
        {shown.map((o) => {
          const on = selected.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              role="option"
              aria-selected={on}
              onClick={() => onToggle(o.id)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 hover:bg-[#E6F1FB] hover:text-[#0176D3] ${on ? 'font-semibold text-[#003985]' : 'text-slate-700'
                }`}
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors duration-150 ${on ? 'border-[#0176D3] bg-[#0176D3] text-white' : 'border-[#C9C9C9] bg-white'
                  }`}
              >
                {on && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <span className="truncate">{o.label}</span>
            </button>
          );
        })}
      </div>

      {footer && <div className="flex items-center justify-between border-t border-[#ECEBEA] px-3 py-2 text-xs">{footer}</div>}
    </div>
  );
}

/** Pill button that opens a searchable checkbox list (multi-select). */
function FilterPill({
  label, icon, options, selected, onChange,
}: {
  label: string; icon: ReactNode; options: Opt[]; selected: string[]; onChange: (next: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const hasValue = selected.length > 0;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium ${ANIM} ${open || hasValue
          ? 'border-[#0176D3] bg-[#F3F9FE] text-[#0176D3]'
          : 'border-[#DDDBDA] bg-white text-[#003985] hover:bg-[#F4F6F9]'
          }`}
      >
        <span className="flex h-4 w-4 items-center justify-center">{icon}</span>
        {label}
        {hasValue && (
          <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0176D3] px-1 text-[10px] font-bold text-white">
            {selected.length}
          </span>
        )}
      </button>
      <CheckPanel
        open={open}
        label={label}
        options={options}
        selected={selected}
        onToggle={toggle}
        pos="left-0 top-11 origin-top-left"
        footer={
          hasValue ? (
            <>
              <span className="text-slate-500">{selected.length} selected</span>
              <button type="button" onClick={() => onChange([])} className="font-semibold text-[#0176D3] hover:underline">
                Clear
              </button>
            </>
          ) : undefined
        }
      />
    </div>
  );
}

/** Columns button: opens the exact same searchable checkbox dropdown as the filter pills. */
function ColumnPicker({
  options, selected, onChange,
}: {
  options: Opt[]; selected: string[]; onChange: (next: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const hidden = selected.length < options.length;
  const toggle = (id: string) => {
    if (selected.includes(id) && selected.length === 1) return; // keep at least one column
    onChange(options.map((o) => o.id).filter((x) => (x === id ? !selected.includes(id) : selected.includes(x))));
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        title="Columns"
        aria-label="Columns"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`${TOOL} ${open || hidden ? '!border-[#0176D3] !bg-[#F3F9FE] !text-[#0176D3]' : ''}`}
      >
        <Columns3 className="h-3.5 w-3.5" />
        Columns
      </button>
      <CheckPanel
        open={open}
        label="Columns"
        options={options}
        selected={selected}
        onToggle={toggle}
        pos="right-0 top-11 origin-top-right"
        footer={
          <>
            <span className="text-slate-500">{selected.length} of {options.length} shown</span>
            {hidden && (
              <button type="button" onClick={() => onChange(options.map((o) => o.id))} className="font-semibold text-[#0176D3] hover:underline">
                Show all
              </button>
            )}
          </>
        }
      />
    </div>
  );
}

export default function Invoices() {
  const [invoices, setInvoices] = useState<Invoice[]>(() => [
    sample(1, 'Acme Traders', 'Pending', -3, 12000),
    sample(2, 'Nova Infotech', 'Partial Paid', 1, 25000),
    sample(3, 'Shree Engineering', 'Paid', 15, 8000),
  ]);
  const [view, setView] = useState<'list' | 'form' | 'detail'>('list');
  const [draft, setDraft] = useState<Invoice | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const blankSel: Sel = { status: [], parties: [], issued: [], due: [], amount: [] };
  const [sel, setSel] = useState<Sel>(blankSel);
  const [kpi, setKpi] = useState<Kpi>('');
  const [cols, setCols] = useState(COLUMNS);
  const [sort, setSort] = useState({ col: 'Issued Date', asc: false });
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [menu, setMenu] = useState('');
  const [toolbarMenu, setToolbarMenu] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [formTab, setFormTab] = useState<'notes' | 'eway'>('notes');
  const [applyAllPct, setApplyAllPct] = useState('0');
  const [favorite, setFavorite] = useState(false);
  const [addr, setAddr] = useState({ from: 'Pune, Maharashtra', bill: '', ship: '' });
  const [summary, setSummary] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [prefs, setPrefs] = useState({ days: 10, roundOff: false, itemDisc: true, invoiceDisc: true, terms: '', template: TEMPLATES[0] });
  const datePresets = useMemo(buildDatePresets, []);

  const openForm = (inv?: Invoice) => {
    const n = Math.max(0, ...invoices.map((i) => Number(i.number.split('-').pop()))) + 1;
    setDraft(inv ? { ...inv, lines: inv.lines.map((l) => ({ ...l })) } : {
      ...sample(n, '', 'Draft', prefs.days, 0), id: `inv-${Date.now()}`, issued: addDays(0),
      lines: [emptyLine()], roundOff: prefs.roundOff, terms: prefs.terms,
    });
    setError(''); setMenu(''); setView('form');
  };
  const open = (id: string) => { setSelectedId(id); setMenu(''); setView('detail'); };
  const update = (id: string, patch: Partial<Invoice>) => {
    setInvoices((all) => all.map((i) => (i.id === id ? { ...i, ...patch } : i)));
    setMenu('');
  };
  const save = (asDraft: boolean) => {
    if (!draft) return;
    if (!asDraft && (!draft.customer || draft.lines.some((l) => !l.name.trim() || l.qty <= 0 || l.price <= 0))) {
      setError('Select a customer and give every line a name, quantity and price.');
      return;
    }
    const status: Status = asDraft ? 'Draft' : draft.status === 'Draft' ? 'Pending' : draft.status;
    const saved = { ...draft, status };
    setInvoices((all) => all.some((i) => i.id === saved.id) ? all.map((i) => (i.id === saved.id ? saved : i)) : [saved, ...all]);
    setView('list');
  };

  if (view === 'form' && draft) {
    const set = (patch: Partial<Invoice>) => setDraft({ ...draft, ...patch });
    const setLine = (n: number, patch: Partial<Line>) => set({ lines: draft.lines.map((l, i) => (i === n ? { ...l, ...patch } : l)) });
    const t = totals(draft);
    const numberCols = (['qty', 'price', ...(prefs.itemDisc ? ['disc'] : []), 'gst'] as const) as ('qty' | 'price' | 'disc' | 'gst')[];
    const headings = { qty: 'Quantity', price: 'Base price', disc: 'Discount %', gst: 'GST %' };
    const suffix = { qty: '', price: '', disc: '%', gst: '%' };
    const money = (n: number) => inr(n);
    return (
      <div className="space-y-4 font-['Ubuntu',sans-serif] text-[#1E293B]">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            <button type="button" onClick={() => setView('list')} className="hover:text-[#003985] hover:underline">Sales</button>
            <span>&gt;</span>
            <button type="button" onClick={() => setView('list')} className="hover:text-[#003985] hover:underline">Invoice</button>
            <span>&gt;</span>
            <span className="font-semibold text-[#003985]">Create Tax Invoice</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
            <h1 className="flex items-center gap-2 text-xl font-bold text-[#003985]">
              Create Tax Invoice
              <button type="button" aria-label="Mark favourite" aria-pressed={favorite} onClick={() => setFavorite((v) => !v)} className="text-slate-400 hover:text-[#ED691D]">
                <Star className={`h-4 w-4 ${favorite ? 'fill-[#ED691D] text-[#ED691D]' : ''}`} />
              </button>
            </h1>
            <button type="button" className={OUTLINE} onClick={() => setView('list')}><ArrowLeft className="h-3.5 w-3.5" />Back</button>
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5">
          <section className={FORM_CARD}>
            <SectionTitle icon={<FileText className="h-4 w-4" />} title="Invoice Details" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <Field label="Invoice Type"><SelectBox value={draft.type} options={opts(['Regular', 'Multi-currency (without GST)'])} onChange={(v) => set({ type: v })} /></Field>
              <Field label="Invoice Number *"><input className={FIELD} value={draft.number} onChange={(e) => set({ number: e.target.value })} /></Field>
              <Field label="Issue Date *"><DateField label="Issue date" value={draft.issued} onChange={(v) => set({ issued: v })} /></Field>
              <Field label="Due Date *"><DateField label="Due date" min={draft.issued} value={draft.due} onChange={(v) => set({ due: v })} /></Field>
              <Field label="Ship From Address *"><SelectBox searchable value={addr.from} options={opts(['Pune, Maharashtra', 'Mumbai, Maharashtra'])} onChange={(v) => setAddr({ ...addr, from: v })} /></Field>
            </div>
          </section>

          <section className={FORM_CARD}>
            <SectionTitle icon={<Users className="h-4 w-4" />} title="Customer Details" />
            <div className="space-y-4">
              <Field label="Invoice To *"><SelectBox searchable placeholder="Select customer" value={draft.customer} options={opts(CUSTOMERS)} onChange={(v) => set({ customer: v })} /></Field>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Bill To Address *"><SelectBox searchable placeholder="Select Bill To Address" value={addr.bill} options={opts(['Registered Office'])} onChange={(v) => setAddr({ ...addr, bill: v })} /></Field>
                <Field label="Ship To Address *"><SelectBox searchable placeholder="Select Ship To Address" value={addr.ship} options={opts(['Plant / Warehouse'])} onChange={(v) => setAddr({ ...addr, ship: v })} /></Field>
              </div>
            </div>
          </section>

          <section className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full min-w-[860px] text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="w-10 px-3 py-3">#</th>
                  <th className="px-3 py-3">Product Name</th>
                  {numberCols.map((k) => <th key={k} className="w-36 px-3 py-3">{headings[k]}</th>)}
                  <th className="w-36 px-3 py-3 text-right">Total</th>
                  <th className="w-10 px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {draft.lines.map((l, n) => (
                  <tr key={n} className="align-top">
                    <td className="px-3 py-3 pt-5 text-sm text-slate-500">{n + 1}</td>
                    <td className="px-3 py-3"><input placeholder="Search product name" className={FIELD} value={l.name} onChange={(e) => setLine(n, { name: e.target.value })} /></td>
                    {numberCols.map((k) => (
                      <td key={k} className="px-3 py-3">
                        <div className="relative">
                          <input type="number" min={0} placeholder={k === 'qty' ? 'Enter quantity' : k === 'price' ? 'Enter price' : `Enter ${suffix[k]}`} className={`${FIELD} ${NUM} ${suffix[k] ? 'pr-8' : ''}`} value={l[k] || ''} onChange={(e) => setLine(n, { [k]: Math.max(0, Number(e.target.value)) })} />
                          {suffix[k] && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{suffix[k]}</span>}
                        </div>
                      </td>
                    ))}
                    <td className="px-3 py-3 pt-5 text-right text-sm font-semibold">{money(lineTotal(l))}</td>
                    <td className="px-3 py-3 pt-5 text-right"><button type="button" aria-label="Remove line" disabled={draft.lines.length === 1} className="text-red-500 transition-transform duration-200 hover:scale-110 active:scale-95 disabled:opacity-30" onClick={() => set({ lines: draft.lines.filter((_, i) => i !== n) })}><Trash2 className="h-4 w-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="relative">
                <input type="number" min={0} max={100} aria-label="Discount to apply to all items" className={`${FIELD} w-32 pr-8 ${NUM}`} value={applyAllPct} onChange={(e) => setApplyAllPct(e.target.value)} />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">%</span>
              </div>
              <button type="button" className={NAVY} onClick={() => set({ lines: draft.lines.map((l) => ({ ...l, disc: Number(applyAllPct) || 0 })) })}><Tag className="h-3.5 w-3.5" />Apply To All</button>
            </div>
            <div className="flex flex-wrap gap-2">
              {([['Delivery Charges', Truck], ['Packaging Charges', Package], ['Custom Charge', Plus]] as const).map(([c, Icon]) => (
                <button type="button" key={c} className={NAVY_OUTLINE} onClick={() => set({ lines: [...draft.lines, emptyLine(c)] })}><Icon className="h-3.5 w-3.5" />Add {c}</button>
              ))}
              <button type="button" className={NAVY} onClick={() => set({ lines: [...draft.lines, emptyLine()] })}><Plus className="h-3.5 w-3.5" />Add Item</button>
            </div>
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-2">
            <div>
              <div className="mb-2 flex gap-5 border-b border-slate-200 text-sm font-semibold">
                {([['notes', 'Notes & Attachments'], ['eway', 'E-Way Bill']] as const).map(([k, lbl]) => (
                  <button key={k} type="button" onClick={() => setFormTab(k)} className={`pb-2 ${formTab === k ? 'border-b-2 border-[#ED691D] text-[#003985]' : 'text-slate-500'}`}>{lbl}</button>
                ))}
              </div>
              <div className="rounded-xl border border-[#E2E8F0] p-4">
                {formTab === 'notes' && (
                  <div className="space-y-4">
                    <Field label="Notes"><textarea className={TEXTAREA} placeholder="Enter notes" value={draft.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
                    <Field label="Terms & Conditions"><textarea className={TEXTAREA} placeholder="Enter terms and conditions" value={draft.terms} onChange={(e) => set({ terms: e.target.value })} /></Field>
                    <Field label="Bank *"><SelectBox value={draft.bank} options={opts(['Cash Account', 'Current Account'])} onChange={(v) => set({ bank: v })} /></Field>
                  </div>
                )}
                {formTab === 'eway' && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Transport Mode *"><SelectBox value="Road" options={opts(['Road', 'Rail', 'Air', 'Ship'])} onChange={() => { }} /></Field>
                    <Field label="Distance (km) *"><input type="number" placeholder="e.g. 120" className={`${FIELD} ${NUM}`} /></Field>
                    <Field label="Vehicle Number"><input placeholder="MH12AB1234" className={FIELD} /></Field>
                    <Field label="Transporter Name"><input placeholder="Transporter name" className={FIELD} /></Field>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] p-5 text-xs">
              <SectionTitle icon={<FileText className="h-4 w-4" />} title="Invoice Summary" />
              <div className="grid grid-cols-2 gap-3">
                <Field label="TDS / TCS"><SelectBox value={draft.taxMode} placeholder="None" options={[{ id: '', label: 'None' }, ...opts(['TDS', 'TCS', 'GST-TDS', 'GST-TCS'])]} onChange={(v) => set({ taxMode: v })} /></Field>
                <Field label="Rate %"><input type="number" min={0} disabled={!draft.taxMode} className={`${FIELD} ${NUM} disabled:bg-slate-50`} value={draft.taxRate || ''} onChange={(e) => set({ taxRate: Number(e.target.value) })} /></Field>
              </div>
              {prefs.invoiceDisc && <div className="mt-3"><Field label="Extra discount (₹)"><input type="number" min={0} placeholder="Enter Discount" className={`${FIELD} ${NUM}`} value={draft.extra || ''} onChange={(e) => set({ extra: Math.max(0, Number(e.target.value)) })} /></Field></div>}
              <div className="my-3 border-t border-[#E2E8F0]" />
              <div className="space-y-2.5 text-sm">
                <p className="flex justify-between"><span>Taxable Amount</span><span>{money(t.taxable)}</span></p>
                <p className="flex justify-between"><span>GST</span><span>{money(t.gst)}</span></p>
                {draft.taxMode && <p className="flex justify-between"><span>{draft.taxMode}</span><span>{money(t.tax)}</span></p>}
                <p className="flex items-center justify-between"><span className="flex items-center gap-2">Round Off <Switch checked={draft.roundOff} onChange={(v) => set({ roundOff: v })} label="Round off" /></span></p>
              </div>
              <div className="-mx-5 mt-3 flex items-center justify-between bg-[#EEF4FA] px-5 py-3">
                <span className="text-base font-bold text-[#003985]">Grand Total</span>
                <span className="text-2xl font-bold text-[#0176D3]">{money(t.total)}</span>
              </div>
            </div>
          </div>

          <div className="sticky bottom-0 z-20 flex items-center justify-end gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F4F6F9] px-5 py-3 shadow-[0_-4px_12px_rgba(15,23,42,0.06)]">
            {error && <p role="alert" className="mr-auto text-xs font-semibold text-red-600">{error}</p>}
            {draft.status === 'Draft' && <button type="button" className={NAVY} onClick={() => save(true)}>Save as Draft</button>}
            <button type="button" className={PRIMARY} onClick={() => save(false)}><Check className="h-3.5 w-3.5" />Save</button>
          </div>
        </div>
      </div>
    );
  }

  const selected = invoices.find((i) => i.id === selectedId);
  if (view === 'detail' && selected) {
    const t = totals(selected);
    const totalQty = selected.lines.reduce((s, l) => s + l.qty, 0);
    const totalLineDisc = selected.lines.reduce((s, l) => s + (l.qty * l.price * l.disc) / 100, 0);
    const totalDiscount = totalLineDisc + selected.extra;
    return (
      <div className="space-y-4 text-xs">
        <style>{`
          @media print {
            body * { visibility: hidden !important; }
            #tax-invoice-print, #tax-invoice-print * { visibility: visible !important; }
            #tax-invoice-print { position: absolute; left: 0; top: 0; width: 100%; border: none !important; box-shadow: none !important; }
          }
        `}</style>
        <div className="flex items-center justify-between print:hidden">
          <button type="button" className={OUTLINE} onClick={() => setView('list')}>
            <ArrowLeft className="h-3.5 w-3.5" />Back
          </button>
          <div className="flex items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 font-semibold ${BADGE[selected.status]}`}>{selected.status}</span>
            <button type="button" className={PRIMARY} onClick={() => window.print()}>
              Print / Save PDF
            </button>
          </div>
        </div>

        {/* Tax Invoice Template */}
        <div id="tax-invoice-print" className="mx-auto max-w-4xl border border-slate-400 bg-white p-6 text-slate-900 shadow-sm">
          <div className="mb-3 text-center">
            <h1 className="text-base font-bold uppercase tracking-wide">TAX INVOICE</h1>
            <p className="text-[11px] font-semibold text-slate-600">Original For Recipient</p>
          </div>

          <div className="grid grid-cols-3 border border-slate-400">
            <div className="border-r border-b border-slate-400 p-2.5 space-y-0.5">
              <div className="font-bold">Bill From:</div>
              <div className="font-semibold">Pixtron Systems Private Limited</div>
              <div>Plot 21, MIDC Industrial Area, Pune, Maharashtra, 411026</div>
              <div>Country: India</div>
              <div>PAN: AABCP1234M</div>
              <div>Phone No: +91 20 4012 8890</div>
            </div>
            <div className="border-r border-b border-slate-400 p-2.5 space-y-0.5">
              <div className="font-bold">Ship From:</div>
              <div className="font-semibold">Pixtron Systems Private Limited</div>
              <div>Plot 21, MIDC Industrial Area, Pune, Maharashtra, 411026</div>
              <div>Country: India</div>
              <div>PAN: AABCP1234M</div>
              <div>Phone No: +91 20 4012 8890</div>
            </div>
            <div className="border-b border-slate-400 divide-y divide-slate-400">
              <div className="p-2">
                <div className="font-bold">Invoice Number</div>
                <div className="font-semibold">{selected.number}</div>
              </div>
              <div className="p-2">
                <div className="font-bold">Invoice Date</div>
                <div>{nice(selected.issued)}</div>
              </div>
              <div className="p-2">
                <div className="font-bold">Due Date</div>
                <div>{nice(selected.due)}</div>
              </div>
            </div>

            <div className="border-r border-b border-slate-400 p-2.5 space-y-0.5">
              <div className="font-bold">Bill To:</div>
              <div className="font-semibold">{selected.customer || '—'}</div>
              <div>Country: India</div>
            </div>
            <div className="border-r border-b border-slate-400 p-2.5 space-y-0.5">
              <div className="font-bold">Ship To:</div>
              <div className="font-semibold">{selected.customer || '—'}</div>
              <div>Country: India</div>
            </div>
            <div className="border-b border-slate-400 p-2.5">
              <div className="font-bold">Place of Supply</div>
              <div>27 - MAHARASHTRA</div>
            </div>
          </div>

          <table className="w-full border-x border-b border-slate-400 text-left text-xs">
            <thead>
              <tr className="border-b border-slate-400 bg-slate-50 font-bold">
                <th className="w-10 border-r border-slate-400 px-2 py-1.5">Sr.</th>
                <th className="border-r border-slate-400 px-2 py-1.5">Description</th>
                <th className="w-24 border-r border-slate-400 px-2 py-1.5 text-right">Rate</th>
                <th className="w-28 border-r border-slate-400 px-2 py-1.5 text-right">Discount</th>
                <th className="w-20 border-r border-slate-400 px-2 py-1.5 text-right">Qty.</th>
                <th className="w-28 px-2 py-1.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {selected.lines.map((l, idx) => {
                const discAmt = (l.qty * l.price * l.disc) / 100;
                return (
                  <tr key={idx} className="border-b border-slate-300">
                    <td className="border-r border-slate-400 px-2 py-1.5">{idx + 1}</td>
                    <td className="border-r border-slate-400 px-2 py-1.5 font-medium">{l.name || 'Unnamed item'}</td>
                    <td className="border-r border-slate-400 px-2 py-1.5 text-right">{l.price.toFixed(2)}</td>
                    <td className="border-r border-slate-400 px-2 py-1.5 text-right">
                      {inr(discAmt)} ({l.disc.toFixed(2)}%)
                    </td>
                    <td className="border-r border-slate-400 px-2 py-1.5 text-right">{l.qty.toFixed(2)}</td>
                    <td className="px-2 py-1.5 text-right font-medium">{lineTotal(l).toFixed(2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="grid grid-cols-12 border-x border-b border-slate-400">
            <div className="col-span-7 border-r border-slate-400 p-2.5 font-semibold">
              Total Items / Qty : {selected.lines.length} / {totalQty}
            </div>
            <div className="col-span-5 divide-y divide-slate-300">
              <div className="flex justify-between px-2.5 py-1">
                <span>Total Amount</span>
                <span>{inr(t.taxable + t.gst)}</span>
              </div>
              <div className="flex justify-between px-2.5 py-1">
                <span>Extra Discount</span>
                <span>- {inr(selected.extra)}</span>
              </div>
              <div className="flex justify-between px-2.5 py-1 font-bold">
                <span>Grand Total</span>
                <span>{inr(t.total)}</span>
              </div>
              <div className="flex justify-between px-2.5 py-1">
                <span>Total Discount</span>
                <span>{inr(totalDiscount)}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 border-x border-b border-slate-400">
            <div className="border-r border-slate-400 p-2.5">
              <div className="font-bold">Terms &amp; Conditions:</div>
              <div>{selected.terms || '—'}</div>
            </div>
            <div className="p-2.5">
              <div className="font-bold">Notes:</div>
              <div>{selected.notes || '—'}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 border-x border-b border-slate-400">
            <div className="border-r border-slate-400 p-2.5">
              <div className="font-bold">Declaration:</div>
              <p className="text-[11px]">
                We declare that this invoice shows the actual price of the goods/services described and that all
                particulars are true and correct.
              </p>
            </div>
            <div className="flex flex-col justify-between p-2.5 text-right">
              <div className="font-bold">For, Pixtron Systems Private Limited</div>
              <div className="pt-6 text-[11px] font-semibold">Authorized Signatory</div>
            </div>
          </div>

          <div className="mt-2 text-center text-[11px] text-slate-600">
            <div>Subject to PUNE jurisdiction</div>
            <div>This is computer generated invoice and needs no signature</div>
          </div>
        </div>
      </div>
    );
  }

  // ===================== LIST VIEW =====================
  const value = (i: Invoice, col: string): string | number =>
    ({ 'Invoice Number': i.number, Customer: i.customer, Amount: totals(i).total, 'Issued Date': i.issued, 'Due Date': i.due, Status: i.status })[col] ?? '';

  const inRange = (d: string, ids: string[]) =>
    ids.length === 0 || ids.some((id) => { const r = datePresets.ranges[id]; return !!r && d >= r[0] && d <= r[1]; });
  const inAmount = (amt: number, ids: string[]) =>
    ids.length === 0 || ids.some((id) => { const b = AMOUNT_BANDS.find((x) => x.id === id); return !!b && amt > b.min && amt <= b.max; });

  const rows = invoices
    .filter((i) => {
      const amt = totals(i).total;
      return `${i.number} ${i.customer}`.toLowerCase().includes(search.trim().toLowerCase())
        && (sel.status.length === 0 || sel.status.includes(i.status))
        && (sel.parties.length === 0 || sel.parties.includes(i.customer))
        && inRange(i.issued, sel.issued) && inRange(i.due, sel.due)
        && inAmount(amt, sel.amount)
        && (!kpi || (balance(i) > 0 && KPI_TESTS[kpi](i.due)));
    })
    .sort((a, b) => {
      const x = value(a, sort.col), y = value(b, sort.col);
      const r = typeof x === 'number' ? x - Number(y) : x.localeCompare(String(y), undefined, { numeric: true });
      return sort.asc ? r : -r;
    });
  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  const current = Math.min(page, pages);
  const pageRows = rows.slice((current - 1) * perPage, current * perPage);
  const pageIds = pageRows.map((r) => r.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const bucket = (key: Exclude<Kpi, ''>) => {
    const list = invoices.filter((i) => balance(i) > 0 && KPI_TESTS[key](i.due));
    return { amount: inr(list.reduce((s, i) => s + balance(i), 0)), count: list.length };
  };
  const cards: { key: Exclude<Kpi, ''>; label: string; bg: string; fg: string; Icon: typeof Clock }[] = [
    { key: 'overdue', label: 'Overdue amount', bg: '#FDECEC', fg: '#9B1C1C', Icon: AlertTriangle },
    { key: 'tomorrow', label: 'Due tomorrow', bg: '#FDEBDD', fg: '#9A3F10', Icon: Clock },
    { key: 'month', label: 'Due within 30 days', bg: '#E6F1FB', fg: '#0C447C', Icon: IndianRupee },
  ];

  const partyOptions: Opt[] = Array.from(new Set([...CUSTOMERS, ...invoices.map((i) => i.customer).filter(Boolean)]))
    .map((c) => ({ id: c, label: c }));
  const statusOptions: Opt[] = STATUSES.map((s) => ({ id: s, label: s }));
  const amountOptions: Opt[] = AMOUNT_BANDS.map(({ id, label }) => ({ id, label }));

  const setSelKey = (k: keyof Sel, v: string[]) => { setSel({ ...sel, [k]: v }); setPage(1); };
  const filterCount = Object.values(sel).filter((a) => a.length > 0).length + (kpi ? 1 : 0);
  const anyFilter = !!search || filterCount > 0;
  const resetAll = () => { setSearch(''); setSel(blankSel); setKpi(''); setPage(1); };

  return (
    <div className="space-y-4 font-['Ubuntu',sans-serif]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#005e85] text-white">
            <ReceiptText className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Invoices</h1>
            <p className="text-xs text-slate-500">Manage tax invoices, due dates, and customer payments</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex cursor-pointer items-center gap-1.5"><input type="checkbox" className="accent-[#ED691D]" checked={summary} onChange={(e) => setSummary(e.target.checked)} />Show summary</label>
          <button type="button" className={OUTLINE} onClick={() => setSettingsOpen(true)}><Settings className="h-3.5 w-3.5" />Document Settings</button>
          <button type="button" className={PRIMARY} onClick={() => openForm()}><Plus className="h-3.5 w-3.5" />Create Invoice</button>
        </div>
      </div>

      {/* KPI summary cards (same design + animation as Employees) */}
      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {cards.map(({ key, label, bg, fg, Icon }) => {
            const active = kpi === key;
            const { amount, count } = bucket(key);
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => { setKpi(active ? '' : key); setPage(1); }}
                style={{ background: bg, color: fg, borderColor: active ? fg : 'transparent' }}
                className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-[14px] border-2 p-5 text-left shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-3 -right-2 opacity-15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-30 motion-reduce:transition-none"
                >
                  <Icon className="h-20 w-20" />
                </span>
                <div className="text-2xl font-bold leading-tight tabular-nums xl:text-3xl">{amount}</div>
                <div className="mt-2">
                  <div className="text-xs font-semibold">{label}</div>
                  <div className="text-[11px] font-medium opacity-70">{count} {count === 1 ? 'invoice' : 'invoices'}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <p className="px-1 text-xs text-[#5C5C5C]">
        {rows.length} items &bull; Sorted by {sort.col} ({sort.asc ? 'A–Z' : 'Z–A'}) &bull;{' '}
        {filterCount > 0 ? `${filterCount} filter${filterCount > 1 ? 's' : ''} applied` : 'No filters applied'}
      </p>

      {/* Toolbar: search + checkbox filter pills */}
      <div className="relative rounded-xl border border-[#DDDBDA] bg-white p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              aria-label="Search invoices"
              placeholder="Search invoices"
              className="h-9 w-full rounded-md border border-[#C9C9C9] bg-white pl-9 pr-8 text-xs text-[#003985] outline-none placeholder:text-slate-400 focus:border-[#0176D3]"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
            {search && (
              <button type="button" aria-label="Clear search" onClick={() => { setSearch(''); setPage(1); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-[#003985]">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <FilterPill
            label="Status"
            icon={<span className="flex h-4 w-4 items-center justify-center rounded-full border-[1.5px] border-current"><Plus className="h-2.5 w-2.5" strokeWidth={3} /></span>}
            options={statusOptions}
            selected={sel.status}
            onChange={(v) => setSelKey('status', v)}
          />
          <FilterPill label="Parties" icon={<Users className="h-4 w-4" />} options={partyOptions} selected={sel.parties} onChange={(v) => setSelKey('parties', v)} />
          <FilterPill label="Issue Date" icon={<Calendar className="h-4 w-4" />} options={datePresets.options} selected={sel.issued} onChange={(v) => setSelKey('issued', v)} />
          <FilterPill label="Due Date" icon={<Calendar className="h-4 w-4" />} options={datePresets.options} selected={sel.due} onChange={(v) => setSelKey('due', v)} />
          <FilterPill label="Amount Range" icon={<IndianRupee className="h-4 w-4" />} options={amountOptions} selected={sel.amount} onChange={(v) => setSelKey('amount', v)} />

          {anyFilter && (
            <button type="button" onClick={resetAll} className={`inline-flex h-9 items-center gap-1 rounded-md bg-[#003985] px-3 text-xs font-semibold text-white hover:bg-[#002d6b] ${ANIM}`}>
              Reset All Filters <X className="h-3 w-3" />
            </button>
          )}

          <div className="ml-auto flex items-center gap-2">
            <button type="button" title="Refresh" aria-label="Refresh" className={TOOL} onClick={resetAll}><RefreshCw className="h-3.5 w-3.5" />Refresh</button>
            <ColumnPicker options={COLUMN_OPTIONS} selected={cols} onChange={setCols} />
            <button type="button" title="Toggle sort direction" aria-label="Sort" className={TOOL} onClick={() => setSort({ col: sort.col, asc: !sort.asc })}><ArrowUpDown className="h-3.5 w-3.5" />Sort</button>
            <div className="relative">
              <button type="button" aria-label="More actions" className={ROUND} onClick={() => setToolbarMenu((v) => !v)}><MoreVertical className="h-3.5 w-3.5" /></button>
              {toolbarMenu && (
                <div className="absolute right-0 top-10 z-40 w-44 rounded-xl border border-[#DDDBDA] bg-white py-1 text-xs shadow-xl">
                  <button type="button" disabled={selectedIds.length === 0} onClick={() => { setInvoices((all) => all.filter((x) => !selectedIds.includes(x.id))); setSelectedIds([]); setToolbarMenu(false); }} className="flex w-full items-center gap-2.5 px-3 py-2 text-left font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent">
                    <Trash2 className="h-3.5 w-3.5" />Delete{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

      </div>

      <div className="min-h-[220px] overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]"><tr className="divide-x divide-[#D4D4D4]">
            <th className="w-16 px-3 py-2.5"><input type="checkbox" className="accent-[#ED691D]" aria-label="Select all" checked={allOnPage} onChange={() => setSelectedIds(allOnPage ? selectedIds.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...selectedIds, ...pageIds])))} /></th>
            {cols.map((c) => <th key={c} className="px-3 py-2.5 hover:bg-slate-200/60"><button type="button" className="inline-flex items-center gap-1.5" onClick={() => setSort({ col: c, asc: sort.col === c ? !sort.asc : true })}>{c} <span className={sort.col === c ? 'text-[#ED691D]' : 'text-slate-400'}>{sort.col === c ? (sort.asc ? '↑' : '↓') : '↕'}</span></button></th>)}
            <th className="w-12 px-3 py-2.5"><span className="sr-only">Actions</span></th>
          </tr></thead>
          <tbody className="divide-y divide-[#D4D4D4]">
            {pageRows.map((i) => (
              <tr key={i.id} className="cursor-pointer transition-colors hover:bg-[#F4F6F9]" onClick={() => open(i.id)}>
                <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center gap-2">
                    <input type="checkbox" className="accent-[#ED691D]" checked={selectedIds.includes(i.id)} onChange={() => setSelectedIds((prev) => prev.includes(i.id) ? prev.filter((x) => x !== i.id) : [...prev, i.id])} />
                    {(i.status === 'Draft' || i.status === 'Pending') && <button type="button" aria-label={`Edit ${i.number}`} onClick={() => openForm(i)} className="rounded p-1 text-slate-400 transition-all duration-200 hover:bg-slate-100 hover:text-[#003985] active:scale-95"><Pencil className="h-3.5 w-3.5" /></button>}
                  </div>
                </td>
                {cols.map((c) => <td key={c} className="px-3 py-2.5">
                  {c === 'Status' ? <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${BADGE[i.status]}`}>{i.status}</span>
                    : c === 'Amount' ? inr(totals(i).total) : c.endsWith('Date') ? nice(String(value(i, c))) : value(i, c) || '-'}
                </td>)}
                <td className="relative px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="rounded-md p-1 text-[#5C5C5C] transition-all duration-200 hover:bg-[#F3F3F3] hover:text-[#003985] active:scale-95" aria-label={`Actions for ${i.number}`} onClick={() => setMenu(menu === i.id ? '' : i.id)}><MoreVertical className="h-4 w-4" /></button>
                  {menu === i.id && (
                    <div className="absolute right-10 top-1 z-30 w-44 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 shadow-xl">
                      {(i.status === 'Draft' || i.status === 'Pending') && <button type="button" className="flex w-full items-center gap-2 px-3 py-1.5 text-[#003985] hover:bg-[#F4F6F9]" onClick={() => openForm(i)}><Pencil className="h-3.5 w-3.5" />Edit</button>}
                      <button type="button" className="flex w-full items-center gap-2 px-3 py-1.5 text-[#003985] hover:bg-[#F4F6F9]" onClick={() => { const n = Math.max(0, ...invoices.map((x) => Number(x.number.split('-').pop()))) + 1; setInvoices((all) => [{ ...i, id: `inv-${Date.now()}`, number: `INV-26-27-${n}`, status: 'Draft' }, ...all]); setMenu(''); }}><RefreshCw className="h-3.5 w-3.5" />Create Duplicate</button>
                      <button type="button" className="flex w-full items-center gap-2 px-3 py-1.5 text-[#003985] hover:bg-[#F4F6F9]" onClick={() => open(i.id)}><Eye className="h-3.5 w-3.5" />View</button>
                      <button type="button" className="flex w-full items-center gap-2 px-3 py-1.5 text-emerald-700 hover:bg-emerald-50" onClick={() => { window.open(`https://wa.me/?text=${encodeURIComponent(`Invoice ${i.number} for ${i.customer}: ${inr(totals(i).total)}`)}`, '_blank'); setMenu(''); }}>Share on WhatsApp</button>
                      {i.status !== 'Cancelled' && i.status !== 'Paid' && <button type="button" className="flex w-full items-center gap-2 px-3 py-1.5 text-red-600 hover:bg-red-50" onClick={() => update(i.id, { status: 'Cancelled' })}><XCircle className="h-3.5 w-3.5" />Cancel</button>}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <div className="flex flex-col items-center py-12">
            <EmptyBoxIllustration size={84} />
            <p className="mt-2 text-sm font-bold text-[#003985]">No invoices found.</p>
            {anyFilter && <button type="button" onClick={resetAll} className={`mt-3 rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#d85b14] ${ANIM}`}>Clear Filters</button>}
          </div>
        )}
      </div>

      <div className="flex flex-col items-center justify-between gap-2 text-xs text-[#5C5C5C] sm:flex-row">
        <span>
          Showing {rows.length === 0 ? 0 : (current - 1) * perPage + 1}–{Math.min(current * perPage, rows.length)} of {rows.length} records
        </span>
        <div className="flex items-center gap-2">
          <select aria-label="Records per page" className={`${INPUT} w-24`} value={perPage} onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }}>{[5, 10, 25, 50].map((n) => <option key={n} value={n}>{n} / page</option>)}</select>
          <button type="button" className={OUTLINE} disabled={current <= 1} onClick={() => setPage(current - 1)}>Previous</button>
          <span className="font-semibold text-[#003985]">{current} / {pages}</span>
          <button type="button" className={OUTLINE} disabled={current >= pages} onClick={() => setPage(current + 1)}>Next</button>
        </div>
      </div>

      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
          <div className="h-full w-full max-w-md space-y-4 overflow-y-auto bg-white p-5 text-xs">
            <div className="flex items-center justify-between"><h2 className="text-base font-bold text-[#003985]">Invoice Preferences</h2><button type="button" aria-label="Close" onClick={() => setSettingsOpen(false)}><X className="h-4 w-4" /></button></div>
            <Field label="Invoice due date days"><input type="number" min={0} className={INPUT} value={prefs.days} onChange={(e) => setPrefs({ ...prefs, days: Math.max(0, Number(e.target.value)) })} /></Field>
            {([['roundOff', 'Invoice round off'], ['itemDisc', 'Item level discount'], ['invoiceDisc', 'Invoice level discount']] as const).map(([k, label]) => (
              <label key={k} className="flex justify-between"><span>{label}</span><input type="checkbox" className="accent-[#ED691D]" checked={prefs[k]} onChange={(e) => setPrefs({ ...prefs, [k]: e.target.checked })} /></label>
            ))}
            <Field label="Terms and conditions"><textarea className={`${INPUT} h-24 py-2`} value={prefs.terms} onChange={(e) => setPrefs({ ...prefs, terms: e.target.value })} /></Field>
            <Field label="Invoice template"><select className={INPUT} value={prefs.template} onChange={(e) => setPrefs({ ...prefs, template: e.target.value })}>{TEMPLATES.map((t) => <option key={t}>{t}</option>)}</select></Field>
            <button type="button" className={PRIMARY} onClick={() => setSettingsOpen(false)}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}