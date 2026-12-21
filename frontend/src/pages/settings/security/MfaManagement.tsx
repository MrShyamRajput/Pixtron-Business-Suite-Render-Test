import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, MoreVertical, QrCode, Search, ShieldCheck, Smartphone, Mail, X } from 'lucide-react';
import { useSecurity } from './securityStore';
import {
  ALL_ROLES,
  type EmployeeSecurityRecord,
  type MfaEnforcementConfig,
  type MfaMethod,
} from './securityTypes';

const MFA_BADGE: Record<string, string> = {
  Enabled: 'bg-emerald-100 text-emerald-700',
  Disabled: 'bg-slate-200 text-slate-700',
  'Pending Enrollment': 'bg-amber-100 text-amber-800',
  'Enforcement Required': 'bg-red-100 text-red-700',
};

export function MfaManagement() {
  const {
    sectionFilter,
    setSectionFilter,
    employees,
    mfaMethods,
    mfaEnforcement,
    updateMfaMethods,
    updateMfaEnforcement,
    enrollEmployeeMfa,
    disableEmployeeMfa,
    resetEmployeeMfa,
    toggleRequireMfa,
    pushToast,
  } = useSecurity();

  const [tab, setTab] = useState<'register' | 'methods' | 'enforcement'>('register');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedEmpId, setSelectedEmpId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Enforcement draft
  const [enfDraft, setEnfDraft] = useState<MfaEnforcementConfig>(mfaEnforcement);
  useEffect(() => setEnfDraft(mfaEnforcement), [mfaEnforcement]);

  useEffect(() => {
    if (sectionFilter === 'Enabled' || sectionFilter === 'Disabled' || sectionFilter === 'Pending Enrollment') {
      setTab('register');
      setStatusFilter(sectionFilter);
      setSectionFilter('');
    }
  }, [sectionFilter, setSectionFilter]);

  // Modals
  const [enrollTarget, setEnrollTarget] = useState<EmployeeSecurityRecord | null>(null);
  const [enrollMethod, setEnrollMethod] = useState<MfaMethod>('Authenticator App');
  const [otpCode, setOtpCode] = useState('');

  const [disableTarget, setDisableTarget] = useState<EmployeeSecurityRecord | null>(null);
  const [disableReason, setDisableReason] = useState('');

  const [resetTarget, setResetTarget] = useState<EmployeeSecurityRecord | null>(null);
  const [resetReason, setResetReason] = useState('');

  const enabledCount = employees.filter((e) => e.mfaStatus === 'Enabled').length;
  const disabledCount = employees.filter((e) => e.mfaStatus === 'Disabled').length;
  const pendingCount = employees.filter((e) => e.mfaStatus === 'Pending Enrollment').length;
  const reqCount = employees.filter((e) => e.mfaStatus === 'Enforcement Required').length;
  const adoptionPct = Math.round((enabledCount / employees.length) * 100);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (statusFilter !== 'All' && e.mfaStatus !== statusFilter) return false;
      if (q && !e.name.toLowerCase().includes(q) && !e.id.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [employees, statusFilter, search]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const selectedEmp = employees.find((e) => e.id === selectedEmpId) ?? null;

  if (selectedEmp) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-[8px] border border-[#D4D4D4] bg-white p-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedEmpId(null)}
              className="inline-flex items-center gap-1 rounded-md border border-[#D4D4D4] px-2.5 py-1.5 text-xs font-semibold text-[#003985]"
            >
              <ArrowLeft size={14} /> Back
            </button>
            <div>
              <h3 className="text-sm font-bold text-[#003985]">
                MFA Details — {selectedEmp.name} ({selectedEmp.id})
              </h3>
              <p className="text-xs text-[#555555]">
                {selectedEmp.department} · {selectedEmp.role}
              </p>
            </div>
          </div>
          {selectedEmp.mfaStatus !== 'Enabled' ? (
            <button
              type="button"
              onClick={() => setEnrollTarget(selectedEmp)}
              className="rounded-lg bg-[#ED691D] px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              Enable MFA
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setResetTarget(selectedEmp)}
              className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985]"
            >
              Reset Enrollment
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 text-xs space-y-2">
            <h4 className="font-bold text-[#003985]">Employee Information</h4>
            <div><span className="font-semibold">Employee ID:</span> {selectedEmp.id}</div>
            <div><span className="font-semibold">Name:</span> {selectedEmp.name}</div>
            <div><span className="font-semibold">Department:</span> {selectedEmp.department}</div>
            <div><span className="font-semibold">Role:</span> {selectedEmp.role}</div>
            <div><span className="font-semibold">Email:</span> {selectedEmp.email}</div>
            <div><span className="font-semibold">Mobile:</span> {selectedEmp.mobile}</div>
          </div>
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 text-xs space-y-2">
            <h4 className="font-bold text-[#003985]">MFA Information</h4>
            <div>
              <span className="font-semibold">MFA Status:</span>{' '}
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${MFA_BADGE[selectedEmp.mfaStatus]}`}>
                {selectedEmp.mfaStatus}
              </span>
            </div>
            <div><span className="font-semibold">Enforcement Required:</span> {selectedEmp.mfaRequired ? 'Yes' : 'No'}</div>
            <div><span className="font-semibold">Configured Method:</span> {selectedEmp.mfaMethod}</div>
            <div><span className="font-semibold">Enrollment Date:</span> {selectedEmp.mfaEnrollmentDate ?? '—'}</div>
            <div><span className="font-semibold">Last Verification:</span> {selectedEmp.mfaLastVerification ?? '—'}</div>
            <div><span className="font-semibold">Registered Devices:</span> {selectedEmp.registeredDevices}</div>
          </div>
        </div>

        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4">
          <h4 className="mb-2 text-xs font-bold text-[#003985]">MFA History</h4>
          <div className="space-y-1.5 text-xs">
            {selectedEmp.mfaHistory.length === 0 ? (
              <div className="text-[#555555]">No MFA events recorded yet.</div>
            ) : (
              selectedEmp.mfaHistory.map((h) => (
                <div key={h.id} className="flex justify-between rounded border border-[#EFEFEF] px-3 py-2">
                  <span>{h.action} ({h.method}){h.reason ? ` — ${h.reason}` : ''}</span>
                  <span className="text-[#555555]">{h.date} by {h.performedBy}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* MFA Dashboard Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Total Users', val: employees.length, filter: 'All' },
          { label: 'MFA Enabled', val: enabledCount, filter: 'Enabled' },
          { label: 'MFA Disabled', val: disabledCount, filter: 'Disabled' },
          { label: 'Pending Enrollment', val: pendingCount, filter: 'Pending Enrollment' },
          { label: 'Enforcement Required', val: reqCount, filter: 'Enforcement Required' },
          { label: 'MFA Adoption %', val: `${adoptionPct}%`, filter: 'Enabled' },
        ].map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => {
              setTab('register');
              setStatusFilter(c.filter);
              setPage(1);
            }}
            className="rounded-[8px] border border-[#D4D4D4] bg-white p-3 text-left transition hover:border-[#003985]"
          >
            <div className="text-[11px] font-semibold uppercase text-[#555555]">{c.label}</div>
            <div className="mt-1 text-xl font-bold text-[#003985]">{c.val}</div>
          </button>
        ))}
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#D4D4D4] pb-2">
        {(
          [
            ['register', 'Employee MFA Register'],
            ['methods', 'Authentication Methods'],
            ['enforcement', 'MFA Enforcement'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              tab === id ? 'bg-[#003985] text-white' : 'border border-[#D4D4D4] bg-white text-[#003985]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'register' && (
        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative w-64">
              <Search size={14} className="absolute left-2.5 top-2 text-[#777777]" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search employee..."
                className="h-8 w-full rounded-md border border-[#D4D4D4] pl-8 pr-2 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
            >
              {['All', 'Enabled', 'Disabled', 'Pending Enrollment', 'Enforcement Required'].map((s) => (
                <option key={s} value={s}>{s === 'All' ? 'All MFA Statuses' : s}</option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto rounded-[6px] border border-[#D4D4D4]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F3F3F3] text-[11px] font-semibold uppercase text-[#555555]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2">Emp ID</th>
                  <th className="px-3 py-2">Employee Name</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">Required</th>
                  <th className="px-3 py-2">MFA Status</th>
                  <th className="px-3 py-2">Method</th>
                  <th className="px-3 py-2">Devices</th>
                  <th className="px-2 py-2 w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF]">
                {paged.map((emp) => (
                  <tr key={emp.id} className="hover:bg-[#F9FAFB]">
                    <td className="px-3 py-2 font-semibold text-[#003985]">{emp.id}</td>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => setSelectedEmpId(emp.id)}
                        className="font-semibold text-[#003985] hover:underline"
                      >
                        {emp.name}
                      </button>
                    </td>
                    <td className="px-3 py-2 text-[#555555]">{emp.role}</td>
                    <td className="px-3 py-2">{emp.mfaRequired ? 'Yes' : 'Optional'}</td>
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${MFA_BADGE[emp.mfaStatus]}`}>
                        {emp.mfaStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-[#555555]">{emp.mfaMethod}</td>
                    <td className="px-3 py-2 text-[#555555]">{emp.registeredDevices}</td>
                    <td className="relative px-2 py-2">
                      <button
                        type="button"
                        onClick={() => setOpenMenuId(openMenuId === emp.id ? null : emp.id)}
                        className="rounded p-1 hover:bg-[#EFEFEF]"
                      >
                        <MoreVertical size={14} />
                      </button>
                      {openMenuId === emp.id && (
                        <div className="absolute right-6 top-7 z-30 w-44 rounded-md border border-[#D4D4D4] bg-white py-1 shadow-lg">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              setSelectedEmpId(emp.id);
                            }}
                            className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]"
                          >
                            View MFA Details
                          </button>
                          {emp.mfaStatus !== 'Enabled' && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setEnrollTarget(emp);
                              }}
                              className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]"
                            >
                              Enable MFA
                            </button>
                          )}
                          {emp.mfaStatus === 'Enabled' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setDisableTarget(emp);
                                }}
                                className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]"
                              >
                                Disable MFA
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setResetTarget(emp);
                                }}
                                className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]"
                              >
                                Reset MFA Enrollment
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              toggleRequireMfa(emp.id, !emp.mfaRequired);
                            }}
                            className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]"
                          >
                            {emp.mfaRequired ? 'Remove Requirement' : 'Require MFA Enrollment'}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-[#555555]">
            <span>{filtered.length} employees</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded border border-[#D4D4D4] px-2.5 py-1 disabled:opacity-40"
              >
                Previous
              </button>
              <span>{page} / {totalPages}</span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border border-[#D4D4D4] px-2.5 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'methods' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              title: 'Authenticator Application',
              icon: <ShieldCheck size={16} className="text-[#003985]" />,
              enabled: mfaMethods.authenticatorApp.enabled,
              toggle: () =>
                updateMfaMethods({
                  ...mfaMethods,
                  authenticatorApp: { ...mfaMethods.authenticatorApp, enabled: !mfaMethods.authenticatorApp.enabled },
                }),
              details: 'TOTP verification via Authenticator App (Simulation Only).',
            },
            {
              title: 'Email OTP',
              icon: <Mail size={16} className="text-[#ED691D]" />,
              enabled: mfaMethods.emailOtp.enabled,
              toggle: () =>
                updateMfaMethods({
                  ...mfaMethods,
                  emailOtp: { ...mfaMethods.emailOtp, enabled: !mfaMethods.emailOtp.enabled },
                }),
              details: `Validity: ${mfaMethods.emailOtp.validityMinutes}m · Max ${mfaMethods.emailOtp.maxAttempts} attempts (Simulation Only).`,
            },
            {
              title: 'SMS OTP',
              icon: <Smartphone size={16} className="text-emerald-600" />,
              enabled: mfaMethods.smsOtp.enabled,
              toggle: () =>
                updateMfaMethods({
                  ...mfaMethods,
                  smsOtp: { ...mfaMethods.smsOtp, enabled: !mfaMethods.smsOtp.enabled },
                }),
              details: `Validity: ${mfaMethods.smsOtp.validityMinutes}m · Max ${mfaMethods.smsOtp.maxAttempts} attempts (Simulation Only).`,
            },
          ].map((m) => (
            <div key={m.title} className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-[#003985]">
                  {m.icon} {m.title}
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    m.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {m.enabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              <p className="text-xs text-[#555555]">{m.details}</p>
              <button
                type="button"
                onClick={m.toggle}
                className="rounded-md border border-[#D4D4D4] px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F4F6F9]"
              >
                {m.enabled ? 'Disable Method' : 'Enable Method'}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'enforcement' && (
        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-4">
          <h3 className="text-sm font-bold text-[#003985]">MFA Enforcement Policy</h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
            {(['Optional', 'Mandatory for All Users', 'Role-Based Enforcement'] as const).map((mode) => (
              <label
                key={mode}
                className={`flex cursor-pointer items-center gap-2 rounded-md border p-3 ${
                  enfDraft.mode === mode ? 'border-[#003985] bg-blue-50/50' : 'border-[#D4D4D4]'
                }`}
              >
                <input
                  type="radio"
                  name="mfaMode"
                  checked={enfDraft.mode === mode}
                  onChange={() => setEnfDraft({ ...enfDraft, mode })}
                />
                <span className="font-semibold text-[#003985]">{mode}</span>
              </label>
            ))}
          </div>

          {enfDraft.mode === 'Role-Based Enforcement' && (
            <div className="space-y-2 rounded-md border border-[#E5E5E5] p-3 text-xs">
              <div className="font-semibold text-[#003985]">Select Roles Requiring MFA:</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ALL_ROLES.map((r) => {
                  const checked = enfDraft.enforcedRoles.includes(r);
                  return (
                    <label key={r} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setEnfDraft({
                            ...enfDraft,
                            enforcedRoles: e.target.checked
                              ? [...enfDraft.enforcedRoles, r]
                              : enfDraft.enforcedRoles.filter((x) => x !== r),
                          })
                        }
                      />
                      <span>{r}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={enfDraft.alwaysRequireForAdmins}
              onChange={(e) => setEnfDraft({ ...enfDraft, alwaysRequireForAdmins: e.target.checked })}
            />
            <span>Always require MFA for Company Administrator accounts</span>
          </label>

          <button
            type="button"
            onClick={() => updateMfaEnforcement(enfDraft)}
            className="rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#d85b14]"
          >
            Save Enforcement Policy
          </button>
        </div>
      )}

      {/* Enable MFA Modal */}
      {enrollTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Enable MFA — {enrollTarget.name}</h4>
              <button type="button" onClick={() => setEnrollTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Authentication Method</span>
                <select
                  value={enrollMethod}
                  onChange={(e) => setEnrollMethod(e.target.value as MfaMethod)}
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                >
                  <option value="Authenticator App">Authenticator App</option>
                  <option value="Email OTP">Email OTP</option>
                  <option value="SMS OTP">SMS OTP</option>
                </select>
              </label>
              <div className="flex items-center gap-3 rounded border border-[#E5E5E5] bg-white p-3">
                <QrCode size={40} className="text-[#003985]" />
                <div>
                  <div className="font-semibold text-[#003985]">Simulated Verification</div>
                  <div className="text-[11px] text-[#555555]">Enter sample OTP code <strong>123456</strong> to verify enrollment.</div>
                </div>
              </div>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Verification Code *</span>
                <input
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="123456"
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEnrollTarget(null)}
                  className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (otpCode.trim() !== '123456') {
                      pushToast('error', 'Invalid simulated OTP. Use 123456.');
                      return;
                    }
                    enrollEmployeeMfa(enrollTarget.id, enrollMethod);
                    setEnrollTarget(null);
                    setOtpCode('');
                  }}
                  className="rounded-lg bg-[#ED691D] px-3.5 py-1.5 font-semibold text-white"
                >
                  Complete Enrollment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Disable MFA Modal */}
      {disableTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Disable MFA — {disableTarget.name}</h4>
              <button type="button" onClick={() => setDisableTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <div className="rounded bg-white p-2.5 border border-[#E5E5E5]">
                Current Method: <strong>{disableTarget.mfaMethod}</strong>
              </div>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Reason *</span>
                <input
                  value={disableReason}
                  onChange={(e) => setDisableReason(e.target.value)}
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDisableTarget(null)}
                  className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!disableReason.trim()}
                  onClick={() => {
                    disableEmployeeMfa(disableTarget.id, disableReason.trim());
                    setDisableTarget(null);
                    setDisableReason('');
                  }}
                  className="rounded-lg bg-red-600 px-3.5 py-1.5 font-semibold text-white disabled:opacity-50"
                >
                  Disable MFA
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reset MFA Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Reset MFA Enrollment — {resetTarget.name}</h4>
              <button type="button" onClick={() => setResetTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <p>This will clear the employee's current MFA enrollment and require re-enrollment if policy mandates it.</p>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Reset Reason *</span>
                <input
                  value={resetReason}
                  onChange={(e) => setResetReason(e.target.value)}
                  placeholder="e.g. Lost phone"
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!resetReason.trim()}
                  onClick={() => {
                    resetEmployeeMfa(resetTarget.id, resetReason.trim());
                    setResetTarget(null);
                    setResetReason('');
                  }}
                  className="rounded-lg bg-[#ED691D] px-3.5 py-1.5 font-semibold text-white disabled:opacity-50"
                >
                  Confirm Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
