import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  MoreVertical,
  RotateCcw,
  Save,
  Search,
  X,
} from 'lucide-react';
import { useSecurity } from './securityStore';
import {
  type EmployeeSecurityRecord,
  type PasswordPolicyConfig,
  computeDaysRemaining,
  computeExpiryDate,
} from './securityTypes';

type SubView = 'policy' | 'status' | 'requests' | 'change';

const PWD_BADGE: Record<string, string> = {
  Active: 'bg-emerald-100 text-emerald-700',
  'Expiring Soon': 'bg-amber-100 text-amber-800',
  Expired: 'bg-red-100 text-red-700',
  'Reset Required': 'bg-purple-100 text-purple-700',
};

export function PasswordManagement() {
  const {
    sectionFilter,
    setSectionFilter,
    employees,
    passwordPolicy,
    resetRequests,
    updatePasswordPolicy,
    resetPasswordPolicyToDefault,
    adminResetPassword,
    requirePasswordChange,
    changeOwnPassword,
    updateResetRequestStatus,
    pushToast,
  } = useSecurity();

  const [subView, setSubView] = useState<SubView>('status');
  const [selectedEmpId, setSelectedEmpId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Filters for Employee Password Status
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Policy edit state
  const [editingPolicy, setEditingPolicy] = useState(false);
  const [draftPolicy, setDraftPolicy] = useState<PasswordPolicyConfig>(passwordPolicy);
  const [policyError, setPolicyError] = useState('');
  const [confirmResetDefault, setConfirmResetDefault] = useState(false);

  // Admin Reset Modal
  const [resetTarget, setResetTarget] = useState<EmployeeSecurityRecord | null>(null);
  const [resetMethod, setResetMethod] = useState<'Simulated Reset Link' | 'Force Change on Next Login'>(
    'Simulated Reset Link'
  );
  const [resetReason, setResetReason] = useState('');
  const [resetRemarks, setResetRemarks] = useState('');

  // Change Password Form
  const [cpEmpId, setCpEmpId] = useState('EMP-001');
  const [currPwd, setCurrPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  useEffect(() => {
    if (sectionFilter === 'policy' || sectionFilter === 'status' || sectionFilter === 'requests' || sectionFilter === 'change') {
      setSubView(sectionFilter);
      setSectionFilter('');
    } else if (sectionFilter === 'Expiring Soon') {
      setSubView('status');
      setStatusFilter('Expiring Soon');
      setSectionFilter('');
    }
  }, [sectionFilter, setSectionFilter]);

  useEffect(() => {
    setDraftPolicy(passwordPolicy);
  }, [passwordPolicy]);

  const departments = useMemo(() => ['All', ...Array.from(new Set(employees.map((e) => e.department)))], [employees]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (deptFilter !== 'All' && e.department !== deptFilter) return false;
      if (statusFilter !== 'All' && e.passwordStatus !== statusFilter) return false;
      if (q && !e.name.toLowerCase().includes(q) && !e.id.toLowerCase().includes(q) && !e.email.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [employees, deptFilter, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / pageSize));
  const pagedEmployees = filteredEmployees.slice((page - 1) * pageSize, page * pageSize);

  const selectedEmp = employees.find((e) => e.id === selectedEmpId) ?? null;

  const validateAndSavePolicy = () => {
    if (draftPolicy.minLength < 8) {
      setPolicyError('Minimum password length must be at least 8 characters.');
      return;
    }
    if (draftPolicy.maxLength < draftPolicy.minLength) {
      setPolicyError('Maximum password length must be greater than or equal to minimum length.');
      return;
    }
    if (draftPolicy.expiryEnabled && draftPolicy.validityDays < 7) {
      setPolicyError('Password validity period must be at least 7 days.');
      return;
    }
    setPolicyError('');
    updatePasswordPolicy(draftPolicy);
    setEditingPolicy(false);
  };

  // Password strength checks for Change Password
  const pwdChecks = [
    { label: `At least ${passwordPolicy.minLength} characters`, ok: newPwd.length >= passwordPolicy.minLength },
    { label: 'Contains uppercase letter', ok: !passwordPolicy.requireUppercase || /[A-Z]/.test(newPwd) },
    { label: 'Contains lowercase letter', ok: !passwordPolicy.requireLowercase || /[a-z]/.test(newPwd) },
    { label: 'Contains number', ok: !passwordPolicy.requireNumbers || /\d/.test(newPwd) },
    { label: 'Contains special character', ok: !passwordPolicy.requireSpecialChars || /[^A-Za-z0-9]/.test(newPwd) },
  ];
  const passedChecks = pwdChecks.filter((c) => c.ok).length;
  const allChecksPassed = passedChecks === pwdChecks.length && newPwd.length > 0;

  const handleChangePassword = () => {
    if (currPwd !== 'Pixtron@123') {
      pushToast('error', 'Current password does not match simulated credential (hint: Pixtron@123).');
      return;
    }
    if (!allChecksPassed) {
      pushToast('error', 'New password does not meet configured complexity rules.');
      return;
    }
    if (newPwd === currPwd) {
      pushToast('error', 'New password must not be identical to current password.');
      return;
    }
    if (newPwd !== confirmPwd) {
      pushToast('error', 'New password and confirmation do not match.');
      return;
    }
    changeOwnPassword(cpEmpId);
    setCurrPwd('');
    setNewPwd('');
    setConfirmPwd('');
  };

  // Dedicated Employee Password Details Screen
  if (selectedEmp) {
    const expiry = computeExpiryDate(selectedEmp.lastPasswordChange, passwordPolicy.validityDays);
    const daysLeft = computeDaysRemaining(expiry);
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-[8px] border border-[#D4D4D4] bg-white p-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedEmpId(null)}
              className="inline-flex items-center gap-1 rounded-md border border-[#D4D4D4] px-2.5 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F4F6F9]"
            >
              <ArrowLeft size={14} /> Back
            </button>
            <div>
              <h3 className="text-sm font-bold text-[#003985]">
                {selectedEmp.name} ({selectedEmp.id})
              </h3>
              <p className="text-xs text-[#555555]">
                {selectedEmp.department} · {selectedEmp.designation} · {selectedEmp.role}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setResetTarget(selectedEmp)}
            className="rounded-lg bg-[#ED691D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#d85b14]"
          >
            Reset Password
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 text-xs space-y-2">
            <h4 className="font-bold text-[#003985]">Employee Information</h4>
            <div><span className="font-semibold">Employee ID:</span> {selectedEmp.id}</div>
            <div><span className="font-semibold">Name:</span> {selectedEmp.name}</div>
            <div><span className="font-semibold">Department:</span> {selectedEmp.department}</div>
            <div><span className="font-semibold">Designation:</span> {selectedEmp.designation}</div>
            <div><span className="font-semibold">Role:</span> {selectedEmp.role}</div>
            <div><span className="font-semibold">Email:</span> {selectedEmp.email}</div>
          </div>
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 text-xs space-y-2">
            <h4 className="font-bold text-[#003985]">Password Information</h4>
            <div>
              <span className="font-semibold">Status:</span>{' '}
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${PWD_BADGE[selectedEmp.passwordStatus]}`}>
                {selectedEmp.passwordStatus}
              </span>
            </div>
            <div><span className="font-semibold">Last Changed:</span> {selectedEmp.lastPasswordChange}</div>
            <div><span className="font-semibold">Expiry Date:</span> {passwordPolicy.expiryEnabled ? expiry : 'Never'}</div>
            <div><span className="font-semibold">Days Remaining:</span> {passwordPolicy.expiryEnabled ? `${daysLeft} days` : '—'}</div>
            <div>
              <span className="font-semibold">Policy Applied:</span> Min {passwordPolicy.minLength} chars ·{' '}
              {passwordPolicy.validityDays}d validity
            </div>
          </div>
        </div>

        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4">
          <h4 className="mb-2 text-xs font-bold text-[#003985]">Password Change & Reset History</h4>
          <div className="space-y-1.5 text-xs">
            {selectedEmp.passwordHistory.map((h) => (
              <div key={h.id} className="flex justify-between rounded border border-[#EFEFEF] px-3 py-2">
                <span>{h.method} — {h.maskedHash}</span>
                <span className="text-[#555555]">{h.changedAt} by {h.changedBy}</span>
              </div>
            ))}
            {selectedEmp.resetHistory.map((r) => (
              <div key={r.id} className="flex justify-between rounded border border-amber-200 bg-amber-50 px-3 py-2">
                <span>Admin Reset ({r.method}) — {r.reason}</span>
                <span className="text-[#555555]">{r.date} by {r.performedBy}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Internal View Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#D4D4D4] pb-2">
        {(
          [
            ['status', 'Employee Password Status'],
            ['policy', 'Password Policy'],
            ['requests', 'Password Reset Requests'],
            ['change', 'Change Password'],
          ] as Array<[SubView, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubView(id)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              subView === id
                ? 'bg-[#003985] text-white'
                : 'border border-[#D4D4D4] bg-white text-[#003985] hover:bg-[#F4F6F9]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 1. PASSWORD POLICY */}
      {subView === 'policy' && (
        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#003985]">Organization Password Policy</h3>
              <p className="text-xs text-[#555555]">
                Changes immediately recalculate password expiry statuses for all {employees.length} employees.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!editingPolicy ? (
                <>
                  <button
                    type="button"
                    onClick={() => setConfirmResetDefault(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F4F6F9]"
                  >
                    <RotateCcw size={13} /> Reset to Default
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingPolicy(true)}
                    className="rounded-lg bg-[#ED691D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#d85b14]"
                  >
                    Edit Policy
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftPolicy(passwordPolicy);
                      setPolicyError('');
                      setEditingPolicy(false);
                    }}
                    className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={validateAndSavePolicy}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#ED691D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#d85b14]"
                  >
                    <Save size={13} /> Save Policy
                  </button>
                </>
              )}
            </div>
          </div>

          {policyError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{policyError}</div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Complexity */}
            <div className="rounded-md border border-[#E5E5E5] p-3.5 space-y-2.5">
              <h4 className="text-xs font-bold text-[#003985]">Password Complexity Rules</h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#555555]">Min Length (≥ 8)</span>
                  <input
                    type="number"
                    disabled={!editingPolicy}
                    value={draftPolicy.minLength}
                    onChange={(e) => setDraftPolicy({ ...draftPolicy, minLength: Number(e.target.value) })}
                    className="h-8 w-full rounded border border-[#D4D4D4] px-2 text-xs disabled:bg-[#F4F6F9]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#555555]">Max Length</span>
                  <input
                    type="number"
                    disabled={!editingPolicy}
                    value={draftPolicy.maxLength}
                    onChange={(e) => setDraftPolicy({ ...draftPolicy, maxLength: Number(e.target.value) })}
                    className="h-8 w-full rounded border border-[#D4D4D4] px-2 text-xs disabled:bg-[#F4F6F9]"
                  />
                </label>
              </div>
              {(
                [
                  ['requireUppercase', 'Require Uppercase (A-Z)'],
                  ['requireLowercase', 'Require Lowercase (a-z)'],
                  ['requireNumbers', 'Require Numbers (0-9)'],
                  ['requireSpecialChars', 'Require Special Characters'],
                  ['preventUsername', 'Prevent Username in Password'],
                  ['preventCommonPasswords', 'Prevent Common Passwords'],
                ] as Array<[keyof PasswordPolicyConfig, string]>
              ).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between text-xs">
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    disabled={!editingPolicy}
                    checked={Boolean(draftPolicy[key])}
                    onChange={(e) => setDraftPolicy({ ...draftPolicy, [key]: e.target.checked })}
                  />
                </label>
              ))}
            </div>

            {/* Expiry & History */}
            <div className="rounded-md border border-[#E5E5E5] p-3.5 space-y-2.5">
              <h4 className="text-xs font-bold text-[#003985]">Expiry, History & Reset Rules</h4>
              <label className="flex items-center justify-between text-xs">
                <span>Password Expiry Enabled</span>
                <input
                  type="checkbox"
                  disabled={!editingPolicy}
                  checked={draftPolicy.expiryEnabled}
                  onChange={(e) => setDraftPolicy({ ...draftPolicy, expiryEnabled: e.target.checked })}
                />
              </label>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#555555]">Validity Period (days)</span>
                  <input
                    type="number"
                    disabled={!editingPolicy || !draftPolicy.expiryEnabled}
                    value={draftPolicy.validityDays}
                    onChange={(e) => setDraftPolicy({ ...draftPolicy, validityDays: Number(e.target.value) })}
                    className="h-8 w-full rounded border border-[#D4D4D4] px-2 text-xs disabled:bg-[#F4F6F9]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#555555]">Reminder Before (days)</span>
                  <input
                    type="number"
                    disabled={!editingPolicy || !draftPolicy.expiryEnabled}
                    value={draftPolicy.reminderDays}
                    onChange={(e) => setDraftPolicy({ ...draftPolicy, reminderDays: Number(e.target.value) })}
                    className="h-8 w-full rounded border border-[#D4D4D4] px-2 text-xs disabled:bg-[#F4F6F9]"
                  />
                </label>
              </div>
              <label className="flex items-center justify-between text-xs">
                <span>Prevent Password Reuse (Last {draftPolicy.rememberCount})</span>
                <input
                  type="checkbox"
                  disabled={!editingPolicy}
                  checked={draftPolicy.preventReuse}
                  onChange={(e) => setDraftPolicy({ ...draftPolicy, preventReuse: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between text-xs">
                <span>Allow Employee Self-Service Reset</span>
                <input
                  type="checkbox"
                  disabled={!editingPolicy}
                  checked={draftPolicy.allowSelfServiceReset}
                  onChange={(e) => setDraftPolicy({ ...draftPolicy, allowSelfServiceReset: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between text-xs">
                <span>Allow Administrator Reset</span>
                <input
                  type="checkbox"
                  disabled={!editingPolicy}
                  checked={draftPolicy.allowAdminReset}
                  onChange={(e) => setDraftPolicy({ ...draftPolicy, allowAdminReset: e.target.checked })}
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* 2. EMPLOYEE PASSWORD STATUS */}
      {subView === 'status' && (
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
                placeholder="Search employee ID, name, email..."
                className="h-8 w-full rounded-md border border-[#D4D4D4] pl-8 pr-2 text-xs"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={deptFilter}
                onChange={(e) => {
                  setDeptFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
              >
                {departments.map((d) => (
                  <option key={d} value={d}>{d === 'All' ? 'All Departments' : d}</option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
              >
                {['All', 'Active', 'Expiring Soon', 'Expired', 'Reset Required'].map((s) => (
                  <option key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-[6px] border border-[#D4D4D4]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F3F3F3] text-[11px] font-semibold uppercase text-[#555555]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2">Emp ID</th>
                  <th className="px-3 py-2">Employee Name</th>
                  <th className="px-3 py-2">Department</th>
                  <th className="px-3 py-2">Last Changed</th>
                  <th className="px-3 py-2">Expiry Date</th>
                  <th className="px-3 py-2">Days Left</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-2 py-2 w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF]">
                {pagedEmployees.map((emp) => {
                  const exp = computeExpiryDate(emp.lastPasswordChange, passwordPolicy.validityDays);
                  const days = computeDaysRemaining(exp);
                  return (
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
                      <td className="px-3 py-2 text-[#555555]">{emp.department}</td>
                      <td className="px-3 py-2 text-[#555555]">{emp.lastPasswordChange}</td>
                      <td className="px-3 py-2 text-[#555555]">{passwordPolicy.expiryEnabled ? exp : 'Never'}</td>
                      <td className="px-3 py-2 text-[#555555]">{passwordPolicy.expiryEnabled ? `${days}d` : '—'}</td>
                      <td className="px-3 py-2">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${PWD_BADGE[emp.passwordStatus]}`}>
                          {emp.passwordStatus}
                        </span>
                      </td>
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
                              View Password Details
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setResetTarget(emp);
                              }}
                              className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]"
                            >
                              Reset Password
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                requirePasswordChange(emp.id);
                              }}
                              className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]"
                            >
                              Require Password Change
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-[#555555]">
            <span>{filteredEmployees.length} records</span>
            <div className="flex items-center gap-2">
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="h-7 rounded border border-[#D4D4D4] px-2 text-xs"
              >
                {[10, 25, 50].map((n) => (
                  <option key={n} value={n}>{n} / page</option>
                ))}
              </select>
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

      {/* 3. PASSWORD RESET REQUESTS */}
      {subView === 'requests' && (
        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4">
          <h3 className="mb-3 text-sm font-bold text-[#003985]">Self-Service Password Reset Requests (Simulated)</h3>
          <div className="overflow-x-auto rounded-[6px] border border-[#D4D4D4]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F3F3F3] text-[11px] font-semibold uppercase text-[#555555]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2">Request ID</th>
                  <th className="px-3 py-2">Employee</th>
                  <th className="px-3 py-2">Method</th>
                  <th className="px-3 py-2">Request Date</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF]">
                {resetRequests.map((req) => (
                  <tr key={req.id}>
                    <td className="px-3 py-2 font-semibold text-[#003985]">{req.id}</td>
                    <td className="px-3 py-2">{req.employeeName} ({req.employeeId})</td>
                    <td className="px-3 py-2 text-[#555555]">{req.resetMethod}</td>
                    <td className="px-3 py-2 text-[#555555]">{req.requestDate}</td>
                    <td className="px-3 py-2 font-semibold">{req.status}</td>
                    <td className="px-3 py-2 space-x-1.5">
                      {req.status === 'Pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateResetRequestStatus(req.id, 'Approved')}
                            className="rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => updateResetRequestStatus(req.id, 'Rejected')}
                            className="rounded bg-red-600 px-2 py-1 text-[11px] font-semibold text-white"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {req.status === 'Approved' && (
                        <button
                          type="button"
                          onClick={() => updateResetRequestStatus(req.id, 'Completed')}
                          className="rounded bg-[#003985] px-2 py-1 text-[11px] font-semibold text-white"
                        >
                          Mark Completed
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. CHANGE PASSWORD */}
      {subView === 'change' && (
        <div className="max-w-lg rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-3">
          <h3 className="text-sm font-bold text-[#003985]">Change Password (Simulated)</h3>
          <label className="block text-xs">
            <span className="mb-1 block font-semibold text-[#003985]">Employee</span>
            <select
              value={cpEmpId}
              onChange={(e) => setCpEmpId(e.target.value)}
              className="h-8 w-full rounded border border-[#D4D4D4] px-2 text-xs"
            >
              {employees.slice(0, 10).map((e) => (
                <option key={e.id} value={e.id}>{e.name} ({e.id})</option>
              ))}
            </select>
          </label>
          <label className="block text-xs">
            <span className="mb-1 block font-semibold text-[#003985]">Current Password (simulated: Pixtron@123)</span>
            <div className="relative">
              <input
                type={showPwd ? 'text' : 'password'}
                value={currPwd}
                onChange={(e) => setCurrPwd(e.target.value)}
                className="h-8 w-full rounded border border-[#D4D4D4] px-2 pr-8 text-xs"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-2 top-2 text-[#555555]"
              >
                {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </label>
          <label className="block text-xs">
            <span className="mb-1 block font-semibold text-[#003985]">New Password</span>
            <input
              type={showPwd ? 'text' : 'password'}
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              className="h-8 w-full rounded border border-[#D4D4D4] px-2 text-xs"
            />
          </label>
          <div className="space-y-1 rounded bg-[#F4F6F9] p-2.5 text-[11px]">
            <div className="font-semibold text-[#003985]">
              Strength: {passedChecks}/{pwdChecks.length}
            </div>
            {pwdChecks.map((c) => (
              <div key={c.label} className={`flex items-center gap-1.5 ${c.ok ? 'text-emerald-700' : 'text-[#555555]'}`}>
                <Check size={12} /> {c.label}
              </div>
            ))}
          </div>
          <label className="block text-xs">
            <span className="mb-1 block font-semibold text-[#003985]">Confirm New Password</span>
            <input
              type={showPwd ? 'text' : 'password'}
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              className="h-8 w-full rounded border border-[#D4D4D4] px-2 text-xs"
            />
          </label>
          <button
            type="button"
            onClick={handleChangePassword}
            className="rounded-lg bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#d85b14]"
          >
            Update Password
          </button>
        </div>
      )}

      {/* Admin Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Reset Password — {resetTarget.name}</h4>
              <button type="button" onClick={() => setResetTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <div className="rounded bg-white p-2.5 border border-[#E5E5E5]">
                <div><span className="font-semibold">Employee ID:</span> {resetTarget.id}</div>
                <div><span className="font-semibold">Email:</span> {resetTarget.email}</div>
              </div>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Reset Method *</span>
                <select
                  value={resetMethod}
                  onChange={(e) => setResetMethod(e.target.value as typeof resetMethod)}
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                >
                  <option value="Simulated Reset Link">Simulated Reset Link</option>
                  <option value="Force Change on Next Login">Force Change on Next Login</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Reset Reason *</span>
                <input
                  value={resetReason}
                  onChange={(e) => setResetReason(e.target.value)}
                  placeholder="e.g. Password expired / Employee locked out"
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Remarks (optional)</span>
                <input
                  value={resetRemarks}
                  onChange={(e) => setResetRemarks(e.target.value)}
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                />
              </label>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!resetReason.trim()}
                  onClick={() => {
                    adminResetPassword(resetTarget.id, resetMethod, resetReason.trim(), resetRemarks.trim() || undefined);
                    setResetTarget(null);
                    setResetReason('');
                    setResetRemarks('');
                  }}
                  className="rounded-lg bg-[#ED691D] px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Confirm Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reset Policy to Default Modal */}
      {confirmResetDefault && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Reset Password Policy?</h4>
              <button type="button" onClick={() => setConfirmResetDefault(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <p>All configured password complexity, expiry, and reset rules will return to default values.</p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmResetDefault(false)}
                  className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetPasswordPolicyToDefault();
                    setConfirmResetDefault(false);
                    setEditingPolicy(false);
                  }}
                  className="rounded-lg bg-[#ED691D] px-3.5 py-1.5 font-semibold text-white"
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
