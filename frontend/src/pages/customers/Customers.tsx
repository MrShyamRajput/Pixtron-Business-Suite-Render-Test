import { useEffect, useState } from 'react';
import { crmFetch, type CrmResponse } from '../../api/crmClient';
import { listAllCrmRecords } from '../../api/crmRecords';

type Account = { id: string; name: string; type: string; industry?: string | null; phone?: string | null; email?: string | null };
type NamedRecord = { id: string; firstName?: string; lastName?: string; name?: string; opportunityName?: string; title?: string; stage?: string; status?: string; email?: string };
type Activity = { id: string; title: string; type: string; occurredAt: string };
type CustomerView = {
  account: Account;
  contacts: NamedRecord[];
  opportunities: NamedRecord[];
  followUps: Array<NamedRecord & { subject?: string; date?: string }>;
  recentActivity: Activity[];
  counts: { contacts: number; opportunities: number; activities: number; quotations: number; salesOrders: number; invoices: number };
};

export function Customers() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<CustomerView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    listAllCrmRecords<Account>('accounts').then((items) => {
      if (active) {
        setAccounts(items);
        setSelectedId((current) => current ?? items[0]?.id ?? null);
      }
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Could not load accounts.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selectedId) { setView(null); return; }
    let active = true;
    setView(null);
    setError('');
    crmFetch<CrmResponse<CustomerView>>(`/api/v1/accounts/${encodeURIComponent(selectedId)}/360`)
      .then((response) => { if (active) setView(response.data); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Could not load customer details.'); });
    return () => { active = false; };
  }, [selectedId]);

  return (
    <div className="space-y-5 p-4">
      <div>
        <h1 className="text-xl font-bold text-[#003985]">Customers</h1>
        <p className="text-sm text-gray-600">Account activity from CRM and connected sales records.</p>
      </div>
      {error && <div role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-red-700">{error}</div>}
      {loading ? <p>Loading customers…</p> : accounts.length === 0 ? <p>No accounts found.</p> : (
        <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
          <div className="rounded-lg border bg-white p-3">
            <label htmlFor="customer-account" className="mb-2 block text-sm font-semibold">Account</label>
            <select id="customer-account" className="w-full rounded border p-2" value={selectedId ?? ''} onChange={(event) => setSelectedId(event.target.value)}>
              {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
            </select>
            <div className="mt-3 space-y-1 text-sm text-gray-600">
              <p>{accounts.find((account) => account.id === selectedId)?.type}</p>
              <p>{accounts.find((account) => account.id === selectedId)?.industry}</p>
            </div>
          </div>
          {view ? <div className="space-y-4">
            <div className="rounded-lg border bg-white p-4">
              <h2 className="text-lg font-semibold">{view.account.name}</h2>
              <p className="text-sm text-gray-600">{view.account.email || 'No email'} · {view.account.phone || 'No phone'}</p>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {Object.entries(view.counts).map(([label, count]) => <div key={label} className="rounded bg-blue-50 p-3"><div className="text-2xl font-bold text-[#003985]">{count}</div><div className="text-sm capitalize">{label.replace(/([A-Z])/g, ' $1')}</div></div>)}
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <section className="rounded-lg border bg-white p-4"><h3 className="font-semibold">Contacts</h3>{view.contacts.length ? view.contacts.map((item) => <p key={item.id} className="mt-2 text-sm">{[item.firstName, item.lastName].filter(Boolean).join(' ') || item.name || item.email}</p>) : <p className="mt-2 text-sm text-gray-500">No contacts</p>}</section>
              <section className="rounded-lg border bg-white p-4"><h3 className="font-semibold">Opportunities</h3>{view.opportunities.length ? view.opportunities.map((item) => <p key={item.id} className="mt-2 text-sm">{item.opportunityName || item.name || item.title} · {item.stage || item.status || 'Open'}</p>) : <p className="mt-2 text-sm text-gray-500">No opportunities</p>}</section>
              <section className="rounded-lg border bg-white p-4"><h3 className="font-semibold">Follow-ups</h3>{view.followUps.length ? view.followUps.map((item) => <p key={item.id} className="mt-2 text-sm">{item.subject || item.title || 'Follow-up'} · {item.date || item.status || ''}</p>) : <p className="mt-2 text-sm text-gray-500">No account follow-ups</p>}</section>
              <section className="rounded-lg border bg-white p-4"><h3 className="font-semibold">Recent activity</h3>{view.recentActivity.length ? view.recentActivity.map((item) => <p key={item.id} className="mt-2 text-sm">{item.type}: {item.title} <span className="text-gray-500">{new Date(item.occurredAt).toLocaleDateString()}</span></p>) : <p className="mt-2 text-sm text-gray-500">No activity</p>}</section>
            </div>
          </div> : !error && <p>Loading account details…</p>}
        </div>
      )}
    </div>
  );
}
