import type {
  DocumentCategory,
  Employee,
  MilestoneStatus,
  Priority,
  ProjectRole,
  ProjectStatus,
  ProjectTab,
  ProjectType,
  SortOption,
  TaskStatus,
} from './types';

export const BRAND = { blue: '#003985', orange: '#ED691D' } as const;

// Replace with the logged-in user from your auth layer.
export const CURRENT_USER = 'Sujal Naik';

export const TABS: ProjectTab[] = ['Overview', 'Tasks', 'Milestones', 'Team', 'Documents', 'Activity'];

export const PROJECT_STATUSES: ProjectStatus[] = [
  'Not Started',
  'Planning',
  'In Progress',
  'On Hold',
  'Completed',
  'Cancelled',
];

export const STATUS_COLOR: Record<ProjectStatus, string> = {
  'Not Started': '#94A3B8',
  Planning: '#0176D3',
  'In Progress': '#F5A800',
  'On Hold': '#ED691D',
  Completed: '#1D9E75',
  Cancelled: '#E24B4A',
};

export const PRIORITIES: Priority[] = ['Low', 'Medium', 'High', 'Critical'];

export const PROJECT_TYPES: ProjectType[] = [
  'Installation',
  'Commissioning',
  'Development',
  'Customization',
  'Maintenance',
  'Integration',
  'Other',
];

export const TASK_STATUSES: TaskStatus[] = ['To Do', 'In Progress', 'Review', 'Completed', 'Blocked'];
export const MILESTONE_STATUSES: MilestoneStatus[] = ['Pending', 'In Progress', 'Completed', 'Delayed'];

export const PROJECT_ROLES: ProjectRole[] = [
  'Project Manager',
  'Engineer',
  'Developer',
  'Technician',
  'Sales Representative',
  'Other',
];

export const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'Customer Requirements',
  'Technical Specifications',
  'Drawings',
  'Quotations',
  'Installation Reports',
  'Testing Reports',
  'Commissioning Reports',
  'Handover Documents',
  'Other',
];

export const SORT_LABELS: Record<SortOption, string> = {
  name_asc: 'Project Name (A–Z)',
  name_desc: 'Project Name (Z–A)',
  recent: 'Recently Created',
  oldest: 'Oldest First',
  start_date: 'Start Date',
  deadline_asc: 'Deadline (Earliest First)',
  deadline_desc: 'Deadline (Latest First)',
  budget_desc: 'Budget (High to Low)',
  budget_asc: 'Budget (Low to High)',
};

// Replace with your Accounts / Employees data later.
export const ACCOUNTS: string[] = [
  'Pixtron Automation Pvt Ltd',
  'Bharat Precision Gears Ltd',
  'Meridian Global Logistics',
  'Apex Semiconductors India',
  'Vanguard Pharma Exports',
  'Sahyadri Pumps Pvt Ltd',
];

export const EMPLOYEES: Employee[] = [
  { name: 'Sujal Naik', designation: 'Senior Project Manager', email: 'sujal.naik@pixtron.in' },
  { name: 'Aarav Sharma', designation: 'Automation Engineer', email: 'aarav.sharma@pixtron.in' },
  { name: 'Priya Patel', designation: 'Commissioning Lead', email: 'priya.patel@pixtron.in' },
  { name: 'Rohan Kulkarni', designation: 'Field Technician', email: 'rohan.k@pixtron.in' },
  { name: 'Sneha Iyer', designation: 'Integration Developer', email: 'sneha.iyer@pixtron.in' },
  { name: 'Vikram Desai', designation: 'Sales Manager', email: 'vikram.desai@pixtron.in' },
  { name: 'Meera Nair', designation: 'Software Developer', email: 'meera.nair@pixtron.in' },
];
