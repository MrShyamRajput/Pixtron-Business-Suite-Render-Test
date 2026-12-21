import { useMemo, useState } from 'react';
import { AlertOctagon, ArrowLeft, Search, X } from 'lucide-react';
import { useSecurity } from './securityStore';
import { REVOCATION_REASONS, type RevocationRecord } from './securityTypes';

export function SessionRevocation() {
  const { revocations, sessions, currentRole, globalRevokeAllSessions } = useSecurity();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [selectedRev, setSelectedRev] = useState<RevocationRecord | null>(null);

  // Global revocation modal
  const [globalOpen, setGlobalOpen] = useState(false);
  const [globalReason, setGlobalReason] = useState(REVOCATION_REASONS[2]);
  const [globalRemarks, setGlobalRemarks] = useState('');
  const [globalConfirmed, setGlobalConfirmed] = useState(false);

  const activeSessions = sessions.filter((s) => s.status === 'Active' || s.status === 'Idle');
  const affectedEmployees = new Set(activeSessions.map((s) => s.employeeId)).size;
  const desktopCount = activeSessions.filter((s) => s.deviceType === 'Desktop').length;
  const mobileCount = activeSessions.filter((s) => s.deviceType === 'Mobile').length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return revocations.filter((r) => {
      if (typeFilter !== 'All' && r.revocationType !== typeFilter) return false;
      if (
        q &&
        !r.id.toLowerCase().includes(q) &&
        !r.sessionId.toLowerCase().includes(q) &&
        !r.employeeName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [revocations, typeFilter, search]);

  if (selectedRev) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-[8px] border border-[#D4D4D4] bg-white p-4">
          <button
            type="button"
            onClick={() => setSelectedRev(null)}
            className="inline-flex items-center gap-1 rounded-md border border-[#D4D4D4] px-2.5 py-1.5 text-xs font-semibold text-[#003985]"
          >
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <h3 className="text-sm font-bold text-[#003985]">Revocation Record — {selectedRev.id}</h3>
            <p className="text-xs text-[#555555]">Read-only audit record</p>
          </div>
        </div>
        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 text-xs space-y-2">
          <div><strong>Revocation ID:</strong> {selectedRev.id}</div>
          <div><strong>Session ID:</strong> {selectedRev.sessionId}</div>
          <div><strong>Employee:</strong> {selectedRev.employeeName} ({selectedRev.employeeId})</div>
          <div><strong>Device:</strong> {selectedRev.device}</div>
          <div><strong>IP Address:</strong> {selectedRev.ipAddress}</div>
          <div><strong>Revocation Type:</strong> {selectedRev.revocationType}</div>
          <div><strong>Reason:</strong> {selectedRev.reason}</div>
          <div><strong>Remarks:</strong> {selectedRev.remarks ?? '—'}</div>
          <div><strong>Revoked By:</strong> {selectedRev.revokedBy}</div>
          <div><strong>Revoked At:</strong> {selectedRev.revokedAt}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: 'Total Revocations', val: revocations.length },
          { label: 'Revoked Today', val: revocations.filter((r) => r.revokedAt.startsWith('2026-12-15')).length },
          { label: 'Revoked This Month', val: revocations.filter((r) => r.revokedAt.startsWith('2026-12')).length },
          { label: 'Employee-Level', val: revocations.filter((r) => r.revocationType === 'All User Sessions').length },
          { label: 'Global Revocations', val: revocations.filter((r) => r.revocationType === 'Global Session Revocation').length },
        ].map((c) => (
          <div key={c.label} className="rounded-[8px] border border-[#D4D4D4] bg-white p-3">
            <div className="text-[11px] font-semibold uppercase text-[#555555]">{c.label}</div>
            <div className="mt-1 text-xl font-bold text-[#003985]">{c.val}</div>
          </div>
        ))}
      </div>

      {/* High-Risk Global Session Revocation */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-red-200 bg-red-50/70 p-4">
        <div className="flex items-start gap-2.5">
          <AlertOctagon size={18} className="mt-0.5 text-red-600" />
          <div>
            <h3 className="text-xs font-bold text-red-800">Global Session Revocation (High-Risk Action)</h3>
            <p className="text-[11px] text-red-700">
              Terminates all {activeSessions.length} active/idle sessions across {affectedEmployees} employees.
              {currentRole !== 'Company Administrator' && ' (Restricted to Company Administrator)'}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={currentRole !== 'Company Administrator' || activeSessions.length === 0}
          onClick={() => {
            setGlobalConfirmed(false);
            setGlobalOpen(true);
          }}
          className="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          Revoke All Active Sessions
        </button>
      </div>

      {/* Revocation History Register */}
      <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative w-64">
            <Search size={14} className="absolute left-2.5 top-2 text-[#777777]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search revocation ID, session, employee..."
              className="h-8 w-full rounded-md border border-[#D4D4D4] pl-8 pr-2 text-xs"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-8 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
          >
            {['All', 'Individual Session', 'All User Sessions', 'Global Session Revocation'].map((t) => (
              <option key={t} value={t}>{t === 'All' ? 'All Revocation Types' : t}</option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto rounded-[6px] border border-[#D4D4D4]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F3F3F3] text-[11px] font-semibold uppercase text-[#555555]">
              <tr className="divide-x divide-[#D4D4D4]">
                <th className="px-3 py-2">Revocation ID</th>
                <th className="px-3 py-2">Session ID</th>
                <th className="px-3 py-2">Employee</th>
                <th className="px-3 py-2">Device / IP</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Reason</th>
                <th className="px-3 py-2">Revoked By</th>
                <th className="px-3 py-2">Date & Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFEF]">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-[#F9FAFB]">
                  <td className="px-3 py-2 font-semibold text-[#003985]">
                    <button type="button" onClick={() => setSelectedRev(r)} className="hover:underline">
                      {r.id}
                    </button>
                  </td>
                  <td className="px-3 py-2 text-[#555555]">{r.sessionId}</td>
                  <td className="px-3 py-2 font-medium text-[#003985]">{r.employeeName}</td>
                  <td className="px-3 py-2 text-[#555555]">
                    <div>{r.device}</div>
                    <div className="text-[11px]">{r.ipAddress}</div>
                  </td>
                  <td className="px-3 py-2 text-[#555555]">{r.revocationType}</td>
                  <td className="px-3 py-2 text-[#555555]">{r.reason}</td>
                  <td className="px-3 py-2 text-[#555555]">{r.revokedBy}</td>
                  <td className="px-3 py-2 text-[#555555]">{r.revokedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Global Revocation Modal */}
      {globalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-red-700 px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Confirm Global Session Revocation</h4>
              <button type="button" onClick={() => setGlobalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded bg-white p-2.5 border border-[#E5E5E5]">
                <div><strong>Active Sessions:</strong> {activeSessions.length}</div>
                <div><strong>Affected Employees:</strong> {affectedEmployees}</div>
                <div><strong>Desktop:</strong> {desktopCount}</div>
                <div><strong>Mobile:</strong> {mobileCount}</div>
              </div>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Revocation Reason *</span>
                <select
                  value={globalReason}
                  onChange={(e) => setGlobalReason(e.target.value)}
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                >
                  {REVOCATION_REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Remarks</span>
                <input
                  value={globalRemarks}
                  onChange={(e) => setGlobalRemarks(e.target.value)}
                  className="h-8 w-full rounded border border-[#D4D4D4] bg-white px-2 text-xs"
                />
              </label>
              <label className="flex items-center gap-2 rounded border border-red-200 bg-red-50 p-2 text-red-800">
                <input
                  type="checkbox"
                  checked={globalConfirmed}
                  onChange={(e) => setGlobalConfirmed(e.target.checked)}
                />
                <span>I understand this will immediately terminate all active sessions.</span>
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setGlobalOpen(false)}
                  className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!globalConfirmed}
                  onClick={() => {
                    globalRevokeAllSessions(globalReason, globalRemarks.trim() || undefined);
                    setGlobalOpen(false);
                    setGlobalRemarks('');
                  }}
                  className="rounded-lg bg-red-600 px-3.5 py-1.5 font-semibold text-white disabled:opacity-50"
                >
                  Terminate All Sessions
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
