import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { getCurrentUser } from '../../api/auth';
import { ApiError, apiRawRequest, apiRequest, clearAuthTokens } from '../../api/http';
import { ArrowLeft, Building2, CreditCard, FileText, Lock, Search, ShieldCheck } from 'lucide-react';
import type { EffectivePermission } from '../../api/moduleAccess';

type Entity = Record<string, unknown>;
type Company = {
  id: string; name: string; email: string; phone: string; address: string;
  country: string; gst_number: string | null; status: string; can_resend_invitation?: boolean;
  subscription: { plan_id: string; start_date: string; expiry_date: string };
};
type Plan = { id: string; name: string; price: string | null; billing_cycle: string | null; module_ids: string[] };
type Module = { id: string; code: string; name: string };
type Renewal = { id: string; tenant_id: string; status: string; requested_at: string; requested_by: string };
type Role = { id: string; name: string; code: string; protected: boolean };
type Permission = { id: string; module: string; feature: string; action: string };
type Grant = { permission_id: string; scope: string };
type Session = { session_id: string; user_id?: string; created_at: string; last_activity_at: string; current: boolean };
type User = { id: string; name: string; email: string; roles: string[]; tenant_id: string | null };
export type Section = 'Companies' | 'Modules & Plans' | 'Renewals' | 'Company Profile' | 'Roles & Permissions' | 'Subscription' | 'Security' | 'Password' | 'My Sessions' | 'Company Sessions' | 'Audit Logs';

const field = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';
const button = 'rounded-lg bg-[#06607F] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const quietButton = 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-[#06436D]';
const dangerButton = 'rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700';
const card = 'rounded-xl border border-slate-200 bg-white p-5 shadow-sm';
const emptyCompany = { name: '', email: '', phone: '', address: '', country: '', gst_number: '', admin_name: '', admin_email: '', admin_phone: '', plan_id: '', start_date: '', expiry_date: '' };
const emptyPlan = { name: '', price: '', billing_cycle: '', module_ids: [] as string[] };

function asMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Request failed';
}
function dateText(value: string | undefined): string {
  return value ? new Date(value).toLocaleString() : '—';
}
function PageError({ message }: { message: string }) {
  return message ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{message}</p> : null;
}
function Metric({ label, value }: { label: string; value: unknown }) {
  return <div className="rounded-lg bg-slate-50 p-3"><span className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</span><div className="mt-1 text-sm font-semibold text-slate-900">{value === null || value === undefined || value === '' ? '—' : String(value)}</div></div>;
}

export function LiveSettings({ onClose, onLogout, renewalOnly }: { onClose?: () => void; onLogout?: () => void; renewalOnly?: boolean }) {
  if (renewalOnly) return <RenewalOnlySettings onLogout={onLogout} />;
  return <StandardLiveSettings onClose={onClose} onLogout={onLogout} />;
}

export function LiveSettingsPanel({ section, view }: { section: Section; view?: string }) {
  return <StandardLiveSettings embeddedSection={section} embeddedView={view} />;
}

function RenewalOnlySettings({ onLogout }: { onLogout?: () => void }) {
  const [summary, setSummary] = useState<Entity | null>(null);
  const [requests, setRequests] = useState<Renewal[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    Promise.all([apiRequest<Entity>('/subscriptions/me', { retryUnauthorized: false }), apiRequest<Renewal[]>('/subscriptions/me/renewal-requests', { retryUnauthorized: false })])
      .then(([current, allRequests]) => { setSummary(current); setRequests(allRequests); })
      .catch((cause) => setError(asMessage(cause)));
  }, []);
  useEffect(load, [load]);
  const plan = summary?.plan as Plan | undefined;
  return <div className="min-h-screen bg-[#F2F5FB] p-6 text-[#0B2A4A]">
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-bold">Subscription renewal</h1><button className={quietButton} onClick={onLogout}>Logout</button></div>
      <p className="text-sm text-slate-600">This restricted session permits only subscription summary, renewal request and tracking, and logout. Fresh login and MFA are required after approval.</p>
      <PageError message={error} />
      {notice && <p role="status" className="rounded bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
      <div className={card}><h2 className="font-semibold">Current subscription</h2>{summary && <p className="mt-2 text-sm">{plan?.name} · {String(summary.status)} · Expires {String(summary.expiry_date)}</p>}</div>
      <div className={card + ' space-y-3'}><h2 className="font-semibold">Renewal requests</h2>
        <button className={button} disabled={busy || requests.some((item) => item.status === 'pending')} onClick={() => {
          if (!window.confirm('Submit a renewal request for your existing plan?')) return;
          setBusy(true); setError('');
          apiRequest('/subscriptions/me/renewal-requests', { method: 'POST', retryUnauthorized: false })
            .then(() => { setNotice('Renewal requested. A Super Admin must review it.'); load(); })
            .catch((cause) => setError(asMessage(cause))).finally(() => setBusy(false));
        }}>Request renewal</button>
        {requests.map((item) => <p key={item.id} className="border-t py-2 text-sm">{item.status} · {dateText(item.requested_at)}</p>)}
      </div>
    </div>
  </div>;
}

function StandardLiveSettings({ onClose, onLogout, embeddedSection, embeddedView }: { onClose?: () => void; onLogout?: () => void; embeddedSection?: Section; embeddedView?: string }) {
  const [user, setUser] = useState<User | null>(null);
  const [section, setSection] = useState<Section | null>(null);
  const [hubSearch, setHubSearch] = useState('');
  const [canReadAudit, setCanReadAudit] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    getCurrentUser().then((value) => {
      const roles = Array.isArray(value.roles) ? value.roles.filter((role): role is string => typeof role === 'string') : [];
      setUser({ id: String(value.id), name: String(value.name ?? ''), email: String(value.email ?? ''), roles, tenant_id: value.tenant_id ? String(value.tenant_id) : null });
      if (!roles.includes('super_admin') && !roles.includes('company_admin')) {
        void apiRequest<EffectivePermission[]>('/settings/me/permissions').then((grants) =>
          setCanReadAudit(grants.some((grant) => grant.module === 'audit' && grant.feature === 'event' && grant.action === 'read' && grant.scope !== null)),
        ).catch(() => setCanReadAudit(false));
      }
    }).catch((cause) => setError(asMessage(cause)));
  }, []);
  const isPlatform = user?.roles.includes('super_admin') && !user.tenant_id;
  const isCompanyAdmin = user?.roles.includes('company_admin') && !!user.tenant_id;
  const options: Section[] = isPlatform
    ? ['Companies', 'Modules & Plans', 'Renewals', 'Audit Logs', 'Security', 'Password', 'My Sessions']
    : isCompanyAdmin
      ? ['Company Profile', 'Roles & Permissions', 'Subscription', 'Security', 'Password', 'My Sessions', 'Company Sessions', 'Audit Logs']
      : ['Security', 'Password', 'My Sessions', ...(canReadAudit ? ['Audit Logs' as const] : [])];
  const selected = embeddedSection ? options.includes(embeddedSection) ? embeddedSection : null : section && options.includes(section) ? section : null;
  const hubGroups = [
    { title: isPlatform ? 'Company Management' : 'Company Profile', icon: Building2, items: isPlatform ? ['Companies' as const] : ['Company Profile' as const] },
    { title: 'Dynamic RBAC', icon: ShieldCheck, items: ['Roles & Permissions' as const] },
    { title: 'Subscription', icon: CreditCard, items: isPlatform ? ['Modules & Plans' as const, 'Renewals' as const] : ['Subscription' as const] },
    { title: 'Security', icon: Lock, items: ['Security' as const, 'Password' as const, 'My Sessions' as const, 'Company Sessions' as const] },
    { title: 'Audit Logs', icon: FileText, items: ['Audit Logs' as const] },
  ].map((group) => ({ ...group, items: group.items.filter((item) => options.includes(item)) }))
    .filter((group) => group.items.length && `${group.title} ${group.items.join(' ')}`.toLowerCase().includes(hubSearch.trim().toLowerCase()));
  async function act(operation: () => Promise<unknown>, success: string) {
    setBusy(true); setError(''); setNotice('');
    try { await operation(); setNotice(success); setRevision((current) => current + 1); }
    catch (cause) { setError(asMessage(cause)); }
    finally { setBusy(false); }
  }
  const confirmAction = (message: string, operation: () => Promise<unknown>, success: string) => {
    if (window.confirm(message)) void act(operation, success);
  };
  const panel = <>
    <PageError message={error} />
    {notice && <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
    {!user && !error && <p>Loading your permissions…</p>}
    {user && selected === 'Companies' && isPlatform && <Companies key={revision} busy={busy} act={act} confirmAction={confirmAction} />}
    {user && selected === 'Modules & Plans' && isPlatform && <Plans key={revision} busy={busy} act={act} />}
    {user && selected === 'Renewals' && isPlatform && <Renewals key={revision} busy={busy} confirmAction={confirmAction} />}
    {user && selected === 'Company Profile' && isCompanyAdmin && <CompanyProfile key={revision} tenantId={user.tenant_id!} busy={busy} act={act} />}
    {user && selected === 'Roles & Permissions' && isCompanyAdmin && <Roles key={revision} busy={busy} act={act} confirmAction={confirmAction} />}
    {user && selected === 'Subscription' && isCompanyAdmin && <CompanySubscription key={revision} busy={busy} act={act} view={embeddedView} />}
    {user && selected === 'Security' && <SecurityPolicy key={revision} editable={Boolean(isCompanyAdmin)} busy={busy} act={act} />}
    {user && selected === 'Password' && <PasswordChange />}
    {user && selected === 'My Sessions' && <Sessions key={revision} company={false} busy={busy} confirmAction={confirmAction} />}
    {user && selected === 'Company Sessions' && isCompanyAdmin && <Sessions key={revision} company busy={busy} confirmAction={confirmAction} />}
    {user && selected === 'Audit Logs' && options.includes('Audit Logs') && <Audit key={revision} platform={Boolean(isPlatform)} />}
  </>;
  if (embeddedSection) return <div className="space-y-4">{panel}</div>;
  return (
    <div className="min-h-screen bg-[#F2F5FB] text-[#0B2A4A]">
      <header className="flex flex-wrap items-center gap-4 border-b border-slate-200 bg-white px-6 py-4">
        <button type="button" aria-label="Back" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E6F1FB] text-[#003985]" onClick={() => selected ? setSection(null) : onClose?.()}><ArrowLeft className="h-4 w-4" /></button>
        <div><h1 className="text-xl font-bold">Settings</h1><p className="text-sm text-slate-600">{isPlatform ? 'Platform administration' : isCompanyAdmin ? 'Company administration' : 'Personal settings'}</p></div>
        {user && <span className="ml-auto text-sm text-slate-600">{user.name || user.email}</span>}
        {onLogout && <button type="button" className={quietButton} onClick={onLogout}>Logout</button>}
      </header>
      {!selected ? <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-8 lg:px-12">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-[#003985]">Setup</h1>
          <label className="flex items-center gap-2 rounded-lg border border-[#D4D4D4] bg-white px-3 py-2"><Search className="h-4 w-4 text-slate-400" /><input aria-label="Search settings" placeholder="Search settings" value={hubSearch} onChange={(event) => setHubSearch(event.target.value)} className="bg-transparent text-sm outline-none" /></label>
        </div>
        <PageError message={error} />
        {!user && !error && <p>Loading your settings…</p>}
        {user && <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {hubGroups.map((group) => <div key={group.title} className="rounded-2xl border border-[#E1E6EF] bg-white p-5 transition hover:border-[#003985]/40 hover:shadow-md">
            <div className="mb-3 flex items-center gap-2.5"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#003985] text-white"><group.icon className="h-5 w-5" /></span><h2 className="text-base font-bold text-[#003985]">{group.title}</h2></div>
            <ul className="space-y-0.5 text-sm">{group.items.map((item) => <li key={item}><button type="button" onClick={() => { setSection(item); setError(''); setNotice(''); }} className="w-full rounded px-2 py-1 text-left text-[#5C6B85] transition hover:bg-[#FDEBDD] hover:text-[#ED691D]">{item}</button></li>)}</ul>
          </div>)}
        </div>}
        {user && !hubGroups.length && <p className="py-16 text-center text-sm text-[#5C6B85]">No settings match your search.</p>}
      </main> : <div className="mx-auto flex max-w-7xl flex-col gap-6 p-6 lg:flex-row">
        <nav aria-label="Settings sections" className={card + ' h-fit min-w-56'}>
          {options.map((option) => <button key={option} type="button" onClick={() => { setSection(option); setError(''); setNotice(''); }} className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${selected === option ? 'bg-[#06607F] font-semibold text-white' : 'hover:bg-slate-100'}`}>{option}</button>)}
        </nav>
        <main className="min-w-0 flex-1 space-y-4">
          <h2 className="text-2xl font-bold">{selected}</h2>
          {panel}
        </main>
      </div>}
    </div>
  );
}

function Companies({ busy, act, confirmAction }: { busy: boolean; act: (operation: () => Promise<unknown>, success: string) => Promise<void>; confirmAction: (message: string, operation: () => Promise<unknown>, success: string) => void }) {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [form, setForm] = useState(emptyCompany);
  const [selected, setSelected] = useState<Company | null>(null);
  const [draft, setDraft] = useState({ name: '', email: '', phone: '', address: '', country: '', gst_number: '' });
  const [assignment, setAssignment] = useState({ plan_id: '', start_date: '', expiry_date: '' });
  const [loadError, setLoadError] = useState('');
  const load = useCallback(() => {
    Promise.all([apiRequest<Company[]>('/companies'), apiRequest<Plan[]>('/subscription-plans')])
      .then(([items, allPlans]) => { setCompanies(items); setPlans(allPlans); setSelected((current) => items.find((item) => item.id === current?.id) ?? current); })
      .catch((cause) => setLoadError(asMessage(cause)));
  }, []);
  useEffect(load, [load]);
  const pick = (company: Company) => {
    setSelected(company);
    setDraft({ name: company.name, email: company.email, phone: company.phone, address: company.address, country: company.country, gst_number: company.gst_number ?? '' });
    setAssignment({ ...company.subscription });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void act(async () => {
      const created = await apiRequest<Company>('/companies', { method: 'POST', body: {
        name: form.name, email: form.email, phone: form.phone, address: form.address, country: form.country,
        gst_number: form.gst_number || null,
        admin: { name: form.admin_name, email: form.admin_email, phone: form.admin_phone || null },
        subscription: { plan_id: form.plan_id, start_date: form.start_date, expiry_date: form.expiry_date },
      } });
      setForm(emptyCompany); pick(created); load();
    }, 'Company registered as inactive. Activate it to send the Company Admin invitation.');
  };
  const filtered = companies.filter((company) =>
    (!status || company.status === status) && (!query || `${company.name} ${company.email}`.toLowerCase().includes(query.toLowerCase())));
  return <div className="space-y-4">
    <PageError message={loadError} />
    <form onSubmit={submit} className={card + ' space-y-3'}>
      <h3 className="font-semibold">Register company</h3>
      <p className="text-sm text-slate-600">Registration creates an inactive company. First activation sends the admin invitation.</p>
      <div className="grid gap-3 md:grid-cols-2">
        {(['name','email','phone','address','country','gst_number','admin_name','admin_email','admin_phone'] as const).map((key) =>
          <label key={key} className="text-sm">{key.replaceAll('_', ' ')}<input className={field} required={!['gst_number','admin_phone'].includes(key)} type={key.includes('email') ? 'email' : 'text'} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} /></label>)}
        <label className="text-sm">Plan<select required className={field} value={form.plan_id} onChange={(event) => setForm({ ...form, plan_id: event.target.value })}><option value="">Select plan</option>{plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select></label>
        <label className="text-sm">Start date<input required type="date" className={field} value={form.start_date} onChange={(event) => setForm({ ...form, start_date: event.target.value })} /></label>
        <label className="text-sm">Expiry date<input required type="date" className={field} value={form.expiry_date} onChange={(event) => setForm({ ...form, expiry_date: event.target.value })} /></label>
      </div>
      <button className={button} disabled={busy}>Register company</button>
    </form>
    <div className={card + ' space-y-3'}>
      <h3 className="font-semibold">Companies</h3>
      <div className="flex gap-2"><input className={field} aria-label="Search company name or email" placeholder="Search name or email" value={query} onChange={(event) => setQuery(event.target.value)} /><select className={field} aria-label="Filter status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="deleted">Deleted</option></select></div>
      {filtered.map((company) => <button key={company.id} type="button" onClick={() => pick(company)} className={quietButton + ' block w-full text-left'}>{company.name} · {company.email} · {company.status}</button>)}
      {filtered.length === 0 && <p className="text-sm text-slate-600">No companies found.</p>}
    </div>
    {selected && <div className={card + ' space-y-3'}>
      <h3 className="font-semibold">{selected.name} · {selected.status}</h3>
      <p className="break-all text-xs text-slate-500">Company ID: {selected.id}</p>
      <div className="grid gap-3 md:grid-cols-2">
        {(['name','email','phone','address','country','gst_number'] as const).map((key) => <label key={key} className="text-sm">{key.replaceAll('_',' ')}<input className={field} value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} /></label>)}
      </div>
      <button className={button} disabled={busy || selected.status === 'deleted'} onClick={() => void act(async () => { const updated = await apiRequest<Company>(`/companies/${selected.id}`, { method: 'PATCH', body: { ...draft, gst_number: draft.gst_number || null } }); pick(updated); load(); }, 'Company details updated.')}>Save company details</button>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="text-sm">Plan<select className={field} value={assignment.plan_id} onChange={(event) => setAssignment({ ...assignment, plan_id: event.target.value })}>{plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select></label>
        <label className="text-sm">Start<input className={field} type="date" value={assignment.start_date} onChange={(event) => setAssignment({ ...assignment, start_date: event.target.value })} /></label>
        <label className="text-sm">Expiry<input className={field} type="date" value={assignment.expiry_date} onChange={(event) => setAssignment({ ...assignment, expiry_date: event.target.value })} /></label>
      </div>
      <button className={quietButton} disabled={busy || selected.status === 'deleted'} onClick={() => confirmAction('Assign this plan and validity dates to the company?', async () => { const updated = await apiRequest<Company>(`/companies/${selected.id}/subscription`, { method: 'PUT', body: assignment }); pick(updated); load(); }, 'Subscription assigned.')}>Assign subscription</button>
      <div className="flex flex-wrap gap-2">
        {selected.status === 'inactive' && <button className={button} disabled={busy} onClick={() => confirmAction('Activate this company? First activation sends its admin invitation.', async () => { const updated = await apiRequest<Company>(`/companies/${selected.id}/activate`, { method: 'POST' }); pick(updated); load(); }, 'Company activated.')}>Activate</button>}
        {selected.status === 'active' && <button className={dangerButton} disabled={busy} onClick={() => confirmAction('Deactivate this company and revoke all tenant sessions?', async () => { const updated = await apiRequest<Company>(`/companies/${selected.id}/deactivate`, { method: 'POST' }); pick(updated); load(); }, 'Company deactivated.')}>Deactivate</button>}
        {selected.can_resend_invitation && <button className={quietButton} disabled={busy} onClick={() => confirmAction('Resend this expired invitation? Previous invitation token will be invalidated.', () => apiRequest(`/companies/${selected.id}/invitation/resend`, { method: 'POST' }), 'Invitation resent.')}>Resend expired invitation</button>}
        {selected.status !== 'deleted' && <button className={dangerButton} disabled={busy} onClick={() => confirmAction('Soft-delete this company and revoke all tenant sessions?', async () => { const updated = await apiRequest<Company>(`/companies/${selected.id}`, { method: 'DELETE' }); pick(updated); load(); }, 'Company soft-deleted.')}>Soft-delete</button>}
      </div>
      {!selected.can_resend_invitation && selected.status !== 'deleted' && <p className="text-xs text-slate-500">Invitation resend is available only while the invited admin's token has expired. An admin who has set a password should sign in with the existing account.</p>}
    </div>}
  </div>;
}

function Plans({ busy, act }: { busy: boolean; act: (operation: () => Promise<unknown>, success: string) => Promise<void> }) {
  const [modules, setModules] = useState<Module[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [moduleForm, setModuleForm] = useState({ code: '', name: '' });
  const [planForm, setPlanForm] = useState(emptyPlan);
  const [editing, setEditing] = useState('');
  const [loadError, setLoadError] = useState('');
  const load = useCallback(() => {
    Promise.all([apiRequest<Module[]>('/module-registry'), apiRequest<Plan[]>('/subscription-plans')])
      .then(([registered, available]) => { setModules(registered); setPlans(available); })
      .catch((cause) => setLoadError(asMessage(cause)));
  }, []);
  useEffect(load, [load]);
  const savePlan = (event: FormEvent) => {
    event.preventDefault();
    if (editing && !window.confirm('Update this plan? Module entitlement changes apply to all subscribed companies on their next request.')) return;
    void act(async () => {
      await apiRequest(editing ? `/subscription-plans/${editing}` : '/subscription-plans', {
        method: editing ? 'PATCH' : 'POST',
        body: { name: planForm.name, price: planForm.price === '' ? null : planForm.price, billing_cycle: planForm.billing_cycle || null, module_ids: planForm.module_ids },
      });
      setPlanForm(emptyPlan); setEditing(''); load();
    }, editing ? 'Plan updated. Entitlements change on the next request.' : 'Plan created.');
  };
  return <div className="space-y-4">
    <PageError message={loadError} />
    <form className={card + ' space-y-3'} onSubmit={(event) => { event.preventDefault(); void act(async () => { await apiRequest('/module-registry', { method: 'POST', body: moduleForm }); setModuleForm({ code: '', name: '' }); load(); }, 'Module registered.'); }}>
      <h3 className="font-semibold">Module registry</h3>
      <div className="flex flex-wrap gap-2"><input className={field + ' flex-1'} required placeholder="Unique code" value={moduleForm.code} onChange={(event) => setModuleForm({ ...moduleForm, code: event.target.value })} /><input className={field + ' flex-1'} required placeholder="Module name" value={moduleForm.name} onChange={(event) => setModuleForm({ ...moduleForm, name: event.target.value })} /><button className={button} disabled={busy}>Register</button></div>
      <p className="text-sm text-slate-600">{modules.map((item) => `${item.name} (${item.code})`).join(' · ') || 'No modules registered.'}</p>
    </form>
    <form className={card + ' space-y-3'} onSubmit={savePlan}>
      <h3 className="font-semibold">{editing ? 'Edit plan' : 'Create plan'}</h3>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="text-sm">Name<input required className={field} value={planForm.name} onChange={(event) => setPlanForm({ ...planForm, name: event.target.value })} /></label>
        <label className="text-sm">Price<input className={field} type="number" min="0" step="0.01" value={planForm.price} onChange={(event) => setPlanForm({ ...planForm, price: event.target.value })} /></label>
        <label className="text-sm">Billing cycle<input className={field} value={planForm.billing_cycle} onChange={(event) => setPlanForm({ ...planForm, billing_cycle: event.target.value })} /></label>
      </div>
      <fieldset><legend className="mb-2 text-sm">Enabled modules</legend><div className="flex flex-wrap gap-4">{modules.map((item) => <label key={item.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={planForm.module_ids.includes(item.id)} onChange={(event) => setPlanForm({ ...planForm, module_ids: event.target.checked ? [...planForm.module_ids, item.id] : planForm.module_ids.filter((id) => id !== item.id) })} />{item.name}</label>)}</div></fieldset>
      <button className={button} disabled={busy}>{editing ? 'Save plan' : 'Create plan'}</button>
      {editing && <button type="button" className={quietButton + ' ml-2'} onClick={() => { setEditing(''); setPlanForm(emptyPlan); }}>Cancel</button>}
    </form>
    <div className={card + ' space-y-2'}><h3 className="font-semibold">Plans</h3>{plans.map((plan) => <div key={plan.id} className="flex items-center justify-between border-t py-2 text-sm"><span>{plan.name} · {plan.price ?? 'Price unset'} · {plan.billing_cycle ?? 'Cycle unset'} · {plan.module_ids.length} modules</span><button className={quietButton} onClick={() => { setEditing(plan.id); setPlanForm({ name: plan.name, price: plan.price ?? '', billing_cycle: plan.billing_cycle ?? '', module_ids: plan.module_ids }); }}>Edit</button></div>)}</div>
  </div>;
}

function Renewals({ busy, confirmAction }: { busy: boolean; confirmAction: (message: string, operation: () => Promise<unknown>, success: string) => void }) {
  const [items, setItems] = useState<Renewal[]>([]);
  const [status, setStatus] = useState('');
  const [dates, setDates] = useState<Record<string, { start_date: string; expiry_date: string }>>({});
  const [assignments, setAssignments] = useState<Record<string, Company['subscription']>>({});
  const [loadError, setLoadError] = useState('');
  const load = useCallback(() => {
    const params = new URLSearchParams({ limit: '100', offset: '0' });
    if (status) params.set('status', status);
    apiRequest<Renewal[]>(`/subscriptions/renewal-requests?${params}`).then(async (requests) => {
      setItems(requests);
      const pending = requests.filter((item) => item.status === 'pending');
      const companies = await Promise.all(pending.map((item) => apiRequest<Company>(`/companies/${item.tenant_id}`)));
      setAssignments(Object.fromEntries(companies.map((company) => [company.id, company.subscription])));
    }).catch((cause) => setLoadError(asMessage(cause)));
  }, [status]);
  useEffect(load, [load]);
  return <div className={card + ' space-y-3'}>
    <PageError message={loadError} />
    <p className="text-sm text-slate-600">For a valid subscription the existing start date stays unchanged. For an expired subscription, enter explicit new dates.</p>
    <select className={field} aria-label="Renewal status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All requests</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select>
    {items.map((item) => <div key={item.id} className="space-y-2 border-t py-3 text-sm">
      <p><b>{item.status}</b> · Tenant {item.tenant_id} · Requested {dateText(item.requested_at)}</p>
      {item.status.toLowerCase() === 'pending' && <div className="flex flex-wrap items-end gap-2">
        <label>Start date {assignments[item.tenant_id]?.expiry_date >= new Date().toISOString().slice(0, 10) ? '(preserved)' : '(required for expired)'}<input type="date" className={field} value={assignments[item.tenant_id]?.expiry_date >= new Date().toISOString().slice(0, 10) ? assignments[item.tenant_id].start_date : dates[item.id]?.start_date ?? ''} disabled={assignments[item.tenant_id]?.expiry_date >= new Date().toISOString().slice(0, 10)} onChange={(event) => setDates({ ...dates, [item.id]: { start_date: event.target.value, expiry_date: dates[item.id]?.expiry_date ?? '' } })} /></label>
        <label>New expiry<input type="date" className={field} value={dates[item.id]?.expiry_date ?? ''} onChange={(event) => setDates({ ...dates, [item.id]: { start_date: dates[item.id]?.start_date ?? '', expiry_date: event.target.value } })} /></label>
        <button className={button} disabled={busy || !dates[item.id]?.expiry_date || !assignments[item.tenant_id] || (assignments[item.tenant_id].expiry_date < new Date().toISOString().slice(0, 10) && !dates[item.id]?.start_date)} onClick={() => confirmAction('Approve this renewal with the shown validity dates?', async () => {
          const current = assignments[item.tenant_id];
          const valid = current.expiry_date >= new Date().toISOString().slice(0, 10);
          await apiRequest(`/subscriptions/renewal-requests/${item.id}/approve`, { method: 'POST', body: { start_date: valid ? current.start_date : dates[item.id].start_date, expiry_date: dates[item.id].expiry_date } }); load();
        }, 'Renewal approved.')}>Approve</button>
        <button className={dangerButton} disabled={busy} onClick={() => confirmAction('Reject this renewal request?', async () => { await apiRequest(`/subscriptions/renewal-requests/${item.id}/reject`, { method: 'POST' }); load(); }, 'Renewal rejected.')}>Reject</button>
      </div>}
    </div>)}
    {!items.length && <p className="text-sm text-slate-600">No renewal requests.</p>}
  </div>;
}

function CompanyProfile({ tenantId, busy, act }: { tenantId: string; busy: boolean; act: (operation: () => Promise<unknown>, success: string) => Promise<void> }) {
  const [company, setCompany] = useState<Company | null>(null);
  const [draft, setDraft] = useState({ email: '', phone: '', address: '' });
  const [logoUrl, setLogoUrl] = useState('');
  const [loadError, setLoadError] = useState('');
  useEffect(() => { apiRequest<Company>(`/companies/${tenantId}`).then((value) => { setCompany(value); setDraft({ email: value.email, phone: value.phone, address: value.address }); }).catch((cause) => setLoadError(asMessage(cause))); }, [tenantId]);
  useEffect(() => {
    let url = '';
    let active = true;
    apiRawRequest(`/companies/${tenantId}/logo`, { method: 'GET', cache: 'no-store' }).then((response) => response.blob()).then((blob) => {
      url = URL.createObjectURL(blob);
      if (active) setLogoUrl(url); else URL.revokeObjectURL(url);
    }).catch((cause) => { if (!(cause instanceof ApiError && cause.status === 404)) setLoadError(asMessage(cause)); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [tenantId]);
  const uploadLogo = (file?: File) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024) { setLoadError('Use a PNG or JPEG image no larger than 2 MiB.'); return; }
    void act(() => apiRawRequest(`/companies/${tenantId}/logo`, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file }), 'Company logo saved.');
  };
  return <div className={card + ' space-y-3'}>
    <PageError message={loadError} />
    {company && <>
      <h3 className="font-semibold">{company.name}</h3>
      <p className="text-sm text-slate-600">Country: {company.country} · GST: {company.gst_number || 'Unset'} · Status: {company.status}</p>
      <div className="space-y-2"><h4 className="font-medium">Company logo</h4>{logoUrl && <img src={logoUrl} alt="Company logo" className="h-24 w-24 object-contain" />}<input type="file" accept="image/png,image/jpeg" aria-label="Upload company logo" onChange={(event) => { uploadLogo(event.target.files?.[0]); event.target.value = ''; }} disabled={busy} />{logoUrl && <button className={dangerButton} disabled={busy} onClick={() => { if (window.confirm('Remove this company logo?')) void act(() => apiRawRequest(`/companies/${tenantId}/logo`, { method: 'DELETE' }), 'Company logo removed.'); }}>Remove logo</button>}</div>
      <p className="text-xs text-slate-500">Contact email is separate from your login email. Company name, country and GST are Super Admin managed.</p>
      {(['email','phone','address'] as const).map((key) => <label key={key} className="block text-sm">{key}<input type={key === 'email' ? 'email' : 'text'} className={field} value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} /></label>)}
      <button className={button} disabled={busy} onClick={() => void act(async () => { const updated = await apiRequest<Company>(`/companies/${tenantId}`, { method: 'PATCH', body: draft }); setCompany(updated); }, 'Company contact details updated.')}>Save contact details</button>
    </>}
  </div>;
}

function Roles({ busy, act, confirmAction }: { busy: boolean; act: (operation: () => Promise<unknown>, success: string) => Promise<void>; confirmAction: (message: string, operation: () => Promise<unknown>, success: string) => void }) {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [selected, setSelected] = useState<Role | null>(null);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [name, setName] = useState('');
  const [loadError, setLoadError] = useState('');
  const load = useCallback(() => {
    Promise.all([apiRequest<Role[]>('/settings/roles'), apiRequest<Permission[]>('/settings/permissions')])
      .then(([allRoles, allPermissions]) => { setRoles(allRoles); setPermissions(allPermissions); })
      .catch((cause) => setLoadError(asMessage(cause)));
  }, []);
  useEffect(load, [load]);
  const pick = (role: Role) => {
    setSelected(role); setName(role.name);
    apiRequest<Grant[]>(`/settings/roles/${role.id}/permissions`).then(setGrants).catch((cause) => setLoadError(asMessage(cause)));
  };
  return <div className="space-y-4">
    <PageError message={loadError} />
    <div className={card + ' space-y-3'}>
      <h3 className="font-semibold">Tenant roles</h3>
      <div className="flex gap-2"><input className={field} placeholder="New custom role name" value={!selected ? name : ''} onChange={(event) => { setSelected(null); setName(event.target.value); }} /><button className={button} disabled={busy || !name.trim() || !!selected} onClick={() => void act(async () => { await apiRequest('/settings/roles', { method: 'POST', body: { name: name.trim() } }); setName(''); load(); }, 'Custom role created.')}>Create role</button></div>
      {roles.map((role) => <button key={role.id} className={quietButton + ' mr-2 mb-2'} onClick={() => pick(role)}>{role.name}{role.protected ? ' · default' : ''}</button>)}
    </div>
    {selected && <div className={card + ' space-y-3'}>
      <h3 className="font-semibold">{selected.name} permissions</h3>
      {!selected.protected && <div className="flex gap-2"><input className={field} value={name} onChange={(event) => setName(event.target.value)} /><button className={quietButton} disabled={busy} onClick={() => void act(async () => { await apiRequest(`/settings/roles/${selected.id}`, { method: 'PATCH', body: { name } }); load(); }, 'Role renamed.')}>Rename</button><button className={dangerButton} disabled={busy} onClick={() => confirmAction('Delete this unassigned custom role?', async () => { await apiRequest(`/settings/roles/${selected.id}`, { method: 'DELETE' }); setSelected(null); load(); }, 'Role deleted.')}>Delete</button></div>}
      <p className="text-xs text-slate-600">{selected.code === 'company_admin' ? 'Company Admin privileges are protected and cannot be changed here.' : 'Only registered permissions and supported scopes can be granted. Backend enforces protected privileges.'}</p>
      <div className="max-h-80 space-y-2 overflow-auto">{permissions.filter((permission) => !('platform' in permission && permission.platform) && !('protected' in permission && permission.protected)).map((permission) => {
        const grant = grants.find((item) => item.permission_id === permission.id);
        const supported = Array.isArray((permission as Entity).scopes) ? (permission as Entity).scopes as string[] : [];
        return <div key={permission.id} className="flex flex-wrap items-center gap-3 border-b pb-2 text-sm">
          <label className="flex flex-1 items-center gap-2"><input type="checkbox" disabled={selected.code === 'company_admin'} checked={!!grant} onChange={(event) => setGrants((current) => event.target.checked ? [...current, { permission_id: permission.id, scope: supported.includes('company') ? 'company' : supported[0] ?? 'own' }] : current.filter((item) => item.permission_id !== permission.id))} />{permission.module} / {permission.feature} / {permission.action}</label>
          {grant && <select className={field + ' max-w-36'} disabled={selected.code === 'company_admin'} value={grant.scope} onChange={(event) => setGrants((current) => current.map((item) => item.permission_id === permission.id ? { ...item, scope: event.target.value } : item))}>{supported.map((scope) => <option key={scope} value={scope}>{scope}</option>)}</select>}
        </div>;
      })}</div>
      {selected.code !== 'company_admin' && <button className={button} disabled={busy} onClick={() => confirmAction('Replace all grants for this role? Changes take effect on the next API request.', async () => { const updated = await apiRequest<Grant[]>(`/settings/roles/${selected.id}/permissions`, { method: 'PUT', body: { grants } }); setGrants(updated); }, 'Role permissions updated.')}>Save all grants</button>}
    </div>}
  </div>;
}

function CompanySubscription({ busy, act, view }: { busy: boolean; act: (operation: () => Promise<unknown>, success: string) => Promise<void>; view?: string }) {
  const [summary, setSummary] = useState<Entity | null>(null);
  const [usage, setUsage] = useState<Entity | null>(null);
  const [billing, setBilling] = useState<Entity | null>(null);
  const [renewals, setRenewals] = useState<Renewal[]>([]);
  const [loadError, setLoadError] = useState('');
  const load = useCallback(() => {
    Promise.all([
      apiRequest<Entity>('/subscriptions/me'),
      apiRequest<Entity>('/subscriptions/me/usage'),
      apiRequest<Entity>('/subscriptions/me/billing-history'),
      apiRequest<Renewal[]>('/subscriptions/me/renewal-requests'),
    ]).then(([current, metrics, history, requests]) => { setSummary(current); setUsage(metrics); setBilling(history); setRenewals(requests); }).catch((cause) => setLoadError(asMessage(cause)));
  }, []);
  useEffect(load, [load]);
  const plan = summary?.plan as Plan | undefined;
  return <div className="space-y-4">
    <PageError message={loadError} />
    {(!view || view === 'Current Plan') && <div className={card + ' space-y-2'}>
      <h3 className="font-semibold">Current subscription</h3>
      {summary && <><p>{plan?.name} · {plan?.price ?? 'Price unset'} · {plan?.billing_cycle ?? 'Cycle unset'}</p>
        <p className="text-sm">Status: {String(summary.status)} · Start: {String(summary.start_date)} · Expiry: {String(summary.expiry_date)} · Remaining days: {String(summary.remaining_days)}</p>
        <p className="text-sm">Enabled modules: {((summary.enabled_modules as Module[] | undefined) ?? []).map((item) => item.name).join(', ') || 'None'}</p></>}
      <button className={button} disabled={busy || renewals.some((item) => item.status === 'pending')} onClick={() => { if (window.confirm('Submit a renewal request for your current plan?')) void act(async () => { await apiRequest('/subscriptions/me/renewal-requests', { method: 'POST' }); load(); }, 'Renewal request submitted.'); }}>Request renewal</button>
    </div>}
    {(!view || view === 'Current Plan') && <div className={card + ' space-y-3'}>
      <h3 className="font-semibold">Actual usage</h3>
      {usage && <div className="grid gap-3 sm:grid-cols-2">
        <Metric label="Active sessions" value={usage.active_sessions} />
        <Metric label="Users with active sessions" value={usage.users_with_active_sessions} />
        <Metric label="Configured modules" value={usage.configured_module_count} />
        <Metric label="As of" value={dateText(String(usage.as_of ?? ''))} />
      </div>}
      {Boolean(usage?.login_accounts_by_status) && <div className="border-t pt-3"><p className="mb-2 text-sm font-medium">Login accounts by status</p><div className="grid gap-2 sm:grid-cols-3">{Object.entries(usage!.login_accounts_by_status as Record<string, number>).map(([status, count]) => <Metric key={status} label={status} value={count} />)}</div></div>}
    </div>}
    {(!view || view === 'Billing History') && <div className={card}><h3 className="font-semibold">Billing history</h3><p className="mt-2 text-sm text-slate-600">{billing?.source_status === 'unavailable' ? 'Billing records are unavailable until a billing ledger is integrated.' : 'No billing records returned.'}</p></div>}
    {(!view || view === 'Renewal Requests') && <div className={card + ' space-y-3'}><h3 className="font-semibold">Renewal requests</h3><button className={button} disabled={busy || renewals.some((item) => item.status === 'pending')} onClick={() => { if (window.confirm('Submit a renewal request for your current plan?')) void act(async () => { await apiRequest('/subscriptions/me/renewal-requests', { method: 'POST' }); load(); }, 'Renewal request submitted.'); }}>Request renewal</button>{renewals.map((item) => <p key={item.id} className="border-t py-2 text-sm">{item.status} · {dateText(item.requested_at)}</p>)}{!renewals.length && <p className="text-sm">No requests.</p>}</div>}
  </div>;
}

function SecurityPolicy({ editable, busy, act }: { editable: boolean; busy: boolean; act: (operation: () => Promise<unknown>, success: string) => Promise<void> }) {
  const [policy, setPolicy] = useState<Entity | null>(null);
  const [draft, setDraft] = useState({ password_min_length: '', session_idle_minutes: '', session_max_hours: '' });
  const [loadError, setLoadError] = useState('');
  useEffect(() => {
    apiRequest<Entity>('/settings/security-policy').then((value) => {
      setPolicy(value);
      const effective = (value.effective ?? value) as Entity;
      setDraft({
        password_min_length: String(effective.password_min_length ?? ''),
        session_idle_minutes: String(effective.session_idle_minutes ?? ''),
        session_max_hours: String(effective.session_max_hours ?? ''),
      });
    }).catch((cause) => setLoadError(asMessage(cause)));
  }, []);
  return <div className={card + ' space-y-3'}>
    <PageError message={loadError} />
    <h3 className="font-semibold">Effective policy</h3>
    <p className="text-sm text-slate-600">Mandatory MFA is always enabled. Tighter session limits immediately apply to existing sessions.</p>
    {policy && <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Metric label="Mandatory MFA" value={(policy.effective as Entity)?.mfa_required ? 'Required' : 'Unavailable'} />
        <Metric label="Minimum password length" value={(policy.effective as Entity)?.password_min_length} />
        <Metric label="Session idle timeout" value={`${String((policy.effective as Entity)?.session_idle_minutes ?? '—')} minutes`} />
        <Metric label="Maximum session lifetime" value={`${String((policy.effective as Entity)?.session_max_hours ?? '—')} hours`} />
        <Metric label="Login lockout" value={`${String((policy.effective as Entity)?.max_login_attempts ?? '—')} attempts / ${String((policy.effective as Entity)?.account_lockout_minutes ?? '—')} minutes`} />
        <Metric label="MFA challenge" value={`${String((policy.effective as Entity)?.mfa_challenge_expire_minutes ?? '—')} minutes`} />
      </div>
      <p className="text-xs text-slate-500">Password, MFA, login and session limits shown here are enforced by the backend.</p>
    </>}
    {editable && <>
      <p className="text-xs text-slate-600">Only approved platform limits can be configured. The server validates the allowed ranges.</p>
      {(['password_min_length','session_idle_minutes','session_max_hours'] as const).map((key) => {
        const bounds = (policy?.editable_bounds as Record<string, { min: number; max: number }> | undefined)?.[key];
        return <label key={key} className="block text-sm">{key.replaceAll('_', ' ')} {bounds && `(${bounds.min}–${bounds.max})`}<input type="number" min={bounds?.min} max={bounds?.max} className={field} value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} /></label>;
      })}
      <button className={button} disabled={busy} onClick={() => void act(async () => {
        const updated = await apiRequest<Entity>('/settings/security-policy', { method: 'PATCH', body: {
          password_min_length: Number(draft.password_min_length), session_idle_minutes: Number(draft.session_idle_minutes), session_max_hours: Number(draft.session_max_hours),
        } });
        setPolicy(updated);
      }, 'Security policy updated.')}>Save policy</button>
    </>}
  </div>;
}

function PasswordChange() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!next || next !== confirm) { setError('New passwords must match.'); return; }
    setBusy(true); setError('');
    apiRequest('/auth/password/change', { method: 'POST', body: { current_password: current, new_password: next }, retryUnauthorized: false })
      .then(() => {
        setCurrent(''); setNext(''); setConfirm('');
        clearAuthTokens();
        window.location.assign('/');
      })
      .catch((cause) => setError(asMessage(cause)))
      .finally(() => setBusy(false));
  };
  return <form onSubmit={submit} className={card + ' max-w-xl space-y-3'}>
    <h3 className="font-semibold">Change password</h3>
    <p className="text-sm text-slate-600">Changing your password revokes current sessions. Sign in again with MFA afterward.</p>
    <label className="block text-sm">Current password<input required type="password" autoComplete="current-password" className={field} value={current} onChange={(event) => setCurrent(event.target.value)} /></label>
    <label className="block text-sm">New password<input required type="password" autoComplete="new-password" className={field} value={next} onChange={(event) => setNext(event.target.value)} /></label>
    <label className="block text-sm">Confirm new password<input required type="password" autoComplete="new-password" className={field} value={confirm} onChange={(event) => setConfirm(event.target.value)} /></label>
    <PageError message={error} />
    <button className={button} disabled={busy}>Change password</button>
  </form>;
}

function Sessions({ company, busy, confirmAction }: { company: boolean; busy: boolean; confirmAction: (message: string, operation: () => Promise<unknown>, success: string) => void }) {
  const [items, setItems] = useState<Session[]>([]);
  const [loadError, setLoadError] = useState('');
  const path = company ? '/settings/sessions' : '/auth/sessions';
  const load = useCallback(() => {
    apiRequest<Session[]>(`${path}?limit=100&offset=0`).then(setItems).catch((cause) => setLoadError(asMessage(cause)));
  }, [path]);
  useEffect(load, [load]);
  return <div className={card + ' space-y-3'}>
    <PageError message={loadError} />
    <p className="text-sm text-slate-600">{company ? 'Active ordinary-user sessions in your company. Peer Company Admin sessions are excluded.' : 'Your active sessions. Revocation invalidates access and refresh tokens.'}</p>
    {items.map((item) => <div key={item.session_id} className="flex flex-wrap items-center gap-3 border-t py-3 text-sm">
      <div className="flex-1"><b>{item.current ? 'Current session' : 'Session'}</b>{item.user_id && <span> · User {item.user_id}</span>}<p className="text-xs text-slate-500">Created {dateText(item.created_at)} · Active {dateText(item.last_activity_at)}</p></div>
      <button className={dangerButton} disabled={busy} onClick={() => confirmAction('Revoke this session? Its access and refresh credentials will stop working.', async () => { await apiRequest(`${path}/${item.session_id}`, { method: 'DELETE' }); load(); }, 'Session revoked.')}>Revoke</button>
    </div>)}
    {!items.length && <p className="text-sm">No active sessions.</p>}
  </div>;
}

function Audit({ platform }: { platform: boolean }) {
  const [items, setItems] = useState<Entity[]>([]);
  const [module, setModule] = useState('');
  const [outcome, setOutcome] = useState('');
  const [tenantId, setTenantId] = useState('');
  const [loadError, setLoadError] = useState('');
  const load = useCallback(() => {
    const query = new URLSearchParams({ limit: '100', offset: '0', sort: 'newest' });
    if (module) query.set('module', module);
    if (outcome) query.set('outcome', outcome);
    if (tenantId) query.set('tenant_id', tenantId);
    apiRequest<Entity[]>(`/audit/events?${query}`).then(setItems).catch((cause) => setLoadError(asMessage(cause)));
  }, [module, outcome, tenantId]);
  useEffect(load, [load]);
  return <div className={card + ' space-y-3'}>
    <PageError message={loadError} />
    <p className="text-sm text-slate-600">Live append-only audit events. Backend applies tenant and permission scope before filtering or pagination.</p>
    <div className="grid gap-2 md:grid-cols-3"><input className={field} aria-label="Filter module" placeholder="Module code" value={module} onChange={(event) => setModule(event.target.value)} /><select className={field} aria-label="Filter outcome" value={outcome} onChange={(event) => setOutcome(event.target.value)}><option value="">All outcomes</option><option value="success">Success</option><option value="failure">Failure</option></select>{platform && <input className={field} aria-label="Filter tenant" placeholder="Tenant UUID" value={tenantId} onChange={(event) => setTenantId(event.target.value)} />}</div>
    {items.map((item) => <div key={String(item.id)} className="border-t py-2 text-sm"><b>{String(item.action)}</b> · {String(item.outcome)} · {dateText(String(item.created_at))}<p className="break-all text-xs text-slate-500">Tenant: {String(item.tenant_id ?? 'platform')} · Actor: {String(item.actor_id ?? 'system')}</p></div>)}
    {!items.length && <p className="text-sm">No matching audit events.</p>}
  </div>;
}
