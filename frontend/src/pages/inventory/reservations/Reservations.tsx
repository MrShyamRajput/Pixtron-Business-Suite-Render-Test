import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { BookmarkCheck, Plus, RefreshCw, X } from 'lucide-react';
import { api, apiAll, type Envelope, post, requestKey } from '../api';
import { useProductsStore } from '../products/productsStore';

type WarehouseOption = { id: string; name: string };
type Reservation = {
  id: string; product_id: string; warehouse_id: string; quantity: number;
  related_module?: string; reference_id?: string; status: string; created_at?: string;
};

function formatIst(value?: string) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : `${new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(date)} IST`;
}

export default function Reservations() {
  const store = useProductsStore();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [productId, setProductId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [relatedModule, setRelatedModule] = useState('Sales');
  const [referenceId, setReferenceId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const reservableProducts = useMemo(() => store.hardware.filter((product) => product.productType !== 'Service'), [store.hardware]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [reservationResult, warehouseResult] = await Promise.all([
        apiAll<Reservation>('/api/v1/inventory/reservations'),
        apiAll<any>('/api/v1/inventory/warehouses'),
        store.refresh(),
      ]);
      setReservations(reservationResult.items ?? []);
      const rows = (warehouseResult.items ?? []).map((row: any) => ({ id: String(row.id), name: String(row.name ?? '') })).filter((row: WarehouseOption) => row.id && row.name);
      setWarehouses(rows);
      setWarehouseId((current) => rows.some((row: WarehouseOption) => row.id === current) ? current : rows[0]?.id ?? '');
    } finally {
      setLoading(false);
    }
  }, [store.refresh]);

  useEffect(() => { void refresh().catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not load reservations.')); }, [refresh]);
  useEffect(() => {
    if (!reservableProducts.some((product) => product.id === productId)) setProductId(reservableProducts[0]?.id ?? '');
  }, [reservableProducts, productId]);

  const productNames = useMemo(() => new Map(store.hardware.map((product) => [product.id, product.productName])), [store.hardware]);
  const warehouseNames = useMemo(() => new Map(warehouses.map((warehouse) => [warehouse.id, warehouse.name])), [warehouses]);
  const selectedProduct = store.hardware.find((product) => product.id === productId);
  const selectedWarehouse = warehouses.find((warehouse) => warehouse.id === warehouseId);
  const available = selectedProduct?.warehouseStock.find((row) => row.warehouse === selectedWarehouse?.name);
  const availableQuantity = Math.max(0, (available?.quantity ?? 0) - (available?.reservedQuantity ?? 0));
  const requestedQuantity = Number(quantity);
  const exceedsAvailable = quantity !== '' && requestedQuantity > availableQuantity;

  const createReservation = async (event: FormEvent) => {
    event.preventDefault();
    setError(''); setNotice('');
    const amount = Number(quantity);
    if (!productId || !warehouseId || !Number.isFinite(amount) || amount <= 0 || amount > availableQuantity) {
      setError('Choose a product and warehouse, and enter a quantity within the available stock.');
      return;
    }
    setSaving(true);
    try {
      await api('/api/v1/inventory/reservations', post({
        product_id: productId, warehouse_id: warehouseId, quantity: amount,
        related_module: relatedModule.toLowerCase(), reference_id: referenceId.trim(),
      }, requestKey()));
      await refresh();
      setModalOpen(false); setQuantity(''); setReferenceId('');
      setNotice('Stock reserved. Available stock has been updated.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not create reservation.'); }
    finally { setSaving(false); }
  };

  const releaseReservation = async (reservation: Reservation) => {
    setError(''); setNotice(''); setSaving(true);
    try {
      await api(`/api/v1/inventory/reservations/${reservation.id}/release`, post({}));
      await refresh();
      setNotice('Reservation released. Its quantity is available again.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not release reservation.'); }
    finally { setSaving(false); }
  };

  return <section className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#005e85] text-white"><BookmarkCheck size={20}/></div><div><h1 className="text-lg font-bold text-[#003985]">Reservations</h1><p className="text-xs text-slate-500">Reserve available hardware stock for Sales, Projects, or another workflow.</p></div></div>
      <button type="button" disabled={!reservableProducts.length || !warehouses.length} onClick={() => { setError(''); setModalOpen(true); }} className="inline-flex items-center gap-2 rounded-md bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"><Plus size={15}/>Create Reservation</button>
    </header>
    {error && !modalOpen && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">{error}</div>}
    {notice && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">{notice}</div>}
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3"><span className="text-xs font-semibold text-[#003985]">{reservations.length} reservation(s)</span><button type="button" disabled={loading} onClick={() => void refresh().catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not refresh reservations.'))} className="inline-flex items-center gap-2 rounded border border-slate-300 px-3 py-1.5 text-xs disabled:opacity-50"><RefreshCw size={13} className={loading ? 'animate-spin' : ''}/>Refresh</button></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-slate-50 text-slate-600"><tr>{['Product','Warehouse','Quantity','Owner module','Reference','Created (IST)','Status','Action'].map((heading) => <th key={heading} className="px-4 py-3 font-semibold">{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">
        {!reservations.length && <tr><td colSpan={8} className="px-4 py-12 text-center text-slate-500">{loading ? 'Loading reservations…' : 'No reservations have been created.'}</td></tr>}
        {reservations.map((row) => <tr key={row.id}><td className="px-4 py-3 font-medium text-slate-800">{productNames.get(row.product_id) ?? row.product_id}</td><td className="px-4 py-3">{warehouseNames.get(row.warehouse_id) ?? row.warehouse_id}</td><td className="px-4 py-3 font-semibold">{row.quantity}</td><td className="px-4 py-3">{row.related_module || '—'}</td><td className="px-4 py-3">{row.reference_id || '—'}</td><td className="px-4 py-3">{formatIst(row.created_at)}</td><td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-[11px] ${row.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{row.status}</span></td><td className="px-4 py-3">{row.status === 'active' ? <button type="button" disabled={saving} onClick={() => void releaseReservation(row)} className="rounded border border-slate-300 px-2.5 py-1.5 font-semibold text-[#003985] disabled:opacity-50">Release</button> : '—'}</td></tr>)}
      </tbody></table></div>
    </div>

    {modalOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><form onSubmit={(event) => void createReservation(event)} className="w-full max-w-lg rounded-xl bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><h2 className="font-bold text-[#003985]">Create Reservation</h2><button type="button" aria-label="Close" onClick={() => setModalOpen(false)}><X size={18}/></button></div><div className="grid gap-3 p-5 sm:grid-cols-2">
      <label className="text-xs font-semibold text-[#003985]">Product *<select required value={productId} onChange={(event) => setProductId(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-normal">{reservableProducts.map((product) => <option key={product.id} value={product.id}>{product.productName}</option>)}</select></label>
      <label className="text-xs font-semibold text-[#003985]">Warehouse *<select required value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-normal">{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></label>
      <label className="text-xs font-semibold text-[#003985]">Available stock<input readOnly value={`${availableQuantity} ${selectedProduct?.unit ?? ''}`} className="mt-1 w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 font-normal"/></label>
      <label className="text-xs font-semibold text-[#003985]">Quantity to reserve *<input required type="number" min="0.00000001" step="any" value={quantity} onChange={(event) => setQuantity(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal"/>{exceedsAvailable && <span role="alert" className="mt-1 block text-[11px] font-medium text-red-600">Only {availableQuantity} {selectedProduct?.unit ?? 'units'} are available. Enter {availableQuantity} or less.</span>}</label>
      <label className="text-xs font-semibold text-[#003985]">For module *<select required value={relatedModule} onChange={(event) => setRelatedModule(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-normal"><option>Sales</option><option>Projects</option><option>Other</option></select></label>
      <label className="text-xs font-semibold text-[#003985]">Order / project reference<input value={referenceId} onChange={(event) => setReferenceId(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal"/></label>
      {error && <div role="alert" className="sm:col-span-2 rounded border border-red-200 bg-red-50 p-2 text-xs text-red-700">{error}</div>}
    </div><div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3"><button type="button" onClick={() => setModalOpen(false)} className="rounded-md border border-slate-300 px-3 py-2 text-xs">Cancel</button><button type="submit" disabled={saving || !availableQuantity || exceedsAvailable} className="rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save Reservation'}</button></div></form></div>}
  </section>;
}
