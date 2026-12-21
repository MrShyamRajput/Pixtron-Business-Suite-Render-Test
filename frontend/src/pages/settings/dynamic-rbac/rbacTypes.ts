export type RbacTab =
  | 'Overview'
  | 'Role Management'
  | 'Employee Role Assignment'
  | 'Module Permissions'
  | 'Data Scope'
  | 'Approval Matrix';

export type DataScope = 'Own Records' | 'Team Records' | 'Department Records' | 'All Records';

export const CRM_MODULES = [
  'CRM',
  'Sales',
  'Marketing',
  'Purchase',
  'Inventory',
  'Planning',
  'Manufacturing',
  'Projects',
  'Finance',
  'HR',
  'Resources',
  'Procurement',
  'Storage Facility',
  'Logistics',
  'Service',
  'GST',
  'Documents',
  'Reports',
  'Settings',
] as const;

export type CrmModule = (typeof CRM_MODULES)[number];

export interface RoleRecord {
  id: string; // ROLE-001
  name: string;
  description: string;
  status: 'Active' | 'Inactive';
  createdDate: string;
}

export interface RoleAssignmentHistory {
  id: string;
  previousRole: string;
  newRole: string;
  changedBy: string;
  changeDate: string;
  remarks: string;
}

export interface RbacEmployee {
  id: string; // EMP-001
  name: string;
  email: string;
  department: string;
  designation: string;
  roleId: string;
  assignedDate: string;
  status: 'Active' | 'Inactive';
  history: RoleAssignmentHistory[];
}

export interface DataScopeRule {
  id: string;
  roleId: string;
  module: CrmModule;
  scope: DataScope;
  lastUpdated: string;
}

export interface ApprovalRule {
  id: string;
  approvalName: string;
  approvalType: string;
  module: CrmModule;
  approverRoleId: string;
  level: string;
  limit: string;
  sequence: number;
  description: string;
  status: 'Active' | 'Inactive';
}

export interface RoleActivity {
  id: string;
  roleId: string;
  action: string;
  detail: string;
  performedBy: string;
  dateTime: string;
}
