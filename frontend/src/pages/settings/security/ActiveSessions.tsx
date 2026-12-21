import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, MoreVertical, RefreshCw, Search, ShieldAlert, X } from 'lucide-react';
import { useSecurity } from './securityStore';
import { REVOCATION_REASONS, type SessionRecord } from './securityTypes';

const SES_BADGE: Record<string, string> = {
  Active: 'bg-emerald-100 text-emerald-700',
  Idle: 'bg-amber-100 text-amber-800',
  Expired: 'bg-slate-200 text-slate-700',
  Revoked: 'bg-red-100 text-red-700',
};

export function ActiveSessions() {
  const {
    sectionFilter,
    setSectionFilter,
    sessions,
    employees,
    refreshSessionStatuses,
    revokeSession,
    revokeAllEmployeeSessions,
  } = useSecurity();

  const [statusFilter, setStatusFilter] = useState('All');
  const [deviceFilter, setDeviceFilter] = useState('All');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Revoke modals
  const [revokeTarget, setRevokeTarget] = useState<SessionRecord | null>(null);
  const [revokeReason, setRevokeReason] = useState(REVOCATION_REASONS[0]);
  const [revokeRemarks, setRevokeRemarks] = useState('');

  const [revokeAllEmpId, setRevokeAllEmpId] = useState<string | null>(null);
  const [revokeAllReason, setRevokeAllReason] = useState(REVOCATION_REASONS[0]);
  const [revokeAllRemarks, setRevokeAllRemarks] = useState('');

  useEffect(() => {
    if (sectionFilter === 'Active' || sectionFilter === 'Idle' || sectionFilter === 'Expired' || sectionFilter === 'Revoked') {
      setStatusFilter(sectionFilter);
      setSectionFilter('');
    }
  }, [sectionFilter, setSectionFilter]);

  const activeList = sessions.filter((s) => s.status === 'Active');
  const desktopCount = activeList.filter((s) => s.deviceType === 'Desktop').length;
  const mobileCount = activeList.filter((s) => s.deviceType === 'Mobile').length;
  const idleCount = sessions.filter((s) => s.status === 'Idle').length;
  const expiringCount = activeList.filter((s) => s.durationHours >= 7).length;
  const flaggedCount = sessions.filter((s) => s.flagged).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessions.filter((s) => {
      if (statusFilter !== 'All' && s.status !== statusFilter) return false;
      if (deviceFilter !== 'All' && s.deviceType !== deviceFilter) return false;
      if (flaggedOnly && !s.flagged) return false;
      if (
        q &&
        !s.id.toLowerCase().includes(q) &&
        !s.employeeName.toLowerCase().includes(q) &&
        !s.employeeId.toLowerCase().includes(q) &&
        !s.ipAddress.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [sessions, statusFilter, deviceFilter, flaggedOnly, search]);

  const selectedSession = sessions.find((s) => s.id === selectedSessionId) ?? null;

  if (selectedSession) {
    const emp = employees.find((e) => e.id === selectedSession.employeeId);
    const empActiveSessions = sessions.filter(
      (s) => s.employeeId === selectedSession.employeeId && (s.status === 'Active' || s.status === 'Idle')
    );

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#D4D4D4] bg-white p-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedSessionId(null)}
              className="inline-flex items-center gap-1 rounded-md border border-[#D4D4D4] px-2.5 py-1.5 text-xs font-semibold text-[#003985]"
            >
              <ArrowLeft size={14} /> Back
            </button>
            <div>
              <h3 className="text-sm font-bold text-[#003985]">
                Session {selectedSession.id} — {selectedSession.employeeName}
              </h3>
              <p className="text-xs text-[#555555]">
                {selectedSession.deviceName} · {selectedSession.ipAddress} · {selectedSession.location}
              </p>
            </div>
          </div>
          {(selectedSession.status === 'Active' || selectedSession.status === 'Idle') && (
            <div className="flex items-center gap-2">
              {empActiveSessions.length > 1 && (
                <button
                  type="button"
                  onClick={() => setRevokeAllEmpId(selectedSession.employeeId)}
                  className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  Revoke All Sessions ({empActiveSessions.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setRevokeTarget(selectedSession)}
                className="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                Revoke Session
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 text-xs space-y-1.5">
            <h4 className="font-bold text-[#003985]">Employee Information</h4>
            <div><span className="font-semibold">Name:</span> {selectedSession.employeeName}</div>
            <div><span className="font-semibold">ID:</span> {selectedSession.employeeId}</div>
            <div><span className="font-semibold">Department:</span> {selectedSession.department}</div>
            <div><span className="font-semibold">Role:</span> {emp?.role ?? '—'}</div>
            <div><span className="font-semibold">Email:</span> {emp?.email ?? '—'}</div>
          </div>
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 text-xs space-y-1.5">
            <h4 className="font-bold text-[#003985]">Device Information</h4>
            <div><span className="font-semibold">Type:</span> {selectedSession.deviceType}</div>
            <div><span className="font-semibold">Device:</span> {selectedSession.deviceName}</div>
            <div><span className="font-semibold">OS:</span> {selectedSession.os}</div>
            <div><span className="font-semibold">Browser:</span> {selectedSession.browser}</div>
            <div><span className="font-semibold">IP:</span> {selectedSession.ipAddress}</div>
            <div><span className="font-semibold">Recognized:</span> {selectedSession.recognizedDevice ? 'Yes' : 'Unrecognized'}</div>
          </div>
          <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 text-xs space-y-1.5">
            <h4 className="font-bold text-[#003985]">Session Information</h4>
            <div>
              <span className="font-semibold">Status:</span>{' '}
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${SES_BADGE[selectedSession.status]}`}>
                {selectedSession.status}
              </span>
            </div>
            <div><span className="font-semibold">Login Time:</span> {selectedSession.loginTime}</div>
            <div><span className="font-semibold">Last Activity:</span> {selectedSession.lastActivity}</div>
            <div><span className="font-semibold">Expiry Time:</span> {selectedSession.expiryTime}</div>
            <div><span className="font-semibold">Idle Duration:</span> {selectedSession.idleMinutes} min</div>
            <div><span className="font-semibold">MFA Verified:</span> {selectedSession.mfaVerified ? 'Yes' : 'No'}</div>
          </div>
        </div>

        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4">
          <h4 className="mb-2 text-xs font-bold text-[#003985]">Session Timeline</h4>
          <div className="space-y-1.5 text-xs">
            {selectedSession.timeline.map((t) => (
              <div key={t.id} className="flex justify-between rounded border border-[#EFEFEF] px-3 py-2">
                <span>
                  <strong className="text-[#003985]">{t.event}:</strong> {t.detail}
                </span>
                <span className="text-[#555555]">{t.timestamp}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Active Sessions', val: activeList.length, onClick: () => { setStatusFilter('Active'); setDeviceFilter('All'); setFlaggedOnly(false); } },
          { label: 'Desktop Sessions', val: desktopCount, onClick: () => { setStatusFilter('Active'); setDeviceFilter('Desktop'); setFlaggedOnly(false); } },
          { label: 'Mobile Sessions', val: mobileCount, onClick: () => { setStatusFilter('Active'); setDeviceFilter('Mobile'); setFlaggedOnly(false); } },
          { label: 'Idle Sessions', val: idleCount, onClick: () => { setStatusFilter('Idle'); setDeviceFilter('All'); setFlaggedOnly(false); } },
          { label: 'Expiring Sessions', val: expiringCount, onClick: () => { setStatusFilter('Active'); setDeviceFilter('All'); setFlaggedOnly(false); } },
          { label: 'Flagged Sessions', val: flaggedCount, onClick: () => { setStatusFilter('All'); setDeviceFilter('All'); setFlaggedOnly(true); } },
        ].map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={c.onClick}
            className="rounded-[8px] border border-[#D4D4D4] bg-white p-3 text-left transition hover:border-[#003985]"
          >
            <div className="text-[11px] font-semibold uppercase text-[#555555]">{c.label}</div>
            <div className="mt-1 text-xl font-bold text-[#003985]">{c.val}</div>
          </button>
        ))}
      </div>

      {/* Session Register */}
      <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative w-64">
            <Search size={14} className="absolute left-2.5 top-2 text-[#777777]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search session ID, employee, IP..."
              className="h-8 w-full rounded-md border border-[#D4D4D4] pl-8 pr-2 text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
            >
              {['All', 'Active', 'Idle', 'Expired', 'Revoked'].map((s) => (
                <option key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</option>
              ))}
            </select>
            <select
              value={deviceFilter}
              onChange={(e) => setDeviceFilter(e.target.value)}
              className="h-8 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
            >
              {['All', 'Desktop', 'Mobile'].map((d) => (
                <option key={d} value={d}>{d === 'All' ? 'All Devices' : d}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={refreshSessionStatuses}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F4F6F9]"
            >
              <RefreshCw size={13} /> Refresh Status
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-[6px] border border-[#D4D4D4]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F3F3F3] text-[11px] font-semibold uppercase text-[#555555]">
              <tr className="divide-x divide-[#D4D4D4]">
                <th className="px-3 py-2">Session ID</th>
                <th className="px-3 py-2">Employee</th>
                <th className="px-3 py-2">Device</th>
                <th className="px-3 py-2">IP & Location</th>
                <th className="px-3 py-2">Last Activity</th>
                <th className="px-3 py-2">MFA</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-2 py-2 w-8"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFEF]">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-[#F9FAFB]">
                  <td className="px-3 py-2 font-semibold text-[#003985]">
                    <button type="button" onClick={() => setSelectedSessionId(s.id)} className="hover:underline">
                      {s.id}
                    </button>
                    {s.flagged && <ShieldAlert size={12} className="ml-1 inline text-red-600" />}
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-semibold text-[#003985]">{s.employeeName}</div>
                    <div className="text-[11px] text-[#555555]">{s.employeeId} · {s.department}</div>
                  </td>
                  <td className="px-3 py-2 text-[#555555]">
                    <div>{s.deviceName}</div>
                    <div className="text-[11px]">{s.os} · {s.browser}</div>
                  </td>
                  <td className="px-3 py-2 text-[#555555]">
                    <div>{s.ipAddress}</div>
                    <div className="text-[11px]">{s.location}</div>
                  </td>
                  <td className="px-3 py-2 text-[#555555]">{s.lastActivity}</td>
                  <td className="px-3 py-2">{s.mfaVerified ? 'Verified' : 'No'}</td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${SES_BADGE[s.status]}`}>
                      {s.status}
                    </span>
                  </td>
                  <td className="relative px-2 py-2">
                    <button
                      type="button"
                      onClick={() => setOpenMenuId(openMenuId === s.id ? null : s.id)}
                      className="rounded p-1 hover:bg-[#EFEFEF]"
                    >
                      <MoreVertical size={14} />
                    </button>
                    {openMenuId === s.id && (
                      <div className="absolute right-6 top-7 z-30 w-44 rounded-md border border-[#D4D4D4] bg-white py-1 shadow-lg">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            setSelectedSessionId(s.id);
                          }}
                          className="block w-full px-3 py-1.5 text-left text-xs hover:bg-[#F4F6F9]"
                        >
                          View Session Details
                        </button>
                        {(s.status === 'Active' || s.status === 'Idle') && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setRevokeTarget(s);
                              }}
                              className="block w-full px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50"
                            >
                              Revoke Session
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setRevokeAllEmpId(s.employeeId);
                              }}
                              className="block w-full px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50"
                            >
                              Revoke All User Sessions
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Individual Revoke Modal */}
      {revokeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Revoke Session — {revokeTarget.id}</h4>
              <button type="button" onClick={() => setRevokeTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <div className="rounded bg-white p-2.5 border border-[#E5E5E5] space-y-1">
                <div><strong>Employee:</strong> {revokeTarget.employeeName} ({revokeTarget.employeeId})</div>
                <div><strong>Device:</strong> {revokeTarget.deviceName} · {revokeTarget.browser}</div>
                <div><strong>IP:</strong> {revokeTarget.ipAddress}</div>
              </div>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Revocation Reason *</span>
                <select
                  value={revokeReason}
                  onChange={(e) => setRevokeReason(e.target.value)}
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                >
                  {REVOCATION_REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Remarks (optional)</span>
                <input
                  value={revokeRemarks}
                  onChange={(e) => setRevokeRemarks(e.target.value)}
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRevokeTarget(null)}
                  className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    revokeSession(revokeTarget.id, revokeReason, revokeRemarks.trim() || undefined);
                    setRevokeTarget(null);
                    setRevokeRemarks('');
                  }}
                  className="rounded-lg bg-red-600 px-3.5 py-1.5 font-semibold text-white"
                >
                  Confirm Revoke
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Revoke All Employee Sessions Modal */}
      {revokeAllEmpId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Revoke All Sessions — {revokeAllEmpId}</h4>
              <button type="button" onClick={() => setRevokeAllEmpId(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <p>
                This will terminate{' '}
                <strong>
                  {sessions.filter((s) => s.employeeId === revokeAllEmpId && (s.status === 'Active' || s.status === 'Idle')).length}
                </strong>{' '}
                active/idle session(s) for this employee.
              </p>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Reason *</span>
                <select
                  value={revokeAllReason}
                  onChange={(e) => setRevokeAllReason(e.target.value)}
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                >
                  {REVOCATION_REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Remarks (optional)</span>
                <input
                  value={revokeAllRemarks}
                  onChange={(e) => setRevokeAllRemarks(e.target.value)}
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRevokeAllEmpId(null)}
                  className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    revokeAllEmployeeSessions(revokeAllEmpId, revokeAllReason, revokeAllRemarks.trim() || undefined);
                    setRevokeAllEmpId(null);
                    setRevokeAllRemarks('');
                  }}
                  className="rounded-lg bg-red-600 px-3.5 py-1.5 font-semibold text-white"
                >
                  Revoke All Sessions
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
