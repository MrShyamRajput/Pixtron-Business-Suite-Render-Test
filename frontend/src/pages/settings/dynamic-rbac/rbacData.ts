import type {
  ApprovalRule,
  CrmModule,
  DataScopeRule,
  RbacEmployee,
  RoleActivity,
  RoleRecord,
} from './rbacTypes';

export const INITIAL_ROLES: RoleRecord[] = [
  {
    id: 'ROLE-001',
    name: 'Admin',
    description: 'Full administrative access across all Pixtron CRM modules and settings.',
    status: 'Active',
    createdDate: '2026-01-10',
  },
  {
    id: 'ROLE-002',
    name: 'Sales Team',
    description: 'Access to CRM, Sales, Marketing, Documents, and Reports.',
    status: 'Active',
    createdDate: '2026-01-10',
  },
  {
    id: 'ROLE-003',
    name: 'Technical Team',
    description: 'Engineering, Projects, Manufacturing, Inventory, Planning, and Service.',
    status: 'Active',
    createdDate: '2026-01-10',
  },
  {
    id: 'ROLE-004',
    name: 'Service Team',
    description: 'Field service, Projects, Inventory, Storage Facility, and Logistics.',
    status: 'Active',
    createdDate: '2026-01-10',
  },
  {
    id: 'ROLE-005',
    name: 'Management',
    description: 'Executive visibility across all business modules and reporting.',
    status: 'Active',
    createdDate: '2026-01-10',
  },
];

// 16 sample employees: Admin (2), Sales Team (5), Technical Team (4), Service Team (3), Management (2)
export const INITIAL_EMPLOYEES: RbacEmployee[] = [
  { id: 'EMP-001', name: 'System Administrator', email: 'admin@pixtron.in', department: 'IT', designation: 'System Admin', roleId: 'ROLE-001', assignedDate: '2026-01-10', status: 'Active', history: [] },
  { id: 'EMP-002', name: 'Rahul Sharma', email: 'rahul.sharma@pixtron.in', department: 'Sales', designation: 'Sales Manager', roleId: 'ROLE-002', assignedDate: '2026-01-15', status: 'Active', history: [] },
  { id: 'EMP-003', name: 'Amit Patil', email: 'amit.patil@pixtron.in', department: 'Engineering', designation: 'Technical Lead', roleId: 'ROLE-003', assignedDate: '2026-01-18', status: 'Active', history: [] },
  { id: 'EMP-004', name: 'Neha Joshi', email: 'neha.joshi@pixtron.in', department: 'Service', designation: 'Service Coordinator', roleId: 'ROLE-004', assignedDate: '2026-02-01', status: 'Active', history: [] },
  { id: 'EMP-005', name: 'Priya Deshmukh', email: 'priya.deshmukh@pixtron.in', department: 'Management', designation: 'Director', roleId: 'ROLE-005', assignedDate: '2026-01-10', status: 'Active', history: [] },
  { id: 'EMP-006', name: 'Karan Mehta', email: 'karan.mehta@pixtron.in', department: 'Sales', designation: 'Sales Executive', roleId: 'ROLE-002', assignedDate: '2026-02-10', status: 'Active', history: [] },
  { id: 'EMP-007', name: 'Sneha Kulkarni', email: 'sneha.kulkarni@pixtron.in', department: 'Engineering', designation: 'Vision Engineer', roleId: 'ROLE-003', assignedDate: '2026-02-14', status: 'Active', history: [] },
  { id: 'EMP-008', name: 'Rohan Kulkarni', email: 'rohan.kulkarni@pixtron.in', department: 'IT', designation: 'Security Admin', roleId: 'ROLE-001', assignedDate: '2026-01-12', status: 'Active', history: [] },
  { id: 'EMP-009', name: 'Ananya Verma', email: 'ananya.verma@pixtron.in', department: 'Sales', designation: 'Inside Sales', roleId: 'ROLE-002', assignedDate: '2026-03-01', status: 'Active', history: [] },
  { id: 'EMP-010', name: 'Vikram Chavan', email: 'vikram.chavan@pixtron.in', department: 'Sales', designation: 'Regional Sales', roleId: 'ROLE-002', assignedDate: '2026-03-10', status: 'Active', history: [] },
  { id: 'EMP-011', name: 'Tanvi Sawant', email: 'tanvi.sawant@pixtron.in', department: 'Sales', designation: 'Sales Coordinator', roleId: 'ROLE-002', assignedDate: '2026-04-02', status: 'Inactive', history: [] },
  { id: 'EMP-012', name: 'Siddharth Rao', email: 'siddharth.rao@pixtron.in', department: 'Engineering', designation: 'PLC Engineer', roleId: 'ROLE-003', assignedDate: '2026-03-18', status: 'Active', history: [] },
  { id: 'EMP-013', name: 'Gaurav Shinde', email: 'gaurav.shinde@pixtron.in', department: 'Engineering', designation: 'Software Engineer', roleId: 'ROLE-003', assignedDate: '2026-04-05', status: 'Active', history: [] },
  { id: 'EMP-014', name: 'Aditya Bhosale', email: 'aditya.bhosale@pixtron.in', department: 'Service', designation: 'Field Engineer', roleId: 'ROLE-004', assignedDate: '2026-03-22', status: 'Active', history: [] },
  { id: 'EMP-015', name: 'Yashwant Salvi', email: 'yashwant.salvi@pixtron.in', department: 'Service', designation: 'Service Technician', roleId: 'ROLE-004', assignedDate: '2026-05-01', status: 'Inactive', history: [] },
  { id: 'EMP-016', name: 'Sujal Naik', email: 'sujal.naik@pixtron.in', department: 'Management', designation: 'Managing Director', roleId: 'ROLE-005', assignedDate: '2026-01-10', status: 'Active', history: [] },
];

export type PermissionMatrixState = Record<string, Record<CrmModule, boolean>>;

export const DEFAULT_MATRIX: PermissionMatrixState = {
  'ROLE-001': {
    CRM: true, Sales: true, Marketing: true, Purchase: true, Inventory: true, Planning: true,
    Manufacturing: true, Projects: true, Finance: true, HR: true, Resources: true, Procurement: true,
    'Storage Facility': true, Logistics: true, Service: true, GST: true, Documents: true, Reports: true, Settings: true,
  },
  'ROLE-002': {
    CRM: true, Sales: true, Marketing: true, Purchase: false, Inventory: false, Planning: false,
    Manufacturing: false, Projects: false, Finance: false, HR: false, Resources: false, Procurement: false,
    'Storage Facility': false, Logistics: false, Service: false, GST: false, Documents: true, Reports: true, Settings: false,
  },
  'ROLE-003': {
    CRM: false, Sales: false, Marketing: false, Purchase: false, Inventory: true, Planning: true,
    Manufacturing: true, Projects: true, Finance: false, HR: false, Resources: true, Procurement: false,
    'Storage Facility': true, Logistics: false, Service: true, GST: false, Documents: true, Reports: true, Settings: false,
  },
  'ROLE-004': {
    CRM: false, Sales: false, Marketing: false, Purchase: false, Inventory: true, Planning: false,
    Manufacturing: false, Projects: true, Finance: false, HR: false, Resources: true, Procurement: false,
    'Storage Facility': true, Logistics: true, Service: true, GST: false, Documents: true, Reports: true, Settings: false,
  },
  'ROLE-005': {
    CRM: true, Sales: true, Marketing: true, Purchase: true, Inventory: true, Planning: true,
    Manufacturing: true, Projects: true, Finance: true, HR: true, Resources: true, Procurement: true,
    'Storage Facility': true, Logistics: true, Service: true, GST: true, Documents: true, Reports: true, Settings: true,
  },
};

export const INITIAL_DATA_SCOPES: DataScopeRule[] = [
  { id: 'DS-001', roleId: 'ROLE-002', module: 'CRM', scope: 'Own Records', lastUpdated: '2026-12-10' },
  { id: 'DS-002', roleId: 'ROLE-002', module: 'Sales', scope: 'Own Records', lastUpdated: '2026-12-10' },
  { id: 'DS-003', roleId: 'ROLE-003', module: 'Projects', scope: 'Team Records', lastUpdated: '2026-12-11' },
  { id: 'DS-004', roleId: 'ROLE-005', module: 'Reports', scope: 'All Records', lastUpdated: '2026-12-12' },
];

export const INITIAL_APPROVALS: ApprovalRule[] = [
  {
    id: 'APV-001',
    approvalName: 'Quotation Discount Approval',
    approvalType: 'Discount Approval',
    module: 'Sales',
    approverRoleId: 'ROLE-005',
    level: 'Level 1',
    limit: 'Up to 15%',
    sequence: 1,
    description: 'Management approval for quotation discounts above standard slab.',
    status: 'Active',
  },
  {
    id: 'APV-002',
    approvalName: 'Purchase Requisition Approval',
    approvalType: 'Purchase Requisition Approval',
    module: 'Purchase',
    approverRoleId: 'ROLE-001',
    level: 'Level 1',
    limit: '₹5,00,000',
    sequence: 1,
    description: 'Primary approval for purchase requisitions.',
    status: 'Active',
  },
  {
    id: 'APV-003',
    approvalName: 'Expense Approval',
    approvalType: 'Expense Approval',
    module: 'Finance',
    approverRoleId: 'ROLE-005',
    level: 'Level 1',
    limit: '₹1,00,000',
    sequence: 1,
    description: 'Management approval for operational expenses.',
    status: 'Active',
  },
];

export const INITIAL_ROLE_ACTIVITIES: RoleActivity[] = [
  {
    id: 'RA-001',
    roleId: 'ROLE-001',
    action: 'Role Created',
    detail: 'Initial Admin role configured with full module access.',
    performedBy: 'System Administrator',
    dateTime: '2026-01-10 09:00',
  },
  {
    id: 'RA-002',
    roleId: 'ROLE-002',
    action: 'Permission Enabled',
    detail: 'Enabled CRM, Sales, Marketing, Documents, and Reports.',
    performedBy: 'System Administrator',
    dateTime: '2026-01-10 09:05',
  },
];
