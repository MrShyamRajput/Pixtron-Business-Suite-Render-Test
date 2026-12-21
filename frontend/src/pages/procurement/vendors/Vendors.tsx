import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MoreVertical,
  Plus,
  X,
} from 'lucide-react';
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

export interface VendorRecord {
  id: string;
  name: string;
  email: string;
  contact_number: string;
  address: string;
  tax_id: string;
  payment_terms: string;
  status: 'Active' | 'Archived';
}

const ALL_COLUMNS = ['Vendor Name', 'Email', 'Phone', 'Address', 'Status'] as const;

const DEMO_VENDORS: VendorRecord[] = [
  {
    id: 'VND-001',
    name: 'Optics & Vision Pvt Ltd',
    email: 'sales@opticsvision.in',
    contact_number: '+91 44 2625 8810',
    address: 'Plot 18, Ambattur Industrial Estate, Chennai, TN 600058',
    tax_id: '33AABCO1234M1Z2',
    payment_terms: 'Net 30 Days',
    status: 'Active',
  },
  {
    id: 'VND-002',
    name: 'Industrial Components Supplier',
    email: 'orders@indcomp.in',
    contact_number: '+91 20 2712 4490',
    address: 'Sector 7, Bhosari MIDC, Pune, MH 411026',
    tax_id: '27AABCI5678K1Z5',
    payment_terms: '50% Advance, 50% on Delivery',
    status: 'Active',
  },
  {
    id: 'VND-003',
    name: 'Precision Cables & Harness',
    email: 'billing@precisioncables.in',
    contact_number: '+91 80 4123 7700',
    address: 'Peenya Phase 2, Bengaluru, KA 560058',
    tax_id: '29AABCP9012R1Z8',
    payment_terms: 'Net 45 Days',
    status: 'Active',
  },
  {
    id: 'VND-004',
    name: 'Legacy Print Supplies',
    email: 'archive@legacyprint.in',
    contact_number: '+91 22 2821 1100',
    address: 'Andheri East, Mumbai, MH 400069',
    tax_id: '27AABCL3456L1Z1',
    payment_terms: 'Net 15 Days',
    status: 'Archived',
  },
];

export function Vendors() {
  const [vendors, setVendors] = useState<VendorRecord[]>(DEMO_VENDORS);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'name_asc' | 'name_desc'>('name_asc');
  const [page, setPage] = useState(1);
  const perPage = 10;

  const { visible: visibleCols, toggle: toggleCol, show: showCol } = useColumns(ALL_COLUMNS);
  const { spinning, run: runRefresh } = useRefreshSpin();
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);

  // Add / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [address, setAddress] = useState('');
  const [taxId, setTaxId] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; email?: string }>({});

  // View & Archive Modals
  const [viewVendor, setViewVendor] = useState<VendorRecord | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<VendorRecord | null>(null);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const notify = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchVendors = async () => {
    setLoading(true);
    setApiError(null);
    try {
      const res = await fetch('/api/v1/procurement/vendors');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setVendors(data);
        else if (Array.isArray(data?.items)) setVendors(data.items);
      }
    } catch {
      // Backend not connected in frontend preview; keep demo records
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVendors();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = vendors.filter(
      (v) =>
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.email.toLowerCase().includes(q) ||
        v.contact_number.toLowerCase().includes(q)
    );
    return [...list].sort((a, b) =>
      sortBy === 'name_asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)
    );
  }, [vendors, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paged = filtered.slice((page - 1) * perPage, page * perPage);

  const openAdd = () => {
    setEditingId(null);
    setName('');
    setEmail('');
    setContactNumber('');
    setAddress('');
    setTaxId('');
    setPaymentTerms('');
    setFieldErrors({});
    setFormOpen(true);
  };

  const openEdit = (v: VendorRecord) => {
    setEditingId(v.id);
    setName(v.name);
    setEmail(v.email);
    setContactNumber(v.contact_number);
    setAddress(v.address);
    setTaxId(v.tax_id);
    setPaymentTerms(v.payment_terms);
    setFieldErrors({});
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (submitting) return;
    const errs: { name?: string; email?: string } = {};
    if (!name.trim()) errs.name = 'Vendor Name cannot be empty.';
    if (!email.trim()) errs.email = 'Email is mandatory.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = 'Enter a valid email address.';

    const dup = vendors.some(
      (v) => v.email.toLowerCase() === email.trim().toLowerCase() && v.id !== editingId
    );
    if (!errs.email && dup) {
      errs.email = 'A vendor with this email address already exists.';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    const payload = {
      name: name.trim(),
      email: email.trim(),
      contact_number: contactNumber.trim(),
      address: address.trim(),
      tax_id: taxId.trim(),
      payment_terms: paymentTerms.trim(),
    };

    try {
      const url = editingId ? `/api/v1/procurement/vendors/${editingId}` : '/api/v1/procurement/vendors';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.status === 409) {
        setFieldErrors({ email: 'A vendor with this email address already exists.' });
        setSubmitting(false);
        return;
      }
    } catch {
      // Offline/frontend preview fallback
    }

    if (editingId) {
      setVendors((prev) => prev.map((v) => (v.id !== editingId ? v : { ...v, ...payload })));
      notify('success', `Vendor "${payload.name}" updated.`);
    } else {
      const newVendor: VendorRecord = {
        id: `VND-${String(vendors.length + 1).padStart(3, '0')}`,
        ...payload,
        status: 'Active',
      };
      setVendors((prev) => [newVendor, ...prev]);
      notify('success', `Vendor "${payload.name}" created.`);
    }
    setSubmitting(false);
    setFormOpen(false);
  };

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return;
    try {
      await fetch(`/api/v1/procurement/vendors/${archiveTarget.id}`, { method: 'DELETE' });
    } catch {
      // Offline/frontend preview fallback
    }
    setVendors((prev) =>
      prev.map((v) => (v.id === archiveTarget.id ? { ...v, status: 'Archived' } : v))
    );
    notify('success', `Vendor "${archiveTarget.name}" archived.`);
    setArchiveTarget(null);
  };

  return (
    <div className="space-y-3">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#003985]">Vendors</h2>
          <p className="text-xs text-[#555555]">
            Manage and maintain supplier information for procurement operations.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#d85b14]"
        >
          <Plus size={14} /> Add Vendor
        </button>
      </div>

      {apiError && (
        <div className="flex items-center justify-between rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          <span>{apiError}</span>
          <button type="button" onClick={fetchVendors} className="font-semibold underline">Retry</button>
        </div>
      )}

      {/* CRM Toolbar */}
      <div className={TOOLBAR_SHELL}>
        <ToolbarSearch value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by Vendor Name, Email, or Phone..." />
        <div className="flex flex-wrap items-center gap-2">
          <RefreshButton spinning={spinning} onClick={() => runRefresh(() => { setSearch(''); fetchVendors(); })} />
          <ColumnsMenu columns={[...ALL_COLUMNS]} visible={visibleCols} onToggle={toggleCol} />
          <SortMenu
            options={[
              { id: 'name_asc', label: 'Vendor Name (A-Z)', badge: 'ASC' },
              { id: 'name_desc', label: 'Vendor Name (Z-A)', badge: 'DESC' },
            ]}
            value={sortBy}
            onChange={(id) => setSortBy(id as typeof sortBy)}
          />
        </div>
      </div>

      {/* Vendor Table */}
      <div className="overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#555555]">Loading vendors...</div>
        ) : paged.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <EmptyBoxIllustration size={80} />
            <p className="mt-2 text-sm font-semibold text-[#003985]">No vendors found</p>
            <p className="mt-1 text-xs text-[#555555]">Try adjusting your search or add a new vendor.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  {showCol('Vendor Name') && <th className="px-3 py-2.5">Vendor Name</th>}
                  {showCol('Email') && <th className="px-3 py-2.5">Email</th>}
                  {showCol('Phone') && <th className="px-3 py-2.5">Phone</th>}
                  {showCol('Address') && <th className="px-3 py-2.5">Address</th>}
                  {showCol('Status') && <th className="px-3 py-2.5">Status</th>}
                  <th className="w-10 px-2 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF]">
                {paged.map((v) => (
                  <tr key={v.id} className="hover:bg-[#F9FAFB]">
                    {showCol('Vendor Name') && (
                      <td className="px-3 py-2.5 font-semibold text-[#003985]">
                        <button type="button" onClick={() => setViewVendor(v)} className="hover:underline">
                          {v.name}
                        </button>
                      </td>
                    )}
                    {showCol('Email') && <td className="px-3 py-2.5 text-[#555555]">{v.email}</td>}
                    {showCol('Phone') && <td className="px-3 py-2.5 text-[#555555]">{v.contact_number || '—'}</td>}
                    {showCol('Address') && <td className="px-3 py-2.5 text-[#555555]">{v.address || '—'}</td>}
                    {showCol('Status') && (
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            v.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {v.status}
                        </span>
                      </td>
                    )}
                    <td className="relative px-2 py-2.5">
                      <button
                        type="button"
                        onClick={() => setRowMenuId(rowMenuId === v.id ? null : v.id)}
                        className="rounded p-1 hover:bg-[#EFEFEF]"
                      >
                        <MoreVertical size={14} />
                      </button>
                      {rowMenuId === v.id && (
                        <div className="absolute right-6 top-8 z-30 w-36 rounded-md border border-[#D4D4D4] bg-white py-1 shadow-lg">
                          <button type="button" onClick={() => { setRowMenuId(null); setViewVendor(v); }} className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]">
                            View
                          </button>
                          <button type="button" onClick={() => { setRowMenuId(null); openEdit(v); }} className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]">
                            Edit
                          </button>
                          {v.status === 'Active' && (
                            <button type="button" onClick={() => { setRowMenuId(null); setArchiveTarget(v); }} className="block w-full px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50">
                              Archive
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
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded border border-[#D4D4D4] px-2.5 py-1 disabled:opacity-40">Previous</button>
          <span>{page} / {totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded border border-[#D4D4D4] px-2.5 py-1 disabled:opacity-40">Next</button>
        </div>
      </div>

      {/* Add / Edit Vendor Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">{editingId ? 'Edit Vendor' : 'Add New Vendor'}</h4>
              <button type="button" onClick={() => setFormOpen(false)}><X size={16} /></button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Vendor Name *</span>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter vendor name" className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2" />
                {fieldErrors.name && <span className="mt-0.5 block text-[11px] text-red-600">{fieldErrors.name}</span>}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Email *</span>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter vendor email address" className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2" />
                  {fieldErrors.email && <span className="mt-0.5 block text-[11px] text-red-600">{fieldErrors.email}</span>}
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Contact Number</span>
                  <input value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} placeholder="Enter contact number" className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2" />
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Address</span>
                <textarea value={address} onChange={(e) => setAddress(e.target.value)} rows={2} placeholder="Enter complete vendor address" className="w-full rounded border border-[#D4D4D4] bg-white p-2" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Tax ID</span>
                  <input value={taxId} onChange={(e) => setTaxId(e.target.value)} placeholder="Enter tax identification details" className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2" />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Payment Terms</span>
                  <input value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} placeholder="Enter payment terms" className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2" />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]">Cancel</button>
                <button type="button" disabled={submitting} onClick={handleSave} className="rounded-lg bg-[#ED691D] px-3.5 py-1.5 font-semibold text-white disabled:opacity-50">
                  {submitting ? 'Saving...' : 'Save Vendor'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Vendor Details Modal */}
      {viewVendor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Vendor Details — {viewVendor.name}</h4>
              <button type="button" onClick={() => setViewVendor(null)}><X size={16} /></button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <div className="rounded border border-[#E5E5E5] bg-white p-3 space-y-1.5">
                <div><strong>Vendor Name:</strong> {viewVendor.name}</div>
                <div><strong>Email:</strong> {viewVendor.email}</div>
                <div><strong>Contact Number:</strong> {viewVendor.contact_number || '—'}</div>
                <div><strong>Address:</strong> {viewVendor.address || '—'}</div>
                <div><strong>Tax ID:</strong> {viewVendor.tax_id || '—'}</div>
                <div><strong>Payment Terms:</strong> {viewVendor.payment_terms || '—'}</div>
                <div><strong>Status:</strong> {viewVendor.status}</div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { const v = viewVendor; setViewVendor(null); openEdit(v); }} className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]">Edit</button>
                <button type="button" onClick={() => setViewVendor(null)} className="rounded-lg bg-[#ED691D] px-3.5 py-1.5 font-semibold text-white">Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Archive Vendor Confirmation Modal */}
      {archiveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Archive Vendor?</h4>
              <button type="button" onClick={() => setArchiveTarget(null)}><X size={16} /></button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <p>
                Are you sure you want to archive <strong>{archiveTarget.name}</strong>? Archived vendors will be excluded from normal active vendor selection lists.
              </p>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setArchiveTarget(null)} className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]">Cancel</button>
                <button type="button" onClick={handleConfirmArchive} className="rounded-lg bg-red-600 px-3.5 py-1.5 font-semibold text-white">Confirm Archive</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-semibold shadow-lg ${
            toast.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}

export default Vendors;
