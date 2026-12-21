import { useMemo, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Eye,
  Info,
  Layers,
  MoreVertical,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import {
  CRM_MODULES,
  type ApprovalRule,
  type CrmModule,
  type DataScope,
  type DataScopeRule,
  type RbacEmployee,
  type RbacTab,
  type RoleActivity,
  type RoleRecord,
} from './rbacTypes';
import {
  DEFAULT_MATRIX,
  INITIAL_APPROVALS,
  INITIAL_DATA_SCOPES,
  INITIAL_EMPLOYEES,
  INITIAL_ROLES,
  INITIAL_ROLE_ACTIVITIES,
  type PermissionMatrixState,
} from './rbacData';
import { LiveSettingsPanel } from '../LiveSettings';

const TABS: RbacTab[] = [
  'Overview',
  'Role Management',
  'Employee Role Assignment',
  'Module Permissions',
  'Data Scope',
  'Approval Matrix',
];

/* ---------- Shared UI helpers ---------- */

const inputCls =
  'h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-[13px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#003985] focus:ring-2 focus:ring-[#003985]/15';
const selectCls =
  'h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-[13px] text-slate-700 outline-none transition focus:border-[#003985] focus:ring-2 focus:ring-[#003985]/15';
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#d95d14] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50';
const btnGhost =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-[13px] font-semibold text-[#003985] shadow-sm transition hover:bg-slate-50 active:scale-[0.98]';
const cardCls = 'rounded-xl border border-slate-200 bg-white shadow-sm';
const thCls = 'px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500';
const tdCls = 'px-4 py-3 text-[13px]';

function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
  return (
    <span
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#003985]/10 font-bold text-[#003985]"
    >
      {initials || '?'}
    </span>
  );
}

function StatusBadge({ active, label }: { active: boolean; label?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${active ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
        }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-emerald-500' : 'bg-slate-400'}`} />
      {label ?? (active ? 'Active' : 'Inactive')}
    </span>
  );
}

function Modal({ title, onClose, children, maxW = 'max-w-md' }: { title: string; onClose: () => void; children: ReactNode; maxW?: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]" onClick={onClose}>
      <div
        className={`w-full ${maxW} overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-gradient-to-r from-[#003985] to-[#0a4fae] px-5 py-3.5 text-white">
          <h4 className="text-sm font-bold tracking-wide">{title}</h4>
          <button type="button" onClick={onClose} className="rounded-md p-1 transition hover:bg-white/15" aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className="space-y-4 bg-slate-50 p-5">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-[#003985]">{label}</span>
      {children}
    </label>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 py-8 text-center">
      <Info size={18} className="text-slate-400" />
      <span className="text-xs text-slate-500">{text}</span>
    </div>
  );
}

function SectionTitle({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="text-sm font-bold text-[#003985]">{title}</h3>
        {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

function BackHeader({ onBack, title, sub, right }: { onBack: () => void; title: string; sub: ReactNode; right?: ReactNode }) {
  return (
    <div className={`${cardCls} flex flex-wrap items-center justify-between gap-3 p-4`}>
      <div className="flex items-center gap-3">
        <button type="button" onClick={onBack} className={btnGhost}>
          <ArrowLeft size={14} /> Back
        </button>
        <div>
          <h3 className="text-base font-bold text-[#003985]">{title}</h3>
          <p className="text-xs text-slate-500">{sub}</p>
        </div>
      </div>
      {right}
    </div>
  );
}

const SCOPE_STYLE: Record<string, string> = {
  'Own Records': 'bg-sky-50 text-sky-700 ring-sky-200',
  'Team Records': 'bg-violet-50 text-violet-700 ring-violet-200',
  'Department Records': 'bg-amber-50 text-amber-700 ring-amber-200',
  'All Records': 'bg-rose-50 text-rose-700 ring-rose-200',
};

export function DynamicRbac() {
  const [activeTab, setActiveTab] = useState<RbacTab>('Overview');
  const [roles, setRoles] = useState<RoleRecord[]>(INITIAL_ROLES);
  const [employees, setEmployees] = useState<RbacEmployee[]>(INITIAL_EMPLOYEES);
  const [matrix, setMatrix] = useState<PermissionMatrixState>(DEFAULT_MATRIX);
  const [draftMatrix, setDraftMatrix] = useState<PermissionMatrixState>(DEFAULT_MATRIX);
  const [dataScopes, setDataScopes] = useState<DataScopeRule[]>(INITIAL_DATA_SCOPES);
  const [approvals, setApprovals] = useState<ApprovalRule[]>(INITIAL_APPROVALS);
  const [roleActivities, setRoleActivities] = useState<RoleActivity[]>(INITIAL_ROLE_ACTIVITIES);

  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'warning'; text: string } | null>(null);
  const notify = (type: 'success' | 'error' | 'warning', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  // Detail Views
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [selectedEmpId, setSelectedEmpId] = useState<string | null>(null);

  // Role Management state
  const [roleMenuId, setRoleMenuId] = useState<string | null>(null);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleRecord | null>(null);
  const [roleNameInput, setRoleNameInput] = useState('');
  const [roleDescInput, setRoleDescInput] = useState('');
  const [roleStatusInput, setRoleStatusInput] = useState<'Active' | 'Inactive'>('Active');

  // Employee Assignment state
  const [empSearch, setEmpSearch] = useState('');
  const [empRoleFilter, setEmpRoleFilter] = useState('All');
  const [empDeptFilter, setEmpDeptFilter] = useState('All');
  const [empStatusFilter, setEmpStatusFilter] = useState('All');
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignEmpId, setAssignEmpId] = useState('EMP-002');
  const [assignRoleId, setAssignRoleId] = useState('ROLE-002');
  const [assignDate, setAssignDate] = useState('2026-12-15');
  const [assignRemarks, setAssignRemarks] = useState('');

  // Matrix state
  const [matrixSearch, setMatrixSearch] = useState('');
  const [matrixRoleFilter, setMatrixRoleFilter] = useState('All');
  const [confirmResetMatrix, setConfirmResetMatrix] = useState(false);

  // Approval Modal
  const [apvModalOpen, setApvModalOpen] = useState(false);
  const [apvName, setApvName] = useState('');
  const [apvType, setApvType] = useState('Discount Approval');
  const [apvModule, setApvModule] = useState<CrmModule>('Sales');
  const [apvRoleId, setApvRoleId] = useState('ROLE-005');
  const [apvLevel, setApvLevel] = useState('Level 1');
  const [apvLimit, setApvLimit] = useState('');
  const [apvDesc, setApvDesc] = useState('');

  const roleMap = useMemo(() => new Map(roles.map((r) => [r.id, r])), [roles]);

  const roleCounts = useMemo(() => {
    const map: Record<string, { total: number; active: number; inactive: number }> = {};
    roles.forEach((r) => {
      map[r.id] = { total: 0, active: 0, inactive: 0 };
    });
    employees.forEach((e) => {
      if (!map[e.roleId]) map[e.roleId] = { total: 0, active: 0, inactive: 0 };
      map[e.roleId].total += 1;
      if (e.status === 'Active') map[e.roleId].active += 1;
      else map[e.roleId].inactive += 1;
    });
    return map;
  }, [roles, employees]);

  const activeUsersCount = employees.filter((e) => e.status === 'Active').length;
  const inactiveUsersCount = employees.length - activeUsersCount;

  const matrixHasUnsaved = JSON.stringify(matrix) !== JSON.stringify(draftMatrix);

  const toggleMatrixCell = (roleId: string, mod: CrmModule) => {
    if (roleId === 'ROLE-001' && mod === 'Settings' && draftMatrix[roleId]?.[mod]) {
      notify('warning', 'Safety lock: Admin Settings access cannot be removed.');
      return;
    }
    setDraftMatrix((prev) => ({
      ...prev,
      [roleId]: {
        ...(prev[roleId] ?? ({} as Record<CrmModule, boolean>)),
        [mod]: !prev[roleId]?.[mod],
      },
    }));
  };

  const setAllForRole = (roleId: string, val: boolean) => {
    setDraftMatrix((prev) => {
      const nextRole: Record<string, boolean> = {};
      CRM_MODULES.forEach((m) => {
        nextRole[m] = roleId === 'ROLE-001' && m === 'Settings' ? true : val;
      });
      return { ...prev, [roleId]: nextRole as Record<CrmModule, boolean> };
    });
  };

  const saveMatrix = () => {
    setMatrix(draftMatrix);
    notify('success', 'Module permission matrix saved.');
  };

  const handleSaveRole = () => {
    if (!roleNameInput.trim()) {
      notify('error', 'Role Name is required.');
      return;
    }
    if (editingRole) {
      setRoles((prev) =>
        prev.map((r) =>
          r.id !== editingRole.id
            ? r
            : { ...r, name: roleNameInput.trim(), description: roleDescInput.trim(), status: roleStatusInput }
        )
      );
      setRoleActivities((prev) => [
        {
          id: `RA-${Date.now()}`,
          roleId: editingRole.id,
          action: 'Role Updated',
          detail: `Updated role ${roleNameInput.trim()}`,
          performedBy: 'System Administrator',
          dateTime: '2026-12-15 13:00',
        },
        ...prev,
      ]);
      notify('success', `Role ${roleNameInput.trim()} updated.`);
    } else {
      const newId = `ROLE-${String(roles.length + 1).padStart(3, '0')}`;
      setRoles((prev) => [
        ...prev,
        {
          id: newId,
          name: roleNameInput.trim(),
          description: roleDescInput.trim(),
          status: roleStatusInput,
          createdDate: '2026-12-15',
        },
      ]);
      const emptyMods: Record<string, boolean> = {};
      CRM_MODULES.forEach((m) => {
        emptyMods[m] = false;
      });
      setMatrix((prev) => ({ ...prev, [newId]: emptyMods as Record<CrmModule, boolean> }));
      setDraftMatrix((prev) => ({ ...prev, [newId]: emptyMods as Record<CrmModule, boolean> }));
      notify('success', `Role ${roleNameInput.trim()} (${newId}) created.`);
    }
    setRoleModalOpen(false);
    setEditingRole(null);
  };

  const handleDeleteRole = (role: RoleRecord) => {
    const assigned = roleCounts[role.id]?.total ?? 0;
    if (assigned > 0) {
      notify('error', `Cannot delete "${role.name}": ${assigned} employee(s) are currently assigned to it.`);
      return;
    }
    setRoles((prev) => prev.filter((r) => r.id !== role.id));
    notify('success', `Role "${role.name}" deleted.`);
  };

  const handleAssignRole = () => {
    const emp = employees.find((e) => e.id === assignEmpId);
    if (!emp) return;
    const prevRoleName = roleMap.get(emp.roleId)?.name ?? emp.roleId;
    const newRoleName = roleMap.get(assignRoleId)?.name ?? assignRoleId;
    setEmployees((prev) =>
      prev.map((e) =>
        e.id !== assignEmpId
          ? e
          : {
            ...e,
            roleId: assignRoleId,
            assignedDate: assignDate,
            history: [
              {
                id: `RH-${Date.now()}`,
                previousRole: prevRoleName,
                newRole: newRoleName,
                changedBy: 'System Administrator',
                changeDate: assignDate,
                remarks: assignRemarks.trim() || 'Role updated',
              },
              ...e.history,
            ],
          }
      )
    );
    setAssignModalOpen(false);
    setAssignRemarks('');
    notify('success', `${emp.name} assigned to ${newRoleName}.`);
  };

  const handleSaveApproval = () => {
    if (!apvName.trim()) {
      notify('error', 'Approval Name is required.');
      return;
    }
    if (!matrix[apvRoleId]?.[apvModule]) {
      notify('error', 'Selected role does not have Read + Write access to this module.');
      return;
    }
    setApprovals((prev) => [
      {
        id: `APV-${String(prev.length + 1).padStart(3, '0')}`,
        approvalName: apvName.trim(),
        approvalType: apvType,
        module: apvModule,
        approverRoleId: apvRoleId,
        level: apvLevel,
        limit: apvLimit.trim() || 'No Limit',
        sequence: 1,
        description: apvDesc.trim(),
        status: 'Active',
      },
      ...prev,
    ]);
    setApvModalOpen(false);
    setApvName('');
    setApvLimit('');
    setApvDesc('');
    notify('success', 'Approval rule configured.');
  };

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    return employees.filter((e) => {
      if (empRoleFilter !== 'All' && e.roleId !== empRoleFilter) return false;
      if (empDeptFilter !== 'All' && e.department !== empDeptFilter) return false;
      if (empStatusFilter !== 'All' && e.status !== empStatusFilter) return false;
      if (q && !e.name.toLowerCase().includes(q) && !e.id.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [employees, empSearch, empRoleFilter, empDeptFilter, empStatusFilter]);

  const departments = useMemo(() => ['All', ...Array.from(new Set(employees.map((e) => e.department)))], [employees]);

  const visibleMatrixRoles = roles.filter((r) => matrixRoleFilter === 'All' || r.id === matrixRoleFilter);

  /* ---------- Dedicated Role Details Page ---------- */
  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? null;
  if (selectedRole) {
    const assignedEmps = employees.filter((e) => e.roleId === selectedRole.id);
    const rolePerms = matrix[selectedRole.id] ?? {};
    const roleScopes = dataScopes.filter((d) => d.roleId === selectedRole.id);
    const roleApvs = approvals.filter((a) => a.approverRoleId === selectedRole.id);
    const acts = roleActivities.filter((a) => a.roleId === selectedRole.id);
    const enabledCount = CRM_MODULES.filter((m) => rolePerms[m]).length;

    return (
      <div className="space-y-4">
        <BackHeader
          onBack={() => setSelectedRoleId(null)}
          title={`${selectedRole.name} (${selectedRole.id})`}
          sub={selectedRole.description || 'No description'}
          right={
            <div className="flex items-center gap-2">
              <StatusBadge active={selectedRole.status === 'Active'} label={selectedRole.status} />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#003985]/10 px-3 py-1 text-xs font-semibold text-[#003985]">
                <Users size={13} /> {assignedEmps.length} Assigned Users
              </span>
            </div>
          }
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className={`${cardCls} p-5`}>
            <SectionTitle title="Assigned Employees" sub={`${assignedEmps.length} user(s) with this role`} />
            <div className="mt-3 space-y-2">
              {assignedEmps.length === 0 ? (
                <EmptyState text="No employees assigned to this role." />
              ) : (
                assignedEmps.map((e) => (
                  <div key={e.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={e.name} />
                      <div>
                        <div className="text-[13px] font-semibold text-slate-800">{e.name}</div>
                        <div className="text-[11px] text-slate-500">{e.id}</div>
                      </div>
                    </div>
                    <span className="text-xs text-slate-500">
                      {e.department} · {e.designation}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className={`${cardCls} p-5`}>
            <SectionTitle
              title="Module Permissions (Read + Write)"
              sub={`${enabledCount} of ${CRM_MODULES.length} modules enabled`}
            />
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${(enabledCount / CRM_MODULES.length) * 100}%` }}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {CRM_MODULES.map((m) => (
                <span
                  key={m}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ring-1 ${rolePerms[m]
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                    : 'bg-slate-50 text-slate-400 ring-slate-200'
                    }`}
                >
                  {rolePerms[m] ? <CheckCircle2 size={12} /> : <X size={12} />} {m}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className={`${cardCls} p-5`}>
            <SectionTitle title="Data Scope & Approval Authority" />
            <div className="mt-3 space-y-2">
              {roleScopes.length === 0 && roleApvs.length === 0 && <EmptyState text="No data scope or approval rules configured." />}
              {roleScopes.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-[13px]">
                  <span className="font-medium text-slate-700">{s.module}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${SCOPE_STYLE[s.scope] ?? 'bg-slate-50 text-slate-600 ring-slate-200'}`}>
                    {s.scope}
                  </span>
                </div>
              ))}
              {roleApvs.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-[13px] text-emerald-800">
                  <span className="font-medium">{a.approvalName}</span>
                  <span className="text-[11px] font-semibold">{a.level}</span>
                </div>
              ))}
            </div>
          </div>

          <div className={`${cardCls} p-5`}>
            <SectionTitle title="Role Activity History" />
            <div className="mt-3">
              {acts.length === 0 ? (
                <EmptyState text="No recent role changes." />
              ) : (
                <ol className="relative space-y-3 border-l-2 border-slate-200 pl-4">
                  {acts.map((a) => (
                    <li key={a.id} className="relative text-[13px]">
                      <span className="absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#ED691D] ring-1 ring-[#ED691D]/40" />
                      <div className="font-semibold text-[#003985]">{a.action}</div>
                      <div className="text-slate-600">{a.detail}</div>
                      <div className="text-[11px] text-slate-400">
                        {a.dateTime} · {a.performedBy}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- Dedicated Employee Permission Details Page ---------- */
  const selectedEmp = employees.find((e) => e.id === selectedEmpId) ?? null;
  if (selectedEmp) {
    const empRole = roleMap.get(selectedEmp.roleId);
    const empPerms = matrix[selectedEmp.roleId] ?? {};
    const permitted = CRM_MODULES.filter((m) => empPerms[m]);
    const restricted = CRM_MODULES.filter((m) => !empPerms[m]);

    return (
      <div className="space-y-4">
        <div className={`${cardCls} flex flex-wrap items-center justify-between gap-3 p-4`}>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setSelectedEmpId(null)} className={btnGhost}>
              <ArrowLeft size={14} /> Back
            </button>
            <Avatar name={selectedEmp.name} size={40} />
            <div>
              <h3 className="text-base font-bold text-[#003985]">
                {selectedEmp.name} <span className="text-xs font-medium text-slate-400">({selectedEmp.id})</span>
              </h3>
              <p className="text-xs text-slate-500">
                {selectedEmp.designation} · {selectedEmp.department}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#003985]/10 px-3 py-1 text-xs font-semibold text-[#003985]">
              Role: {empRole?.name ?? selectedEmp.roleId}
            </span>
            <StatusBadge active={selectedEmp.status === 'Active'} label={selectedEmp.status} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className={`${cardCls} border-t-4 border-t-emerald-500 p-5`}>
            <SectionTitle title={`Read + Write Modules (${permitted.length})`} />
            <div className="mt-3 flex flex-wrap gap-2">
              {permitted.length === 0 ? (
                <EmptyState text="No modules permitted." />
              ) : (
                permitted.map((m) => (
                  <span key={m} className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                    <CheckCircle2 size={12} /> {m}
                  </span>
                ))
              )}
            </div>
          </div>
          <div className={`${cardCls} border-t-4 border-t-slate-300 p-5`}>
            <SectionTitle title={`Restricted Modules (${restricted.length})`} />
            <div className="mt-3 flex flex-wrap gap-2">
              {restricted.length === 0 ? (
                <EmptyState text="No restricted modules." />
              ) : (
                restricted.map((m) => (
                  <span key={m} className="inline-flex items-center gap-1 rounded-md bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-500 ring-1 ring-slate-200">
                    <X size={12} /> {m}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        <div className={`${cardCls} p-5`}>
          <SectionTitle title="Role Assignment History" />
          <div className="mt-3">
            {selectedEmp.history.length === 0 ? (
              <EmptyState text="No role changes recorded." />
            ) : (
              <ol className="relative space-y-3 border-l-2 border-slate-200 pl-4">
                {selectedEmp.history.map((h) => (
                  <li key={h.id} className="relative text-[13px]">
                    <span className="absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#003985] ring-1 ring-[#003985]/40" />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-slate-700">
                        {h.previousRole} <ChevronRight size={12} className="inline text-slate-400" />{' '}
                        <strong className="text-[#003985]">{h.newRole}</strong>
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {h.changeDate} · {h.changedBy}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">{h.remarks}</div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (import.meta.env.VITE_AUTH_MODE !== 'demo') {
    return <div className="space-y-4">
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-[#003985] to-[#0a4fae] p-5 text-white shadow-sm">
        <div className="relative flex items-center gap-4"><div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25"><ShieldCheck size={24} /></div><div><h2 className="text-lg font-bold">Dynamic RBAC</h2><p className="text-xs text-white/80">Tenant roles, registered permissions and data scopes</p></div></div>
      </div>
      <LiveSettingsPanel section="Roles & Permissions" />
    </div>;
  }

  /* ---------- Main View ---------- */
  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-[#003985] to-[#0a4fae] p-5 text-white shadow-sm">
        <div className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute right-24 top-8 h-20 w-20 rounded-full bg-[#ED691D]/30" />
        <div className="relative flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
            <ShieldCheck size={24} />
          </div>
          <div>
            <h2 className="text-lg font-bold">Dynamic RBAC</h2>
            <p className="text-xs text-white/80">
              Manage roles, employee assignments, module access (Read + Write), data scope, and approval authority.
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className={`${cardCls} overflow-x-auto px-2`}>
        <div className="flex min-w-max gap-1">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActiveTab(t)}
              className={`relative px-4 py-3 text-[13px] font-semibold transition ${activeTab === t ? 'text-[#003985]' : 'text-slate-500 hover:text-[#003985]'
                }`}
            >
              {t}
              <span
                className={`absolute inset-x-3 bottom-0 h-[3px] rounded-t-full transition ${activeTab === t ? 'bg-[#ED691D]' : 'bg-transparent'
                  }`}
              />
            </button>
          ))}
        </div>
      </div>

      {/* 1. OVERVIEW */}
      {activeTab === 'Overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              { label: 'Total Users', val: employees.length, icon: Users, tone: 'bg-[#003985]/10 text-[#003985]' },
              { label: 'Total Roles', val: roles.length, icon: ShieldCheck, tone: 'bg-violet-100 text-violet-700' },
              { label: 'Active Users', val: activeUsersCount, icon: UserCheck, tone: 'bg-emerald-100 text-emerald-700' },
              { label: 'Inactive Users', val: inactiveUsersCount, icon: UserX, tone: 'bg-slate-200 text-slate-600' },
              { label: 'Modules Configured', val: CRM_MODULES.length, icon: Layers, tone: 'bg-[#ED691D]/15 text-[#ED691D]' },
            ].map((c) => {
              const Icon = c.icon;
              return (
                <div key={c.label} className={`${cardCls} flex items-center gap-3 p-4 transition hover:shadow-md`}>
                  <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${c.tone}`}>
                    <Icon size={18} />
                  </span>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{c.label}</div>
                    <div className="text-2xl font-bold leading-tight text-[#003985]">{c.val}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className={`${cardCls} p-5`}>
            <SectionTitle title="Role-wise User Distribution" sub="Click a role to view its full details" />
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
              {roles.map((r) => {
                const counts = roleCounts[r.id] ?? { total: 0, active: 0, inactive: 0 };
                const pct = counts.total ? (counts.active / counts.total) * 100 : 0;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRoleId(r.id)}
                    className="group rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-left transition hover:-translate-y-0.5 hover:border-[#003985]/40 hover:bg-white hover:shadow-md"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-bold text-[#003985]">{r.name}</span>
                      <ChevronRight size={15} className="text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#ED691D]" />
                    </div>
                    <div className="mt-3 flex items-baseline gap-1">
                      <span className="text-2xl font-bold text-[#003985]">{counts.total}</span>
                      <span className="text-xs text-slate-500">Users</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-1.5 text-[11px] text-slate-500">
                      {counts.active} Active · {counts.inactive} Inactive
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2. ROLE MANAGEMENT */}
      {activeTab === 'Role Management' && (
        <div className={`${cardCls} space-y-4 p-5`}>
          <SectionTitle
            title="Roles"
            sub={`${roles.length} roles configured`}
            right={
              <button
                type="button"
                onClick={() => {
                  setEditingRole(null);
                  setRoleNameInput('');
                  setRoleDescInput('');
                  setRoleStatusInput('Active');
                  setRoleModalOpen(true);
                }}
                className={btnPrimary}
              >
                <Plus size={14} /> Create Role
              </button>
            }
          />
          {roleMenuId && <div className="fixed inset-0 z-20" onClick={() => setRoleMenuId(null)} />}
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  <th className={thCls}>Role ID</th>
                  <th className={thCls}>Role Name</th>
                  <th className={thCls}>Description</th>
                  <th className={thCls}>Users</th>
                  <th className={thCls}>Enabled Modules</th>
                  <th className={thCls}>Status</th>
                  <th className="w-10 px-2 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {roles.map((r, idx) => {
                  const enabledCount = CRM_MODULES.filter((m) => matrix[r.id]?.[m]).length;
                  const openUp = idx >= roles.length - 2 && roles.length > 3;
                  return (
                    <tr key={r.id} className="transition hover:bg-slate-50">
                      <td className={`${tdCls} font-semibold text-[#003985]`}>{r.id}</td>
                      <td className={tdCls}>
                        <button type="button" onClick={() => setSelectedRoleId(r.id)} className="font-semibold text-[#003985] hover:underline">
                          {r.name}
                        </button>
                      </td>
                      <td className={`${tdCls} max-w-[280px] text-slate-500`}>{r.description}</td>
                      <td className={`${tdCls} font-semibold`}>{roleCounts[r.id]?.total ?? 0}</td>
                      <td className={tdCls}>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
                            <div className="h-full rounded-full bg-[#003985]" style={{ width: `${(enabledCount / CRM_MODULES.length) * 100}%` }} />
                          </div>
                          <span className="text-xs text-slate-600">
                            {enabledCount}/{CRM_MODULES.length}
                          </span>
                        </div>
                      </td>
                      <td className={tdCls}>
                        <StatusBadge active={r.status === 'Active'} label={r.status} />
                      </td>
                      <td className="relative px-2 py-3">
                        <button
                          type="button"
                          onClick={() => setRoleMenuId(roleMenuId === r.id ? null : r.id)}
                          className="relative z-30 rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-[#003985]"
                          aria-label="Role actions"
                        >
                          <MoreVertical size={15} />
                        </button>
                        {roleMenuId === r.id && (
                          <div
                            className={`absolute right-8 z-30 w-44 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-xl ${openUp ? 'bottom-2' : 'top-2'
                              }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setRoleMenuId(null);
                                setSelectedRoleId(r.id);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-slate-700 hover:bg-slate-50"
                            >
                              <Eye size={14} /> View Details
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRoleMenuId(null);
                                setEditingRole(r);
                                setRoleNameInput(r.name);
                                setRoleDescInput(r.description);
                                setRoleStatusInput(r.status);
                                setRoleModalOpen(true);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-slate-700 hover:bg-slate-50"
                            >
                              <Pencil size={14} /> Edit Role
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRoleMenuId(null);
                                handleDeleteRole(r);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-red-600 hover:bg-red-50"
                            >
                              <Trash2 size={14} /> Delete Role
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
        </div>
      )}

      {/* 3. EMPLOYEE ROLE ASSIGNMENT */}
      {activeTab === 'Employee Role Assignment' && (
        <div className={`${cardCls} space-y-4 p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-60">
                <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  value={empSearch}
                  onChange={(e) => setEmpSearch(e.target.value)}
                  placeholder="Search employee..."
                  className={`${inputCls} pl-9`}
                />
              </div>
              <select value={empRoleFilter} onChange={(e) => setEmpRoleFilter(e.target.value)} className={selectCls}>
                <option value="All">All Roles</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <select value={empDeptFilter} onChange={(e) => setEmpDeptFilter(e.target.value)} className={selectCls}>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d === 'All' ? 'All Departments' : d}
                  </option>
                ))}
              </select>
              <select value={empStatusFilter} onChange={(e) => setEmpStatusFilter(e.target.value)} className={selectCls}>
                {['All', 'Active', 'Inactive'].map((s) => (
                  <option key={s} value={s}>
                    {s === 'All' ? 'All Statuses' : s}
                  </option>
                ))}
              </select>
            </div>
            <button type="button" onClick={() => setAssignModalOpen(true)} className={btnPrimary}>
              <UserCheck size={14} /> Assign / Change Role
            </button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  <th className={thCls}>Employee</th>
                  <th className={thCls}>Department</th>
                  <th className={thCls}>Designation</th>
                  <th className={thCls}>Assigned Role</th>
                  <th className={thCls}>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEmployees.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8">
                      <EmptyState text="No employees match the current filters." />
                    </td>
                  </tr>
                )}
                {filteredEmployees.map((e) => (
                  <tr key={e.id} className="transition hover:bg-slate-50">
                    <td className={tdCls}>
                      <button type="button" onClick={() => setSelectedEmpId(e.id)} className="flex items-center gap-2.5 text-left">
                        <Avatar name={e.name} />
                        <span>
                          <span className="block font-semibold text-[#003985] hover:underline">{e.name}</span>
                          <span className="block text-[11px] text-slate-500">{e.id}</span>
                        </span>
                      </button>
                    </td>
                    <td className={`${tdCls} text-slate-600`}>{e.department}</td>
                    <td className={`${tdCls} text-slate-600`}>{e.designation}</td>
                    <td className={tdCls}>
                      <span className="rounded-md bg-[#003985]/10 px-2.5 py-1 text-xs font-semibold text-[#003985]">
                        {roleMap.get(e.roleId)?.name ?? e.roleId}
                      </span>
                    </td>
                    <td className={tdCls}>
                      <StatusBadge active={e.status === 'Active'} label={e.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="text-xs text-slate-500">
            Showing {filteredEmployees.length} of {employees.length} employees
          </div>
        </div>
      )}

      {/* 4. MODULE PERMISSIONS MATRIX */}
      {activeTab === 'Module Permissions' && (
        <div className={`${cardCls} space-y-4 p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-56">
                <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  value={matrixSearch}
                  onChange={(e) => setMatrixSearch(e.target.value)}
                  placeholder="Search module..."
                  className={`${inputCls} pl-9`}
                />
              </div>
              <select value={matrixRoleFilter} onChange={(e) => setMatrixRoleFilter(e.target.value)} className={selectCls}>
                <option value="All">All Roles</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setConfirmResetMatrix(true)} className={btnGhost}>
                <RotateCcw size={14} /> Reset to Default
              </button>
              {matrixHasUnsaved && (
                <button type="button" onClick={() => setDraftMatrix(matrix)} className={btnGhost}>
                  Cancel Changes
                </button>
              )}
              <button type="button" onClick={saveMatrix} disabled={!matrixHasUnsaved} className={btnPrimary}>
                <Save size={14} /> Save Changes
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Info size={13} className="text-[#003985]" /> Checked = Read + Write · Unchecked = No Access
            </span>
            {matrixHasUnsaved && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                <AlertTriangle size={13} /> You have unsaved changes
              </span>
            )}
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    CRM Module
                  </th>
                  {visibleMatrixRoles.map((r) => (
                    <th key={r.id} className="min-w-[110px] px-3 py-2.5 text-center">
                      <div className="text-[13px] font-bold text-[#003985]">{r.name}</div>
                      <div className="text-[10px] font-normal text-slate-500">{roleCounts[r.id]?.total ?? 0} Users</div>
                      <div className="mt-1 flex justify-center gap-1.5">
                        <button type="button" onClick={() => setAllForRole(r.id, true)} className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100">
                          All
                        </button>
                        <button type="button" onClick={() => setAllForRole(r.id, false)} className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-600 hover:bg-red-100">
                          Clear
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {CRM_MODULES.filter((m) => m.toLowerCase().includes(matrixSearch.trim().toLowerCase())).map((mod) => (
                  <tr key={mod} className="group transition hover:bg-slate-50">
                    <td className="sticky left-0 z-10 bg-white px-4 py-2.5 text-[13px] font-semibold text-[#003985] group-hover:bg-slate-50">
                      {mod}
                    </td>
                    {visibleMatrixRoles.map((r) => (
                      <td key={r.id} className="px-3 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={Boolean(draftMatrix[r.id]?.[mod])}
                          onChange={() => toggleMatrixCell(r.id, mod)}
                          aria-label={`${r.name} ${mod}`}
                          className="h-4 w-4 cursor-pointer rounded accent-[#003985]"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. DATA SCOPE */}
      {activeTab === 'Data Scope' && (
        <div className={`${cardCls} space-y-4 p-5`}>
          <SectionTitle
            title="Data Scope Management"
            sub="Controls record visibility within permitted modules. Does not grant module access if unchecked."
          />
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  <th className={thCls}>Role</th>
                  <th className={thCls}>CRM Module</th>
                  <th className={thCls}>Module Access</th>
                  <th className={thCls}>Data Scope</th>
                  <th className={thCls}>Users</th>
                  <th className={thCls}>Last Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataScopes.map((ds) => {
                  const hasAccess = Boolean(matrix[ds.roleId]?.[ds.module]);
                  return (
                    <tr key={ds.id} className="transition hover:bg-slate-50">
                      <td className={`${tdCls} font-semibold text-[#003985]`}>{roleMap.get(ds.roleId)?.name ?? ds.roleId}</td>
                      <td className={tdCls}>{ds.module}</td>
                      <td className={tdCls}>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${hasAccess ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-red-50 text-red-700 ring-red-200'
                            }`}
                        >
                          {hasAccess ? 'Read + Write' : 'No Access'}
                        </span>
                      </td>
                      <td className={tdCls}>
                        <select
                          value={ds.scope}
                          onChange={(e) => {
                            const nextScope = e.target.value as DataScope;
                            if (nextScope === 'All Records') {
                              notify('warning', 'All Records grants organization-wide visibility for this module.');
                            }
                            setDataScopes((prev) =>
                              prev.map((x) => (x.id === ds.id ? { ...x, scope: nextScope, lastUpdated: '2026-12-15' } : x))
                            );
                          }}
                          className={`h-8 rounded-full border-0 px-3 text-xs font-semibold outline-none ring-1 ${SCOPE_STYLE[ds.scope] ?? ''}`}
                        >
                          {(['Own Records', 'Team Records', 'Department Records', 'All Records'] as DataScope[]).map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className={tdCls}>{roleCounts[ds.roleId]?.total ?? 0}</td>
                      <td className={`${tdCls} text-slate-500`}>{ds.lastUpdated}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. APPROVAL MATRIX */}
      {activeTab === 'Approval Matrix' && (
        <div className={`${cardCls} space-y-4 p-5`}>
          <SectionTitle
            title="Approval Authority Matrix"
            sub={`${approvals.length} approval rules configured`}
            right={
              <button type="button" onClick={() => setApvModalOpen(true)} className={btnPrimary}>
                <Plus size={14} /> Configure Approval
              </button>
            }
          />
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  <th className={thCls}>Approval Type</th>
                  <th className={thCls}>CRM Module</th>
                  <th className={thCls}>Approver Role</th>
                  <th className={thCls}>Level</th>
                  <th className={thCls}>Limit</th>
                  <th className={thCls}>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {approvals.map((a) => (
                  <tr key={a.id} className="transition hover:bg-slate-50">
                    <td className={`${tdCls} font-semibold text-[#003985]`}>{a.approvalName}</td>
                    <td className={tdCls}>{a.module}</td>
                    <td className={tdCls}>
                      <span className="rounded-md bg-[#003985]/10 px-2.5 py-1 text-xs font-semibold text-[#003985]">
                        {roleMap.get(a.approverRoleId)?.name ?? a.approverRoleId}
                      </span>
                    </td>
                    <td className={tdCls}>{a.level}</td>
                    <td className={`${tdCls} font-medium`}>{a.limit}</td>
                    <td className={tdCls}>
                      <StatusBadge active={a.status === 'Active'} label={a.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create/Edit Role Modal */}
      {roleModalOpen && (
        <Modal title={editingRole ? 'Edit Role' : 'Create Role'} onClose={() => setRoleModalOpen(false)}>
          <Field label="Role Name *">
            <input value={roleNameInput} onChange={(e) => setRoleNameInput(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Description">
            <input value={roleDescInput} onChange={(e) => setRoleDescInput(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Status">
            <select
              value={roleStatusInput}
              onChange={(e) => setRoleStatusInput(e.target.value as 'Active' | 'Inactive')}
              className={`${selectCls} w-full`}
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setRoleModalOpen(false)} className={btnGhost}>
              Cancel
            </button>
            <button type="button" onClick={handleSaveRole} className={btnPrimary}>
              Save Role
            </button>
          </div>
        </Modal>
      )}

      {/* Assign Role Modal */}
      {assignModalOpen && (
        <Modal title="Assign / Change Employee Role" onClose={() => setAssignModalOpen(false)}>
          <Field label="Employee *">
            <select value={assignEmpId} onChange={(e) => setAssignEmpId(e.target.value)} className={`${selectCls} w-full`}>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.id})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Role *">
            <select value={assignRoleId} onChange={(e) => setAssignRoleId(e.target.value)} className={`${selectCls} w-full`}>
              {roles
                .filter((r) => r.status === 'Active')
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
            </select>
          </Field>
          <Field label="Assignment Date">
            <input type="date" value={assignDate} onChange={(e) => setAssignDate(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Remarks">
            <input value={assignRemarks} onChange={(e) => setAssignRemarks(e.target.value)} className={inputCls} />
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setAssignModalOpen(false)} className={btnGhost}>
              Cancel
            </button>
            <button type="button" onClick={handleAssignRole} className={btnPrimary}>
              Save Assignment
            </button>
          </div>
        </Modal>
      )}

      {/* Configure Approval Modal */}
      {apvModalOpen && (
        <Modal title="Configure Approval Rule" onClose={() => setApvModalOpen(false)} maxW="max-w-lg">
          <Field label="Approval Name *">
            <input value={apvName} onChange={(e) => setApvName(e.target.value)} className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Module *">
              <select value={apvModule} onChange={(e) => setApvModule(e.target.value as CrmModule)} className={`${selectCls} w-full`}>
                {CRM_MODULES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Approver Role *">
              <select value={apvRoleId} onChange={(e) => setApvRoleId(e.target.value)} className={`${selectCls} w-full`}>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Approval Type">
              <input value={apvType} onChange={(e) => setApvType(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Level">
              <input value={apvLevel} onChange={(e) => setApvLevel(e.target.value)} className={inputCls} />
            </Field>
          </div>
          <Field label="Approval Limit">
            <input value={apvLimit} onChange={(e) => setApvLimit(e.target.value)} placeholder="e.g. ₹2,00,000" className={inputCls} />
          </Field>
          <Field label="Description">
            <input value={apvDesc} onChange={(e) => setApvDesc(e.target.value)} className={inputCls} />
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setApvModalOpen(false)} className={btnGhost}>
              Cancel
            </button>
            <button type="button" onClick={handleSaveApproval} className={btnPrimary}>
              Save Rule
            </button>
          </div>
        </Modal>
      )}

      {/* Reset Matrix Confirmation */}
      {confirmResetMatrix && (
        <Modal title="Reset Permission Matrix?" onClose={() => setConfirmResetMatrix(false)} maxW="max-w-sm">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600">
              <AlertTriangle size={18} />
            </span>
            <p className="text-[13px] text-slate-600">
              This will restore all role module permissions to the default configuration. Unsaved changes will be lost.
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setConfirmResetMatrix(false)} className={btnGhost}>
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftMatrix(DEFAULT_MATRIX);
                setMatrix(DEFAULT_MATRIX);
                setConfirmResetMatrix(false);
                notify('success', 'Permission matrix reset to default.');
              }}
              className={btnPrimary}
            >
              Confirm Reset
            </button>
          </div>
        </Modal>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[60] flex max-w-sm items-start gap-2.5 rounded-xl border px-4 py-3 text-[13px] font-semibold shadow-xl ${toast.type === 'success'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
            : toast.type === 'warning'
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-red-200 bg-red-50 text-red-800'
            }`}
        >
          <span className="mt-0.5">{toast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}</span>
          <span className="flex-1">{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="opacity-60 transition hover:opacity-100" aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

export default DynamicRbac;
