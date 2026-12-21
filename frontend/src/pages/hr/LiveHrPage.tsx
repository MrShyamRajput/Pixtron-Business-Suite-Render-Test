import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiRequest } from '../../api/http';
import { listHrEmployees, type HrEmployee } from '../../api/hrDirectory';

type Kind = 'attendance' | 'leave' | 'payroll';
type Row = Record<string, any>;
type Grant = { module: string; feature: string; action: string; scope: string | null };
type PageData<T> = { items: T[]; total: number; page: number; limit: number; pages: number };
const field = 'rounded border border-slate-300 bg-white px-3 py-2 text-sm';
const button = 'rounded bg-[#003985] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50';

export function LiveHrPage({ kind, employeeId: linkedEmployeeId }: { kind: Kind; employeeId?: string | null }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [employees, setEmployees] = useState<HrEmployee[]>([]);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [policy, setPolicy] = useState<Row | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [employeeId, setEmployeeId] = useState(linkedEmployeeId ?? '');
  const [leaveType, setLeaveType] = useState('Annual');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [year, setYear] = useState(new Date().getUTCFullYear());
  const [month, setMonth] = useState(new Date().getUTCMonth() + 1);
  const can = (feature: string, action: string) => grants.some((g) => g.module === 'hr' && g.feature === feature && g.action === action && !!g.scope);

  const load = useCallback(async () => {
    setError('');
    try {
      const grantsResult = await apiRequest<Grant[]>('/settings/me/permissions');
      setGrants(grantsResult);
      const employeeResult = await listHrEmployees().catch(() => []);
      const activeEmployees = employeeResult.filter((employee) => employee.employmentStatus === 'Active' && !employee.archived);
      setEmployees(activeEmployees);
      if (linkedEmployeeId) setEmployeeId(linkedEmployeeId);
      else if (!employeeId && activeEmployees.length === 1) setEmployeeId(activeEmployees[0].id);
      if (kind === 'attendance') {
        const [page, currentPolicy] = await Promise.all([
          apiRequest<PageData<Row>>('/attendance?page=1&limit=50'),
          apiRequest<Row | null>('/attendance/policy').catch(() => null),
        ]);
        setRows(page.items); setPolicy(currentPolicy);
      } else if (kind === 'leave') {
        const page = await apiRequest<PageData<Row>>('/leaves?page=1&limit=50');
        setRows(page.items);
      } else {
        const result = await apiRequest<Row[]>('/payroll/reports');
        setRows(result);
      }
    } catch (cause) { setRows([]); setError(cause instanceof Error ? cause.message : 'HR request failed'); }
  }, [kind, linkedEmployeeId, employeeId]);
  useEffect(() => { void load(); }, [load]);

  const run = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true); setError(''); setNotice('');
    try { await action(); setNotice(message); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'HR request failed'); }
    finally { setBusy(false); }
  };
  const submitLeave = (event: FormEvent) => {
    event.preventDefault();
    if (!employeeId || !startDate || !endDate) return setError('Select an employee and both leave dates.');
    void run(() => apiRequest('/leaves', { method: 'POST', body: { employeeId, leaveType, startDate, endDate, reason: reason || null } }), 'Leave request submitted.');
  };
  const title = kind === 'attendance' ? 'Attendance' : kind === 'leave' ? 'Leave & Holidays' : 'Payroll';
  return <section className="space-y-4 p-4 text-slate-800">
    <header className="flex items-center justify-between"><h1 className="text-xl font-bold text-[#003985]">{title} · Live HR data</h1><button className={field} onClick={() => void load()}>Refresh</button></header>
    {error && <p role="alert" className="rounded bg-red-50 p-3 text-red-700">{error}</p>}{notice && <p role="status" className="rounded bg-green-50 p-3 text-green-700">{notice}</p>}
    {kind === 'attendance' && <>
      {policy && <p className="rounded border bg-white p-3 text-sm">Office schedule: {policy.officeStart}–{policy.officeEnd} · {policy.timezone} · grace {policy.lateGraceMinutes} min</p>}
      <div className="flex flex-wrap gap-2">
        {employees.length > 0 && <select className={field} value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}><option value="">Choose active employee</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} · {e.employeeCode}</option>)}</select>}
        {can('attendance', 'check_in') && <button className={button} disabled={busy || !employeeId} onClick={() => void run(() => apiRequest('/attendance/check-in', { method: 'POST', body: { employeeId, occurredAt: new Date().toISOString() } }), 'Check-in recorded.')}>Check in</button>}
        {can('attendance', 'check_out') && <button className={button} disabled={busy || !employeeId} onClick={() => void run(() => apiRequest('/attendance/check-out', { method: 'POST', body: { employeeId, occurredAt: new Date().toISOString(), unpaidBreaks: [] } }), 'Check-out recorded.')}>Check out</button>}
      </div>
    </>}
    {kind === 'leave' && can('leave', 'create') && <form onSubmit={submitLeave} className="flex flex-wrap items-end gap-2 rounded border bg-white p-3">
      <label className="grid gap-1 text-xs">Employee<select className={field} value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}><option value="">Select employee</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}</select></label>
      <label className="grid gap-1 text-xs">Type<input className={field} value={leaveType} onChange={(e) => setLeaveType(e.target.value)} /></label>
      <label className="grid gap-1 text-xs">From<input className={field} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label><label className="grid gap-1 text-xs">To<input className={field} type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></label>
      <input className={field} placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} /><button className={button} disabled={busy}>Submit leave</button>
    </form>}
    {kind === 'payroll' && <div className="flex flex-wrap items-end gap-2"><label className="grid gap-1 text-xs">Year<input className={field} type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} /></label><label className="grid gap-1 text-xs">Month<input className={field} type="number" min="1" max="12" value={month} onChange={(e) => setMonth(Number(e.target.value))} /></label><button className={button} disabled={busy} onClick={() => void run(async () => { const result = await apiRequest<Row[]>('/payroll/reports?year=' + year + '&month=' + month); setRows(result); }, 'Payroll report refreshed.')}>Load report</button>{can('payroll', 'run') && <button className={button} disabled={busy} onClick={() => void run(() => apiRequest('/payroll/run', { method: 'POST', body: { periodYear: year, periodMonth: month } }), 'Payroll run calculated.')}>Calculate payroll</button>}{can('payroll', 'reject') && <label className="grid gap-1 text-xs">Rejection reason for payroll<input className={field} value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} /></label>}</div>}
    <div className="overflow-x-auto rounded border bg-white"><table className="w-full text-left text-sm"><thead className="bg-slate-100"><tr>{(kind === 'attendance' ? ['Employee', 'Date', 'Check in', 'Check out', 'Worked', 'Status'] : kind === 'leave' ? ['Employee', 'Type', 'Dates', 'Reason', 'Status', 'Actions'] : ['Period', 'Status', 'Employees', 'Gross', 'Deductions', 'Net', 'Actions']).map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>
      {rows.map((row) => <tr key={row.id ?? `${row.payrollId}-${row.line?.employeeId ?? ''}`} className="border-t">
        {kind === 'attendance' && <><td className="p-3">{employees.find((e) => e.id === row.employeeId)?.firstName ?? row.employeeId}</td><td className="p-3">{row.workDate}</td><td className="p-3">{row.checkInAt ?? '—'}</td><td className="p-3">{row.checkOutAt ?? '—'}</td><td className="p-3">{row.workedMinutes} min</td><td className="p-3">{row.status}{can('attendance', 'decide') && row.status === 'Pending Approval' && <div className="flex gap-1">{(['approve', 'reject'] as const).map((decision) => <button key={decision} className="text-blue-700 underline" onClick={() => void run(() => apiRequest(`/attendance/${row.id}/decision`, { method: 'PATCH', body: { decision } }), `Attendance ${decision}d.`)}>{decision}</button>)}</div>}</td></>}
        {kind === 'leave' && <><td className="p-3">{employees.find((e) => e.id === row.employeeId)?.firstName ?? row.employeeId}</td><td className="p-3">{row.leaveType}</td><td className="p-3">{row.startDate} – {row.endDate}</td><td className="p-3">{row.reason || '—'}</td><td className="p-3">{row.status}</td><td className="p-3">{row.status === 'Pending' && can('leave', 'approve') && <button className="text-blue-700 underline" onClick={() => void run(() => apiRequest(`/leaves/${row.id}/approve`, { method: 'PATCH', body: {} }), 'Leave approved.')}>Approve</button>}{row.status === 'Pending' && can('leave', 'reject') && <button className="ml-2 text-red-700 underline" onClick={() => void run(() => apiRequest(`/leaves/${row.id}/reject`, { method: 'PATCH', body: {} }), 'Leave rejected.')}>Reject</button>}{row.status === 'Pending' && can('leave', 'cancel') && <button className="ml-2 text-slate-600 underline" onClick={() => void run(() => apiRequest(`/leaves/${row.id}/cancel`, { method: 'POST' }), 'Leave cancelled.')}>Cancel</button>}</td></>}
        {kind === 'payroll' && <><td className="p-3">{row.periodYear}-{String(row.periodMonth).padStart(2, '0')}</td><td className="p-3">{row.status}</td><td className="p-3">{row.line?.employeeName ?? row.line?.employeeId ?? '—'}</td><td className="p-3">{row.line?.grossPay ?? '—'}</td><td className="p-3">{row.line?.totalDeductions ?? '—'}</td><td className="p-3">{row.line?.netPay ?? '—'}</td><td className="p-3 flex gap-2">{row.status === 'Calculated' && can('payroll', 'submit_approval') && <button className="text-blue-700 underline" onClick={() => void run(() => apiRequest(`/payroll/${row.payrollId}/submit-approval`, { method: 'PATCH' }), 'Payroll submitted for approval.')}>Submit</button>}{row.status === 'Pending Approval' && can('payroll', 'approve') && <button className="text-blue-700 underline" onClick={() => void run(() => apiRequest(`/payroll/${row.payrollId}/approve`, { method: 'PATCH' }), 'Payroll approved.')}>Approve</button>}{row.status === 'Pending Approval' && can('payroll', 'reject') && <button disabled={!rejectionReason.trim()} className="text-red-700 underline disabled:opacity-40" onClick={() => void run(() => apiRequest(`/payroll/${row.payrollId}/reject`, { method: 'PATCH', body: { reason: rejectionReason.trim() } }), 'Payroll rejected.')}>Reject</button>}{row.status === 'Approved' && can('payroll', 'finalize') && <button className="text-blue-700 underline" onClick={() => void run(() => apiRequest(`/payroll/${row.payrollId}/finalize`, { method: 'PATCH' }), 'Payroll finalized.')}>Finalize</button>}</td></>}
      </tr>)}{rows.length === 0 && <tr><td className="p-4 text-slate-500" colSpan={6}>No records returned by the backend.</td></tr>}
    </tbody></table></div>
  </section>;
}
