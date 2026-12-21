import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Clock,
  Pencil,
  Send,
  XCircle,
  FileText,
  MoreVertical,
  Plus,
  Printer,
  Trash2,
  X,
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
import { DEPARTMENTS, INITIAL_PRS, WAREHOUSES } from './prData';
import {
  type PrItem,
  type PrPriority,
  type PrStatus,
  type PurchaseRequisitionRecord,
  formatInr,
  prEstimatedTotal,
} from './prTypes';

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

const PIXTRON_LOGO = 'data:image/png;base64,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';

/* Amount ko Indian system (Lakh, Crore) mein words mein likhta hai */
function amountInWords(amount: number): string {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const words = (n: number): string => {
    if (n < 20) return ones[n];
    if (n < 100) return `${tens[Math.floor(n / 10)]} ${ones[n % 10]}`.trim();
    for (const [size, name] of [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']] as const) {
      if (n >= size) return `${words(Math.floor(n / size))} ${name} ${words(n % size)}`.trim();
    }
    return '';
  };
  const totalPaise = Math.round(amount * 100);
  const rupees = Math.floor(totalPaise / 100);
  const paise = totalPaise % 100;
  return `Rupees ${words(rupees) || 'Zero'}${paise ? ` and ${words(paise)} Paise` : ''} Only`;
}

const ALL_COLUMNS = [
  'PR Number',
  'Request Date',
  'Requested By',
  'Department',
  'Required Date',
  'Total Items',
  'Estimated Amount',
  'Priority',
  'Status',
] as const;

const STATUS_BADGE: Record<PrStatus, string> = {
  Draft: 'bg-slate-200 text-slate-700',
  'Pending Approval': 'bg-amber-100 text-amber-800',
  Approved: 'bg-emerald-100 text-emerald-700',
  Rejected: 'bg-red-100 text-red-700',
  'Converted to RFQ': 'bg-blue-100 text-blue-800',
};

const emptyItem = (): PrItem => ({
  id: `ITM-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
  itemCode: '',
  itemName: '',
  category: 'Industrial Cameras',
  description: '',
  qty: 1,
  unit: 'Piece',
  estUnitPrice: 0,
});

export function PurchaseRequisition() {
  const [prs, setPrs] = useState<PurchaseRequisitionRecord[]>(INITIAL_PRS);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | PrStatus>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | PrPriority>('All');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'pr_asc'>('date_desc');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const { visible: visibleCols, toggle: toggleCol, show: showCol } = useColumns(ALL_COLUMNS);
  const { spinning, run: runRefresh } = useRefreshSpin();
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);

  // Detail & PDF Preview
  const [selectedPrId, setSelectedPrId] = useState<string | null>(null);
  const [pdfPr, setPdfPr] = useState<PurchaseRequisitionRecord | null>(null);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [prNumber, setPrNumber] = useState('');
  const [requestedBy, setRequestedBy] = useState('Siddharth Rao');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [requiredDate, setRequiredDate] = useState('2026-12-28');
  const [priority, setPriority] = useState<PrPriority>('Medium');
  const [purpose, setPurpose] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('Pune Bhosari Plant');
  const [warehouse, setWarehouse] = useState(WAREHOUSES[0]);
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<PrItem[]>([emptyItem()]);
  const [formError, setFormError] = useState('');

  // Approve / Reject / RFQ Modals
  const [approveTarget, setApproveTarget] = useState<PurchaseRequisitionRecord | null>(null);
  const [approveRemarks, setApproveRemarks] = useState('');
  const [rejectTarget, setRejectTarget] = useState<PurchaseRequisitionRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rfqTarget, setRfqTarget] = useState<PurchaseRequisitionRecord | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const counts = useMemo(
    () => ({
      total: prs.length,
      draft: prs.filter((p) => p.status === 'Draft').length,
      pending: prs.filter((p) => p.status === 'Pending Approval').length,
      approved: prs.filter((p) => p.status === 'Approved').length,
      rejected: prs.filter((p) => p.status === 'Rejected').length,
      rfq: prs.filter((p) => p.status === 'Converted to RFQ').length,
    }),
    [prs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = prs.filter((p) => {
      if (deptFilter !== 'All' && p.department !== deptFilter) return false;
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (priorityFilter !== 'All' && p.priority !== priorityFilter) return false;
      if (
        q &&
        !p.prNumber.toLowerCase().includes(q) &&
        !p.requestedBy.toLowerCase().includes(q) &&
        !p.department.toLowerCase().includes(q) &&
        !p.items.some((i) => i.itemName.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'date_desc') return b.requestDate.localeCompare(a.requestDate);
      if (sortBy === 'date_asc') return a.requestDate.localeCompare(b.requestDate);
      return a.prNumber.localeCompare(b.prNumber);
    });
  }, [prs, search, deptFilter, statusFilter, priorityFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paged = filtered.slice((page - 1) * perPage, page * perPage);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const openCreate = () => {
    setEditingId(null);
    setPrNumber(`PR-2026-${String(prs.length + 1).padStart(3, '0')}`);
    setRequestedBy('Siddharth Rao');
    setDepartment(DEPARTMENTS[0]);
    setRequiredDate('2026-12-28');
    setPriority('Medium');
    setPurpose('');
    setDeliveryLocation('Pune Bhosari Plant');
    setWarehouse(WAREHOUSES[0]);
    setSpecialInstructions('');
    setNotes('');
    setItems([emptyItem()]);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (p: PurchaseRequisitionRecord) => {
    setEditingId(p.id);
    setPrNumber(p.prNumber);
    setRequestedBy(p.requestedBy);
    setDepartment(p.department);
    setRequiredDate(p.requiredDate);
    setPriority(p.priority);
    setPurpose(p.purpose);
    setDeliveryLocation(p.deliveryLocation);
    setWarehouse(p.warehouse);
    setSpecialInstructions(p.specialInstructions);
    setNotes(p.notes);
    setItems(p.items);
    setFormError('');
    setFormOpen(true);
  };

  const handleSavePr = (targetStatus: 'Draft' | 'Pending Approval') => {
    if (!prNumber.trim() || !purpose.trim()) {
      setFormError('PR Number and Purpose / Justification are mandatory.');
      return;
    }
    if (items.length === 0 || items.some((i) => !i.itemName.trim() || i.qty <= 0 || i.estUnitPrice < 0)) {
      setFormError('At least one valid item (name required, qty > 0, price >= 0) is required.');
      return;
    }
    if (editingId) {
      setPrs((prev) =>
        prev.map((p) =>
          p.id !== editingId
            ? p
            : {
              ...p,
              prNumber: prNumber.trim(),
              requestedBy,
              department,
              requiredDate,
              priority,
              purpose: purpose.trim(),
              deliveryLocation,
              warehouse,
              specialInstructions,
              notes,
              items,
              status: targetStatus,
              activities: [
                { id: `A-${Date.now()}`, dateTime: '2026-12-16 15:45', action: targetStatus === 'Draft' ? 'Saved as Draft' : 'Submitted for Approval', by: requestedBy, detail: `Updated ${prNumber}` },
                ...p.activities,
              ],
            }
        )
      );
      notify(`PR ${prNumber} saved as ${targetStatus}.`);
    } else {
      const newPr: PurchaseRequisitionRecord = {
        id: `PR-${Date.now()}`,
        prNumber: prNumber.trim(),
        requestDate: '2026-12-16',
        requestedBy,
        department,
        requiredDate,
        priority,
        purpose: purpose.trim(),
        deliveryLocation,
        warehouse,
        specialInstructions,
        notes,
        attachments: [],
        items,
        status: targetStatus,
        activities: [
          { id: `A-${Date.now()}`, dateTime: '2026-12-16 15:45', action: targetStatus === 'Draft' ? 'Saved as Draft' : 'Submitted for Approval', by: requestedBy, detail: `Created ${prNumber}` },
        ],
      };
      setPrs((prev) => [newPr, ...prev]);
      notify(`PR ${prNumber} created (${targetStatus}).`);
    }
    setFormOpen(false);
  };

  const selectedPr = prs.find((p) => p.id === selectedPrId) ?? null;
  const pdfModal = pdfPr && (
    <div className="pr-pdf-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <style>{`
            @media print {
              @page { size: A4; margin: 10mm; }
              * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
              .pr-pdf-box, .pr-pdf-overlay { position: static !important; max-height: none !important; overflow: visible !important; }
              body * { visibility: hidden !important; }
              #pr-pdf-doc, #pr-pdf-doc * { visibility: visible !important; }
              #pr-pdf-doc { position: absolute; left: 0; top: 0; width: 100%; border: none !important; box-shadow: none !important; }
            }
          `}</style>
      <div className="pr-pdf-box max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-[8px] bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white print:hidden">
          <h4 className="text-sm font-bold">Purchase Requisition PDF — {pdfPr.prNumber}</h4>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded bg-[#ED691D] px-3 py-1 text-xs font-semibold text-white">
              <Printer size={13} /> Print / Save PDF
            </button>
            <button type="button" onClick={() => setPdfPr(null)}><X size={16} /></button>
          </div>
        </div>
        <div id="pr-pdf-doc" className="space-y-5 bg-white p-8 text-xs text-slate-800">
          <div className="flex items-center justify-between border-b-4 border-[#003985] pb-4">
            <div>
              <img src={PIXTRON_LOGO} alt="Pixtron Systems" className="h-16 w-auto" />
              <div className="mt-2 text-[11px] font-bold text-[#003985]">PIXTRON SYSTEMS PRIVATE LIMITED</div>
              <div className="text-[10px] text-slate-500">Plot 21, MIDC Industrial Area, Bhosari, Pune, Maharashtra 411026</div>
            </div>
            <div className="text-right">
              <div className="text-xl font-bold uppercase tracking-wide text-[#003985]">Purchase Requisition</div>
              <div className="mt-1 text-sm font-bold text-[#ED691D]">{pdfPr.prNumber}</div>
              <div className="mt-1 inline-block rounded border border-[#003985] px-2 py-0.5 text-[10px] font-bold uppercase text-[#003985]">{pdfPr.status}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {([
              ['Request Details', [['Requested By', pdfPr.requestedBy], ['Department', pdfPr.department], ['Request Date', pdfPr.requestDate], ['Priority', pdfPr.priority]]],
              ['Delivery Details', [['Required Date', pdfPr.requiredDate], ['Location', pdfPr.deliveryLocation], ['Warehouse', pdfPr.warehouse], ['Linked RFQ', pdfPr.linkedRfq || '—']]],
            ] as const).map(([title, rows]) => (
              <div key={title} className="border border-slate-300">
                <div className="bg-[#003985] px-3 py-1.5 text-[11px] font-bold uppercase text-white">{title}</div>
                {rows.map(([label, value]) => (
                  <div key={label} className="flex border-t border-slate-200 px-3 py-1.5">
                    <span className="w-28 shrink-0 text-slate-500">{label}</span>
                    <span className="font-semibold">{value}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="border-l-4 border-[#ED691D] bg-slate-50 px-3 py-2">
            <strong className="text-[#003985]">Purpose / Justification:</strong> {pdfPr.purpose}
          </div>

          <table className="w-full border-collapse text-left">
            <thead className="bg-[#003985] text-white">
              <tr>
                {['Sr.', 'Item Code', 'Item Description', 'Qty', 'Unit Price', 'Amount'].map((h, i) => (
                  <th key={h} className={`border border-[#003985] px-2 py-2 ${i > 3 ? 'text-right' : ''}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pdfPr.items.map((it, idx) => (
                <tr key={it.id} className="break-inside-avoid even:bg-slate-50">
                  <td className="border border-slate-300 px-2 py-2">{idx + 1}</td>
                  <td className="border border-slate-300 px-2 py-2">{it.itemCode || '—'}</td>
                  <td className="border border-slate-300 px-2 py-2">
                    <div className="font-semibold">{it.itemName}</div>
                    <div className="text-[10px] text-slate-500">{[it.category, it.description].filter(Boolean).join(' · ')}</div>
                  </td>
                  <td className="whitespace-nowrap border border-slate-300 px-2 py-2">{it.qty} {it.unit}</td>
                  <td className="border border-slate-300 px-2 py-2 text-right">{formatInr(it.estUnitPrice)}</td>
                  <td className="border border-slate-300 px-2 py-2 text-right font-semibold">{formatInr(it.qty * it.estUnitPrice)}</td>
                </tr>
              ))}
              <tr className="bg-[#EEF3FB] text-sm font-bold text-[#003985]">
                <td colSpan={5} className="border border-slate-300 px-2 py-2 text-right">Estimated Grand Total</td>
                <td className="border border-slate-300 px-2 py-2 text-right">{formatInr(prEstimatedTotal(pdfPr.items))}</td>
              </tr>
            </tbody>
          </table>

          <div><strong>Amount in words:</strong> {amountInWords(prEstimatedTotal(pdfPr.items))}</div>
          {pdfPr.specialInstructions && <div><strong>Special Instructions:</strong> {pdfPr.specialInstructions}</div>}
          {pdfPr.status === 'Rejected' && pdfPr.rejectionReason && (
            <div className="text-red-700"><strong>Rejection Reason:</strong> {pdfPr.rejectionReason}</div>
          )}

          <div className="grid break-inside-avoid grid-cols-3 gap-6 pt-12">
            {[
              ['Requested By', pdfPr.requestedBy, pdfPr.requestDate],
              ['HOD Approval', pdfPr.status === 'Pending Approval' ? 'Pending' : pdfPr.approverName ?? '', pdfPr.approvalDate ?? ''],
              ['Finance Approval', '', ''],
            ].map(([title, name, date]) => (
              <div key={title} className="border-t border-slate-500 pt-2">
                <div className="font-bold uppercase text-[#003985]">{title}</div>
                <div>Name: {name}</div>
                <div>Date: {date}</div>
              </div>
            ))}
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-[10px] text-slate-400">
            <span>Internal document, not a Purchase Order.</span>
            <span>Printed on: {new Date().toLocaleDateString('en-IN')}</span>
          </div>
        </div>
      </div>
    </div>);

  if (selectedPr) {
    const pr = selectedPr;
    const card = 'rounded-2xl border border-[#E6E8EC] bg-white p-5 shadow-sm';
    const btn = 'inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-semibold text-[#003985] transition hover:-translate-y-0.5 hover:shadow-md';
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setSelectedPrId(null)} className={btn}><ArrowLeft size={14} /> Back</button>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#005e85] text-white"><ClipboardList className="h-5 w-5" /></div>
            <h1 className="text-lg font-bold text-[#003985]">{pr.prNumber}</h1>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_BADGE[pr.status]}`}>{pr.status}</span>
          </div>
          <div className="flex gap-2">
            {pr.status === 'Draft' && (
              <button type="button" onClick={() => { setSelectedPrId(null); openEdit(pr); }} className={btn}><Pencil size={14} /> Edit</button>
            )}
            <button type="button" onClick={() => setPdfPr(pr)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:shadow-md"><FileText size={14} /> Preview / Print PDF</button>
          </div>
        </div>

        <KpiCards
          items={[
            { label: 'Estimated Total', value: formatInr(prEstimatedTotal(pr.items)), Icon: ClipboardList, tone: 'blue' },
            { label: 'Total Items', value: pr.items.length, Icon: FileText, tone: 'gray' },
            { label: 'Required Date', value: pr.requiredDate, Icon: Clock, tone: 'orange' },
            { label: 'Priority', value: pr.priority, Icon: Send, tone: 'purple' },
          ]}
        />

        <div className="grid grid-cols-1 gap-4 text-xs lg:grid-cols-3">
          <div className={`${card} lg:col-span-2`}>
            <h3 className="mb-3 border-l-4 border-[#ED691D] pl-2 text-sm font-bold text-[#003985]">Request Information</h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {[
                ['Requested By', pr.requestedBy], ['Department', pr.department], ['Request Date', pr.requestDate],
                ['Delivery Location', pr.deliveryLocation], ['Warehouse', pr.warehouse], ['Linked RFQ', pr.linkedRfq || '—'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-[#F6F8FC] px-3 py-2.5">
                  <div className="text-[10px] font-semibold uppercase text-[#6B7280]">{label}</div>
                  <div className="mt-0.5 font-bold text-[#003985]">{value}</div>
                </div>
              ))}
            </div>
            <div className="mt-2.5 rounded-xl bg-[#F6F8FC] px-3 py-2.5"><strong className="text-[#003985]">Purpose:</strong> {pr.purpose}</div>
          </div>

          <div className={card}>
            <h3 className="mb-3 border-l-4 border-[#ED691D] pl-2 text-sm font-bold text-[#003985]">Approval &amp; Activity</h3>
            <div><strong>Approver:</strong> {pr.approverName ?? 'Pending'}</div>
            {pr.approvalRemarks && <div><strong>Remarks:</strong> {pr.approvalRemarks}</div>}
            {pr.rejectionReason && <div className="text-red-700"><strong>Rejection Reason:</strong> {pr.rejectionReason}</div>}
            <ol className="mt-3 space-y-3 border-l-2 border-[#E6E8EC] pl-4">
              {pr.activities.map((a) => (
                <li key={a.id} className="relative">
                  <span className="absolute -left-[21px] top-1 h-2 w-2 rounded-full bg-[#ED691D]" />
                  <div className="font-semibold text-[#003985]">{a.action}</div>
                  <div className="text-[11px] text-[#6B7280]">{a.detail} · {a.dateTime}</div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-white">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
              <tr className="divide-x divide-[#D4D4D4]">
                {['Sr.', 'Item Code', 'Item Name', 'Qty', 'Est. Unit Price', 'Est. Amount'].map((h) => <th key={h} className="px-3 py-2.5">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFEF] [&>tr:hover]:bg-[#F7FAFF]">
              {pr.items.map((it, idx) => (
                <tr key={it.id}>
                  <td className="px-3 py-2.5">{idx + 1}</td>
                  <td className="px-3 py-2.5 text-[#555555]">{it.itemCode || '—'}</td>
                  <td className="px-3 py-2.5 font-semibold text-[#003985]">{it.itemName}</td>
                  <td className="px-3 py-2.5">{it.qty} {it.unit}</td>
                  <td className="px-3 py-2.5">{formatInr(it.estUnitPrice)}</td>
                  <td className="px-3 py-2.5 font-semibold">{formatInr(it.qty * it.estUnitPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="border-t border-[#D4D4D4] bg-[#FAFAFA] px-4 py-3 text-right text-sm font-bold text-[#003985]">
            Estimated Grand Total: {formatInr(prEstimatedTotal(pr.items))}
          </div>
        </div>
        {pdfModal}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <ClipboardList className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-bold text-[#003985]">Purchase Requisition</h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#d85b14]"
        >
          <Plus size={14} /> Create Purchase Requisition
        </button>
      </div>

      <KpiCards
        items={[
          { label: 'Total Requisitions', value: counts.total, Icon: ClipboardList, tone: 'blue', onClick: () => { setStatusFilter('All'); setPage(1); } },
          { label: 'Draft', value: counts.draft, Icon: FileText, tone: 'gray', onClick: () => { setStatusFilter('Draft'); setPage(1); }, active: statusFilter === 'Draft' },
          { label: 'Pending Approval', value: counts.pending, Icon: Clock, tone: 'orange', onClick: () => { setStatusFilter('Pending Approval'); setPage(1); }, active: statusFilter === 'Pending Approval' },
          { label: 'Approved', value: counts.approved, Icon: CheckCircle2, tone: 'green', onClick: () => { setStatusFilter('Approved'); setPage(1); }, active: statusFilter === 'Approved' },
          { label: 'Rejected', value: counts.rejected, Icon: XCircle, tone: 'red', onClick: () => { setStatusFilter('Rejected'); setPage(1); }, active: statusFilter === 'Rejected' },
          { label: 'Converted to RFQ', value: counts.rfq, Icon: Send, tone: 'purple', onClick: () => { setStatusFilter('Converted to RFQ'); setPage(1); }, active: statusFilter === 'Converted to RFQ' },
        ]}
      />

      {/* CRM Toolbar */}
      <div className={TOOLBAR_SHELL}>
        <ToolbarSearch value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search PR#, requester, department, item..." />
        <div className="flex flex-wrap items-center gap-2">
          <select value={deptFilter} onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }} className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]">
            <option value="All">All Departments</option>
            {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value as typeof statusFilter); setPage(1); }} className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]">
            <option value="All">All Statuses</option>
            {(['Draft', 'Pending Approval', 'Approved', 'Rejected', 'Converted to RFQ'] as PrStatus[]).map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select value={priorityFilter} onChange={(e) => { setPriorityFilter(e.target.value as typeof priorityFilter); setPage(1); }} className="h-9 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]">
            <option value="All">All Priorities</option>
            {(['Low', 'Medium', 'High', 'Urgent'] as PrPriority[]).map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <RefreshButton
            spinning={spinning}
            onClick={() => runRefresh(() => { setSearch(''); setDeptFilter('All'); setStatusFilter('All'); setPriorityFilter('All'); })}
          />
          <ColumnsMenu columns={[...ALL_COLUMNS]} visible={visibleCols} onToggle={toggleCol} />
          <SortMenu
            options={[
              { id: 'date_desc', label: 'Request Date (Newest)', badge: 'DESC' },
              { id: 'date_asc', label: 'Request Date (Oldest)', badge: 'ASC' },
              { id: 'pr_asc', label: 'PR Number (A-Z)', badge: 'A-Z' },
            ]}
            value={sortBy}
            onChange={(id) => setSortBy(id as typeof sortBy)}
          />
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex items-center gap-3 rounded-lg border border-[#C9DDF2] bg-[#E6F1FB] px-4 py-2 text-xs font-semibold text-[#0C447C]">
          {selectedIds.length} selected
          <button type="button" onClick={() => setSelectedIds([])} className="underline">Clear</button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-[14px] border border-[#E6E8EC] bg-white shadow-sm">
        {paged.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <EmptyBoxIllustration size={80} />
            <p className="mt-2 text-sm font-semibold text-[#003985]">No purchase requisitions found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="w-10 px-3 py-2.5">
                    <input
                      type="checkbox"
                      aria-label="Select all on this page"
                      checked={paged.length > 0 && paged.every((p) => selectedIds.includes(p.id))}
                      onChange={(e) => setSelectedIds(e.target.checked ? paged.map((p) => p.id) : [])}
                    />
                  </th>
                  {showCol('PR Number') && <th className="px-3 py-2.5">PR Number</th>}
                  {showCol('Request Date') && <th className="px-3 py-2.5">Request Date</th>}
                  {showCol('Requested By') && <th className="px-3 py-2.5">Requested By</th>}
                  {showCol('Department') && <th className="px-3 py-2.5">Department</th>}
                  {showCol('Required Date') && <th className="px-3 py-2.5">Required Date</th>}
                  {showCol('Total Items') && <th className="px-3 py-2.5">Items</th>}
                  {showCol('Estimated Amount') && <th className="px-3 py-2.5">Est. Amount</th>}
                  {showCol('Priority') && <th className="px-3 py-2.5">Priority</th>}
                  {showCol('Status') && <th className="px-3 py-2.5">Status</th>}
                  <th className="w-10 px-2 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF] [&>tr]:transition-colors [&>tr:hover]:bg-[#F7FAFF]">
                {paged.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F9FAFB]">
                    <td className="w-10 px-3 py-2.5">
                      <input
                        type="checkbox"
                        aria-label={`Select ${p.prNumber}`}
                        checked={selectedIds.includes(p.id)}
                        onChange={() => setSelectedIds((ids) => (ids.includes(p.id) ? ids.filter((x) => x !== p.id) : [...ids, p.id]))}
                      />
                    </td>
                    {showCol('PR Number') && (
                      <td className="px-3 py-2.5 font-semibold text-[#003985]">
                        <button type="button" onClick={() => setSelectedPrId(p.id)} className="hover:underline">
                          {p.prNumber}
                        </button>
                      </td>
                    )}
                    {showCol('Request Date') && <td className="px-3 py-2.5 text-[#555555]">{p.requestDate}</td>}
                    {showCol('Requested By') && <td className="px-3 py-2.5">{p.requestedBy}</td>}
                    {showCol('Department') && <td className="px-3 py-2.5 text-[#555555]">{p.department}</td>}
                    {showCol('Required Date') && <td className="px-3 py-2.5 text-[#555555]">{p.requiredDate}</td>}
                    {showCol('Total Items') && <td className="px-3 py-2.5">{p.items.length}</td>}
                    {showCol('Estimated Amount') && <td className="px-3 py-2.5 font-semibold">{formatInr(prEstimatedTotal(p.items))}</td>}
                    {showCol('Priority') && <td className="px-3 py-2.5">{p.priority}</td>}
                    {showCol('Status') && (
                      <td className="px-3 py-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[p.status]}`}>
                          {p.status}
                        </span>
                      </td>
                    )}
                    <td className="relative whitespace-nowrap px-2 py-2.5">
                      <button type="button" disabled={p.status !== 'Draft'} onClick={() => openEdit(p)} aria-label={`Edit ${p.prNumber}`} title={p.status === 'Draft' ? 'Edit' : 'Only Draft can be edited'} className="mr-1 rounded p-1 text-[#003985] hover:bg-[#E6F1FB] disabled:cursor-not-allowed disabled:opacity-30">
                        <Pencil size={14} />
                      </button>
                      <button type="button" onClick={() => setRowMenuId(rowMenuId === p.id ? null : p.id)} className="rounded p-1 hover:bg-[#EFEFEF]">
                        <MoreVertical size={14} />
                      </button>
                      {rowMenuId === p.id && (
                        <div className="absolute right-6 top-8 z-30 w-44 rounded-md border border-[#D4D4D4] bg-white py-1 shadow-lg">
                          <button type="button" onClick={() => { setRowMenuId(null); setSelectedPrId(p.id); }} className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]">
                            View Details
                          </button>
                          {p.status === 'Draft' && (
                            <button type="button" onClick={() => { setRowMenuId(null); openEdit(p); }} className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]">
                              Edit Draft
                            </button>
                          )}
                          <button type="button" onClick={() => { setRowMenuId(null); setPdfPr(p); }} className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]">
                            Preview / Print PDF
                          </button>
                          {p.status === 'Pending Approval' && (
                            <>
                              <button type="button" onClick={() => { setRowMenuId(null); setApproveTarget(p); }} className="block w-full px-3 py-1.5 text-left text-xs text-emerald-700 hover:bg-emerald-50">
                                Approve
                              </button>
                              <button type="button" onClick={() => { setRowMenuId(null); setRejectTarget(p); }} className="block w-full px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50">
                                Reject
                              </button>
                            </>
                          )}
                          {p.status === 'Approved' && (
                            <button type="button" onClick={() => { setRowMenuId(null); setRfqTarget(p); }} className="block w-full px-3 py-1.5 text-left text-xs text-[#ED691D] hover:bg-orange-50">
                              Create RFQ
                            </button>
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

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-[#555555]">
        <span>{filtered.length} records</span>
        <div className="flex items-center gap-2">
          <select value={perPage} onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }} className="h-7 rounded border border-[#D4D4D4] px-2 text-xs">
            {[10, 25, 50].map((n) => <option key={n} value={n}>{n} / page</option>)}
          </select>
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded border border-[#D4D4D4] px-2.5 py-1 disabled:opacity-40">Previous</button>
          <span>{page} / {totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded border border-[#D4D4D4] px-2.5 py-1 disabled:opacity-40">Next</button>
        </div>
      </div>

      {/* Create / Edit PR Modal (Leads.tsx style) */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
              <h4 className="text-lg font-bold text-[#003985]">{editingId ? `Edit Draft — ${prNumber}` : 'Create Purchase Requisition'}</h4>
              <button type="button" onClick={() => setFormOpen(false)}><X size={16} /></button>
            </div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
              Requisition Information
            </div>
            <div className="space-y-3 px-6 py-5 text-xs">
              {formError && <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-700">{formError}</div>}

              <div className="rounded border border-[#E5E5E5] bg-white p-3 space-y-2.5">
                <div className="font-bold text-[#003985]">Section A – Basic Information</div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <label className="block">
                    <span className="mb-1 block font-semibold text-[#555555]">PR Number *</span>
                    <input value={prNumber} onChange={(e) => setPrNumber(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] px-2" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-[#555555]">Requested By</span>
                    <input value={requestedBy} onChange={(e) => setRequestedBy(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] px-2" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-[#555555]">Department</span>
                    <select value={department} onChange={(e) => setDepartment(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] px-2">
                      {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-[#555555]">Required Date</span>
                    <input type="date" value={requiredDate} onChange={(e) => setRequiredDate(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] px-2" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-[#555555]">Priority</span>
                    <select value={priority} onChange={(e) => setPriority(e.target.value as PrPriority)} className="h-9 w-full rounded-lg border border-[#DDDBDA] px-2">
                      {(['Low', 'Medium', 'High', 'Urgent'] as PrPriority[]).map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </label>
                </div>
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#555555]">Purpose / Justification *</span>
                  <textarea value={purpose} onChange={(e) => setPurpose(e.target.value)} rows={2} className="w-full rounded-lg border border-[#DDDBDA] p-2" />
                </label>
              </div>

              <div className="rounded border border-[#E5E5E5] bg-white p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#003985]">Section B – Requested Items (Estimated)</span>
                  <button type="button" onClick={() => setItems((prev) => [...prev, emptyItem()])} className="rounded bg-[#003985] px-2.5 py-1 text-[11px] font-semibold text-white">
                    + Add Item
                  </button>
                </div>
                {items.map((it, idx) => (
                  <div key={it.id} className="grid grid-cols-12 gap-1.5 items-center">
                    <input
                      placeholder="Item Name *"
                      value={it.itemName}
                      onChange={(e) => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, itemName: e.target.value } : x)))}
                      className="col-span-4 h-8 rounded-lg border border-[#DDDBDA] px-2"
                    />
                    <input
                      placeholder="Code"
                      value={it.itemCode}
                      onChange={(e) => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, itemCode: e.target.value } : x)))}
                      className="col-span-2 h-8 rounded-lg border border-[#DDDBDA] px-2"
                    />
                    <input
                      type="number"
                      min={1}
                      placeholder="Qty"
                      value={it.qty}
                      onChange={(e) => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, qty: Number(e.target.value) } : x)))}
                      className="col-span-2 h-8 rounded-lg border border-[#DDDBDA] px-2"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="Est. Price"
                      value={it.estUnitPrice}
                      onChange={(e) => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, estUnitPrice: Number(e.target.value) } : x)))}
                      className="col-span-3 h-8 rounded-lg border border-[#DDDBDA] px-2"
                    />
                    <button
                      type="button"
                      disabled={items.length <= 1}
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 text-red-600 disabled:opacity-30"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                <div className="text-right font-bold text-[#003985]">
                  Estimated Grand Total: {formatInr(prEstimatedTotal(items))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]">Cancel</button>
                <button type="button" onClick={() => handleSavePr('Draft')} className="rounded-lg border border-[#003985] bg-white px-3 py-1.5 font-semibold text-[#003985]">Save as Draft</button>
                <button type="button" onClick={() => handleSavePr('Pending Approval')} className="rounded-lg bg-[#ED691D] px-3.5 py-1.5 font-semibold text-white">Submit for Approval</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Approve Modal */}
      {approveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
              <h4 className="text-lg font-bold text-[#003985]">Approve PR — {approveTarget.prNumber}</h4>
              <button type="button" onClick={() => setApproveTarget(null)}><X size={16} /></button>
            </div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
              Requisition Information
            </div>
            <div className="space-y-3 px-6 py-5 text-xs">
              <div><strong>Requested By:</strong> {approveTarget.requestedBy} ({approveTarget.department})</div>
              <div><strong>Estimated Total:</strong> {formatInr(prEstimatedTotal(approveTarget.items))}</div>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Approval Remarks</span>
                <input value={approveRemarks} onChange={(e) => setApproveRemarks(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2" />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setApproveTarget(null)} className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]">Cancel</button>
                <button
                  type="button"
                  onClick={() => {
                    setPrs((prev) =>
                      prev.map((p) =>
                        p.id !== approveTarget.id
                          ? p
                          : { ...p, status: 'Approved', approverName: 'Sujal Naik', approvalDate: '2026-12-16', approvalRemarks: approveRemarks.trim() || 'Approved' }
                      )
                    );
                    notify(`${approveTarget.prNumber} approved.`);
                    setApproveTarget(null);
                    setApproveRemarks('');
                  }}
                  className="rounded-lg bg-emerald-600 px-3.5 py-1.5 font-semibold text-white"
                >
                  Confirm Approval
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
              <h4 className="text-lg font-bold text-[#003985]">Reject PR — {rejectTarget.prNumber}</h4>
              <button type="button" onClick={() => setRejectTarget(null)}><X size={16} /></button>
            </div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
              Requisition Information
            </div>
            <div className="space-y-3 px-6 py-5 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Rejection Reason *</span>
                <textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={2} className="w-full rounded-lg border border-[#DDDBDA] bg-white p-2" />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRejectTarget(null)} className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]">Cancel</button>
                <button
                  type="button"
                  disabled={!rejectReason.trim()}
                  onClick={() => {
                    setPrs((prev) =>
                      prev.map((p) =>
                        p.id !== rejectTarget.id
                          ? p
                          : { ...p, status: 'Rejected', approverName: 'Sujal Naik', approvalDate: '2026-12-16', rejectionReason: rejectReason.trim() }
                      )
                    );
                    notify(`${rejectTarget.prNumber} rejected.`);
                    setRejectTarget(null);
                    setRejectReason('');
                  }}
                  className="rounded-lg bg-red-600 px-3.5 py-1.5 font-semibold text-white disabled:opacity-50"
                >
                  Confirm Rejection
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Convert to RFQ Modal */}
      {rfqTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
              <h4 className="text-lg font-bold text-[#003985]">Convert {rfqTarget.prNumber} to RFQ</h4>
              <button type="button" onClick={() => setRfqTarget(null)}><X size={16} /></button>
            </div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
              Requisition Information
            </div>
            <div className="space-y-3 px-6 py-5 text-xs">
              <p>Carry forward {rfqTarget.items.length} approved item(s) to create a new RFQ?</p>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRfqTarget(null)} className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]">Cancel</button>
                <button
                  type="button"
                  onClick={() => {
                    const rfqRef = `RFQ-2026-${String(prs.length + 10).padStart(3, '0')}`;
                    setPrs((prev) =>
                      prev.map((p) => (p.id === rfqTarget.id ? { ...p, status: 'Converted to RFQ', linkedRfq: rfqRef } : p))
                    );
                    notify(`${rfqTarget.prNumber} converted to ${rfqRef}.`);
                    setRfqTarget(null);
                  }}
                  className="rounded-lg bg-[#ED691D] px-3.5 py-1.5 font-semibold text-white"
                >
                  Create RFQ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {pdfModal}

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 shadow-lg">
          <CheckCircle2 size={14} /> {toast}
        </div>
      )}
    </div>
  );
}

export default PurchaseRequisition;