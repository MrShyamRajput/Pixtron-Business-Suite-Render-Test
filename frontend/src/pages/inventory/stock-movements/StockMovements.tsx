import { useCallback, useEffect, useMemo, useState, type ElementType, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  Plus,
  Repeat2,
  X,
} from 'lucide-react';
import {
  ANIM, ColumnsMenu, RefreshButton, SortMenu, TOOLBAR_SHELL, ToolbarSearch,
  useColumns, useRefreshSpin,
} from './StockMovementToolbar';
import { useProductsStore } from '../products/productsStore';
import { api, apiAll, type Envelope, post, requestKey } from '../api';

type MovementType =
  | 'Goods Received'
  | 'Stock Reserved'
  | 'Stock Released'
  | 'Stock Dispatched'
  | 'Stock Returned'
  | 'Stock Adjustment'
  | 'Warehouse Transfer'
  | 'Project Issue';
type RecordableMovementType = 'Goods Received' | 'Stock Dispatched' | 'Stock Returned' | 'Project Issue';

interface StockMovementRecord {
  id: string;
  date: string;
  type: MovementType;
  productName: string;
  sku: string;
  reference: string;
  warehouse: string;
  quantity: number;
  previousStock: number;
  updatedStock: number;
  remarks: string;
}

const MOVEMENT_TYPES: MovementType[] = [
  'Goods Received',
  'Stock Reserved',
  'Stock Released',
  'Stock Dispatched',
  'Stock Returned',
  'Stock Adjustment',
  'Warehouse Transfer',
  'Project Issue',
];

const IN_TYPES: MovementType[] = ['Goods Received', 'Stock Released', 'Stock Returned'];
const OUT_TYPES: MovementType[] = ['Stock Dispatched', 'Project Issue', 'Stock Reserved'];
const RECORDABLE_TYPES: RecordableMovementType[] = ['Goods Received', 'Stock Dispatched', 'Stock Returned', 'Project Issue'];

const TYPE_BADGE: Record<MovementType, string> = {
  'Goods Received': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Stock Released': 'bg-sky-50 text-sky-700 border-sky-200',
  'Stock Returned': 'bg-teal-50 text-teal-700 border-teal-200',
  'Stock Adjustment': 'bg-violet-50 text-violet-700 border-violet-200',
  'Stock Reserved': 'bg-amber-50 text-amber-700 border-amber-200',
  'Stock Dispatched': 'bg-blue-50 text-blue-700 border-blue-200',
  'Project Issue': 'bg-orange-50 text-orange-700 border-orange-200',
  'Warehouse Transfer': 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

const COLUMNS = [
  'Date',
  'Movement ID',
  'Product',
  'Movement Type',
  'Reference',
  'Warehouse',
  'Quantity',
  'Previous Stock',
  'Updated Stock',
  'Remarks',
] as const;

const KPI_TONES = {
  blue: { background: '#E6F1FB', color: '#0C447C' },
  green: { background: '#E1F5EE', color: '#085041' },
  orange: { background: '#FDEBDD', color: '#9A3F10' },
  amber: { background: '#FEF3C7', color: '#92400E' },
  red: { background: '#FDECEC', color: '#991B1B' },
};

function formatIstDate(value: string): string {
  if (!value) return '—';
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dateOnly ? `${value}T12:00:00+05:30` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
    ...(dateOnly ? {} : { hour: '2-digit', minute: '2-digit', hour12: true }),
  }).format(date) + (dateOnly ? '' : ' IST');
}

function KpiCard({
  label,
  value,
  tone,
  Icon,
}: {
  label: string;
  value: number;
  tone: keyof typeof KPI_TONES;
  Icon: ElementType<{ className?: string }>;
}) {
  return (
    <div
      style={KPI_TONES[tone]}
      className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-[14px] border-2 border-transparent p-5 shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-3 -right-2 opacity-15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-30 motion-reduce:transition-none"
      >
        <Icon className="h-20 w-20" />
      </span>
      <div className="text-3xl font-bold leading-tight tabular-nums">{value}</div>
      <div className="mt-2 text-xs font-semibold">{label}</div>
    </div>
  );
}

export default function StockMovements() {
  const store = useProductsStore();
  const [movements, setMovements] = useState<StockMovementRecord[]>([]);
  const [warehouseOptions, setWarehouseOptions] = useState<{ id: string; name: string }[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | MovementType>('All');
  const [warehouseFilter, setWarehouseFilter] = useState('All');
  const [sortKey, setSortKey] = useState<'date' | 'id' | 'productName' | 'quantity'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [detailMovement, setDetailMovement] = useState<StockMovementRecord | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Record Movement form
  const [formType, setFormType] = useState<RecordableMovementType>('Goods Received');
  const [formProduct, setFormProduct] = useState('');
  const [formWarehouse, setFormWarehouse] = useState('');
  const [formReference, setFormReference] = useState('');
  const [formQuantity, setFormQuantity] = useState('');
  const [formRemarks, setFormRemarks] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const { visible, toggle: toggleCol } = useColumns(COLUMNS);
  const { spinning, run: runRefresh } = useRefreshSpin();

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  };

  const refreshMovements = useCallback(async () => {
    const [movementResponse, warehouseResponse] = await Promise.all([
      api<Envelope<any>>('/api/v1/stock-movements?pageSize=1000'),
      apiAll<any>('/api/v1/inventory/warehouses'),
    ]);
    const lines = movementResponse.timeline_items ?? [];
    const toMovementType = (row: any): MovementType => {
      const kind = String(row.movement_type ?? '').toLowerCase().replace(/[ -]+/g, '_');
      const module = String(row.source_module ?? '').toLowerCase();
      if (kind === 'stock_in') return 'Goods Received';
      if (kind === 'stock_out') return module === 'projects' ? 'Project Issue' : 'Stock Dispatched';
      if (kind === 'stock_reserved') return 'Stock Reserved';
      if (kind === 'stock_released') return 'Stock Released';
      if (kind === 'return' || kind === 'customer_return') return 'Stock Returned';
      if (kind === 'adjustment' || kind === 'stock_adjustment') return 'Stock Adjustment';
      if (kind.startsWith('transfer')) return 'Warehouse Transfer';
      const event = String(row.event_type ?? '').toLowerCase().replace(/[ -]+/g, '_');
      if (event === 'sales_dispatch' || event === 'stock_dispatched') return 'Stock Dispatched';
      if (event === 'project_issue') return 'Project Issue';
      if (event === 'goods_received' || event === 'stock_in') return 'Goods Received';
      if (event === 'customer_return' || event === 'stock_returned') return 'Stock Returned';
      if (event === 'stock_reserved') return 'Stock Reserved';
      if (event === 'stock_released') return 'Stock Released';
      if (event.includes('transfer')) return 'Warehouse Transfer';
      if (event.includes('adjustment')) return 'Stock Adjustment';
      return 'Goods Received';
    };
    setMovements(lines.map((row: any) => ({
      id: String(row.movement_id ?? row.movementId ?? ''), date: row.created_at ?? row.createdAt ?? '',
      type: toMovementType(row),
      productName: row.product_name ?? row.productName ?? 'Unknown product', sku: row.product_sku ?? row.productSku ?? '',
      reference: row.document_number ?? row.reference_number ?? row.referenceNumber ?? '',
      warehouse: row.warehouse_name ?? row.warehouseName ?? '', quantity: Number(row.quantity ?? 0),
      previousStock: Number(row.previous_stock ?? row.previousStock ?? 0),
      updatedStock: Number(row.updated_stock ?? row.updatedStock ?? 0), remarks: row.remark ?? '',
    })));
    setWarehouseOptions((warehouseResponse.items ?? []).map((row: any) => ({ id: String(row.id), name: String(row.name ?? row.warehouse_name ?? '') })).filter((row: any) => row.id && row.name));
    setLoadError(null);
  }, []);

  useEffect(() => { void refreshMovements().catch((error) => setLoadError(error instanceof Error ? error.message : 'Could not load stock movements.')); }, [refreshMovements]);
  useEffect(() => {
    if (!warehouseOptions.some((warehouse) => warehouse.id === formWarehouse)) setFormWarehouse(warehouseOptions[0]?.id ?? '');
  }, [warehouseOptions, formWarehouse]);

  const productOptions = useMemo(() => {
    const fromStore = store.hardware.filter((p) => p.productType !== 'Service').map((p) => ({ id: p.id, name: p.productName, sku: p.sku }));
    return fromStore;
  }, [store.hardware]);
  const selectedProduct = store.hardware.find((product) => product.id === formProduct);
  const selectedWarehouseName = warehouseOptions.find((warehouse) => warehouse.id === formWarehouse)?.name;
  const selectedWarehouseStock = selectedProduct?.warehouseStock.find((row) => row.warehouse === selectedWarehouseName);
  const availableQuantity = Math.max(0, (selectedWarehouseStock?.quantity ?? 0) - (selectedWarehouseStock?.reservedQuantity ?? 0));
  const isStockOutMovement = formType === 'Stock Dispatched' || formType === 'Project Issue';
  const enteredQuantity = Number(formQuantity);
  const exceedsAvailableStock = isStockOutMovement && formQuantity !== '' && enteredQuantity > availableQuantity;

  const kpi = useMemo(() => {
    const total = movements.length;
    const stockIn = movements
      .filter((m) => IN_TYPES.includes(m.type))
      .reduce((sum, m) => sum + m.quantity, 0);
    const stockOut = movements
      .filter((m) => OUT_TYPES.includes(m.type))
      .reduce((sum, m) => sum + m.quantity, 0);
    const transfers = movements.filter((m) => m.type === 'Warehouse Transfer').length;
    return { total, stockIn, stockOut, transfers };
  }, [movements]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movements
      .filter((m) => {
        if (typeFilter !== 'All' && m.type !== typeFilter) return false;
        if (warehouseFilter !== 'All' && m.warehouse !== warehouseFilter) return false;
        if (!q) return true;
        return (
          m.id.toLowerCase().includes(q) ||
          m.productName.toLowerCase().includes(q) ||
          m.sku.toLowerCase().includes(q) ||
          m.reference.toLowerCase().includes(q) ||
          m.warehouse.toLowerCase().includes(q) ||
          m.type.toLowerCase().includes(q) ||
          m.remarks.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === 'quantity') cmp = a.quantity - b.quantity;
        else cmp = a[sortKey].localeCompare(b[sortKey]);
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [movements, search, typeFilter, warehouseFilter, sortKey, sortDir]);

  const handleRecordMovement = async (e: FormEvent) => {
    e.preventDefault();
    const qty = Number(formQuantity);
    const chosen = productOptions.find((p) => p.id === formProduct);
    if (!chosen) {
      setFormError('Please select a product.');
      return;
    }
    if (!formReference.trim()) {
      setFormError('Reference number is required.');
      return;
    }
    if (Number.isNaN(qty) || qty <= 0) {
      setFormError('Quantity must be greater than zero.');
      return;
    }
    if (isStockOutMovement && qty > availableQuantity) {
      setFormError(`Only ${availableQuantity} ${selectedProduct?.unit ?? 'units'} are available in this warehouse. Enter ${availableQuantity} or less.`);
      return;
    }

    const movementType = formType === 'Goods Received' ? 'stock_in' : formType === 'Stock Returned' ? 'return' : 'stock_out';
    const sourceModule = formType === 'Project Issue' ? 'projects' : formType === 'Stock Dispatched' ? 'sales' : 'inventory';
    try {
      const result = await api<Envelope<any>>('/api/v1/stock-movements', post({
        movement_type: movementType,
        source_module: sourceModule,
        source_record_id: formReference.trim(),
        document_number: formReference.trim(),
        remark: formRemarks.trim() || `${formType} recorded from Inventory`,
        items: [{ product_id: chosen.id, warehouse_id: formWarehouse, quantity: qty }],
      }, requestKey()));
      await Promise.all([refreshMovements(), store.refresh()]);
      setCreateOpen(false); setFormReference(''); setFormQuantity(''); setFormRemarks(''); setFormError(null);
      notify(`Movement ${result.item?.id ?? ''} recorded.`);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not record stock movement.';
      setFormError(/would make on-hand stock negative|consume stock reserved/i.test(message)
        ? `Quantity exceeds available stock. Only ${availableQuantity} ${selectedProduct?.unit ?? 'units'} are available in this warehouse.`
        : message);
    }
  };

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg bg-[#003985] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-[#ED691D]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#005e85] text-white">
            <ArrowLeftRight className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Stock Movements</h1>
            <p className="text-xs text-slate-500">
              Track every stock inflow, outflow, reservation, and warehouse transfer
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormProduct(productOptions[0]?.id ?? '');
            setFormError(null);
            setCreateOpen(true);
          }}
          className={`inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#d85c15] ${ANIM}`}
        >
          <Plus className="h-3.5 w-3.5" /> Record Movement
        </button>
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total Movements" value={kpi.total} tone="blue" Icon={ArrowLeftRight} />
        <KpiCard label="Stock In (Qty)" value={kpi.stockIn} tone="green" Icon={ArrowDownLeft} />
        <KpiCard label="Stock Out (Qty)" value={kpi.stockOut} tone="amber" Icon={ArrowUpRight} />
        <KpiCard label="Warehouse Transfers" value={kpi.transfers} tone="orange" Icon={Repeat2} />
      </div>

      {/* Shared CRM Toolbar */}
      <div className={TOOLBAR_SHELL}>
        <ToolbarSearch
          value={search}
          onChange={setSearch}
          placeholder="Search movement ID, product, SKU, reference, warehouse..."
        />
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'All' | MovementType)}
            className="rounded-md border border-[#D4D4D4] bg-white px-2.5 py-2 text-xs font-medium text-slate-700 focus:border-[#003985] focus:outline-none"
          >
            <option value="All">All Types</option>
            {MOVEMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={warehouseFilter}
            onChange={(e) => setWarehouseFilter(e.target.value)}
            className="rounded-md border border-[#D4D4D4] bg-white px-2.5 py-2 text-xs font-medium text-slate-700 focus:border-[#003985] focus:outline-none"
          >
            <option value="All">All Warehouses</option>
            {warehouseOptions.map((w) => (
              <option key={w.id} value={w.name}>
                {w.name}
              </option>
            ))}
          </select>

          <RefreshButton spinning={spinning} onClick={() => runRefresh(async () => { await refreshMovements(); notify('Stock movements refreshed.'); })} />
          <ColumnsMenu columns={[...COLUMNS]} visible={visible} onToggle={toggleCol} />
          <SortMenu
            options={[
              { id: 'date', label: 'Date' },
              { id: 'id', label: 'Movement ID' },
              { id: 'productName', label: 'Product' },
              { id: 'quantity', label: 'Quantity' },
            ]}
            value={sortKey}
            onChange={(id) => {
              if (sortKey === id) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
              else {
                setSortKey(id as typeof sortKey);
                setSortDir('asc');
              }
            }}
          />
        </div>
      </div>

      {/* Stock Movements Table */}
      <div className="overflow-hidden rounded-lg border border-[#D4D4D4] bg-white shadow-sm">
        {loadError && <div role="alert" className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">Could not load movements from the backend: {loadError}</div>}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
              <tr className="divide-x divide-[#D4D4D4]">
                {visible.includes('Date') && <th className="px-3 py-2.5">Date</th>}
                {visible.includes('Movement ID') && <th className="px-3 py-2.5">Movement ID</th>}
                {visible.includes('Product') && <th className="px-3 py-2.5">Product</th>}
                {visible.includes('Movement Type') && <th className="px-3 py-2.5">Movement Type</th>}
                {visible.includes('Reference') && <th className="px-3 py-2.5">Reference</th>}
                {visible.includes('Warehouse') && <th className="px-3 py-2.5">Warehouse</th>}
                {visible.includes('Quantity') && <th className="px-3 py-2.5 text-right">Quantity</th>}
                {visible.includes('Previous Stock') && (
                  <th className="px-3 py-2.5 text-right">Previous Stock</th>
                )}
                {visible.includes('Updated Stock') && (
                  <th className="px-3 py-2.5 text-right">Updated Stock</th>
                )}
                {visible.includes('Remarks') && <th className="px-3 py-2.5">Remarks</th>}
                <th className="w-20 px-3 py-2.5 text-center">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E5]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-xs text-slate-500">
                    No stock movements match the selected filters.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => (
                  <tr key={m.id} className="transition hover:bg-[#F4F6F9]/70">
                    {visible.includes('Date') && (
                      <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">{formatIstDate(m.date)}</td>
                    )}
                    {visible.includes('Movement ID') && (
                      <td className="px-3 py-2.5 font-medium text-[#003985] whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setDetailMovement(m)}
                          className="hover:underline"
                        >
                          {m.id}
                        </button>
                      </td>
                    )}
                    {visible.includes('Product') && (
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-900">{m.productName}</div>
                        <div className="text-[11px] text-slate-500">{m.sku}</div>
                      </td>
                    )}
                    {visible.includes('Movement Type') && (
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${TYPE_BADGE[m.type]}`}
                        >
                          {m.type}
                        </span>
                      </td>
                    )}
                    {visible.includes('Reference') && (
                      <td className="px-3 py-2.5 font-medium text-slate-700 whitespace-nowrap">
                        {m.reference}
                      </td>
                    )}
                    {visible.includes('Warehouse') && (
                      <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{m.warehouse}</td>
                    )}
                    {visible.includes('Quantity') && (
                      <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                        {OUT_TYPES.includes(m.type) ? `-${m.quantity}` : `+${m.quantity}`}
                      </td>
                    )}
                    {visible.includes('Previous Stock') && (
                      <td className="px-3 py-2.5 text-right text-slate-600">{m.previousStock}</td>
                    )}
                    {visible.includes('Updated Stock') && (
                      <td className="px-3 py-2.5 text-right font-semibold text-[#003985]">
                        {m.updatedStock}
                      </td>
                    )}
                    {visible.includes('Remarks') && (
                      <td className="px-3 py-2.5 text-slate-600 max-w-xs truncate">{m.remarks}</td>
                    )}
                    <td className="px-3 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => setDetailMovement(m)}
                        aria-label={`View details for movement ${m.id}`}
                        className={`inline-flex items-center gap-1.5 rounded-lg border border-[#C9D9EE] bg-[#E6F1FB] px-3 py-1.5 text-[11px] font-semibold text-[#003985] shadow-xs hover:border-[#003985] hover:bg-[#003985] hover:text-white ${ANIM}`}
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-[#E5E5E5] bg-[#FAFAFA] px-4 py-2 text-[11px] text-slate-500">
          Showing {filtered.length} of {movements.length} movements
        </div>
      </div>

      {/* Record Movement Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#D4D4D4] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Record Stock Movement</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleRecordMovement} className="space-y-3 p-5 text-xs">
              {formError && (
                <div className="rounded border border-red-200 bg-red-50 p-2 text-[11px] text-red-700">
                  {formError}
                </div>
              )}

              <div>
                <label className="mb-1 block font-medium text-slate-700">Product *</label>
                <select
                  required
                  value={formProduct}
                  onChange={(e) => setFormProduct(e.target.value)}
                  className="w-full rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs focus:border-[#003985] focus:outline-none"
                >
                  {productOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Movement Type *</label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as RecordableMovementType)}
                    className="w-full rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs focus:border-[#003985] focus:outline-none"
                  >
                    {RECORDABLE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Warehouse *</label>
                  <select
                    required
                    value={formWarehouse}
                    onChange={(e) => setFormWarehouse(e.target.value)}
                    className="w-full rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs focus:border-[#003985] focus:outline-none"
                  >
                    {warehouseOptions.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Reference *</label>
                  <input
                    required
                    type="text"
                    value={formReference}
                    onChange={(e) => setFormReference(e.target.value)}
                    placeholder="e.g. GRN-2026-045"
                    className="w-full rounded-md border border-[#D4D4D4] px-3 py-2 text-xs focus:border-[#003985] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Quantity *</label>
                  {isStockOutMovement && <div className="mb-1 text-[11px] text-slate-500">Available stock: <strong>{availableQuantity} {selectedProduct?.unit ?? ''}</strong></div>}
                  <input
                    required
                    type="number"
                    min="0.00000001"
                    step="any"
                    value={formQuantity}
                    onChange={(e) => setFormQuantity(e.target.value)}
                    placeholder="Enter qty"
                    className="w-full rounded-md border border-[#D4D4D4] px-3 py-2 text-xs focus:border-[#003985] focus:outline-none"
                  />
                  {exceedsAvailableStock && <p role="alert" className="mt-1 text-[11px] font-medium text-red-600">Only {availableQuantity} {selectedProduct?.unit ?? 'units'} are available in this warehouse. Enter {availableQuantity} or less.</p>}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-700">Remarks</label>
                <textarea
                  rows={2}
                  value={formRemarks}
                  onChange={(e) => setFormRemarks(e.target.value)}
                  className="w-full rounded-md border border-[#D4D4D4] px-3 py-2 text-xs focus:border-[#003985] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-[#E5E5E5] pt-3">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-md border border-[#D4D4D4] bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-[#F3F3F3]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!productOptions.length || !warehouseOptions.length || exceedsAvailableStock || (isStockOutMovement && availableQuantity <= 0)}
                  className={`rounded-md bg-[#ED691D] px-4 py-2 text-xs font-medium text-white hover:bg-[#d85c15] ${ANIM}`}
                >
                  Save Movement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Movement Details Modal */}
      {detailMovement && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setDetailMovement(null)}
        >
          <style>{`@keyframes movementDetailsIn{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}`}</style>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Movement details ${detailMovement.id}`}
            onClick={(e) => e.stopPropagation()}
            style={{ animation: 'movementDetailsIn 220ms cubic-bezier(.2,.8,.2,1)' }}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#D4D4D4] bg-white shadow-2xl"
          >
            <div className="h-1.5 bg-gradient-to-r from-[#ED691D] via-[#FBBB0D] to-[#003985]" />
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] px-5 py-4 sm:px-6">
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F1FB] text-[#003985]">
                  <ArrowLeftRight className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">Stock movement</p>
                  <h2 className="mt-0.5 truncate text-base font-bold text-[#003985]">{detailMovement.id}</h2>
                  <p className="mt-0.5 truncate text-xs text-slate-600">{detailMovement.productName} <span className="text-slate-400">· {detailMovement.sku}</span></p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close movement details"
                onClick={() => setDetailMovement(null)}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#003985]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Movement type</div>
                  <span className={`mt-2 inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${TYPE_BADGE[detailMovement.type]}`}>
                    {detailMovement.type}
                  </span>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Date</div>
                  <div className="mt-2 text-sm font-semibold text-slate-800">{formatIstDate(detailMovement.date)}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Reference</div>
                  <div className="mt-2 truncate text-sm font-semibold text-slate-800">{detailMovement.reference}</div>
                </div>
              </div>

              <section className="rounded-xl border border-[#C9D9EE] bg-[#F4F8FD] p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[#003985]">Stock impact</h3>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${OUT_TYPES.includes(detailMovement.type) ? 'bg-orange-100 text-orange-800' : 'bg-emerald-100 text-emerald-800'}`}>
                    {OUT_TYPES.includes(detailMovement.type) ? '−' : '+'}{detailMovement.quantity} units
                  </span>
                </div>
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                  <div className="rounded-lg bg-white p-3 text-center shadow-xs">
                    <div className="text-[10px] font-medium text-slate-500">Previous stock</div>
                    <div className="mt-1 text-xl font-bold tabular-nums text-slate-700">{detailMovement.previousStock}</div>
                  </div>
                  <span className="text-lg font-semibold text-[#ED691D]">→</span>
                  <div className="rounded-lg bg-white p-3 text-center shadow-xs">
                    <div className="text-[10px] font-medium text-slate-500">Updated stock</div>
                    <div className="mt-1 text-xl font-bold tabular-nums text-[#003985]">{detailMovement.updatedStock}</div>
                  </div>
                </div>
              </section>

              <div className="rounded-xl border border-slate-200 p-4">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Warehouse</div>
                <div className="mt-1 text-sm font-semibold text-slate-800">{detailMovement.warehouse}</div>
                <div className="mt-3 border-t border-slate-100 pt-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Remarks</div>
                  <p className="mt-1 text-sm leading-5 text-slate-700">{detailMovement.remarks || 'No remarks added.'}</p>
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-[#E5E7EB] bg-slate-50/70 px-5 py-3 sm:px-6">
              <button
                type="button"
                onClick={() => setDetailMovement(null)}
                className={`rounded-lg border border-[#D4D4D4] bg-white px-4 py-2 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3] ${ANIM}`}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
