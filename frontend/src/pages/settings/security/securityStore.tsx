import { createContext, useContext, useState, type ReactNode } from 'react';
import {
  type EmployeeSecurityRecord,
  type IpRestrictionConfig,
  type IpRestrictionEntry,
  type LoginAlertRule,
  type LoginAttemptPolicy,
  type MfaEnforcementConfig,
  type MfaMethod,
  type MfaMethodConfig,
  type PasswordPolicyConfig,
  type PasswordResetRequest,
  type ResetRequestStatus,
  type RevocationRecord,
  type RoleName,
  type SecurityActivityRecord,
  type SecurityAlertRecord,
  type SecuritySection,
  type SessionRecord,
  type SessionTimeoutPolicy,
  computePasswordStatus,
} from './securityTypes';
import {
  DEFAULT_IP_RESTRICTIONS,
  DEFAULT_LOGIN_ALERT_RULES,
  DEFAULT_LOGIN_ATTEMPT_POLICY,
  DEFAULT_MFA_ENFORCEMENT,
  DEFAULT_MFA_METHODS,
  DEFAULT_PASSWORD_POLICY,
  DEFAULT_SESSION_TIMEOUT_POLICY,
  INITIAL_ACTIVITIES,
  INITIAL_ALERTS,
  INITIAL_RESET_REQUESTS,
  INITIAL_REVOCATIONS,
  INITIAL_SESSIONS,
  buildInitialEmployees,
} from './securityData';

export type ToastMessage = { id: string; type: 'success' | 'error' | 'warning'; text: string };

interface SecurityContextValue {
  activeSection: SecuritySection;
  setActiveSection: (s: SecuritySection) => void;
  sectionFilter: string;
  setSectionFilter: (f: string) => void;
  navigateTo: (s: SecuritySection, filter?: string) => void;

  currentRole: RoleName;
  setCurrentRole: (r: RoleName) => void;

  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;

  employees: EmployeeSecurityRecord[];
  passwordPolicy: PasswordPolicyConfig;
  resetRequests: PasswordResetRequest[];
  mfaMethods: MfaMethodConfig;
  mfaEnforcement: MfaEnforcementConfig;
  sessions: SessionRecord[];
  revocations: RevocationRecord[];
  loginAttemptPolicy: LoginAttemptPolicy;
  sessionTimeoutPolicy: SessionTimeoutPolicy;
  loginAlertRules: LoginAlertRule[];
  alerts: SecurityAlertRecord[];
  ipRestrictions: IpRestrictionConfig;
  activities: SecurityActivityRecord[];

  // Actions
  updatePasswordPolicy: (next: PasswordPolicyConfig) => void;
  resetPasswordPolicyToDefault: () => void;
  adminResetPassword: (
    empId: string,
    method: 'Simulated Reset Link' | 'Force Change on Next Login',
    reason: string,
    remarks?: string
  ) => void;
  requirePasswordChange: (empId: string) => void;
  changeOwnPassword: (empId: string) => void;
  updateResetRequestStatus: (reqId: string, status: ResetRequestStatus) => void;

  updateMfaMethods: (next: MfaMethodConfig) => void;
  updateMfaEnforcement: (next: MfaEnforcementConfig) => void;
  enrollEmployeeMfa: (empId: string, method: MfaMethod) => void;
  disableEmployeeMfa: (empId: string, reason: string) => boolean;
  resetEmployeeMfa: (empId: string, reason: string) => void;
  toggleRequireMfa: (empId: string, required: boolean) => void;

  refreshSessionStatuses: () => void;
  revokeSession: (sessionId: string, reason: string, remarks?: string) => void;
  revokeAllEmployeeSessions: (empId: string, reason: string, remarks?: string) => number;
  globalRevokeAllSessions: (reason: string, remarks?: string) => number;

  updateLoginAttemptPolicy: (next: LoginAttemptPolicy) => void;
  simulateLoginAttempt: (empId: string, result: 'Success' | 'Failure') => void;
  unlockAccount: (empId: string, reason: string) => void;
  resetFailedAttempts: (empId: string) => void;
  updateSessionTimeoutPolicy: (next: SessionTimeoutPolicy) => void;
  updateLoginAlertRules: (next: LoginAlertRule[]) => void;
  acknowledgeAlert: (alertId: string) => void;
  resolveAlert: (alertId: string) => void;
  toggleIpRestrictionsEnabled: (enabled: boolean, mode?: IpRestrictionConfig['mode']) => void;
  upsertIpEntry: (entry: Omit<IpRestrictionEntry, 'id' | 'createdBy' | 'createdDate'>, editId?: string) => void;
  toggleIpEntryStatus: (id: string) => void;
  removeIpEntry: (id: string) => void;
}

const SecurityContext = createContext<SecurityContextValue | null>(null);

const nowStr = () => '2026-12-15 12:30';
const todayStr = () => '2026-12-15';

export function SecurityProvider({ children }: { children: ReactNode }) {
  const [activeSection, setActiveSection] = useState<SecuritySection>('Overview');
  const [sectionFilter, setSectionFilter] = useState<string>('');
  const [currentRole, setCurrentRole] = useState<RoleName>('Company Administrator');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [employees, setEmployees] = useState<EmployeeSecurityRecord[]>(() => buildInitialEmployees());
  const [passwordPolicy, setPasswordPolicy] = useState<PasswordPolicyConfig>(DEFAULT_PASSWORD_POLICY);
  const [resetRequests, setResetRequests] = useState<PasswordResetRequest[]>(INITIAL_RESET_REQUESTS);
  const [mfaMethods, setMfaMethods] = useState<MfaMethodConfig>(DEFAULT_MFA_METHODS);
  const [mfaEnforcement, setMfaEnforcement] = useState<MfaEnforcementConfig>(DEFAULT_MFA_ENFORCEMENT);
  const [sessions, setSessions] = useState<SessionRecord[]>(INITIAL_SESSIONS);
  const [revocations, setRevocations] = useState<RevocationRecord[]>(INITIAL_REVOCATIONS);
  const [loginAttemptPolicy, setLoginAttemptPolicy] = useState<LoginAttemptPolicy>(DEFAULT_LOGIN_ATTEMPT_POLICY);
  const [sessionTimeoutPolicy, setSessionTimeoutPolicy] = useState<SessionTimeoutPolicy>(DEFAULT_SESSION_TIMEOUT_POLICY);
  const [loginAlertRules, setLoginAlertRules] = useState<LoginAlertRule[]>(DEFAULT_LOGIN_ALERT_RULES);
  const [alerts, setAlerts] = useState<SecurityAlertRecord[]>(INITIAL_ALERTS);
  const [ipRestrictions, setIpRestrictions] = useState<IpRestrictionConfig>(DEFAULT_IP_RESTRICTIONS);
  const [activities, setActivities] = useState<SecurityActivityRecord[]>(INITIAL_ACTIVITIES);

  const pushToast = (type: ToastMessage['type'], text: string) => {
    const id = Math.random().toString(36).slice(2, 8);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  };

  const dismissToast = (id: string) => setToasts((prev) => prev.filter((t) => t.id !== id));

  const navigateTo = (s: SecuritySection, filter = '') => {
    setSectionFilter(filter);
    setActiveSection(s);
  };

  const addActivity = (entry: Omit<SecurityActivityRecord, 'id' | 'timestamp'>) => {
    setActivities((prev) => [
      {
        ...entry,
        id: `SEC-${String(prev.length + 1).padStart(3, '0')}`,
        timestamp: nowStr(),
      },
      ...prev,
    ]);
  };

  const addAlert = (entry: Omit<SecurityAlertRecord, 'id' | 'triggeredAt' | 'status'>) => {
    setAlerts((prev) => [
      {
        ...entry,
        id: `ALT-${String(prev.length + 1).padStart(3, '0')}`,
        triggeredAt: nowStr(),
        status: 'New',
      },
      ...prev,
    ]);
  };

  const updatePasswordPolicy = (next: PasswordPolicyConfig) => {
    setPasswordPolicy(next);
    setEmployees((prev) =>
      prev.map((emp) => ({
        ...emp,
        passwordStatus: computePasswordStatus(emp.lastPasswordChange, emp.forceChangeOnNextLogin, next),
      }))
    );
    addActivity({
      activityType: 'Password Policy Updated',
      module: 'Password Management',
      description: `Validity set to ${next.validityDays} days, min length ${next.minLength}`,
      performedBy: currentRole,
      result: 'Success',
    });
    pushToast('success', 'Password policy saved and employee statuses recalculated.');
  };

  const resetPasswordPolicyToDefault = () => {
    updatePasswordPolicy(DEFAULT_PASSWORD_POLICY);
  };

  const adminResetPassword = (
    empId: string,
    method: 'Simulated Reset Link' | 'Force Change on Next Login',
    reason: string,
    remarks?: string
  ) => {
    const target = employees.find((e) => e.id === empId);
    if (!target) return;
    const force = method === 'Force Change on Next Login';
    setEmployees((prev) =>
      prev.map((e) =>
        e.id !== empId
          ? e
          : {
              ...e,
              lastResetDate: todayStr(),
              forceChangeOnNextLogin: force,
              passwordStatus: force ? 'Reset Required' : 'Active',
              lastPasswordChange: force ? e.lastPasswordChange : todayStr(),
              resetHistory: [
                {
                  id: `PR-${Date.now()}`,
                  date: nowStr(),
                  method,
                  reason,
                  performedBy: currentRole,
                  remarks,
                },
                ...e.resetHistory,
              ],
            }
      )
    );
    addActivity({
      activityType: 'Password Reset Completed',
      module: 'Password Management',
      description: `${method} applied (${reason})`,
      performedBy: currentRole,
      affectedEmployeeId: target.id,
      affectedEmployeeName: target.name,
      result: 'Success',
    });
    pushToast('success', `Password reset completed for ${target.name}.`);
  };

  const requirePasswordChange = (empId: string) => {
    const target = employees.find((e) => e.id === empId);
    if (!target) return;
    setEmployees((prev) =>
      prev.map((e) =>
        e.id !== empId ? e : { ...e, forceChangeOnNextLogin: true, passwordStatus: 'Reset Required' }
      )
    );
    addActivity({
      activityType: 'Password Change Required',
      module: 'Password Management',
      description: 'Marked password as Reset Required on next login',
      performedBy: currentRole,
      affectedEmployeeId: target.id,
      affectedEmployeeName: target.name,
      result: 'Success',
    });
    pushToast('success', `${target.name} will be required to change password on next login.`);
  };

  const changeOwnPassword = (empId: string) => {
    const target = employees.find((e) => e.id === empId);
    if (!target) return;
    setEmployees((prev) =>
      prev.map((e) =>
        e.id !== empId
          ? e
          : {
              ...e,
              lastPasswordChange: todayStr(),
              forceChangeOnNextLogin: false,
              passwordStatus: 'Active',
              passwordHistory: [
                {
                  id: `PH-${Date.now()}`,
                  changedAt: todayStr(),
                  changedBy: e.name,
                  method: 'Self-Service',
                  maskedHash: '•••••••••••• (SHA-256 simulated)',
                },
                ...e.passwordHistory,
              ],
            }
      )
    );
    addActivity({
      activityType: 'Password Changed',
      module: 'Password Management',
      description: 'Employee changed password via self-service form',
      performedBy: target.name,
      affectedEmployeeId: target.id,
      affectedEmployeeName: target.name,
      result: 'Success',
    });
    pushToast('success', 'Password updated successfully.');
  };

  const updateResetRequestStatus = (reqId: string, status: ResetRequestStatus) => {
    const req = resetRequests.find((r) => r.id === reqId);
    if (!req) return;
    setResetRequests((prev) => prev.map((r) => (r.id === reqId ? { ...r, status } : r)));
    addActivity({
      activityType: `Password Reset Request ${status}`,
      module: 'Password Management',
      description: `Request ${reqId} marked as ${status}`,
      performedBy: currentRole,
      affectedEmployeeId: req.employeeId,
      affectedEmployeeName: req.employeeName,
      relatedRecordId: reqId,
      result: 'Success',
    });
    pushToast('success', `Reset request ${reqId} marked ${status}.`);
  };

  const updateMfaMethods = (next: MfaMethodConfig) => {
    setMfaMethods(next);
    addActivity({
      activityType: 'MFA Methods Updated',
      module: 'Multi-Factor Authentication',
      description: 'Updated Authenticator App / Email OTP / SMS OTP configuration',
      performedBy: currentRole,
      result: 'Success',
    });
    pushToast('success', 'MFA authentication methods updated.');
  };

  const updateMfaEnforcement = (next: MfaEnforcementConfig) => {
    setMfaEnforcement(next);
    setEmployees((prev) =>
      prev.map((e) => {
        const required =
          next.mode === 'Mandatory for All Users'
            ? e.userStatus === 'Active'
            : next.mode === 'Role-Based Enforcement'
              ? next.enforcedRoles.includes(e.role) || (next.alwaysRequireForAdmins && e.role === 'Company Administrator')
              : next.alwaysRequireForAdmins && e.role === 'Company Administrator';

        let mfaStatus = e.mfaStatus;
        if (required && e.mfaStatus === 'Disabled') {
          mfaStatus = 'Enforcement Required';
        } else if (!required && e.mfaStatus === 'Enforcement Required') {
          mfaStatus = 'Disabled';
        }
        return { ...e, mfaRequired: required, mfaStatus };
      })
    );
    addActivity({
      activityType: 'MFA Policy Updated',
      module: 'Multi-Factor Authentication',
      description: `Enforcement mode set to ${next.mode}`,
      performedBy: currentRole,
      result: 'Success',
    });
    pushToast('success', `MFA enforcement updated to ${next.mode}.`);
  };

  const enrollEmployeeMfa = (empId: string, method: MfaMethod) => {
    const target = employees.find((e) => e.id === empId);
    if (!target) return;
    setEmployees((prev) =>
      prev.map((e) =>
        e.id !== empId
          ? e
          : {
              ...e,
              mfaStatus: 'Enabled',
              mfaMethod: method,
              mfaEnrollmentDate: todayStr(),
              mfaLastVerification: nowStr(),
              registeredDevices: Math.max(1, e.registeredDevices),
              mfaHistory: [
                {
                  id: `MH-${Date.now()}`,
                  date: nowStr(),
                  action: 'Enabled',
                  method,
                  performedBy: currentRole,
                },
                ...e.mfaHistory,
              ],
            }
      )
    );
    addActivity({
      activityType: 'MFA Enabled',
      module: 'Multi-Factor Authentication',
      description: `Enrolled in ${method} (simulated)`,
      performedBy: currentRole,
      affectedEmployeeId: target.id,
      affectedEmployeeName: target.name,
      result: 'Success',
    });
    pushToast('success', `MFA enabled for ${target.name} using ${method}.`);
  };

  const disableEmployeeMfa = (empId: string, reason: string): boolean => {
    const target = employees.find((e) => e.id === empId);
    if (!target) return false;
    if (target.mfaRequired) {
      pushToast('error', `Cannot disable MFA: ${target.name} is covered by mandatory MFA policy.`);
      return false;
    }
    setEmployees((prev) =>
      prev.map((e) =>
        e.id !== empId
          ? e
          : {
              ...e,
              mfaStatus: 'Disabled',
              mfaMethod: 'None',
              registeredDevices: 0,
              mfaHistory: [
                {
                  id: `MH-${Date.now()}`,
                  date: nowStr(),
                  action: 'Disabled',
                  method: e.mfaMethod,
                  performedBy: currentRole,
                  reason,
                },
                ...e.mfaHistory,
              ],
            }
      )
    );
    addActivity({
      activityType: 'MFA Disabled',
      module: 'Multi-Factor Authentication',
      description: `MFA disabled (${reason})`,
      performedBy: currentRole,
      affectedEmployeeId: target.id,
      affectedEmployeeName: target.name,
      result: 'Success',
    });
    pushToast('success', `MFA disabled for ${target.name}.`);
    return true;
  };

  const resetEmployeeMfa = (empId: string, reason: string) => {
    const target = employees.find((e) => e.id === empId);
    if (!target) return;
    setEmployees((prev) =>
      prev.map((e) =>
        e.id !== empId
          ? e
          : {
              ...e,
              mfaStatus: e.mfaRequired ? 'Pending Enrollment' : 'Disabled',
              mfaMethod: 'None',
              registeredDevices: 0,
              mfaHistory: [
                {
                  id: `MH-${Date.now()}`,
                  date: nowStr(),
                  action: 'Enrollment Reset',
                  method: e.mfaMethod,
                  performedBy: currentRole,
                  reason,
                },
                ...e.mfaHistory,
              ],
            }
      )
    );
    addActivity({
      activityType: 'MFA Enrollment Reset',
      module: 'Multi-Factor Authentication',
      description: `MFA enrollment reset (${reason})`,
      performedBy: currentRole,
      affectedEmployeeId: target.id,
      affectedEmployeeName: target.name,
      result: 'Success',
    });
    pushToast('success', `MFA enrollment reset for ${target.name}.`);
  };

  const toggleRequireMfa = (empId: string, required: boolean) => {
    setEmployees((prev) =>
      prev.map((e) =>
        e.id !== empId
          ? e
          : {
              ...e,
              mfaRequired: required,
              mfaStatus: required && e.mfaStatus === 'Disabled' ? 'Pending Enrollment' : e.mfaStatus,
            }
      )
    );
    pushToast('success', required ? 'MFA enrollment marked required.' : 'MFA requirement removed.');
  };

  const refreshSessionStatuses = () => {
    let changed = 0;
    setSessions((prev) =>
      prev.map((s) => {
        if (s.status === 'Revoked' || s.status === 'Expired') return s;
        if (sessionTimeoutPolicy.maxDurationEnabled && s.durationHours >= sessionTimeoutPolicy.maxDurationHours) {
          changed++;
          return {
            ...s,
            status: 'Expired',
            timeline: [
              ...s.timeline,
              {
                id: `T-${Date.now()}`,
                timestamp: nowStr(),
                event: 'Session Expired',
                detail: `Exceeded max session duration (${sessionTimeoutPolicy.maxDurationHours}h)`,
              },
            ],
          };
        }
        if (sessionTimeoutPolicy.idleTimeoutEnabled && s.idleMinutes >= sessionTimeoutPolicy.idleTimeoutMinutes) {
          const nextStatus = sessionTimeoutPolicy.autoLogoutOnIdle ? 'Expired' : 'Idle';
          if (s.status !== nextStatus) {
            changed++;
            return {
              ...s,
              status: nextStatus,
              timeline: [
                ...s.timeline,
                {
                  id: `T-${Date.now()}`,
                  timestamp: nowStr(),
                  event: nextStatus === 'Expired' ? 'Session Expired' : 'Session Idle',
                  detail: `Idle ${s.idleMinutes}m exceeded ${sessionTimeoutPolicy.idleTimeoutMinutes}m threshold`,
                },
              ],
            };
          }
        }
        return s;
      })
    );
    addActivity({
      activityType: 'Session Statuses Refreshed',
      module: 'Active Sessions',
      description: `Evaluated timeout policies across sessions (${changed} updated)`,
      performedBy: currentRole,
      result: 'Success',
    });
    pushToast('success', `Session statuses refreshed (${changed} updated).`);
  };

  const revokeSession = (sessionId: string, reason: string, remarks?: string) => {
    const target = sessions.find((s) => s.id === sessionId);
    if (!target || target.status === 'Revoked' || target.status === 'Expired') return;
    setSessions((prev) =>
      prev.map((s) =>
        s.id !== sessionId
          ? s
          : {
              ...s,
              status: 'Revoked',
              timeline: [
                ...s.timeline,
                {
                  id: `T-${Date.now()}`,
                  timestamp: nowStr(),
                  event: 'Session Revoked',
                  detail: `Revoked by ${currentRole} (${reason})`,
                },
              ],
            }
      )
    );
    const revId = `REV-${String(revocations.length + 1).padStart(3, '0')}`;
    setRevocations((prev) => [
      {
        id: revId,
        sessionId: target.id,
        employeeId: target.employeeId,
        employeeName: target.employeeName,
        device: `${target.deviceName} (${target.browser})`,
        ipAddress: target.ipAddress,
        revocationType: 'Individual Session',
        reason,
        remarks,
        revokedBy: currentRole,
        revokedAt: nowStr(),
      },
      ...prev,
    ]);
    addActivity({
      activityType: 'Session Revoked',
      module: 'Session Revocation',
      description: `Revoked ${target.id} (${reason})`,
      performedBy: currentRole,
      affectedEmployeeId: target.employeeId,
      affectedEmployeeName: target.employeeName,
      relatedRecordId: revId,
      result: 'Success',
    });
    pushToast('success', `Session ${target.id} revoked.`);
  };

  const revokeAllEmployeeSessions = (empId: string, reason: string, remarks?: string): number => {
    const matching = sessions.filter((s) => s.employeeId === empId && (s.status === 'Active' || s.status === 'Idle'));
    if (matching.length === 0) return 0;
    const empName = matching[0].employeeName;
    const ids = new Set(matching.map((m) => m.id));
    setSessions((prev) =>
      prev.map((s) =>
        !ids.has(s.id)
          ? s
          : {
              ...s,
              status: 'Revoked',
              timeline: [
                ...s.timeline,
                {
                  id: `T-${Date.now()}`,
                  timestamp: nowStr(),
                  event: 'Session Revoked',
                  detail: `All user sessions revoked (${reason})`,
                },
              ],
            }
      )
    );
    setRevocations((prev) => [
      ...matching.map((m, i) => ({
        id: `REV-${String(prev.length + i + 1).padStart(3, '0')}`,
        sessionId: m.id,
        employeeId: m.employeeId,
        employeeName: m.employeeName,
        device: `${m.deviceName} (${m.browser})`,
        ipAddress: m.ipAddress,
        revocationType: 'All User Sessions' as const,
        reason,
        remarks,
        revokedBy: currentRole,
        revokedAt: nowStr(),
      })),
      ...prev,
    ]);
    addActivity({
      activityType: 'All Employee Sessions Revoked',
      module: 'Session Revocation',
      description: `Revoked ${matching.length} session(s) for ${empName} (${reason})`,
      performedBy: currentRole,
      affectedEmployeeId: empId,
      affectedEmployeeName: empName,
      result: 'Success',
    });
    pushToast('success', `Revoked ${matching.length} session(s) for ${empName}.`);
    return matching.length;
  };

  const globalRevokeAllSessions = (reason: string, remarks?: string): number => {
    const matching = sessions.filter((s) => s.status === 'Active' || s.status === 'Idle');
    if (matching.length === 0) return 0;
    const ids = new Set(matching.map((m) => m.id));
    setSessions((prev) =>
      prev.map((s) =>
        !ids.has(s.id)
          ? s
          : {
              ...s,
              status: 'Revoked',
              timeline: [
                ...s.timeline,
                {
                  id: `T-${Date.now()}`,
                  timestamp: nowStr(),
                  event: 'Session Revoked',
                  detail: `Global session revocation (${reason})`,
                },
              ],
            }
      )
    );
    setRevocations((prev) => [
      ...matching.map((m, i) => ({
        id: `REV-${String(prev.length + i + 1).padStart(3, '0')}`,
        sessionId: m.id,
        employeeId: m.employeeId,
        employeeName: m.employeeName,
        device: `${m.deviceName} (${m.browser})`,
        ipAddress: m.ipAddress,
        revocationType: 'Global Session Revocation' as const,
        reason,
        remarks,
        revokedBy: currentRole,
        revokedAt: nowStr(),
      })),
      ...prev,
    ]);
    addActivity({
      activityType: 'Global Sessions Revoked',
      module: 'Session Revocation',
      description: `Global revocation terminated ${matching.length} active session(s) (${reason})`,
      performedBy: currentRole,
      result: 'Warning',
    });
    pushToast('warning', `Global revocation terminated ${matching.length} active session(s).`);
    return matching.length;
  };

  const updateLoginAttemptPolicy = (next: LoginAttemptPolicy) => {
    setLoginAttemptPolicy(next);
    addActivity({
      activityType: 'Security Policy Updated',
      module: 'Security Policies',
      description: `Login attempt policy updated (max ${next.maxFailedAttempts} attempts)`,
      performedBy: currentRole,
      result: 'Success',
    });
    pushToast('success', 'Login attempt policy saved.');
  };

  const simulateLoginAttempt = (empId: string, result: 'Success' | 'Failure') => {
    const target = employees.find((e) => e.id === empId);
    if (!target) return;

    if (result === 'Success') {
      setEmployees((prev) =>
        prev.map((e) =>
          e.id !== empId
            ? e
            : {
                ...e,
                failedAttempts: 0,
                lastSuccessfulLogin: nowStr(),
              }
        )
      );
      addActivity({
        activityType: 'Simulated Login Success',
        module: 'Security Policies',
        description: `Successful login simulated for ${target.name}; failed counter reset`,
        performedBy: currentRole,
        affectedEmployeeId: target.id,
        affectedEmployeeName: target.name,
        result: 'Success',
      });
      pushToast('success', `Simulated login success for ${target.name}.`);
      return;
    }

    const nextAttempts = target.failedAttempts + 1;
    const shouldLock =
      loginAttemptPolicy.enabled &&
      loginAttemptPolicy.enableTemporaryLockout &&
      nextAttempts >= loginAttemptPolicy.maxFailedAttempts;

    setEmployees((prev) =>
      prev.map((e) =>
        e.id !== empId
          ? e
          : {
              ...e,
              failedAttempts: nextAttempts,
              lastFailedAttempt: nowStr(),
              accountStatus: shouldLock ? 'Locked' : e.accountStatus,
              lockoutStart: shouldLock ? nowStr() : e.lockoutStart,
              lockoutUntil: shouldLock ? '2026-12-15 12:45' : e.lockoutUntil,
              failedLoginTimeline: [
                {
                  id: `FL-${Date.now()}`,
                  timestamp: nowStr(),
                  ipAddress: '103.24.112.99',
                  device: 'Simulated Browser',
                  reason: 'Invalid password (simulated)',
                },
                ...e.failedLoginTimeline,
              ],
              lockoutHistory: shouldLock
                ? [
                    {
                      id: `LH-${Date.now()}`,
                      lockedAt: nowStr(),
                      reason: `Reached ${nextAttempts} failed attempts`,
                    },
                    ...e.lockoutHistory,
                  ]
                : e.lockoutHistory,
            }
      )
    );

    if (shouldLock) {
      addAlert({
        alertType: 'Account Lockout',
        employeeId: target.id,
        employeeName: target.name,
        description: `Account locked after ${nextAttempts} failed login attempts (simulated).`,
        severity: 'Critical',
      });
      addActivity({
        activityType: 'Account Locked',
        module: 'Security Policies',
        description: `Account locked after ${nextAttempts} failed attempts`,
        performedBy: 'System (Simulated)',
        affectedEmployeeId: target.id,
        affectedEmployeeName: target.name,
        result: 'Warning',
      });
      pushToast('warning', `${target.name}'s account is now Locked (${nextAttempts} failed attempts).`);
    } else {
      addActivity({
        activityType: 'Failed Login Attempt',
        module: 'Security Policies',
        description: `Failed login attempt ${nextAttempts}/${loginAttemptPolicy.maxFailedAttempts} (simulated)`,
        performedBy: 'System (Simulated)',
        affectedEmployeeId: target.id,
        affectedEmployeeName: target.name,
        result: 'Warning',
      });
      pushToast('warning', `Failed attempt ${nextAttempts}/${loginAttemptPolicy.maxFailedAttempts} recorded.`);
    }
  };

  const unlockAccount = (empId: string, reason: string) => {
    const target = employees.find((e) => e.id === empId);
    if (!target || target.accountStatus === 'Active') return;
    setEmployees((prev) =>
      prev.map((e) =>
        e.id !== empId
          ? e
          : {
              ...e,
              accountStatus: 'Active',
              failedAttempts: 0,
              lockoutStart: undefined,
              lockoutUntil: undefined,
              lockoutHistory: e.lockoutHistory.map((lh, idx) =>
                idx === 0 && !lh.unlockedAt
                  ? { ...lh, unlockedAt: nowStr(), unlockedBy: currentRole, unlockReason: reason }
                  : lh
              ),
            }
      )
    );
    addActivity({
      activityType: 'Account Unlocked',
      module: 'Security Policies',
      description: `Account unlocked (${reason})`,
      performedBy: currentRole,
      affectedEmployeeId: target.id,
      affectedEmployeeName: target.name,
      result: 'Success',
    });
    pushToast('success', `${target.name}'s account has been unlocked.`);
  };

  const resetFailedAttempts = (empId: string) => {
    const target = employees.find((e) => e.id === empId);
    if (!target) return;
    setEmployees((prev) => prev.map((e) => (e.id !== empId ? e : { ...e, failedAttempts: 0 })));
    pushToast('success', `Failed attempt counter reset for ${target.name}.`);
  };

  const updateSessionTimeoutPolicy = (next: SessionTimeoutPolicy) => {
    setSessionTimeoutPolicy(next);
    addActivity({
      activityType: 'Security Policy Updated',
      module: 'Security Policies',
      description: `Session timeout policy updated (idle ${next.idleTimeoutMinutes}m, max ${next.maxDurationHours}h)`,
      performedBy: currentRole,
      result: 'Success',
    });
    pushToast('success', 'Session timeout policy saved.');
  };

  const updateLoginAlertRules = (next: LoginAlertRule[]) => {
    setLoginAlertRules(next);
    addActivity({
      activityType: 'Security Policy Updated',
      module: 'Security Policies',
      description: 'Login alert notification rules updated',
      performedBy: currentRole,
      result: 'Success',
    });
    pushToast('success', 'Login alert rules saved.');
  };

  const acknowledgeAlert = (alertId: string) => {
    const a = alerts.find((x) => x.id === alertId);
    if (!a) return;
    setAlerts((prev) =>
      prev.map((x) =>
        x.id !== alertId ? x : { ...x, status: 'Acknowledged', acknowledgedBy: currentRole, acknowledgedAt: nowStr() }
      )
    );
    addActivity({
      activityType: 'Login Alert Acknowledged',
      module: 'Security Policies',
      description: `Alert ${alertId} (${a.alertType}) acknowledged`,
      performedBy: currentRole,
      affectedEmployeeId: a.employeeId,
      affectedEmployeeName: a.employeeName,
      relatedRecordId: alertId,
      result: 'Success',
    });
    pushToast('success', `Alert ${alertId} acknowledged.`);
  };

  const resolveAlert = (alertId: string) => {
    const a = alerts.find((x) => x.id === alertId);
    if (!a) return;
    setAlerts((prev) =>
      prev.map((x) =>
        x.id !== alertId ? x : { ...x, status: 'Resolved', resolvedBy: currentRole, resolvedAt: nowStr() }
      )
    );
    addActivity({
      activityType: 'Login Alert Resolved',
      module: 'Security Policies',
      description: `Alert ${alertId} (${a.alertType}) resolved`,
      performedBy: currentRole,
      affectedEmployeeId: a.employeeId,
      affectedEmployeeName: a.employeeName,
      relatedRecordId: alertId,
      result: 'Success',
    });
    pushToast('success', `Alert ${alertId} resolved.`);
  };

  const toggleIpRestrictionsEnabled = (enabled: boolean, mode?: IpRestrictionConfig['mode']) => {
    setIpRestrictions((prev) => ({ ...prev, enabled, mode: mode ?? prev.mode }));
    addActivity({
      activityType: 'Security Policy Updated',
      module: 'Security Policies',
      description: `IP restrictions ${enabled ? 'enabled' : 'disabled'}`,
      performedBy: currentRole,
      result: 'Success',
    });
    pushToast('success', `IP restrictions ${enabled ? 'enabled' : 'disabled'}.`);
  };

  const upsertIpEntry = (
    entry: Omit<IpRestrictionEntry, 'id' | 'createdBy' | 'createdDate'>,
    editId?: string
  ) => {
    if (editId) {
      setIpRestrictions((prev) => ({
        ...prev,
        entries: prev.entries.map((e) => (e.id !== editId ? e : { ...e, ...entry })),
      }));
      pushToast('success', `IP entry ${entry.ipOrRange} updated.`);
      return;
    }
    const id = `IP-${String(ipRestrictions.entries.length + 1).padStart(3, '0')}`;
    setIpRestrictions((prev) => ({
      ...prev,
      entries: [
        {
          ...entry,
          id,
          createdBy: currentRole,
          createdDate: todayStr(),
        },
        ...prev.entries,
      ],
    }));
    addActivity({
      activityType: 'IP Restriction Added',
      module: 'Security Policies',
      description: `Added ${entry.restrictionType} rule for ${entry.ipOrRange}`,
      performedBy: currentRole,
      relatedRecordId: id,
      result: 'Success',
    });
    pushToast('success', `IP entry ${entry.ipOrRange} added.`);
  };

  const toggleIpEntryStatus = (id: string) => {
    setIpRestrictions((prev) => ({
      ...prev,
      entries: prev.entries.map((e) =>
        e.id !== id ? e : { ...e, status: e.status === 'Active' ? 'Disabled' : 'Active' }
      ),
    }));
    pushToast('success', 'IP rule status updated.');
  };

  const removeIpEntry = (id: string) => {
    const target = ipRestrictions.entries.find((e) => e.id === id);
    setIpRestrictions((prev) => ({
      ...prev,
      entries: prev.entries.filter((e) => e.id !== id),
    }));
    if (target) {
      addActivity({
        activityType: 'IP Restriction Removed',
        module: 'Security Policies',
        description: `Removed IP rule ${target.ipOrRange}`,
        performedBy: currentRole,
        relatedRecordId: id,
        result: 'Success',
      });
    }
    pushToast('success', 'IP restriction entry removed.');
  };

  return (
    <SecurityContext.Provider
      value={{
        activeSection,
        setActiveSection,
        sectionFilter,
        setSectionFilter,
        navigateTo,
        currentRole,
        setCurrentRole,
        toasts,
        pushToast,
        dismissToast,
        employees,
        passwordPolicy,
        resetRequests,
        mfaMethods,
        mfaEnforcement,
        sessions,
        revocations,
        loginAttemptPolicy,
        sessionTimeoutPolicy,
        loginAlertRules,
        alerts,
        ipRestrictions,
        activities,
        updatePasswordPolicy,
        resetPasswordPolicyToDefault,
        adminResetPassword,
        requirePasswordChange,
        changeOwnPassword,
        updateResetRequestStatus,
        updateMfaMethods,
        updateMfaEnforcement,
        enrollEmployeeMfa,
        disableEmployeeMfa,
        resetEmployeeMfa,
        toggleRequireMfa,
        refreshSessionStatuses,
        revokeSession,
        revokeAllEmployeeSessions,
        globalRevokeAllSessions,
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
      }}
    >
      {children}
    </SecurityContext.Provider>
  );
}

export function useSecurity() {
  const ctx = useContext(SecurityContext);
  if (!ctx) throw new Error('useSecurity must be used inside SecurityProvider');
  return ctx;
}
