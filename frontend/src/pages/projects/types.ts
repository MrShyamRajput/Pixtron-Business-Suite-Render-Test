export type ProjectStatus =
  | 'Not Started'
  | 'Planning'
  | 'In Progress'
  | 'On Hold'
  | 'Completed'
  | 'Cancelled';

export type Priority = 'Low' | 'Medium' | 'High' | 'Critical';

export type ProjectType =
  | 'Installation'
  | 'Commissioning'
  | 'Development'
  | 'Customization'
  | 'Maintenance'
  | 'Integration'
  | 'Other';

export type TaskStatus = 'To Do' | 'In Progress' | 'Review' | 'Completed' | 'Blocked';
export type MilestoneStatus = 'Pending' | 'In Progress' | 'Completed' | 'Delayed';

export type ProjectRole =
  | 'Project Manager'
  | 'Engineer'
  | 'Developer'
  | 'Technician'
  | 'Sales Representative'
  | 'Other';

export type DocumentCategory =
  | 'Customer Requirements'
  | 'Technical Specifications'
  | 'Drawings'
  | 'Quotations'
  | 'Installation Reports'
  | 'Testing Reports'
  | 'Commissioning Reports'
  | 'Handover Documents'
  | 'Other';

export type ActivityType = 'Project' | 'Status' | 'Task' | 'Milestone' | 'Team' | 'Document';

export type ProjectTab = 'Overview' | 'Tasks' | 'Milestones' | 'Team' | 'Documents' | 'Activity' | 'Progress';

export type SortOption =
  | 'name_asc'
  | 'name_desc'
  | 'recent'
  | 'oldest'
  | 'start_date'
  | 'deadline_asc'
  | 'deadline_desc'
  | 'budget_desc'
  | 'budget_asc';

/* Dates are stored as ISO strings (yyyy-mm-dd) and shown as dd-mm-yyyy. */

export interface Project {
  id: string;
  name: string;
  customer: string;
  type: ProjectType;
  priority: Priority;
  startDate: string;
  deadline: string;
  budget: number;
  budgetUsed: number;
  status: ProjectStatus;
  manager: string;
  description: string;
  createdAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  name: string;
  description: string;
  assignedTo: string; // employee name, '' = unassigned
  priority: Priority;
  startDate: string;
  dueDate: string;
  status: TaskStatus;
  milestoneId: string; // '' = none
}

export interface Milestone {
  id: string;
  projectId: string;
  name: string;
  description: string;
  startDate: string;
  dueDate: string;
  status: MilestoneStatus;
  completionDate: string; // '' when not completed
}

export interface TeamMember {
  id: string;
  projectId: string;
  name: string;
  designation: string;
  role: ProjectRole;
  email: string;
  assignedDate: string;
}

export interface ProjectDocument {
  id: string;
  projectId: string;
  name: string;
  category: DocumentCategory;
  uploadedBy: string;
  uploadedDate: string;
  fileType: string;
  fileSize: string;
  url?: string; // object URL for files uploaded in this session
}

export interface Activity {
  id: string;
  projectId: string;
  description: string;
  employee: string;
  ts: number;
  type: ActivityType;
  refId?: string; // task / milestone / document id the entry belongs to
}

export interface Employee {
  name: string;
  designation: string;
  email: string;
}
