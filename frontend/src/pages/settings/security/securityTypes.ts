export type SecuritySection =
  | 'Overview'
  | 'Password Management'
  | 'Multi-Factor Authentication'
  | 'Active Sessions'
  | 'Company Sessions'
  | 'Session Revocation'
  | 'Security Policies'
  | 'Activity History';

export type RoleName =
  | 'Company Administrator'
  | 'Sales Manager'
  | 'Sales Executive'
  | 'Purchase Manager'
  | 'Finance Manager'
  | 'HR Manager'
  | 'Engineer';

export type PasswordStatus = 'Active' | 'Expiring Soon' | 'Expired' | 'Reset Required';
export type MfaStatus = 'Enabled' | 'Disabled' | 'Pending Enrollment' | 'Enforcement Required';
export type MfaMethod = 'Authenticator App' | 'Email OTP' | 'SMS OTP' | 'None';
export type MfaEnforcementMode = 'Optional' | 'Mandatory for All Users' | 'Role-Based Enforcement';
export type SessionStatus = 'Active' | 'Idle' | 'Expired' | 'Revoked';
export type DeviceType = 'Desktop' | 'Mobile';
export type AccountStatus = 'Active' | 'Locked' | 'Temporarily Blocked' | 'Unlocked';
export type AlertSeverity = 'Low' | 'Medium' | 'High' | 'Critical';
export type AlertStatus = 'New' | 'Acknowledged' | 'Resolved';
export type RevocationType = 'Individual Session' | 'All User Sessions' | 'Global Session Revocation';
export type ResetRequestStatus = 'Pending' | 'Approved' | 'Completed' | 'Expired' | 'Rejected';

export interface PasswordHistoryEntry {
  id: string;
  changedAt: string;
  changedBy: string;
  method: 'Self-Service' | 'Admin Reset' | 'Initial Setup';
  maskedHash: string;
}

export interface PasswordResetRecord {
  id: string;
  date: string;
  method: 'Simulated Reset Link' | 'Force Change on Next Login';
  reason: string;
  performedBy: string;
  remarks?: string;
}

export interface MfaHistoryEntry {
  id: string;
  date: string;
  action: 'Enabled' | 'Disabled' | 'Method Changed' | 'Enrollment Reset' | 'Verified';
  method: MfaMethod;
  performedBy: string;
  reason?: string;
}

export interface FailedLoginEntry {
  id: string;
  timestamp: string;
  ipAddress: string;
  device: string;
  reason: string;
}

export interface LockoutHistoryEntry {
  id: string;
  lockedAt: string;
  unlockedAt?: string;
  reason: string;
  unlockedBy?: string;
  unlockReason?: string;
}

export interface EmployeeSecurityRecord {
  id: string;
  name: string;
  email: string;
  mobile: string;
  department: string;
  designation: string;
  role: RoleName;
  userStatus: 'Active' | 'Inactive';
  lastPasswordChange: string;
  passwordStatus: PasswordStatus;
  lastResetDate?: string;
  forceChangeOnNextLogin: boolean;
  passwordHistory: PasswordHistoryEntry[];
  resetHistory: PasswordResetRecord[];
  mfaRequired: boolean;
  mfaStatus: MfaStatus;
  mfaMethod: MfaMethod;
  mfaEnrollmentDate?: string;
  mfaLastVerification?: string;
  registeredDevices: number;
  mfaHistory: MfaHistoryEntry[];
  failedAttempts: number;
  lastFailedAttempt?: string;
  lockoutStart?: string;
  lockoutUntil?: string;
  accountStatus: AccountStatus;
  lastSuccessfulLogin?: string;
  failedLoginTimeline: FailedLoginEntry[];
  lockoutHistory: LockoutHistoryEntry[];
}

export interface PasswordPolicyConfig {
  minLength: number;
  maxLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumbers: boolean;
  requireSpecialChars: boolean;
  preventUsername: boolean;
  preventCommonPasswords: boolean;
  expiryEnabled: boolean;
  validityDays: number;
  reminderDays: number;
  forceChangeOnExpiry: boolean;
  gracePeriodDays: number;
  preventReuse: boolean;
  rememberCount: number;
  allowSelfServiceReset: boolean;
  allowAdminReset: boolean;
  requireChangeOnNextLogin: boolean;
  resetLinkValidityHours: number;
  resetRequestExpiryHours: number;
  requireIdentityVerification: boolean;
}

export interface PasswordResetRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  email: string;
  requestDate: string;
  resetMethod: 'Simulated Reset Link' | 'Force Change on Next Login';
  status: ResetRequestStatus;
  expiryDate: string;
}

export interface MfaMethodConfig {
  authenticatorApp: {
    enabled: boolean;
    description: string;
    enrollmentRequired: boolean;
    allowMultipleDevices: boolean;
    requireReverificationAfterReset: boolean;
  };
  emailOtp: {
    enabled: boolean;
    useRegisteredEmail: boolean;
    validityMinutes: number;
    maxAttempts: number;
    resendCooldownSeconds: number;
  };
  smsOtp: {
    enabled: boolean;
    useRegisteredMobile: boolean;
    validityMinutes: number;
    maxAttempts: number;
    resendCooldownSeconds: number;
  };
}

export interface MfaEnforcementConfig {
  mode: MfaEnforcementMode;
  enforcedRoles: RoleName[];
  alwaysRequireForAdmins: boolean;
}

export interface SessionTimelineEvent {
  id: string;
  timestamp: string;
  event:
    | 'Login Attempt'
    | 'Login Successful'
    | 'MFA Verification'
    | 'Session Created'
    | 'User Activity'
    | 'Session Idle'
    | 'Session Refreshed'
    | 'Session Expired'
    | 'Session Revoked';
  detail: string;
}

export interface SessionRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  deviceType: DeviceType;
  deviceName: string;
  os: string;
  browser: string;
  ipAddress: string;
  location: string;
  loginTime: string;
  lastActivity: string;
  expiryTime: string;
  idleMinutes: number;
  durationHours: number;
  mfaVerified: boolean;
  status: SessionStatus;
  flagged: boolean;
  recognizedDevice: boolean;
  timeline: SessionTimelineEvent[];
}

export interface RevocationRecord {
  id: string;
  sessionId: string;
  employeeId: string;
  employeeName: string;
  device: string;
  ipAddress: string;
  revocationType: RevocationType;
  reason: string;
  remarks?: string;
  revokedBy: string;
  revokedAt: string;
}

export interface LoginAttemptPolicy {
  enabled: boolean;
  maxFailedAttempts: number;
  trackingPeriodMinutes: number;
  lockoutDurationMinutes: number;
  enableTemporaryLockout: boolean;
  notifyUserOnFailure: boolean;
  notifyAdminOnRepeatedFailure: boolean;
}

export interface SessionTimeoutPolicy {
  idleTimeoutEnabled: boolean;
  idleTimeoutMinutes: number;
  autoLogoutOnIdle: boolean;
  maxDurationEnabled: boolean;
  maxDurationHours: number;
  forceLogoutOnMaxDuration: boolean;
  allowMultipleSessions: boolean;
  maxConcurrentSessions: number;
  restrictNewSessionsAtLimit: boolean;
  rememberDeviceEnabled: boolean;
  rememberDeviceDays: number;
  requireMfaOnNewDevice: boolean;
  applyScope: 'All Users' | 'Selected Roles' | 'Selected Employees';
}

export interface LoginAlertRule {
  id: string;
  alertType: string;
  enabled: boolean;
  severity: AlertSeverity;
  recipient: 'Company Administrator' | 'HR Manager' | 'Affected Employee' | 'Security Team';
  channel: 'In-App Notification (Simulated)' | 'Email (Preview Only)';
  description: string;
}

export interface SecurityAlertRecord {
  id: string;
  alertType: string;
  employeeId: string;
  employeeName: string;
  relatedSessionId?: string;
  description: string;
  triggeredAt: string;
  severity: AlertSeverity;
  status: AlertStatus;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface IpRestrictionEntry {
  id: string;
  ipOrRange: string;
  description: string;
  restrictionType: 'Allow' | 'Block';
  status: 'Active' | 'Disabled';
  createdBy: string;
  createdDate: string;
}

export interface IpRestrictionConfig {
  enabled: boolean;
  mode: 'Allow Only Listed IP Addresses' | 'Block Listed IP Addresses';
  entries: IpRestrictionEntry[];
}

export interface SecurityActivityRecord {
  id: string;
  activityType: string;
  module: string;
  description: string;
  performedBy: string;
  affectedEmployeeId?: string;
  affectedEmployeeName?: string;
  relatedRecordId?: string;
  timestamp: string;
  result: 'Success' | 'Blocked' | 'Warning';
}

export const ALL_ROLES: RoleName[] = [
  'Company Administrator',
  'Sales Manager',
  'Sales Executive',
  'Purchase Manager',
  'Finance Manager',
  'HR Manager',
  'Engineer',
];

export const REVOCATION_REASONS = [
  'Lost Device',
  'Employee Exit',
  'Security Concern',
  'Unauthorized Login',
  'Suspicious Activity',
  'Policy Violation',
  'Administrator Action',
  'Other',
];

export function computeExpiryDate(lastChangedIso: string, validityDays: number): string {
  const d = new Date(`${lastChangedIso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return lastChangedIso;
  d.setDate(d.getDate() + validityDays);
  return d.toISOString().slice(0, 10);
}

export function computeDaysRemaining(expiryIso: string, refDateIso = '2026-12-15'): number {
  const exp = new Date(`${expiryIso}T00:00:00`).getTime();
  const ref = new Date(`${refDateIso}T00:00:00`).getTime();
  return Math.ceil((exp - ref) / 86400000);
}

export function computePasswordStatus(
  lastChangedIso: string,
  forceChange: boolean,
  policy: PasswordPolicyConfig,
  refDateIso = '2026-12-15'
): PasswordStatus {
  if (forceChange) return 'Reset Required';
  if (!policy.expiryEnabled) return 'Active';
  const expiry = computeExpiryDate(lastChangedIso, policy.validityDays);
  const daysLeft = computeDaysRemaining(expiry, refDateIso);
  if (daysLeft <= 0) return 'Expired';
  if (daysLeft <= policy.reminderDays) return 'Expiring Soon';
  return 'Active';
}

export function isValidIpOrCidr(val: string): boolean {
  const ipv4Cidr =
    /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}(\/([0-9]|[1-2][0-9]|3[0-2]))?$/;
  const ipv6Simple = /^([0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{1,4}(\/([0-9]|[1-9][0-9]|1[0-2][0-8]))?$/;
  return ipv4Cidr.test(val.trim()) || ipv6Simple.test(val.trim());
}
