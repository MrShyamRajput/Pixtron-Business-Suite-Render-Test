import { useMemo, useState, useEffect, useRef, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  CheckCircle2,
  ClipboardList,
  Columns3,
  Download,
  Filter,
  IndianRupee,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  Truck,
  X,
  Check,
} from 'lucide-react';
import {
  ACCEPTED_QUOTATIONS,
  CATALOG_ITEMS,
  INITIAL_SALES_ORDERS,
  INITIAL_SO_PREFIXES,
  SAMPLE_CUSTOMERS,
  WAREHOUSES,
} from './salesOrderData';
import {
  type DeliveryRecord,
  type OrderStatus,
  type SalesOrder,
  type SalesOrderLine,
  type SalesOrderSection,
  calcLineAmounts,
  calcOrderTotals,
  formatInr,
} from './salesOrderTypes';

const STATUS_BADGE: Record<OrderStatus, string> = {
  Draft: 'bg-slate-200 text-slate-700',
  'Pending Approval': 'bg-amber-100 text-amber-800',
  Confirmed: 'bg-blue-100 text-blue-800',
  'In Progress': 'bg-indigo-100 text-indigo-800',
  'Partially Delivered': 'bg-orange-100 text-orange-800',
  Delivered: 'bg-emerald-100 text-emerald-700',
  'Partially Invoiced': 'bg-cyan-100 text-cyan-800',
  Invoiced: 'bg-teal-100 text-teal-800',
  Completed: 'bg-emerald-100 text-emerald-700',
  Cancelled: 'bg-red-100 text-red-700',
};

const PAY_BADGE: Record<string, string> = {
  'Not Invoiced': 'bg-slate-100 text-slate-600',
  Unpaid: 'bg-red-100 text-red-700',
  'Partially Paid': 'bg-blue-100 text-blue-800',
  Paid: 'bg-emerald-100 text-emerald-700',
  Overdue: 'bg-rose-100 text-rose-700',
};

const ALL_COLS = [
  'Sales Order Number',
  'Order Date',
  'Customer Name',
  'Quotation Reference',
  'Customer PO Number',
  'Order Value',
  'Expected Delivery',
  'Order Status',
  'Payment Status',
] as const;

/* ── Shared toolbar animation + Columns dropdown (same as Invoices) ── */
type Opt = { id: string; label: string };

const ANIM =
  'transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100';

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

const COL_BASE = 'inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium';
const COL_IDLE = 'border-[#D4D4D4] bg-white text-slate-700 hover:bg-[#F3F3F3]';

/** Columns button (icon + "Columns" label) + the same animated searchable checkbox dropdown used in Invoices. */
function ColumnsMenu({
  columns, visible, onToggle, baseClass = COL_BASE, idleClass = COL_IDLE,
}: {
  columns: string[]; visible: string[]; onToggle: (label: string) => void; baseClass?: string; idleClass?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const hidden = visible.length < columns.length;
  const options: Opt[] = columns.map((c) => ({ id: c, label: c }));
  const toggle = (id: string) => {
    if (visible.includes(id) && visible.length === 1) return; // keep at least one column
    onToggle(id);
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
        className={`${baseClass} ${ANIM} ${open || hidden ? 'border-[#003985] bg-[#E6F1FB] text-[#003985]' : idleClass}`}
      >
        <Columns3 className="h-3.5 w-3.5" />
        Columns
      </button>
      <CheckPanel
        open={open}
        label="Columns"
        options={options}
        selected={visible}
        onToggle={toggle}
        pos="right-0 top-full mt-1.5 origin-top-right"
        footer={
          <>
            <span className="text-slate-500">{visible.length} of {columns.length} shown</span>
            {hidden && (
              <button type="button" onClick={() => columns.filter((c) => !visible.includes(c)).forEach(onToggle)} className="font-semibold text-[#0176D3] hover:underline">
                Show all
              </button>
            )}
          </>
        }
      />
    </div>
  );
}

export function SalesOrders() {
  const [section, setSection] = useState<SalesOrderSection>('Sales Order Register');
  const [orders, setOrders] = useState<SalesOrder[]>(INITIAL_SALES_ORDERS);
  const [prefixes, setPrefixes] = useState<string[]>(INITIAL_SO_PREFIXES);
  const [newPrefixInput, setNewPrefixInput] = useState('');
  const [prefixModalOpen, setPrefixModalOpen] = useState(false);

  // Register state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [visibleCols, setVisibleCols] = useState<string[]>([...ALL_COLS]);
  const [toolbarMenuOpen, setToolbarMenuOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);

  // Detail view
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<
    'Overview' | 'Customer' | 'Products' | 'Commercial' | 'Delivery' | 'Invoices' | 'Documents' | 'Activity'
  >('Overview');

  // Create/Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [prefix, setPrefix] = useState(INITIAL_SO_PREFIXES[0]);
  const [manualNum, setManualNum] = useState('');
  const [orderSource, setOrderSource] = useState<'Converted from Quotation' | 'Direct Sales Order'>('Direct Sales Order');
  const [selectedQuote, setSelectedQuote] = useState('');
  const [customerId, setCustomerId] = useState(SAMPLE_CUSTOMERS[0].id);
  const [customerPoNumber, setCustomerPoNumber] = useState('');
  const [customerPoDate] = useState('2026-12-15');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('2026-12-30');
  const [priority] = useState<SalesOrder['priority']>('Medium');
  const [lines] = useState<SalesOrderLine[]>([
    {
      id: 'NEW-1',
      name: CATALOG_ITEMS[0].name,
      code: CATALOG_ITEMS[0].code,
      category: CATALOG_ITEMS[0].category,
      description: '',
      qty: 1,
      deliveredQty: 0,
      unit: CATALOG_ITEMS[0].unit,
      unitPrice: CATALOG_ITEMS[0].unitPrice,
      discountType: '%',
      discountValue: 0,
      gstRate: 18,
    },
  ]);

  // Delivery Modal
  const [deliveryOrder, setDeliveryOrder] = useState<SalesOrder | null>(null);
  const [delWarehouse, setDelWarehouse] = useState(WAREHOUSES[0]);
  const [delTransporter, setDelTransporter] = useState('BlueDart Logistics');
  const [delVehicle, setDelVehicle] = useState('MH12AB1234');
  const [delQty, setDelQty] = useState(1);

  // Cancel Modal
  const [cancelOrder, setCancelOrder] = useState<SalesOrder | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.orderStatus !== statusFilter) return false;
      if (
        q &&
        !o.orderNumber.toLowerCase().includes(q) &&
        !o.customerName.toLowerCase().includes(q) &&
        !(o.quotationNumber ?? '').toLowerCase().includes(q) &&
        !o.customerPoNumber.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orders, statusFilter, search]);

  const allDeliveries = useMemo(() => orders.flatMap((o) => o.deliveries), [orders]);
  const totalOrderValue = useMemo(() => orders.reduce((s, o) => s + calcOrderTotals(o).grandTotal, 0), [orders]);

  const handleSelectQuotation = (qNum: string) => {
    setSelectedQuote(qNum);
    const q = ACCEPTED_QUOTATIONS.find((x) => x.quotationNumber === qNum);
    if (q) {
      setCustomerId(q.customerId);
    }
  };

  const handleSaveOrder = (targetStatus: 'Draft' | 'Pending Approval') => {
    const trimmedNum = manualNum.trim();
    if (!trimmedNum) {
      notify('Please enter the Sales Order Number manually.');
      return;
    }
    const fullNumber = `${prefix}${trimmedNum}`;
    const duplicate = orders.some((o) => o.orderNumber === fullNumber && o.id !== editingId);
    if (duplicate) {
      notify(`Duplicate Sales Order Number "${fullNumber}" is not allowed.`);
      return;
    }
    const cust = SAMPLE_CUSTOMERS.find((c) => c.id === customerId) ?? SAMPLE_CUSTOMERS[0];

    if (editingId) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id !== editingId
            ? o
            : {
              ...o,
              prefix,
              manualNumber: trimmedNum,
              orderNumber: fullNumber,
              customerId: cust.id,
              customerName: cust.name,
              customerCode: cust.code,
              customerPoNumber,
              customerPoDate,
              expectedDeliveryDate,
              priority,
              lines,
              orderStatus: targetStatus,
            }
        )
      );
      notify(`Sales Order ${fullNumber} updated.`);
    } else {
      const newOrder: SalesOrder = {
        id: `SO-${Date.now()}`,
        prefix,
        manualNumber: trimmedNum,
        orderNumber: fullNumber,
        orderDate: '2026-12-15',
        orderType: 'Standard',
        orderSource,
        salesperson: 'Ananya Deshmukh',
        expectedDeliveryDate,
        priority,
        description: 'Customer Sales Order',
        remarks: '',
        customerId: cust.id,
        customerName: cust.name,
        customerCode: cust.code,
        contactPerson: cust.contactPerson,
        email: cust.email,
        mobile: cust.mobile,
        gstin: cust.gstin,
        billingAddress: cust.billingAddress,
        shippingAddress: cust.shippingAddress,
        quotationNumber: orderSource === 'Converted from Quotation' ? selectedQuote || undefined : undefined,
        customerPoNumber: customerPoNumber || 'N/A',
        customerPoDate,
        customerPoAmount: lines.reduce((s, l) => s + calcLineAmounts(l).total, 0),
        lines,
        paymentTerms: '50% Advance, 50% on Delivery',
        advancePct: 50,
        creditPeriodDays: 30,
        deliveryTerms: 'Ex-Works Pune',
        warrantyTerms: '12 Months',
        installationCharges: 0,
        freightCharges: 0,
        orderStatus: targetStatus,
        paymentStatus: 'Not Invoiced',
        deliveries: [],
        invoices: [],
        amendments: [],
        activities: [
          {
            id: `A-${Date.now()}`,
            dateTime: '2026-12-15 16:15',
            action: 'Sales Order Created',
            detail: `Created ${fullNumber} (${targetStatus})`,
            performedBy: 'Ananya Deshmukh',
          },
        ],
      };
      setOrders((prev) => [newOrder, ...prev]);
      notify(`Sales Order ${fullNumber} saved as ${targetStatus}.`);
    }
    setFormOpen(false);
    setEditingId(null);
    setManualNum('');
  };

  const handleConfirmOrder = (o: SalesOrder) => {
    setOrders((prev) =>
      prev.map((x) =>
        x.id !== o.id
          ? x
          : {
            ...x,
            orderStatus: 'Confirmed',
            approver: 'Sujal Naik',
            approvalDate: '2026-12-15',
            activities: [
              {
                id: `A-${Date.now()}`,
                dateTime: '2026-12-15 16:20',
                action: 'Order Confirmed',
                detail: 'Approved & confirmed',
                performedBy: 'Sujal Naik',
              },
              ...x.activities,
            ],
          }
      )
    );
    notify(`Sales Order ${o.orderNumber} confirmed.`);
  };

  const handleCreateDelivery = () => {
    if (!deliveryOrder || delQty <= 0) return;
    const firstLine = deliveryOrder.lines[0];
    if (!firstLine) return;
    const pending = firstLine.qty - firstLine.deliveredQty;
    const dispatch = Math.min(delQty, pending);
    if (dispatch <= 0) {
      notify('No pending quantity left to dispatch.');
      return;
    }

    const delId = `DEL-26-27-${String(allDeliveries.length + 1).padStart(3, '0')}`;
    const newDel: DeliveryRecord = {
      id: delId,
      salesOrderId: deliveryOrder.id,
      salesOrderNumber: deliveryOrder.orderNumber,
      customerName: deliveryOrder.customerName,
      warehouse: delWarehouse,
      dispatchDate: '2026-12-15',
      expectedDeliveryDate: deliveryOrder.expectedDeliveryDate,
      transporter: delTransporter,
      vehicleNumber: delVehicle,
      trackingRef: `TRK-${Math.floor(100000 + Math.random() * 900000)}`,
      status: 'Dispatched',
      stockMovementRef: `MOV-${String(allDeliveries.length + 10).padStart(3, '0')}`,
      items: [{ lineId: firstLine.id, name: firstLine.name, dispatchedQty: dispatch }],
    };

    const nextDelivered = firstLine.deliveredQty + dispatch;
    const allDelivered = nextDelivered >= firstLine.qty;

    setOrders((prev) =>
      prev.map((o) =>
        o.id !== deliveryOrder.id
          ? o
          : {
            ...o,
            orderStatus: allDelivered ? 'Delivered' : 'Partially Delivered',
            lines: o.lines.map((l, idx) => (idx === 0 ? { ...l, deliveredQty: nextDelivered } : l)),
            deliveries: [newDel, ...o.deliveries],
            activities: [
              {
                id: `A-${Date.now()}`,
                dateTime: '2026-12-15 16:25',
                action: 'Delivery Created',
                detail: `Dispatched ${dispatch} unit(s) via ${delId}`,
                performedBy: 'Siddharth Rao',
              },
              ...o.activities,
            ],
          }
      )
    );
    setDeliveryOrder(null);
    notify(`Delivery ${delId} created (${dispatch} unit(s) dispatched).`);
  };

  const handleCancelOrder = () => {
    if (!cancelOrder || !cancelReason.trim()) return;
    setOrders((prev) =>
      prev.map((o) =>
        o.id !== cancelOrder.id
          ? o
          : {
            ...o,
            orderStatus: 'Cancelled',
            cancellationReason: cancelReason.trim(),
            activities: [
              {
                id: `A-${Date.now()}`,
                dateTime: '2026-12-15 16:30',
                action: 'Order Cancelled',
                detail: cancelReason.trim(),
                performedBy: 'Sujal Naik',
              },
              ...o.activities,
            ],
          }
      )
    );
    setCancelOrder(null);
    setCancelReason('');
    notify('Sales Order cancelled and history preserved.');
  };

  // Dedicated Sales Order Details Page
  const selectedOrder = orders.find((o) => o.id === selectedOrderId) ?? null;
  if (selectedOrder) {
    const totals = calcOrderTotals(selectedOrder);
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#D4D4D4] bg-white p-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedOrderId(null)}
              className="inline-flex h-9 items-center gap-1 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs font-semibold text-[#003985] transition-colors hover:bg-[#F4F6F9]"
            >
              <ArrowLeft size={14} /> Back
            </button>
            <div>
              <h3 className="text-sm font-bold text-[#003985]">
                {selectedOrder.orderNumber} — {selectedOrder.customerName}
              </h3>
              <p className="text-xs text-[#555555]">
                PO: {selectedOrder.customerPoNumber} · Quotation: {selectedOrder.quotationNumber ?? 'Direct'} · Value:{' '}
                {formatInr(totals.grandTotal)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {(selectedOrder.orderStatus === 'Draft' || selectedOrder.orderStatus === 'Pending Approval') && (
              <button
                type="button"
                onClick={() => handleConfirmOrder(selectedOrder)}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Confirm Order
              </button>
            )}
            {(selectedOrder.orderStatus === 'Confirmed' ||
              selectedOrder.orderStatus === 'In Progress' ||
              selectedOrder.orderStatus === 'Partially Delivered') && (
                <button
                  type="button"
                  onClick={() => {
                    setDelQty(1);
                    setDeliveryOrder(selectedOrder);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#ED691D] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Truck size={13} /> Create Delivery
                </button>
              )}
            {selectedOrder.orderStatus !== 'Cancelled' && (
              <button
                type="button"
                onClick={() => setCancelOrder(selectedOrder)}
                className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700"
              >
                Cancel Order
              </button>
            )}
          </div>
        </div>

        {/* 8 Tabs */}
        <div className="flex flex-wrap gap-1.5 rounded-[8px] border border-[#D4D4D4] bg-white p-2">
          {(['Overview', 'Customer', 'Products', 'Commercial', 'Delivery', 'Invoices', 'Documents', 'Activity'] as const).map(
            (t) => (
              <button
                key={t}
                type="button"
                onClick={() => setDetailTab(t)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${detailTab === t ? 'bg-[#003985] text-white' : 'text-[#003985] hover:bg-[#F4F6F9]'
                  }`}
              >
                {t}
              </button>
            )
          )}
        </div>

        {detailTab === 'Overview' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-1.5">
              <h4 className="font-bold text-[#003985]">Order Summary</h4>
              <div><strong>Sales Order Number:</strong> {selectedOrder.orderNumber}</div>
              <div><strong>Order Date:</strong> {selectedOrder.orderDate}</div>
              <div><strong>Expected Delivery:</strong> {selectedOrder.expectedDeliveryDate}</div>
              <div><strong>Order Status:</strong> {selectedOrder.orderStatus}</div>
              <div><strong>Payment Status:</strong> {selectedOrder.paymentStatus}</div>
              <div><strong>Salesperson:</strong> {selectedOrder.salesperson}</div>
            </div>
            <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-1.5">
              <h4 className="font-bold text-[#003985]">Pricing Summary</h4>
              <div><strong>Subtotal:</strong> {formatInr(totals.subtotal)}</div>
              <div><strong>Discounts:</strong> {formatInr(totals.itemDiscounts)}</div>
              <div><strong>CGST + SGST:</strong> {formatInr(totals.gstTotal)}</div>
              <div className="text-sm font-bold text-[#003985]">Grand Total: {formatInr(totals.grandTotal)}</div>
            </div>
          </div>
        )}

        {detailTab === 'Customer' && (
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 text-xs space-y-1.5">
            <div><strong>Customer:</strong> {selectedOrder.customerName} ({selectedOrder.customerCode})</div>
            <div><strong>Contact:</strong> {selectedOrder.contactPerson} · {selectedOrder.mobile} · {selectedOrder.email}</div>
            <div><strong>GSTIN:</strong> {selectedOrder.gstin}</div>
            <div><strong>Billing Address:</strong> {selectedOrder.billingAddress}</div>
            <div><strong>Shipping Address:</strong> {selectedOrder.shippingAddress}</div>
          </div>
        )}

        {detailTab === 'Products' && (
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2.5">Product / Service</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Ordered</th>
                  <th className="px-3 py-2.5">Delivered</th>
                  <th className="px-3 py-2.5">Pending</th>
                  <th className="px-3 py-2.5">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4]">
                {selectedOrder.lines.map((l) => (
                  <tr key={l.id}>
                    <td className="px-3 py-2.5 font-semibold text-[#003985]">{l.name} ({l.code})</td>
                    <td className="px-3 py-2.5">{l.category}</td>
                    <td className="px-3 py-2.5">{l.qty} {l.unit}</td>
                    <td className="px-3 py-2.5 text-emerald-700 font-semibold">{l.deliveredQty}</td>
                    <td className="px-3 py-2.5 text-amber-700 font-semibold">{l.qty - l.deliveredQty}</td>
                    <td className="px-3 py-2.5 font-semibold">{formatInr(calcLineAmounts(l).total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {detailTab === 'Commercial' && (
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 text-xs space-y-1.5">
            <div><strong>Payment Terms:</strong> {selectedOrder.paymentTerms}</div>
            <div><strong>Advance %:</strong> {selectedOrder.advancePct}%</div>
            <div><strong>Credit Period:</strong> {selectedOrder.creditPeriodDays} days</div>
            <div><strong>Delivery Terms:</strong> {selectedOrder.deliveryTerms}</div>
            <div><strong>Warranty:</strong> {selectedOrder.warrantyTerms}</div>
          </div>
        )}

        {detailTab === 'Delivery' && (
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 text-xs space-y-2">
            {selectedOrder.deliveries.length === 0 ? (
              <div className="text-[#555555]">No deliveries recorded yet.</div>
            ) : (
              selectedOrder.deliveries.map((d) => (
                <div key={d.id} className="rounded border border-[#E5E5E5] p-3 flex justify-between">
                  <div>
                    <div className="font-bold text-[#003985]">{d.id} — {d.warehouse}</div>
                    <div className="text-[#555555]">Transporter: {d.transporter} · Vehicle: {d.vehicleNumber} · Stock Movement: {d.stockMovementRef}</div>
                  </div>
                  <span className="font-semibold text-emerald-700">{d.status}</span>
                </div>
              ))
            )}
          </div>
        )}

        {detailTab === 'Invoices' && (
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 text-xs space-y-2">
            {selectedOrder.invoices.length === 0 ? (
              <div className="text-[#555555]">No linked Finance invoices yet.</div>
            ) : (
              selectedOrder.invoices.map((inv) => (
                <div key={inv.id} className="rounded border border-[#E5E5E5] p-3 flex justify-between">
                  <div>
                    <div className="font-bold text-[#003985]">{inv.invoiceNumber} ({inv.financeRef})</div>
                    <div className="text-[#555555]">Date: {inv.invoiceDate} · Paid: {formatInr(inv.paidAmount)} / {formatInr(inv.totalAmount)}</div>
                  </div>
                  <span className="font-semibold">{inv.status}</span>
                </div>
              ))
            )}
          </div>
        )}

        {detailTab === 'Documents' && (
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 text-xs space-y-1.5">
            <div><strong>Customer PO:</strong> {selectedOrder.customerPoDocName ?? 'Not uploaded'}</div>
            <div><strong>Quotation Ref:</strong> {selectedOrder.quotationNumber ?? '—'}</div>
          </div>
        )}

        {detailTab === 'Activity' && (
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 text-xs space-y-1.5">
            {selectedOrder.activities.map((a) => (
              <div key={a.id} className="flex justify-between border-b border-[#EFEFEF] py-1.5">
                <span><strong>{a.action}:</strong> {a.detail}</span>
                <span className="text-[#555555]">{a.dateTime} by {a.performedBy}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const renderKpiGrid = (
    items: { label: string; value: string | number; bg: string; fg: string; Icon: typeof ClipboardList; filter: string }[],
  ) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map(({ label, value, bg, fg, Icon, filter }) => {
        const active = filter !== 'All' && statusFilter === filter;
        return (
          <button
            key={label}
            type="button"
            aria-pressed={active}
            onClick={() => {
              setStatusFilter(active ? 'All' : filter);
              setSection('Sales Order Register');
            }}
            style={{ background: bg, color: fg, borderColor: active ? fg : 'transparent' }}
            className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-[14px] border-2 p-5 text-left shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-3 -right-2 opacity-15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-30 motion-reduce:transition-none"
            >
              <Icon className="h-20 w-20" />
            </span>
            <div className="text-2xl font-bold leading-tight tabular-nums xl:text-3xl">{value}</div>
            <div className="mt-2 text-xs font-semibold">{label}</div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Clean CRM Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#003985]">Sales Orders</h2>
          <p className="text-xs text-[#555555]">
            Manage customer sales orders, manual numbering, deliveries, and Finance invoice tracking.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPrefixModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F4F6F9]"
          >
            <Settings size={13} /> Numbering Prefixes
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setManualNum('');
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#d85b14]"
          >
            <Plus size={14} /> Create Sales Order
          </button>
        </div>
      </div>

      {/* KPI Summary Cards (same design + animation as Invoices) */}
      {renderKpiGrid([
        { label: 'Total Sales Orders', value: orders.length, bg: '#E6F1FB', fg: '#0C447C', Icon: ClipboardList, filter: 'All' },
        { label: 'Confirmed Orders', value: orders.filter((o) => o.orderStatus === 'Confirmed').length, bg: '#E1F5EE', fg: '#085041', Icon: CheckCircle2, filter: 'Confirmed' },
        { label: 'Pending Delivery', value: orders.filter((o) => o.orderStatus === 'Partially Delivered' || o.orderStatus === 'Confirmed').length, bg: '#FDEBDD', fg: '#9A3F10', Icon: Truck, filter: 'Partially Delivered' },
        { label: 'Total Order Value', value: formatInr(totalOrderValue), bg: '#E0F2FE', fg: '#075985', Icon: IndianRupee, filter: 'All' },
      ])}

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-[8px] border border-[#D4D4D4] bg-white p-2">
        {(
          ['Dashboard', 'Sales Order Register', 'Delivery & Dispatch Tracking', 'Invoice & Payment Tracking'] as SalesOrderSection[]
        ).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSection(s)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${section === s ? 'bg-[#ED691D] text-white' : 'text-[#003985] hover:bg-[#F4F6F9]'
              }`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* 1. DASHBOARD */}
      {section === 'Dashboard' && (
        <div className="space-y-4">
          {renderKpiGrid([
            { label: 'Total Sales Orders', value: orders.length, bg: '#E6F1FB', fg: '#0C447C', Icon: ClipboardList, filter: 'All' },
            { label: 'Draft Orders', value: orders.filter((o) => o.orderStatus === 'Draft').length, bg: '#F3F4F6', fg: '#374151', Icon: Pencil, filter: 'Draft' },
            { label: 'Confirmed Orders', value: orders.filter((o) => o.orderStatus === 'Confirmed').length, bg: '#E1F5EE', fg: '#085041', Icon: CheckCircle2, filter: 'Confirmed' },
            { label: 'Total Order Value', value: formatInr(totalOrderValue), bg: '#E0F2FE', fg: '#075985', Icon: IndianRupee, filter: 'All' },
          ])}
        </div>
      )}

      {/* 2. SALES ORDER REGISTER */}
      {section === 'Sales Order Register' && (
        <div className="space-y-3">
          <p className="px-1 text-xs text-[#5C5C5C]">
            {filteredOrders.length} items &bull; Sorted by SO Number ({sortAsc ? 'A–Z' : 'Z–A'}) &bull;{' '}
            {statusFilter === 'All' && !search ? 'No filters applied' : 'Filters applied'}
          </p>
          <div className="relative flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DDDBDA] bg-white p-3 shadow-xs">
            <div className="relative w-full sm:w-64">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SO#, customer, quote, PO#..."
                className="h-9 w-full rounded-md border border-[#C9C9C9] bg-white pl-9 pr-2 text-xs text-[#003985] outline-none placeholder:text-slate-400 focus:border-[#0176D3]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-md border border-[#C9C9C9] bg-white px-2 text-xs text-[#003985] outline-none focus:border-[#0176D3]"
              >
                {['All', 'Draft', 'Pending Approval', 'Confirmed', 'In Progress', 'Partially Delivered', 'Delivered', 'Cancelled'].map(
                  (s) => (
                    <option key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</option>
                  )
                )}
              </select>
              <button
                type="button"
                onClick={() => { setSearch(''); setStatusFilter('All'); }}
                className={`inline-flex h-9 items-center gap-1 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs font-semibold text-[#003985] hover:bg-[#F4F6F9] ${ANIM}`}
              >
                <RefreshCw size={13} /> Refresh
              </button>
              <ColumnsMenu
                columns={[...ALL_COLS]}
                visible={visibleCols}
                onToggle={(c) =>
                  setVisibleCols((prev) =>
                    prev.includes(c) ? prev.filter((x) => x !== c) : ALL_COLS.filter((x) => x === c || prev.includes(x))
                  )
                }
                baseClass="inline-flex h-9 items-center gap-1 rounded-md border px-2.5 text-xs font-semibold"
                idleClass="border-[#D4D4D4] bg-white text-[#003985] hover:bg-[#F4F6F9]"
              />
              <button
                type="button"
                onClick={() => setSortAsc((v) => !v)}
                className={`inline-flex h-9 items-center gap-1 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs font-semibold text-[#003985] hover:bg-[#F4F6F9] ${ANIM}`}
              >
                <ArrowUpDown size={13} /> Sort
              </button>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setToolbarMenuOpen((v) => !v)}
                  className={`inline-flex h-9 items-center rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs font-semibold text-[#003985] hover:bg-[#F4F6F9] ${ANIM}`}
                >
                  <MoreVertical size={13} />
                </button>
                {toolbarMenuOpen && (
                  <div className="absolute right-0 top-9 z-30 w-40 rounded-md border border-[#D4D4D4] bg-white py-1 shadow-lg text-xs">
                    <button
                      type="button"
                      disabled={selectedIds.length === 0}
                      onClick={() => {
                        setOrders((prev) => prev.filter((o) => !selectedIds.includes(o.id) || o.orderStatus !== 'Draft'));
                        setSelectedIds([]);
                        setToolbarMenuOpen(false);
                        notify('Deleted selected draft orders.');
                      }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-red-600 hover:bg-red-50 disabled:opacity-40"
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setToolbarMenuOpen(false);
                        notify('Exported Sales Order Register (Simulated).');
                      }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#003985] hover:bg-[#F4F6F9]"
                    >
                      <Download size={13} /> Export
                    </button>
                    <div className="flex items-center gap-2 px-3 py-1.5 text-[#003985]">
                      <Filter size={13} /> Filter above
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className="w-14 px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={filteredOrders.length > 0 && filteredOrders.every((o) => selectedIds.includes(o.id))}
                        onChange={(e) =>
                          setSelectedIds(e.target.checked ? filteredOrders.map((o) => o.id) : [])
                        }
                        aria-label="Select all"
                      />
                    </th>
                    {visibleCols.includes('Sales Order Number') && <th className="px-3 py-2.5">SO Number</th>}
                    {visibleCols.includes('Order Date') && <th className="px-3 py-2.5">Order Date</th>}
                    {visibleCols.includes('Customer Name') && <th className="px-3 py-2.5">Customer</th>}
                    {visibleCols.includes('Quotation Reference') && <th className="px-3 py-2.5">Quotation</th>}
                    {visibleCols.includes('Customer PO Number') && <th className="px-3 py-2.5">Customer PO</th>}
                    {visibleCols.includes('Order Value') && <th className="px-3 py-2.5">Order Value</th>}
                    {visibleCols.includes('Expected Delivery') && <th className="px-3 py-2.5">Expected Delivery</th>}
                    {visibleCols.includes('Order Status') && <th className="px-3 py-2.5">Order Status</th>}
                    {visibleCols.includes('Payment Status') && <th className="px-3 py-2.5">Payment Status</th>}
                    <th className="w-8 px-2 py-2.5"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4D4D4]">
                  {[...filteredOrders]
                    .sort((a, b) => (sortAsc ? a.orderNumber.localeCompare(b.orderNumber) : b.orderNumber.localeCompare(a.orderNumber)))
                    .slice((page - 1) * perPage, page * perPage)
                    .map((o) => (
                      <tr key={o.id} className="transition-colors hover:bg-[#F4F6F9]">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(o.id)}
                              onChange={() =>
                                setSelectedIds((prev) =>
                                  prev.includes(o.id) ? prev.filter((x) => x !== o.id) : [...prev, o.id]
                                )
                              }
                              aria-label={`Select ${o.orderNumber}`}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(o.id);
                                setPrefix(o.prefix);
                                setManualNum(o.manualNumber);
                                setCustomerId(o.customerId);
                                setCustomerPoNumber(o.customerPoNumber);
                                setFormOpen(true);
                              }}
                              title="Edit"
                              className="text-slate-400 hover:text-[#003985]"
                            >
                              <Pencil size={12} />
                            </button>
                          </div>
                        </td>
                        {visibleCols.includes('Sales Order Number') && (
                          <td className="px-3 py-2.5 font-semibold text-[#003985]">
                            <button type="button" onClick={() => setSelectedOrderId(o.id)} className="hover:underline">
                              {o.orderNumber}
                            </button>
                          </td>
                        )}
                        {visibleCols.includes('Order Date') && <td className="px-3 py-2.5 text-[#555555]">{o.orderDate}</td>}
                        {visibleCols.includes('Customer Name') && <td className="px-3 py-2.5 font-medium">{o.customerName}</td>}
                        {visibleCols.includes('Quotation Reference') && <td className="px-3 py-2.5 text-[#555555]">{o.quotationNumber ?? 'Direct'}</td>}
                        {visibleCols.includes('Customer PO Number') && <td className="px-3 py-2.5 text-[#555555]">{o.customerPoNumber}</td>}
                        {visibleCols.includes('Order Value') && <td className="px-3 py-2.5 font-semibold">{formatInr(calcOrderTotals(o).grandTotal)}</td>}
                        {visibleCols.includes('Expected Delivery') && <td className="px-3 py-2.5 text-[#555555]">{o.expectedDeliveryDate}</td>}
                        {visibleCols.includes('Order Status') && (
                          <td className="px-3 py-2.5">
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[o.orderStatus]}`}>
                              {o.orderStatus}
                            </span>
                          </td>
                        )}
                        {visibleCols.includes('Payment Status') && (
                          <td className="px-3 py-2.5">
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${PAY_BADGE[o.paymentStatus]}`}>
                              {o.paymentStatus}
                            </span>
                          </td>
                        )}
                        <td className="relative px-2 py-2.5">
                          <button type="button" onClick={() => setRowMenuId(rowMenuId === o.id ? null : o.id)} className="rounded p-1 hover:bg-[#EFEFEF]">
                            <MoreVertical size={14} />
                          </button>
                          {rowMenuId === o.id && (
                            <div className="absolute right-6 top-7 z-30 w-44 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 shadow-xl">
                              <button type="button" onClick={() => { setRowMenuId(null); setSelectedOrderId(o.id); }} className="block w-full px-3 py-1.5 text-left text-xs text-[#003985] hover:bg-[#F4F6F9]">
                                View Details
                              </button>
                              {(o.orderStatus === 'Draft' || o.orderStatus === 'Pending Approval') && (
                                <button type="button" onClick={() => { setRowMenuId(null); handleConfirmOrder(o); }} className="block w-full px-3 py-1.5 text-left text-xs text-[#003985] hover:bg-[#F4F6F9]">
                                  Confirm Order
                                </button>
                              )}
                              {(o.orderStatus === 'Confirmed' || o.orderStatus === 'In Progress' || o.orderStatus === 'Partially Delivered') && (
                                <button type="button" onClick={() => { setRowMenuId(null); setDeliveryOrder(o); }} className="block w-full px-3 py-1.5 text-left text-xs text-[#003985] hover:bg-[#F4F6F9]">
                                  Create Delivery
                                </button>
                              )}
                              {o.orderStatus !== 'Cancelled' && (
                                <button type="button" onClick={() => { setRowMenuId(null); setCancelOrder(o); }} className="block w-full px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50">
                                  Cancel Order
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {filteredOrders.length === 0 && (
                <div className="flex flex-col items-center py-12">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F4F6F9] text-[#005e85]">
                    <ClipboardList size={28} />
                  </div>
                  <p className="mt-2 text-sm font-bold text-[#003985]">No sales orders found.</p>
                  {(search || statusFilter !== 'All') && (
                    <button
                      type="button"
                      onClick={() => { setSearch(''); setStatusFilter('All'); }}
                      className="mt-3 rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#d85b14]"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[#5C5C5C]">
            <span>
              Showing {filteredOrders.length === 0 ? 0 : (page - 1) * perPage + 1}–{Math.min(page * perPage, filteredOrders.length)} of {filteredOrders.length} records
            </span>
            <div className="flex items-center gap-2">
              <select
                value={perPage}
                onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }}
                className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2 text-xs text-[#003985]"
              >
                {[10, 25, 50].map((n) => <option key={n} value={n}>{n} / page</option>)}
              </select>
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985] transition-colors hover:bg-[#F4F6F9] disabled:opacity-40"
              >
                Previous
              </button>
              <span className="font-semibold text-[#003985]">{page} / {Math.max(1, Math.ceil(filteredOrders.length / perPage))}</span>
              <button
                type="button"
                disabled={page >= Math.max(1, Math.ceil(filteredOrders.length / perPage))}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985] transition-colors hover:bg-[#F4F6F9] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. DELIVERY & DISPATCH TRACKING */}
      {section === 'Delivery & Dispatch Tracking' && (
        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4">
          <h3 className="mb-3 text-sm font-bold text-[#003985]">Delivery & Dispatch Tracking</h3>
          <div className="overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className="px-3 py-2.5">Delivery Ref</th>
                    <th className="px-3 py-2.5">Sales Order</th>
                    <th className="px-3 py-2.5">Customer</th>
                    <th className="px-3 py-2.5">Warehouse</th>
                    <th className="px-3 py-2.5">Stock Movement</th>
                    <th className="px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4D4D4]">
                  {allDeliveries.map((d) => (
                    <tr key={d.id} className="transition-colors hover:bg-[#F4F6F9]">
                      <td className="px-3 py-2.5 font-semibold text-[#003985]">{d.id}</td>
                      <td className="px-3 py-2.5">{d.salesOrderNumber}</td>
                      <td className="px-3 py-2.5">{d.customerName}</td>
                      <td className="px-3 py-2.5 text-[#555555]">{d.warehouse}</td>
                      <td className="px-3 py-2.5 text-[#555555]">{d.stockMovementRef}</td>
                      <td className="px-3 py-2.5 font-semibold text-emerald-700">{d.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredOrders.length === 0 && (
                <div className="flex flex-col items-center py-12">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F4F6F9] text-[#005e85]">
                    <ClipboardList size={28} />
                  </div>
                  <p className="mt-2 text-sm font-bold text-[#003985]">No sales orders found.</p>
                  {(search || statusFilter !== 'All') && (
                    <button
                      type="button"
                      onClick={() => { setSearch(''); setStatusFilter('All'); }}
                      className="mt-3 rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#d85b14]"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[#5C5C5C]">
            <span>
              Showing {filteredOrders.length === 0 ? 0 : (page - 1) * perPage + 1}–{Math.min(page * perPage, filteredOrders.length)} of {filteredOrders.length} records
            </span>
            <div className="flex items-center gap-2">
              <select
                value={perPage}
                onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }}
                className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2 text-xs text-[#003985]"
              >
                {[10, 25, 50].map((n) => <option key={n} value={n}>{n} / page</option>)}
              </select>
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985] transition-colors hover:bg-[#F4F6F9] disabled:opacity-40"
              >
                Previous
              </button>
              <span className="font-semibold text-[#003985]">{page} / {Math.max(1, Math.ceil(filteredOrders.length / perPage))}</span>
              <button
                type="button"
                disabled={page >= Math.max(1, Math.ceil(filteredOrders.length / perPage))}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985] transition-colors hover:bg-[#F4F6F9] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. INVOICE & PAYMENT TRACKING */}
      {section === 'Invoice & Payment Tracking' && (
        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4">
          <h3 className="mb-3 text-sm font-bold text-[#003985]">Invoice & Payment Tracking (Finance Reference)</h3>
          <div className="overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className="px-3 py-2.5">SO Number</th>
                    <th className="px-3 py-2.5">Customer</th>
                    <th className="px-3 py-2.5">Order Value</th>
                    <th className="px-3 py-2.5">Invoiced</th>
                    <th className="px-3 py-2.5">Payment Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4D4D4]">
                  {orders.map((o) => {
                    const total = calcOrderTotals(o).grandTotal;
                    const invoiced = o.invoices.reduce((s, i) => s + i.totalAmount, 0);
                    return (
                      <tr key={o.id} className="transition-colors hover:bg-[#F4F6F9]">
                        <td className="px-3 py-2.5 font-semibold text-[#003985]">{o.orderNumber}</td>
                        <td className="px-3 py-2.5">{o.customerName}</td>
                        <td className="px-3 py-2.5">{formatInr(total)}</td>
                        <td className="px-3 py-2.5">{formatInr(invoiced)}</td>
                        <td className="px-3 py-2.5">
                          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${PAY_BADGE[o.paymentStatus]}`}>
                            {o.paymentStatus}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filteredOrders.length === 0 && (
                <div className="flex flex-col items-center py-12">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F4F6F9] text-[#005e85]">
                    <ClipboardList size={28} />
                  </div>
                  <p className="mt-2 text-sm font-bold text-[#003985]">No sales orders found.</p>
                  {(search || statusFilter !== 'All') && (
                    <button
                      type="button"
                      onClick={() => { setSearch(''); setStatusFilter('All'); }}
                      className="mt-3 rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#d85b14]"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[#5C5C5C]">
            <span>
              Showing {filteredOrders.length === 0 ? 0 : (page - 1) * perPage + 1}–{Math.min(page * perPage, filteredOrders.length)} of {filteredOrders.length} records
            </span>
            <div className="flex items-center gap-2">
              <select
                value={perPage}
                onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }}
                className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2 text-xs text-[#003985]"
              >
                {[10, 25, 50].map((n) => <option key={n} value={n}>{n} / page</option>)}
              </select>
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985] transition-colors hover:bg-[#F4F6F9] disabled:opacity-40"
              >
                Previous
              </button>
              <span className="font-semibold text-[#003985]">{page} / {Math.max(1, Math.ceil(filteredOrders.length / perPage))}</span>
              <button
                type="button"
                disabled={page >= Math.max(1, Math.ceil(filteredOrders.length / perPage))}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985] transition-colors hover:bg-[#F4F6F9] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE SALES ORDER MODAL (Manual Numbering) */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-[#FFFFFF] shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-[#FFFFFF] px-6 py-4">
              <h2 className="text-lg font-bold text-[#003985]">
                {editingId ? 'Edit Sales Order' : 'Create Sales Order'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close modal"
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveOrder('Pending Approval');
              }}
            >
              {/* Order Information */}
              <div>
                <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">Order Information</div>
                <div className="space-y-4 px-6 py-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">Sales Order Number * (Manual)</label>
                      <div className="flex gap-2">
                        <select
                          value={prefix}
                          onChange={(e) => setPrefix(e.target.value)}
                          aria-label="Prefix"
                          className="h-9 shrink-0 rounded-lg border border-[#DDDBDA] bg-white px-2 text-xs text-[#003985] outline-none focus:border-[#003985]"
                        >
                          {prefixes.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={manualNum}
                          onChange={(e) => setManualNum(e.target.value)}
                          placeholder="e.g. 019"
                          className="h-9 min-w-0 flex-1 rounded-lg border border-[#DDDBDA] px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">Order Source</label>
                      <select
                        value={orderSource}
                        onChange={(e) => setOrderSource(e.target.value as typeof orderSource)}
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      >
                        <option value="Direct Sales Order">Direct Sales Order</option>
                        <option value="Converted from Quotation">Converted from Quotation</option>
                      </select>
                    </div>

                    {orderSource === 'Converted from Quotation' && (
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-[#003985]">Accepted Quotation</label>
                        <select
                          value={selectedQuote}
                          onChange={(e) => handleSelectQuotation(e.target.value)}
                          className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                        >
                          <option value="">Select accepted quotation...</option>
                          {ACCEPTED_QUOTATIONS.map((q) => (
                            <option key={q.quotationNumber} value={q.quotationNumber}>
                              {q.quotationNumber} ({formatInr(q.amount)})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Customer & Delivery */}
              <div>
                <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">Customer & Delivery</div>
                <div className="space-y-4 px-6 py-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">Customer *</label>
                      <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]">
                        {SAMPLE_CUSTOMERS.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">Customer PO Number</label>
                      <input
                        type="text"
                        value={customerPoNumber}
                        onChange={(e) => setCustomerPoNumber(e.target.value)}
                        placeholder="e.g. ABC/PO/109"
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#003985]">Expected Delivery</label>
                      <input
                        type="date"
                        value={expectedDeliveryDate}
                        onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                        className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985]"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveOrder('Draft')}
                  className="rounded-lg border border-[#003985] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#003985] hover:bg-[#E6F1FB]"
                >
                  Save as Draft
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#ED691D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#d85b14]"
                >
                  Submit for Approval
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Prefix Settings Modal */}
      {prefixModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Sales Order Prefixes</h4>
              <button type="button" onClick={() => setPrefixModalOpen(false)}><X size={16} /></button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <div className="flex gap-2">
                <input value={newPrefixInput} onChange={(e) => setNewPrefixInput(e.target.value)} placeholder="e.g. PIX-26-" className="h-8 flex-1 rounded border border-[#D4D4D4] bg-white px-2" />
                <button
                  type="button"
                  onClick={() => {
                    if (newPrefixInput.trim() && !prefixes.includes(newPrefixInput.trim())) {
                      setPrefixes((prev) => [...prev, newPrefixInput.trim()]);
                      setNewPrefixInput('');
                    }
                  }}
                  className="rounded bg-[#ED691D] px-3 py-1 font-semibold text-white"
                >
                  Add
                </button>
              </div>
              <div className="space-y-1">
                {prefixes.map((p) => (
                  <div key={p} className="rounded bg-white px-2.5 py-1.5 border border-[#E5E5E5]">{p}</div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Delivery Modal */}
      {deliveryOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Create Delivery — {deliveryOrder.orderNumber}</h4>
              <button type="button" onClick={() => setDeliveryOrder(null)}><X size={16} /></button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Dispatch Warehouse</span>
                <select value={delWarehouse} onChange={(e) => setDelWarehouse(e.target.value)} className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2">
                  {WAREHOUSES.map((w) => <option key={w} value={w}>{w}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Dispatch Quantity</span>
                <input type="number" min={1} value={delQty} onChange={(e) => setDelQty(Number(e.target.value))} className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Transporter</span>
                  <input value={delTransporter} onChange={(e) => setDelTransporter(e.target.value)} className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2" />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Vehicle No.</span>
                  <input value={delVehicle} onChange={(e) => setDelVehicle(e.target.value)} className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2" />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setDeliveryOrder(null)} className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]">Cancel</button>
                <button type="button" onClick={handleCreateDelivery} className="rounded-lg bg-[#ED691D] px-3.5 py-1.5 font-semibold text-white">Dispatch Delivery</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Order Modal */}
      {cancelOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-red-700 px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Cancel Order — {cancelOrder.orderNumber}</h4>
              <button type="button" onClick={() => setCancelOrder(null)}><X size={16} /></button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <p>Order and history will be preserved. Stock transactions are not auto-reversed.</p>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Cancellation Reason *</span>
                <input value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2" />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setCancelOrder(null)} className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]">Close</button>
                <button type="button" disabled={!cancelReason.trim()} onClick={handleCancelOrder} className="rounded-lg bg-red-600 px-3.5 py-1.5 font-semibold text-white disabled:opacity-50">Confirm Cancel</button>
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

export default SalesOrders;