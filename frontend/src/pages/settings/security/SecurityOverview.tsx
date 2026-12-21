import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  MonitorSmartphone,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useSecurity } from './securityStore';
import type { SecurityAlertRecord } from './securityTypes';

export function SecurityOverview() {
  const {
    employees,
    sessions,
    alerts,
    activities,
    passwordPolicy,
    mfaEnforcement,
    sessionTimeoutPolicy,
    loginAttemptPolicy,
    ipRestrictions,
    navigateTo,
    acknowledgeAlert,
    resolveAlert,
  } = useSecurity();

  const [selectedAlert, setSelectedAlert] = useState<SecurityAlertRecord | null>(null);

  const activeUsers = employees.filter((e) => e.userStatus === 'Active').length;
  const inactiveUsers = employees.length - activeUsers;
  const mfaEnabledCount = employees.filter((e) => e.mfaStatus === 'Enabled').length;
  const activeSessionsCount = sessions.filter((s) => s.status === 'Active').length;
  const expiringPwdCount = employees.filter(
    (e) => e.passwordStatus === 'Expiring Soon' || e.passwordStatus === 'Expired'
  ).length;
  const lockedCount = employees.filter((e) => e.accountStatus === 'Locked').length;
  const unresolvedAlerts = alerts.filter((a) => a.status !== 'Resolved');

  const kpis = [
    {
      label: 'Total Users',
      value: employees.length,
      sub: `${activeUsers} Active · ${inactiveUsers} Inactive`,
      icon: <Users size={18} className="text-[#003985]" />,
      bg: 'bg-blue-50',
      onClick: () => navigateTo('Password Management', 'status'),
    },
    {
      label: 'MFA Enabled',
      value: `${mfaEnabledCount}/${employees.length}`,
      sub: `${Math.round((mfaEnabledCount / employees.length) * 100)}% adoption`,
      icon: <ShieldCheck size={18} className="text-emerald-600" />,
      bg: 'bg-emerald-50',
      onClick: () => navigateTo('Multi-Factor Authentication', 'Enabled'),
    },
    {
      label: 'Active Sessions',
      value: activeSessionsCount,
      sub: 'Excludes idle, expired & revoked',
      icon: <MonitorSmartphone size={18} className="text-[#ED691D]" />,
      bg: 'bg-orange-50',
      onClick: () => navigateTo('Active Sessions', 'Active'),
    },
    {
      label: 'Password Expiring Soon',
      value: expiringPwdCount,
      sub: 'Expiring soon or expired',
      icon: <KeyRound size={18} className="text-amber-600" />,
      bg: 'bg-amber-50',
      onClick: () => navigateTo('Password Management', 'Expiring Soon'),
    },
    {
      label: 'Locked Accounts',
      value: lockedCount,
      sub: 'Click to manage lockouts',
      icon: <Lock size={18} className="text-red-600" />,
      bg: 'bg-red-50',
      onClick: () => navigateTo('Security Policies', 'lockout'),
    },
    {
      label: 'Security Alerts',
      value: unresolvedAlerts.length,
      sub: 'Unresolved alerts',
      icon: <ShieldAlert size={18} className="text-rose-600" />,
      bg: 'bg-rose-50',
      onClick: () => navigateTo('Security Policies', 'alerts'),
    },
  ];

  const configs = [
    {
      name: 'Password Policy',
      status: passwordPolicy.minLength >= 8 ? 'Configured' : 'Not Configured',
      ok: passwordPolicy.minLength >= 8,
      action: () => navigateTo('Password Management', 'policy'),
    },
    {
      name: 'MFA Enforcement',
      status:
        mfaEnforcement.mode === 'Mandatory for All Users'
          ? 'Enabled'
          : mfaEnforcement.mode === 'Role-Based Enforcement'
            ? 'Partially Enforced'
            : 'Disabled',
      ok: mfaEnforcement.mode !== 'Optional',
      action: () => navigateTo('Multi-Factor Authentication'),
    },
    {
      name: 'Session Timeout',
      status: sessionTimeoutPolicy.idleTimeoutEnabled ? 'Enabled' : 'Disabled',
      ok: sessionTimeoutPolicy.idleTimeoutEnabled,
      action: () => navigateTo('Security Policies', 'timeout'),
    },
    {
      name: 'Failed Login Protection',
      status: loginAttemptPolicy.enabled ? 'Enabled' : 'Disabled',
      ok: loginAttemptPolicy.enabled,
      action: () => navigateTo('Security Policies', 'login'),
    },
    {
      name: 'Account Lockout',
      status: loginAttemptPolicy.enableTemporaryLockout ? 'Enabled' : 'Disabled',
      ok: loginAttemptPolicy.enableTemporaryLockout,
      action: () => navigateTo('Security Policies', 'lockout'),
    },
    {
      name: 'IP Restrictions',
      status: ipRestrictions.enabled ? 'Enabled' : 'Disabled',
      ok: ipRestrictions.enabled,
      action: () => navigateTo('Security Policies', 'ip'),
    },
  ];

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={k.onClick}
            className="flex flex-col justify-between rounded-[8px] border border-[#D4D4D4] bg-white p-3.5 text-left transition hover:border-[#003985] hover:shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#555555]">{k.label}</span>
              <span className={`flex h-7 w-7 items-center justify-center rounded-md ${k.bg}`}>{k.icon}</span>
            </div>
            <div className="mt-2 text-xl font-bold text-[#003985]">{k.value}</div>
            <div className="mt-0.5 text-[11px] text-[#555555]">{k.sub}</div>
          </button>
        ))}
      </div>

      {/* Configuration Overview + Alerts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#003985]">Security Configuration Overview</h3>
            <span className="text-[11px] text-[#555555]">Live Policy State</span>
          </div>
          <div className="divide-y divide-[#EFEFEF]">
            {configs.map((c) => (
              <div key={c.name} className="flex items-center justify-between py-2.5">
                <div>
                  <div className="text-xs font-semibold text-[#003985]">{c.name}</div>
                  <span
                    className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      c.ok ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {c.status}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={c.action}
                  className="rounded-md border border-[#D4D4D4] px-2.5 py-1 text-[11px] font-semibold text-[#003985] hover:bg-[#F4F6F9]"
                >
                  Manage
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#003985]">Security Alerts & Warnings</h3>
            <button
              type="button"
              onClick={() => navigateTo('Security Policies', 'alerts')}
              className="text-xs font-semibold text-[#ED691D] hover:underline"
            >
              Manage All Alerts
            </button>
          </div>
          <div className="space-y-2">
            {alerts.slice(0, 5).map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E5E5E5] bg-[#FAFAFA] p-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <AlertTriangle
                      size={14}
                      className={a.severity === 'Critical' ? 'text-red-600' : 'text-amber-600'}
                    />
                    <span className="text-xs font-semibold text-[#003985]">{a.alertType}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        a.severity === 'Critical'
                          ? 'bg-red-100 text-red-700'
                          : a.severity === 'High'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {a.severity}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        a.status === 'New'
                          ? 'bg-rose-100 text-rose-700'
                          : a.status === 'Acknowledged'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {a.status}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#555555]">
                    {a.employeeName} ({a.employeeId}) — {a.description}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 text-[10px] text-[#777777]">
                    <Clock size={10} /> {a.triggeredAt}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedAlert(a)}
                    className="rounded border border-[#D4D4D4] bg-white px-2 py-1 text-[11px] font-semibold text-[#003985] hover:bg-[#F4F6F9]"
                  >
                    View
                  </button>
                  {a.status === 'New' && (
                    <button
                      type="button"
                      onClick={() => acknowledgeAlert(a.id)}
                      className="rounded bg-amber-500 px-2 py-1 text-[11px] font-semibold text-white hover:bg-amber-600"
                    >
                      Acknowledge
                    </button>
                  )}
                  {a.status !== 'Resolved' && (
                    <button
                      type="button"
                      onClick={() => resolveAlert(a.id)}
                      className="rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                    >
                      Resolve
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Security Activities */}
      <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#003985]">Recent Security Activities</h3>
          <button
            type="button"
            onClick={() => navigateTo('Activity History')}
            className="text-xs font-semibold text-[#ED691D] hover:underline"
          >
            View All Activity
          </button>
        </div>
        <div className="overflow-x-auto rounded-[6px] border border-[#D4D4D4]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F3F3F3] text-[11px] font-semibold uppercase text-[#555555]">
              <tr className="divide-x divide-[#D4D4D4]">
                <th className="px-3 py-2">Activity</th>
                <th className="px-3 py-2">Employee</th>
                <th className="px-3 py-2">Module</th>
                <th className="px-3 py-2">Date and Time</th>
                <th className="px-3 py-2">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFEF]">
              {activities.slice(0, 6).map((act) => (
                <tr key={act.id} className="hover:bg-[#F9FAFB]">
                  <td className="px-3 py-2 font-medium text-[#003985]">{act.activityType}</td>
                  <td className="px-3 py-2 text-[#333333]">{act.affectedEmployeeName ?? act.performedBy}</td>
                  <td className="px-3 py-2 text-[#555555]">{act.module}</td>
                  <td className="px-3 py-2 text-[#555555]">{act.timestamp}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        act.result === 'Success'
                          ? 'bg-emerald-100 text-emerald-700'
                          : act.result === 'Warning'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-700'
                      }`}
                    >
                      <CheckCircle2 size={10} /> {act.result}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Alert Details Modal */}
      {selectedAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Alert Details — {selectedAlert.id}</h4>
              <button type="button" onClick={() => setSelectedAlert(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="space-y-2.5 bg-[#F4F6F9] p-4 text-xs">
              <div className="rounded bg-white p-3 space-y-1.5 border border-[#E5E5E5]">
                <div><span className="font-semibold text-[#003985]">Type:</span> {selectedAlert.alertType}</div>
                <div><span className="font-semibold text-[#003985]">Employee:</span> {selectedAlert.employeeName} ({selectedAlert.employeeId})</div>
                <div><span className="font-semibold text-[#003985]">Severity:</span> {selectedAlert.severity}</div>
                <div><span className="font-semibold text-[#003985]">Status:</span> {selectedAlert.status}</div>
                <div><span className="font-semibold text-[#003985]">Triggered:</span> {selectedAlert.triggeredAt}</div>
                <div><span className="font-semibold text-[#003985]">Description:</span> {selectedAlert.description}</div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                {selectedAlert.status === 'New' && (
                  <button
                    type="button"
                    onClick={() => {
                      acknowledgeAlert(selectedAlert.id);
                      setSelectedAlert(null);
                    }}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                  >
                    Acknowledge
                  </button>
                )}
                {selectedAlert.status !== 'Resolved' && (
                  <button
                    type="button"
                    onClick={() => {
                      resolveAlert(selectedAlert.id);
                      setSelectedAlert(null);
                    }}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Resolve
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedAlert(null)}
                  className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
