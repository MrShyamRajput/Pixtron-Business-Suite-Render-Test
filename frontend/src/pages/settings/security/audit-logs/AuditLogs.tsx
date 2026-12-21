import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  KeyRound,
  LogIn,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  APPROVAL_AUDITS,
  DELETION_AUDITS,
  LOGIN_AUDITS,
  PERMISSION_CHANGES,
  RECORD_CHANGES,
  buildUnifiedActivities,
} from './auditData';
import type {
  ApprovalAuditRecord,
  AuditTab,
  DatePreset,
  DeletionAuditRecord,
  LoginAuditRecord,
  PermissionChangeAudit,
  RecordChangeAudit,
} from './auditTypes';
import { LiveSettingsPanel } from '../../LiveSettings';

const TABS: AuditTab[] = [
  'Overview',
  'Login History',
  'Record Changes',
  'Approval History',
  'Deletion History',
  'Permission Changes',
];

const STATUS_BADGE: Record<string, string> = {
  Success: 'bg-emerald-100 text-emerald-700',
  Approved: 'bg-emerald-100 text-emerald-700',
  Failed: 'bg-red-100 text-red-700',
  Rejected: 'bg-red-100 text-red-700',
  'Session Terminated': 'bg-red-100 text-red-700',
  'Account Locked': 'bg-red-100 text-red-700',
  Logout: 'bg-slate-200 text-slate-700',
  Pending: 'bg-amber-100 text-amber-800',
  'Deleted (Archived)': 'bg-rose-100 text-rose-700',
};

export function AuditLogs() {
  const [activeTab, setActiveTab] = useState<AuditTab>('Overview');
  const [hasExportPerm, setHasExportPerm] = useState(true);

  // Global Filters
  const [search, setSearch] = useState('');
  const [datePreset, setDatePreset] = useState<DatePreset>('All');
  const [moduleFilter, setModuleFilter] = useState('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  // Detail views
  const [loginDetail, setLoginDetail] = useState<LoginAuditRecord | null>(null);
  const [recDetail, setRecDetail] = useState<RecordChangeAudit | null>(null);
  const [aprDetail, setAprDetail] = useState<ApprovalAuditRecord | null>(null);
  const [delDetail, setDelDetail] = useState<DeletionAuditRecord | null>(null);
  const [perDetail, setPerDetail] = useState<PermissionChangeAudit | null>(null);

  // Export modal
  const [exportModal, setExportModal] = useState<'PDF' | 'Excel' | null>(null);

  const unified = useMemo(() => buildUnifiedActivities(), []);

  const modules = useMemo(
    () => ['All', ...Array.from(new Set(unified.map((u) => u.module)))],
    [unified]
  );
  const departments = useMemo(
    () => ['All', ...Array.from(new Set(unified.map((u) => u.department)))],
    [unified]
  );

  const matchesGlobal = (item: {
    user?: string;
    module?: string;
    department?: string;
    status?: string;
    date?: string;
    text: string;
  }) => {
    const q = search.trim().toLowerCase();
    if (q && !item.text.toLowerCase().includes(q)) return false;
    if (moduleFilter !== 'All' && item.module && item.module !== moduleFilter) return false;
    if (deptFilter !== 'All' && item.department && item.department !== deptFilter) return false;
    if (statusFilter !== 'All' && item.status && item.status !== statusFilter) return false;
    if (datePreset === 'Today' && item.date && !item.date.startsWith('2026-12-15')) return false;
    if (datePreset === 'Yesterday' && item.date && !item.date.startsWith('2026-12-14')) return false;
    return true;
  };

  const filteredUnified = useMemo(
    () =>
      unified.filter((u) =>
        matchesGlobal({
          user: u.user,
          module: u.module,
          department: u.department,
          status: u.status,
          date: u.dateTime,
          text: `${u.activityId} ${u.user} ${u.module} ${u.action} ${u.recordRef} ${u.description}`,
        })
      ),
    [unified, search, moduleFilter, deptFilter, statusFilter, datePreset]
  );

  const filteredLogins = useMemo(
    () =>
      LOGIN_AUDITS.filter((l) =>
        matchesGlobal({
          user: l.employeeName,
          module: 'Settings',
          department: l.department,
          status: l.status,
          date: l.loginDate,
          text: `${l.id} ${l.activityId} ${l.employeeId} ${l.employeeName} ${l.ipAddress} ${l.device}`,
        })
      ),
    [search, moduleFilter, deptFilter, statusFilter, datePreset]
  );

  const filteredRecords = useMemo(
    () =>
      RECORD_CHANGES.filter((r) =>
        matchesGlobal({
          user: r.user,
          module: r.module,
          department: r.department,
          status: r.status,
          date: r.dateTime,
          text: `${r.id} ${r.activityId} ${r.recordId} ${r.recordName} ${r.user} ${r.module}`,
        })
      ),
    [search, moduleFilter, deptFilter, statusFilter, datePreset]
  );

  const filteredApprovals = useMemo(
    () =>
      APPROVAL_AUDITS.filter((a) =>
        matchesGlobal({
          user: a.approver,
          module: a.module,
          department: a.department,
          status: a.status,
          date: a.actionDate,
          text: `${a.id} ${a.activityId} ${a.requestId} ${a.requestType} ${a.requestedBy} ${a.approver}`,
        })
      ),
    [search, moduleFilter, deptFilter, statusFilter, datePreset]
  );

  const filteredDeletions = useMemo(
    () =>
      DELETION_AUDITS.filter((d) =>
        matchesGlobal({
          user: d.deletedBy,
          module: d.module,
          department: d.department,
          status: d.recordStatus,
          date: d.deletedDate,
          text: `${d.id} ${d.activityId} ${d.recordId} ${d.recordName} ${d.deletedBy}`,
        })
      ),
    [search, moduleFilter, deptFilter, statusFilter, datePreset]
  );

  const filteredPermissions = useMemo(
    () =>
      PERMISSION_CHANGES.filter((p) =>
        matchesGlobal({
          user: p.performedBy,
          module: p.module,
          department: p.department,
          status: 'Success',
          date: p.dateTime,
          text: `${p.id} ${p.activityId} ${p.targetName} ${p.performedBy} ${p.module}`,
        })
      ),
    [search, moduleFilter, deptFilter, statusFilter, datePreset]
  );

  const moduleDistribution = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredUnified.forEach((u) => {
      counts[u.module] = (counts[u.module] ?? 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [filteredUnified]);

  const resetFilters = () => {
    setSearch('');
    setDatePreset('All');
    setModuleFilter('All');
    setDeptFilter('All');
    setStatusFilter('All');
  };

  // Dedicated Detail Pages
  if (import.meta.env.VITE_AUTH_MODE !== 'demo') {
    return <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-xl border border-[#E1E6EF] bg-white p-4 shadow-sm">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#003985] text-white"><ClipboardList size={20} /></div>
        <div><h2 className="text-base font-bold text-[#003985]">Audit Logs</h2><p className="text-xs text-[#5C6B85]">Read-only centralized events visible to your account</p></div>
      </div>
      <LiveSettingsPanel section="Audit Logs" />
    </div>;
  }

  if (loginDetail) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4">
          <button
            type="button"
            onClick={() => setLoginDetail(null)}
            className="inline-flex items-center gap-1 rounded-md border border-[#E1E6EF] px-2.5 py-1.5 text-xs font-semibold text-[#003985]"
          >
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <h3 className="text-sm font-bold text-[#003985]">
              Login Activity — {loginDetail.id} ({loginDetail.activityId})
            </h3>
            <p className="text-xs text-[#5C6B85]">Read-only authentication audit record</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
          <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4 space-y-1.5">
            <h4 className="font-bold text-[#003985]">Employee & Session</h4>
            <div><strong>Employee:</strong> {loginDetail.employeeName} ({loginDetail.employeeId})</div>
            <div><strong>Department:</strong> {loginDetail.department}</div>
            <div><strong>Timestamp:</strong> {loginDetail.loginDate} {loginDetail.loginTime}</div>
            <div><strong>Status:</strong> {loginDetail.status}</div>
            {loginDetail.failureReason && <div><strong>Failure Reason:</strong> {loginDetail.failureReason}</div>}
            <div><strong>Session Reference:</strong> {loginDetail.sessionRef}</div>
          </div>
          <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4 space-y-1.5">
            <h4 className="font-bold text-[#003985]">Device & Network (Simulated)</h4>
            <div><strong>IP Address:</strong> {loginDetail.ipAddress}</div>
            <div><strong>Location:</strong> {loginDetail.location}</div>
            <div><strong>Device:</strong> {loginDetail.device}</div>
            <div><strong>Browser:</strong> {loginDetail.browser}</div>
            <div><strong>Operating System:</strong> {loginDetail.os}</div>
          </div>
        </div>
        <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4 text-xs">
          <h4 className="mb-2 font-bold text-[#003985]">Activity Timeline</h4>
          <div className="space-y-1.5">
            {loginDetail.timeline.map((t, i) => (
              <div key={i} className="flex justify-between rounded border border-[#EFEFEF] px-3 py-2">
                <span>{t.event}</span>
                <span className="text-[#5C6B85]">{t.time}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (recDetail) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4">
          <button
            type="button"
            onClick={() => setRecDetail(null)}
            className="inline-flex items-center gap-1 rounded-md border border-[#E1E6EF] px-2.5 py-1.5 text-xs font-semibold text-[#003985]"
          >
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <h3 className="text-sm font-bold text-[#003985]">
              Record Change — {recDetail.id} ({recDetail.recordName})
            </h3>
            <p className="text-xs text-[#5C6B85]">
              {recDetail.module} · {recDetail.recordType} · {recDetail.recordId}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4 text-xs space-y-1.5">
          <div><strong>Performed By:</strong> {recDetail.user} ({recDetail.employeeId})</div>
          <div><strong>Date & Time:</strong> {recDetail.dateTime}</div>
          <div><strong>Action:</strong> {recDetail.action}</div>
          <div><strong>Description:</strong> {recDetail.description}</div>
          {recDetail.remarks && <div><strong>Remarks:</strong> {recDetail.remarks}</div>}
        </div>

        <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4">
          <h4 className="mb-2 text-xs font-bold text-[#003985]">Field Change Comparison</h4>
          <div className="overflow-x-auto rounded-lg border border-[#E1E6EF]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FB] text-xs font-semibold text-[#5C6B85]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2">Field Name</th>
                  <th className="px-3 py-2">Previous Value</th>
                  <th className="px-3 py-2">New Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F6]">
                {recDetail.diffs.map((d) => (
                  <tr key={d.field}>
                    <td className="px-4 py-3 font-semibold text-[#003985]">{d.field}</td>
                    <td className="px-4 py-3 bg-red-50/50 text-red-700">{d.previousValue}</td>
                    <td className="px-4 py-3 bg-emerald-50/50 text-emerald-700 font-semibold">{d.newValue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (aprDetail) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4">
          <button
            type="button"
            onClick={() => setAprDetail(null)}
            className="inline-flex items-center gap-1 rounded-md border border-[#E1E6EF] px-2.5 py-1.5 text-xs font-semibold text-[#003985]"
          >
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <h3 className="text-sm font-bold text-[#003985]">
              Approval History — {aprDetail.id} ({aprDetail.requestId})
            </h3>
            <p className="text-xs text-[#5C6B85]">{aprDetail.module} · {aprDetail.requestType}</p>
          </div>
        </div>
        <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4 text-xs space-y-1.5">
          <div><strong>Requested By:</strong> {aprDetail.requestedBy}</div>
          <div><strong>Approver:</strong> {aprDetail.approver}</div>
          <div><strong>Request Date:</strong> {aprDetail.requestDate}</div>
          <div><strong>Action Date:</strong> {aprDetail.actionDate}</div>
          <div><strong>Decision:</strong> {aprDetail.status}</div>
          <div><strong>Remarks:</strong> {aprDetail.remarks}</div>
        </div>
        <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4 text-xs">
          <h4 className="mb-2 font-bold text-[#003985]">Approval Sequence</h4>
          <div className="space-y-1.5">
            {aprDetail.sequence.map((s, i) => (
              <div key={i} className="flex justify-between rounded border border-[#EFEFEF] px-3 py-2">
                <span><strong>{s.level}:</strong> {s.approver} ({s.status})</span>
                <span className="text-[#5C6B85]">{s.date}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (delDetail) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4">
          <button
            type="button"
            onClick={() => setDelDetail(null)}
            className="inline-flex items-center gap-1 rounded-md border border-[#E1E6EF] px-2.5 py-1.5 text-xs font-semibold text-[#003985]"
          >
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <h3 className="text-sm font-bold text-[#003985]">
              Deletion Record — {delDetail.id} ({delDetail.recordName})
            </h3>
            <p className="text-xs text-[#5C6B85]">Read-only archived snapshot</p>
          </div>
        </div>
        <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4 text-xs space-y-1.5">
          <div><strong>Original Record ID:</strong> {delDetail.recordId}</div>
          <div><strong>Module / Type:</strong> {delDetail.module} · {delDetail.recordType}</div>
          <div><strong>Deleted By:</strong> {delDetail.deletedBy}</div>
          <div><strong>Deleted At:</strong> {delDetail.deletedDate} {delDetail.deletionTime}</div>
          <div><strong>Reason:</strong> {delDetail.reason}</div>
        </div>
        <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4 text-xs">
          <h4 className="mb-2 font-bold text-[#003985]">Available Record Snapshot</h4>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {Object.entries(delDetail.snapshot).map(([k, v]) => (
              <div key={k} className="rounded border border-[#EFEFEF] px-3 py-2">
                <span className="font-semibold text-[#5C6B85]">{k}:</span> {v}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (perDetail) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4">
          <button
            type="button"
            onClick={() => setPerDetail(null)}
            className="inline-flex items-center gap-1 rounded-md border border-[#E1E6EF] px-2.5 py-1.5 text-xs font-semibold text-[#003985]"
          >
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <h3 className="text-sm font-bold text-[#003985]">
              Permission Change — {perDetail.id} ({perDetail.targetName})
            </h3>
            <p className="text-xs text-[#5C6B85]">Synchronized with Dynamic RBAC</p>
          </div>
        </div>
        <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4 text-xs space-y-1.5">
          <div><strong>Performed By:</strong> {perDetail.performedBy}</div>
          <div><strong>Date & Time:</strong> {perDetail.dateTime}</div>
          <div><strong>Module:</strong> {perDetail.module}</div>
          <div><strong>Action:</strong> {perDetail.action}</div>
        </div>
        <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4">
          <h4 className="mb-2 text-xs font-bold text-[#003985]">Permission Comparison</h4>
          <div className="overflow-x-auto rounded-lg border border-[#E1E6EF]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FB] text-xs font-semibold text-[#5C6B85]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2">Permission</th>
                  <th className="px-3 py-2">Previous Value</th>
                  <th className="px-3 py-2">New Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F6]">
                {perDetail.diffs.map((d) => (
                  <tr key={d.permission}>
                    <td className="px-4 py-3 font-semibold text-[#003985]">{d.permission}</td>
                    <td className="px-4 py-3 text-red-700">{d.previous}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-700">{d.next}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#003985] text-white">
            <ClipboardList size={20} />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#003985]">Audit Logs</h2>
            <p className="text-xs text-[#5C6B85]">
              Read-only centralized activity tracking across all Pixtron CRM modules.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 rounded-md border border-[#E1E6EF] px-2.5 py-1.5 text-xs">
            <input
              type="checkbox"
              checked={hasExportPerm}
              onChange={(e) => setHasExportPerm(e.target.checked)}
            />
            <span className="font-semibold text-[#003985]">RBAC Export Permission</span>
          </label>
          {hasExportPerm && (
            <>
              <button
                type="button"
                onClick={() => setExportModal('PDF')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E1E6EF] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F4F6F9]"
              >
                <FileText size={13} /> Export PDF
              </button>
              <button
                type="button"
                onClick={() => setExportModal('Excel')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#d85b14]"
              >
                <FileSpreadsheet size={13} /> Export Excel
              </button>
            </>
          )}
        </div>
      </div>

      {/* Global Activity Filters */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-3">
        <div className="relative w-60">
          <Search size={14} className="absolute left-2.5 top-2 text-[#777777]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, employee, record..."
            className="h-8 w-full rounded-md border border-[#E1E6EF] pl-8 pr-2 text-xs"
          />
        </div>
        <select
          value={datePreset}
          onChange={(e) => setDatePreset(e.target.value as DatePreset)}
          className="h-9 rounded-lg border border-[#E1E6EF] bg-white focus:border-[#003985] focus:outline-none focus:ring-2 focus:ring-[#003985]/10 px-2 text-xs text-[#003985]"
        >
          {['All', 'Today', 'Yesterday', 'This Week', 'This Month', 'Last Month', 'This Quarter', 'This Year'].map(
            (d) => (
              <option key={d} value={d}>
                {d === 'All' ? 'All Dates' : d}
              </option>
            )
          )}
        </select>
        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="h-9 rounded-lg border border-[#E1E6EF] bg-white focus:border-[#003985] focus:outline-none focus:ring-2 focus:ring-[#003985]/10 px-2 text-xs text-[#003985]"
        >
          {modules.map((m) => (
            <option key={m} value={m}>
              {m === 'All' ? 'All Modules' : m}
            </option>
          ))}
        </select>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="h-9 rounded-lg border border-[#E1E6EF] bg-white focus:border-[#003985] focus:outline-none focus:ring-2 focus:ring-[#003985]/10 px-2 text-xs text-[#003985]"
        >
          {departments.map((d) => (
            <option key={d} value={d}>
              {d === 'All' ? 'All Departments' : d}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-lg border border-[#E1E6EF] bg-white focus:border-[#003985] focus:outline-none focus:ring-2 focus:ring-[#003985]/10 px-2 text-xs text-[#003985]"
        >
          {['All', 'Success', 'Failed', 'Approved', 'Rejected', 'Logout', 'Session Terminated', 'Deleted (Archived)'].map(
            (s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'All Statuses' : s}
              </option>
            )
          )}
        </select>
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1 rounded-md border border-[#E1E6EF] px-2.5 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F4F6F9]"
        >
          <RotateCcw size={12} /> Reset Filters
        </button>
      </div>

      {/* Section Tabs */}
      <div className="flex gap-1 overflow-x-auto rounded-xl border border-[#E1E6EF] bg-white px-3 shadow-sm">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setActiveTab(t)}
            className={`inline-flex shrink-0 items-center gap-2 border-b-[3px] px-3 py-3 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003985]/40 ${activeTab === t ? 'border-[#ED691D] font-bold text-[#003985]' : 'border-transparent font-medium text-[#5C6B85] hover:border-[#C9D3E4] hover:text-[#003985]'
              }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {activeTab === 'Overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Total Activities', val: filteredUnified.length, Icon: ClipboardList, bg: '#E6F1FB', fg: '#0C447C', tab: 'Overview' as AuditTab },
              { label: 'Login Activities', val: filteredLogins.length, Icon: LogIn, bg: '#E7F6EC', fg: '#166534', tab: 'Login History' as AuditTab },
              { label: 'Record Changes', val: filteredRecords.length, Icon: FileText, bg: '#FDF0E6', fg: '#9A4A0B', tab: 'Record Changes' as AuditTab },
              { label: 'Approval Activities', val: filteredApprovals.length, Icon: CheckCircle2, bg: '#E3F5F6', fg: '#0E6170', tab: 'Approval History' as AuditTab },
              { label: 'Deleted Records', val: filteredDeletions.length, Icon: Trash2, bg: '#FDECEC', fg: '#991B1B', tab: 'Deletion History' as AuditTab },
              { label: 'Permission Changes', val: filteredPermissions.length, Icon: KeyRound, bg: '#F1ECFB', fg: '#5B21B6', tab: 'Permission Changes' as AuditTab },
            ].map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={() => setActiveTab(c.tab)}
                style={{ background: c.bg, color: c.fg }}
                className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-[14px] border-2 p-5 text-left shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0 border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003985]/40"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-3 -right-2 opacity-15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-30 motion-reduce:transition-none"
                >
                  <c.Icon className="h-20 w-20" />
                </span>
                <div className="text-3xl font-bold leading-tight tabular-nums">{c.val}</div>
                <div className="mt-2 text-xs font-semibold">{c.label}</div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Module-wise Activity Chart */}
            <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4 lg:col-span-5">
              <h3 className="mb-3 text-sm font-bold text-[#003985]">Module-wise Activity Distribution</h3>
              <div className="space-y-2.5 text-xs">
                {moduleDistribution.map(([mod, count]) => {
                  const pct = Math.round((count / Math.max(1, filteredUnified.length)) * 100);
                  return (
                    <div key={mod}>
                      <div className="mb-1 flex justify-between">
                        <span className="font-semibold text-[#003985]">{mod}</span>
                        <span className="text-[#5C6B85]">{count} ({pct}%)</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#F4F6F9]">
                        <div className="h-2 rounded-full bg-[#003985]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Activity Timeline */}
            <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4 lg:col-span-7">
              <h3 className="mb-3 text-sm font-bold text-[#003985]">Recent Activity Timeline</h3>
              <div className="space-y-2">
                {filteredUnified.slice(0, 6).map((u) => (
                  <div
                    key={u.activityId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#EFEFEF] bg-[#FAFAFA] p-2.5 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#003985]">
                        {u.user} — <span className="font-normal text-[#333333]">{u.description}</span>
                      </div>
                      <div className="text-[11px] text-[#5C6B85]">
                        {u.activityId} · {u.module} · {u.recordRef} · {u.dateTime}
                      </div>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[u.status] ?? 'bg-slate-100 text-slate-700'}`}>
                      {u.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LOGIN HISTORY */}
      {activeTab === 'Login History' && (
        <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4">
          <div className="overflow-x-auto rounded-lg border border-[#E1E6EF]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FB] text-xs font-semibold text-[#5C6B85]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2">Activity ID</th>
                  <th className="px-3 py-2">Employee</th>
                  <th className="px-3 py-2">Date & Time</th>
                  <th className="px-3 py-2">IP & Location</th>
                  <th className="px-3 py-2">Device / Browser</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F6]">
                {filteredLogins.map((l) => (
                  <tr key={l.id} onClick={() => setLoginDetail(l)} className="cursor-pointer hover:bg-[#F9FAFB]">
                    <td className="px-4 py-3 font-semibold text-[#003985]">{l.id}</td>
                    <td className="px-3 py-2">{l.employeeName}</td>
                    <td className="px-4 py-3 text-[#5C6B85]">{l.loginDate} {l.loginTime}</td>
                    <td className="px-4 py-3 text-[#5C6B85]">{l.ipAddress} · {l.location}</td>
                    <td className="px-4 py-3 text-[#5C6B85]">{l.device} · {l.browser}</td>
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[l.status] ?? 'bg-slate-100'}`}>
                        {l.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* RECORD CHANGES */}
      {activeTab === 'Record Changes' && (
        <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4">
          <div className="overflow-x-auto rounded-lg border border-[#E1E6EF]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FB] text-xs font-semibold text-[#5C6B85]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2">Activity ID</th>
                  <th className="px-3 py-2">Date & Time</th>
                  <th className="px-3 py-2">User</th>
                  <th className="px-3 py-2">Module / Type</th>
                  <th className="px-3 py-2">Record</th>
                  <th className="px-3 py-2">Action</th>
                  <th className="px-3 py-2">Fields</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F6]">
                {filteredRecords.map((r) => (
                  <tr key={r.id} onClick={() => setRecDetail(r)} className="cursor-pointer hover:bg-[#F9FAFB]">
                    <td className="px-4 py-3 font-semibold text-[#003985]">{r.id}</td>
                    <td className="px-4 py-3 text-[#5C6B85]">{r.dateTime}</td>
                    <td className="px-3 py-2">{r.user}</td>
                    <td className="px-4 py-3 text-[#5C6B85]">{r.module} · {r.recordType}</td>
                    <td className="px-4 py-3 font-medium text-[#003985]">{r.recordName} ({r.recordId})</td>
                    <td className="px-3 py-2">{r.action}</td>
                    <td className="px-3 py-2">{r.changedFieldsCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* APPROVAL HISTORY */}
      {activeTab === 'Approval History' && (
        <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4">
          <div className="overflow-x-auto rounded-lg border border-[#E1E6EF]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FB] text-xs font-semibold text-[#5C6B85]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2">Activity ID</th>
                  <th className="px-3 py-2">Request ID</th>
                  <th className="px-3 py-2">Request Type</th>
                  <th className="px-3 py-2">Module</th>
                  <th className="px-3 py-2">Requested By</th>
                  <th className="px-3 py-2">Approver</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F6]">
                {filteredApprovals.map((a) => (
                  <tr key={a.id} onClick={() => setAprDetail(a)} className="cursor-pointer hover:bg-[#F9FAFB]">
                    <td className="px-4 py-3 font-semibold text-[#003985]">{a.id}</td>
                    <td className="px-4 py-3 font-medium">{a.requestId}</td>
                    <td className="px-3 py-2">{a.requestType}</td>
                    <td className="px-4 py-3 text-[#5C6B85]">{a.module}</td>
                    <td className="px-4 py-3 text-[#5C6B85]">{a.requestedBy}</td>
                    <td className="px-4 py-3 text-[#5C6B85]">{a.approver}</td>
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[a.status] ?? 'bg-slate-100'}`}>
                        {a.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DELETION HISTORY */}
      {activeTab === 'Deletion History' && (
        <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4">
          <div className="overflow-x-auto rounded-lg border border-[#E1E6EF]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FB] text-xs font-semibold text-[#5C6B85]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2">Activity ID</th>
                  <th className="px-3 py-2">Record Name</th>
                  <th className="px-3 py-2">Record ID</th>
                  <th className="px-3 py-2">Module / Type</th>
                  <th className="px-3 py-2">Deleted By</th>
                  <th className="px-3 py-2">Date & Time</th>
                  <th className="px-3 py-2">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F6]">
                {filteredDeletions.map((d) => (
                  <tr key={d.id} onClick={() => setDelDetail(d)} className="cursor-pointer hover:bg-[#F9FAFB]">
                    <td className="px-4 py-3 font-semibold text-[#003985]">{d.id}</td>
                    <td className="px-4 py-3 font-medium text-[#003985]">{d.recordName}</td>
                    <td className="px-4 py-3 text-[#5C6B85]">{d.recordId}</td>
                    <td className="px-4 py-3 text-[#5C6B85]">{d.module} · {d.recordType}</td>
                    <td className="px-4 py-3 text-[#5C6B85]">{d.deletedBy}</td>
                    <td className="px-4 py-3 text-[#5C6B85]">{d.deletedDate} {d.deletionTime}</td>
                    <td className="px-4 py-3 text-[#5C6B85]">{d.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PERMISSION CHANGES */}
      {activeTab === 'Permission Changes' && (
        <div className="rounded-xl border border-[#E1E6EF] bg-white shadow-sm p-4">
          <div className="overflow-x-auto rounded-lg border border-[#E1E6EF]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FB] text-xs font-semibold text-[#5C6B85]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2">Activity ID</th>
                  <th className="px-3 py-2">Date & Time</th>
                  <th className="px-3 py-2">Performed By</th>
                  <th className="px-3 py-2">Role / Employee</th>
                  <th className="px-3 py-2">Module</th>
                  <th className="px-3 py-2">Previous</th>
                  <th className="px-3 py-2">New</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F6]">
                {filteredPermissions.map((p) => (
                  <tr key={p.id} onClick={() => setPerDetail(p)} className="cursor-pointer hover:bg-[#F9FAFB]">
                    <td className="px-4 py-3 font-semibold text-[#003985]">{p.id}</td>
                    <td className="px-4 py-3 text-[#5C6B85]">{p.dateTime}</td>
                    <td className="px-4 py-3 text-[#5C6B85]">{p.performedBy}</td>
                    <td className="px-4 py-3 font-medium text-[#003985]">{p.targetName}</td>
                    <td className="px-4 py-3 text-[#5C6B85]">{p.module}</td>
                    <td className="px-4 py-3 text-red-700">{p.previousPermission}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-700">{p.newPermission}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Export Simulation Modal */}
      {exportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-xl border border-[#E1E6EF] bg-white shadow-sm shadow-xl">
            <div className="flex items-center justify-between bg-[#003985] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">Export Audit Logs ({exportModal})</h4>
              <button type="button" onClick={() => setExportModal(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 bg-[#F4F6F9] p-4 text-xs">
              <div className="rounded bg-white p-3 border border-[#E5E5E5] space-y-1">
                <div><strong>Company:</strong> Pixtron Systems Private Limited</div>
                <div><strong>Report:</strong> Audit Logs ({activeTab})</div>
                <div><strong>Date Filter:</strong> {datePreset}</div>
                <div><strong>Module Filter:</strong> {moduleFilter}</div>
                <div><strong>Matching Records:</strong> {filteredUnified.length}</div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setExportModal(null)}
                  className="rounded-lg border border-[#E1E6EF] bg-white px-3 py-1.5 font-semibold text-[#003985]"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => setExportModal(null)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#ED691D] px-3.5 py-1.5 font-semibold text-white"
                >
                  <Download size={13} /> Download {exportModal} (Simulated)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AuditLogs;
