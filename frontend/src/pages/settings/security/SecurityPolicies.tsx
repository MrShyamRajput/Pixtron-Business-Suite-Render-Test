import { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Trash2, Unlock, X } from 'lucide-react';
import { useSecurity } from './securityStore';
import {
  type EmployeeSecurityRecord,
  type IpRestrictionEntry,
  type LoginAttemptPolicy,
  type SessionTimeoutPolicy,
  isValidIpOrCidr,
} from './securityTypes';

type PolicyArea = 'login' | 'lockout' | 'timeout' | 'alerts' | 'mfa' | 'ip';

export function SecurityPolicies() {
  const {
    sectionFilter,
    setSectionFilter,
    employees,
    loginAttemptPolicy,
    sessionTimeoutPolicy,
    loginAlertRules,
    alerts,
    mfaEnforcement,
    ipRestrictions,
    navigateTo,
    updateLoginAttemptPolicy,
    simulateLoginAttempt,
    unlockAccount,
    resetFailedAttempts,
    updateSessionTimeoutPolicy,
    updateLoginAlertRules,
    acknowledgeAlert,
    resolveAlert,
    toggleIpRestrictionsEnabled,
    upsertIpEntry,
    toggleIpEntryStatus,
    removeIpEntry,
    pushToast,
  } = useSecurity();

  const [area, setArea] = useState<PolicyArea>('login');
  const [loginDraft, setLoginDraft] = useState<LoginAttemptPolicy>(loginAttemptPolicy);
  const [timeoutDraft, setTimeoutDraft] = useState<SessionTimeoutPolicy>(sessionTimeoutPolicy);

  // Login simulation
  const [simEmpId, setSimEmpId] = useState('EMP-008');
  const [simResult, setSimResult] = useState<'Success' | 'Failure'>('Failure');

  // Lockout details & unlock modal
  const [lockoutEmp, setLockoutEmp] = useState<EmployeeSecurityRecord | null>(null);
  const [unlockTarget, setUnlockTarget] = useState<EmployeeSecurityRecord | null>(null);
  const [unlockReason, setUnlockReason] = useState('');

  // IP modals
  const [ipModalOpen, setIpModalOpen] = useState(false);
  const [editingIp, setEditingIp] = useState<IpRestrictionEntry | null>(null);
  const [ipVal, setIpVal] = useState('');
  const [ipType, setIpType] = useState<'Allow' | 'Block'>('Allow');
  const [ipDesc, setIpDesc] = useState('');
  const [ipStatus, setIpStatus] = useState<'Active' | 'Disabled'>('Active');
  const [ipEnableWarn, setIpEnableWarn] = useState(false);

  useEffect(() => {
    if (
      sectionFilter === 'login' ||
      sectionFilter === 'lockout' ||
      sectionFilter === 'timeout' ||
      sectionFilter === 'alerts' ||
      sectionFilter === 'mfa' ||
      sectionFilter === 'ip'
    ) {
      setArea(sectionFilter);
      setSectionFilter('');
    }
  }, [sectionFilter, setSectionFilter]);

  useEffect(() => setLoginDraft(loginAttemptPolicy), [loginAttemptPolicy]);
  useEffect(() => setTimeoutDraft(sessionTimeoutPolicy), [sessionTimeoutPolicy]);

  const lockoutRows = employees.filter((e) => e.accountStatus === 'Locked' || e.failedAttempts > 0);

  const handleSaveIp = () => {
    if (!isValidIpOrCidr(ipVal)) {
      pushToast('error', 'Enter a valid IPv4, IPv6, or CIDR address.');
      return;
    }
    if (!ipDesc.trim()) {
      pushToast('error', 'Description is required.');
      return;
    }
    upsertIpEntry(
      {
        ipOrRange: ipVal.trim(),
        description: ipDesc.trim(),
        restrictionType: ipType,
        status: ipStatus,
      },
      editingIp?.id
    );
    setIpModalOpen(false);
    setEditingIp(null);
    setIpVal('');
    setIpDesc('');
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-[#D4D4D4] pb-2">
        {(
          [
            ['login', 'Login Attempt Policy'],
            ['lockout', 'Account Lockout Management'],
            ['timeout', 'Session Timeout Policy'],
            ['alerts', 'Login Alerts'],
            ['mfa', 'MFA Enforcement Summary'],
            ['ip', 'IP & Network Restrictions'],
          ] as Array<[PolicyArea, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setArea(id)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              area === id ? 'bg-[#003985] text-white' : 'border border-[#D4D4D4] bg-white text-[#003985]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 1. LOGIN ATTEMPT POLICY */}
      {area === 'login' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-3 lg:col-span-7">
            <h3 className="text-sm font-bold text-[#003985]">Login Attempt Policy</h3>
            <label className="flex items-center justify-between text-xs">
              <span>Enable Login Attempt Protection</span>
              <input
                type="checkbox"
                checked={loginDraft.enabled}
                onChange={(e) => setLoginDraft({ ...loginDraft, enabled: e.target.checked })}
              />
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-[#555555]">Max Failed Attempts</span>
                <input
                  type="number"
                  min={1}
                  value={loginDraft.maxFailedAttempts}
                  onChange={(e) => setLoginDraft({ ...loginDraft, maxFailedAttempts: Number(e.target.value) })}
                  className="h-8 w-full rounded border border-[#D4D4D4] px-2"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#555555]">Tracking Period (min)</span>
                <input
                  type="number"
                  min={1}
                  value={loginDraft.trackingPeriodMinutes}
                  onChange={(e) => setLoginDraft({ ...loginDraft, trackingPeriodMinutes: Number(e.target.value) })}
                  className="h-8 w-full rounded border border-[#D4D4D4] px-2"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#555555]">Lockout Duration (min)</span>
                <input
                  type="number"
                  min={1}
                  value={loginDraft.lockoutDurationMinutes}
                  onChange={(e) => setLoginDraft({ ...loginDraft, lockoutDurationMinutes: Number(e.target.value) })}
                  className="h-8 w-full rounded border border-[#D4D4D4] px-2"
                />
              </label>
            </div>
            <label className="flex items-center justify-between text-xs">
              <span>Enable Temporary Lockout</span>
              <input
                type="checkbox"
                checked={loginDraft.enableTemporaryLockout}
                onChange={(e) => setLoginDraft({ ...loginDraft, enableTemporaryLockout: e.target.checked })}
              />
            </label>
            <button
              type="button"
              onClick={() => updateLoginAttemptPolicy(loginDraft)}
              className="rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#d85b14]"
            >
              Save Policy
            </button>
          </div>

          {/* Simulation Panel */}
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-3 lg:col-span-5">
            <h3 className="text-sm font-bold text-[#003985]">Login Attempt Simulation</h3>
            <p className="text-[11px] text-[#555555]">
              Simulate login successes or failures to test account lockout and alert generation.
            </p>
            <label className="block text-xs">
              <span className="mb-1 block font-semibold text-[#003985]">Employee</span>
              <select
                value={simEmpId}
                onChange={(e) => setSimEmpId(e.target.value)}
                className="h-8 w-full rounded border border-[#D4D4D4] px-2 text-xs"
              >
                {employees.slice(0, 15).map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({e.id}) — {e.failedAttempts} fails · {e.accountStatus}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs">
              <span className="mb-1 block font-semibold text-[#003985]">Simulated Login Result</span>
              <select
                value={simResult}
                onChange={(e) => setSimResult(e.target.value as 'Success' | 'Failure')}
                className="h-8 w-full rounded border border-[#D4D4D4] px-2 text-xs"
              >
                <option value="Failure">Failure</option>
                <option value="Success">Success</option>
              </select>
            </label>
            <button
              type="button"
              onClick={() => simulateLoginAttempt(simEmpId, simResult)}
              className="rounded-lg bg-[#003985] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#002c66]"
            >
              Run Simulation
            </button>
          </div>
        </div>
      )}

      {/* 2. ACCOUNT LOCKOUT MANAGEMENT */}
      {area === 'lockout' && (
        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-3">
          {lockoutEmp ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setLockoutEmp(null)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#D4D4D4] px-2.5 py-1 text-xs font-semibold text-[#003985]"
                >
                  <ArrowLeft size={14} /> Back
                </button>
                <h3 className="text-sm font-bold text-[#003985]">
                  Lockout Details — {lockoutEmp.name} ({lockoutEmp.id})
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
                <div className="rounded border border-[#E5E5E5] p-3 space-y-1">
                  <div><strong>Status:</strong> {lockoutEmp.accountStatus}</div>
                  <div><strong>Failed Attempts:</strong> {lockoutEmp.failedAttempts} / {loginAttemptPolicy.maxFailedAttempts}</div>
                  <div><strong>Last Failed:</strong> {lockoutEmp.lastFailedAttempt ?? '—'}</div>
                  <div><strong>Lockout Until:</strong> {lockoutEmp.lockoutUntil ?? '—'}</div>
                </div>
                <div className="rounded border border-[#E5E5E5] p-3 space-y-1">
                  <div className="font-bold text-[#003985]">Failed Login Timeline</div>
                  {lockoutEmp.failedLoginTimeline.map((f) => (
                    <div key={f.id} className="text-[11px] text-[#555555]">
                      {f.timestamp} · {f.ipAddress} · {f.reason}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <h3 className="text-sm font-bold text-[#003985]">Account Lockout Register</h3>
              <div className="overflow-x-auto rounded-[6px] border border-[#D4D4D4]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F3F3F3] text-[11px] font-semibold uppercase text-[#555555]">
                    <tr className="divide-x divide-[#D4D4D4]">
                      <th className="px-3 py-2">Emp ID</th>
                      <th className="px-3 py-2">Employee</th>
                      <th className="px-3 py-2">Failed / Max</th>
                      <th className="px-3 py-2">Last Failed</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEF]">
                    {lockoutRows.map((emp) => (
                      <tr key={emp.id}>
                        <td className="px-3 py-2 font-semibold text-[#003985]">{emp.id}</td>
                        <td className="px-3 py-2">
                          <button type="button" onClick={() => setLockoutEmp(emp)} className="font-semibold text-[#003985] hover:underline">
                            {emp.name}
                          </button>
                        </td>
                        <td className="px-3 py-2">{emp.failedAttempts} / {loginAttemptPolicy.maxFailedAttempts}</td>
                        <td className="px-3 py-2 text-[#555555]">{emp.lastFailedAttempt ?? '—'}</td>
                        <td className="px-3 py-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              emp.accountStatus === 'Locked' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {emp.accountStatus}
                          </span>
                        </td>
                        <td className="px-3 py-2 space-x-1.5">
                          {emp.accountStatus === 'Locked' && (
                            <button
                              type="button"
                              onClick={() => setUnlockTarget(emp)}
                              className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              <Unlock size={11} /> Unlock
                            </button>
                          )}
                          {emp.failedAttempts > 0 && (
                            <button
                              type="button"
                              onClick={() => resetFailedAttempts(emp.id)}
                              className="rounded border border-[#D4D4D4] px-2 py-1 text-[11px] font-semibold text-[#003985]"
                            >
                              Reset Counter
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* 3. SESSION TIMEOUT POLICY */}
      {area === 'timeout' && (
        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-[#003985]">Session Timeout & Concurrency Policy</h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2.5 rounded border border-[#E5E5E5] p-3">
              <label className="flex items-center justify-between">
                <span>Idle Session Timeout Enabled</span>
                <input
                  type="checkbox"
                  checked={timeoutDraft.idleTimeoutEnabled}
                  onChange={(e) => setTimeoutDraft({ ...timeoutDraft, idleTimeoutEnabled: e.target.checked })}
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#555555]">Idle Timeout (minutes)</span>
                <input
                  type="number"
                  value={timeoutDraft.idleTimeoutMinutes}
                  onChange={(e) => setTimeoutDraft({ ...timeoutDraft, idleTimeoutMinutes: Number(e.target.value) })}
                  className="h-8 w-full rounded border border-[#D4D4D4] px-2"
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Automatic Logout After Idle Timeout</span>
                <input
                  type="checkbox"
                  checked={timeoutDraft.autoLogoutOnIdle}
                  onChange={(e) => setTimeoutDraft({ ...timeoutDraft, autoLogoutOnIdle: e.target.checked })}
                />
              </label>
            </div>

            <div className="space-y-2.5 rounded border border-[#E5E5E5] p-3">
              <label className="flex items-center justify-between">
                <span>Maximum Session Duration Enabled</span>
                <input
                  type="checkbox"
                  checked={timeoutDraft.maxDurationEnabled}
                  onChange={(e) => setTimeoutDraft({ ...timeoutDraft, maxDurationEnabled: e.target.checked })}
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#555555]">Max Duration (hours)</span>
                <input
                  type="number"
                  value={timeoutDraft.maxDurationHours}
                  onChange={(e) => setTimeoutDraft({ ...timeoutDraft, maxDurationHours: Number(e.target.value) })}
                  className="h-8 w-full rounded border border-[#D4D4D4] px-2"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#555555]">Max Concurrent Sessions</span>
                <input
                  type="number"
                  value={timeoutDraft.maxConcurrentSessions}
                  onChange={(e) => setTimeoutDraft({ ...timeoutDraft, maxConcurrentSessions: Number(e.target.value) })}
                  className="h-8 w-full rounded border border-[#D4D4D4] px-2"
                />
              </label>
            </div>
          </div>
          <button
            type="button"
            onClick={() => updateSessionTimeoutPolicy(timeoutDraft)}
            className="rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#d85b14]"
          >
            Save Timeout Policy
          </button>
        </div>
      )}

      {/* 4. LOGIN ALERTS */}
      {area === 'alerts' && (
        <div className="space-y-4">
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#003985]">Alert History</h3>
            <div className="overflow-x-auto rounded-[6px] border border-[#D4D4D4]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F3F3F3] text-[11px] font-semibold uppercase text-[#555555]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className="px-3 py-2">Alert ID</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Employee</th>
                    <th className="px-3 py-2">Severity</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFEF]">
                  {alerts.map((a) => (
                    <tr key={a.id}>
                      <td className="px-3 py-2 font-semibold text-[#003985]">{a.id}</td>
                      <td className="px-3 py-2">{a.alertType}</td>
                      <td className="px-3 py-2">{a.employeeName}</td>
                      <td className="px-3 py-2">{a.severity}</td>
                      <td className="px-3 py-2 font-semibold">{a.status}</td>
                      <td className="px-3 py-2 space-x-1.5">
                        {a.status === 'New' && (
                          <button
                            type="button"
                            onClick={() => acknowledgeAlert(a.id)}
                            className="rounded bg-amber-500 px-2 py-1 text-[11px] font-semibold text-white"
                          >
                            Acknowledge
                          </button>
                        )}
                        {a.status !== 'Resolved' && (
                          <button
                            type="button"
                            onClick={() => resolveAlert(a.id)}
                            className="rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white"
                          >
                            Resolve
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-2">
            <h3 className="text-sm font-bold text-[#003985]">Alert Notification Rules</h3>
            <div className="divide-y divide-[#EFEFEF] text-xs">
              {loginAlertRules.map((rule) => (
                <div key={rule.id} className="flex items-center justify-between py-2">
                  <div>
                    <div className="font-semibold text-[#003985]">{rule.alertType}</div>
                    <div className="text-[11px] text-[#555555]">
                      {rule.severity} · {rule.recipient} · {rule.channel}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={rule.enabled}
                    onChange={(e) =>
                      updateLoginAlertRules(
                        loginAlertRules.map((r) => (r.id === rule.id ? { ...r, enabled: e.target.checked } : r))
                      )
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. MFA ENFORCEMENT SUMMARY */}
      {area === 'mfa' && (
        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#003985]">MFA Enforcement Summary</h3>
            <button
              type="button"
              onClick={() => navigateTo('Multi-Factor Authentication')}
              className="rounded-lg bg-[#ED691D] px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              Manage MFA Policy
            </button>
          </div>
          <div><strong>Current Mode:</strong> {mfaEnforcement.mode}</div>
          <div><strong>Enforced Roles:</strong> {mfaEnforcement.enforcedRoles.join(', ') || 'None'}</div>
          <div><strong>Employees Covered:</strong> {employees.filter((e) => e.mfaRequired).length}</div>
          <div><strong>Enrolled:</strong> {employees.filter((e) => e.mfaRequired && e.mfaStatus === 'Enabled').length}</div>
          <div><strong>Pending Enrollment:</strong> {employees.filter((e) => e.mfaRequired && e.mfaStatus !== 'Enabled').length}</div>
        </div>
      )}

      {/* 6. IP & NETWORK RESTRICTIONS */}
      {area === 'ip' && (
        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#003985]">IP & Network Restrictions (Simulation Only)</h3>
              <p className="text-xs text-[#555555]">Status: {ipRestrictions.enabled ? 'Enabled' : 'Disabled'} · {ipRestrictions.mode}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!ipRestrictions.enabled) {
                    setIpEnableWarn(true);
                  } else {
                    toggleIpRestrictionsEnabled(false);
                  }
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  ipRestrictions.enabled
                    ? 'border border-red-300 bg-red-50 text-red-700'
                    : 'bg-[#003985] text-white'
                }`}
              >
                {ipRestrictions.enabled ? 'Disable Restrictions' : 'Enable Restrictions'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingIp(null);
                  setIpVal('');
                  setIpDesc('');
                  setIpType('Allow');
                  setIpStatus('Active');
                  setIpModalOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#ED691D] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Plus size={13} /> Add IP Address
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-[6px] border border-[#D4D4D4]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F3F3F3] text-[11px] font-semibold uppercase text-[#555555]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2">IP ID</th>
                  <th className="px-3 py-2">IP / Range</th>
                  <th className="px-3 py-2">Description</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF]">
                {ipRestrictions.entries.map((e) => (
                  <tr key={e.id}>
                    <td className="px-3 py-2 font-semibold text-[#003985]">{e.id}</td>
                    <td className="px-3 py-2 font-mono">{e.ipOrRange}</td>
                    <td className="px-3 py-2 text-[#555555]">{e.description}</td>
                    <td className="px-3 py-2">{e.restrictionType}</td>
                    <td className="px-3 py-2">{e.status}</td>
                    <td className="px-3 py-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleIpEntryStatus(e.id)}
                        className="rounded border border-[#D4D4D4] px-2 py-0.5 text-[11px]"
                      >
                        {e.status === 'Active' ? 'Disable' : 'Enable'}
                      </button>
                      <button type="button" onClick={() => removeIpEntry(e.id)} className="text-red-600">
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Unlock Account Modal */}
      {unlockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Unlock Account — {unlockTarget.name}</h4>
              <button type="button" onClick={() => setUnlockTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <p>Unlocking will set status to Active and reset failed attempts while preserving history.</p>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Unlock Reason *</span>
                <input
                  value={unlockReason}
                  onChange={(e) => setUnlockReason(e.target.value)}
                  placeholder="e.g. Identity verified by HR"
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setUnlockTarget(null)}
                  className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!unlockReason.trim()}
                  onClick={() => {
                    unlockAccount(unlockTarget.id, unlockReason.trim());
                    setUnlockTarget(null);
                    setUnlockReason('');
                  }}
                  className="rounded-lg bg-emerald-600 px-3.5 py-1.5 font-semibold text-white disabled:opacity-50"
                >
                  Confirm Unlock
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add IP Modal */}
      {ipModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">{editingIp ? 'Edit IP Rule' : 'Add IP Address'}</h4>
              <button type="button" onClick={() => setIpModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">IP Address / CIDR *</span>
                <input
                  value={ipVal}
                  onChange={(e) => setIpVal(e.target.value)}
                  placeholder="e.g. 103.24.112.0/24"
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Restriction Type</span>
                <select
                  value={ipType}
                  onChange={(e) => setIpType(e.target.value as 'Allow' | 'Block')}
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                >
                  <option value="Allow">Allow</option>
                  <option value="Block">Block</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Description *</span>
                <input
                  value={ipDesc}
                  onChange={(e) => setIpDesc(e.target.value)}
                  placeholder="e.g. Pune HQ VPN"
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIpModalOpen(false)}
                  className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveIp}
                  className="rounded-lg bg-[#ED691D] px-3.5 py-1.5 font-semibold text-white"
                >
                  Save IP Rule
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Enable IP Warning Modal */}
      {ipEnableWarn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-amber-600 px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Enable IP Restrictions?</h4>
              <button type="button" onClick={() => setIpEnableWarn(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <p>
                Warning: An incorrect allowlist could block legitimate access. (This is a frontend configuration
                simulation.)
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIpEnableWarn(false)}
                  className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleIpRestrictionsEnabled(true);
                    setIpEnableWarn(false);
                  }}
                  className="rounded-lg bg-[#ED691D] px-3.5 py-1.5 font-semibold text-white"
                >
                  Confirm Enable
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
