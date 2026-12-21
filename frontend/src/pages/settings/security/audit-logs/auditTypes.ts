export type AuditTab =
  | 'Overview'
  | 'Login History'
  | 'Record Changes'
  | 'Approval History'
  | 'Deletion History'
  | 'Permission Changes';

export type DatePreset =
  | 'All'
  | 'Today'
  | 'Yesterday'
  | 'This Week'
  | 'This Month'
  | 'Last Month'
  | 'This Quarter'
  | 'This Year'
  | 'Custom';

export interface LoginAuditRecord {
  id: string; // LOG-001
  activityId: string; // ACT-001
  employeeId: string;
  employeeName: string;
  department: string;
  loginDate: string;
  loginTime: string;
  ipAddress: string;
  location: string;
  device: string;
  browser: string;
  os: string;
  status: 'Success' | 'Failed' | 'Logout' | 'Session Expired' | 'Account Locked' | 'Session Terminated';
  failureReason?: string;
  sessionRef: string;
  timeline: Array<{ time: string; event: string }>;
}

export interface FieldDiff {
  field: string;
  previousValue: string;
  newValue: string;
}

export interface RecordChangeAudit {
  id: string; // REC-001
  activityId: string;
  dateTime: string;
  user: string;
  employeeId: string;
  department: string;
  module: string;
  recordType: string;
  recordName: string;
  recordId: string;
  action:
    | 'Record Created'
    | 'Record Updated'
    | 'Record Edited'
    | 'Status Changed'
    | 'Assignment Changed'
    | 'Ownership Changed';
  changedFieldsCount: number;
  status: 'Success' | 'Failed';
  description: string;
  remarks?: string;
  diffs: FieldDiff[];
}

export interface ApprovalAuditRecord {
  id: string; // APR-001
  activityId: string;
  requestId: string;
  requestType: string;
  module: string;
  requestedBy: string;
  department: string;
  approver: string;
  requestDate: string;
  actionDate: string;
  status: 'Approved' | 'Rejected' | 'Pending';
  remarks: string;
  sequence: Array<{ level: string; approver: string; status: string; date: string }>;
}

export interface DeletionAuditRecord {
  id: string; // DEL-001
  activityId: string;
  recordName: string;
  recordId: string;
  module: string;
  recordType: string;
  deletedBy: string;
  department: string;
  deletedDate: string;
  deletionTime: string;
  reason: string;
  recordStatus: 'Deleted (Archived)';
  snapshot: Record<string, string>;
}

export interface PermissionChangeAudit {
  id: string; // PER-001
  activityId: string;
  dateTime: string;
  performedBy: string;
  department: string;
  targetName: string; // Role or Employee
  module: string;
  permissionType: string;
  previousPermission: string;
  newPermission: string;
  action: string;
  diffs: Array<{ permission: string; previous: string; next: string }>;
}

export interface UnifiedActivityItem {
  activityId: string;
  dateTime: string;
  user: string;
  department: string;
  module: string;
  activityType: 'Login' | 'Record Change' | 'Approval' | 'Deletion' | 'Permission';
  action: string;
  recordRef: string;
  status: string;
  description: string;
  tab: AuditTab;
}
