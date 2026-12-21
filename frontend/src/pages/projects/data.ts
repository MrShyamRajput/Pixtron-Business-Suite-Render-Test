import type {
  Activity,
  ActivityType,
  Milestone,
  Project,
  ProjectDocument,
  Task,
  TeamMember,
} from './types';

// Sample data. Replace each array with an API / Firebase call later.

const at = (date: string, time: string): number => new Date(`${date}T${time}:00`).getTime();

export const SAMPLE_PROJECTS: Project[] = [
  {
    id: 'prj-1',
    name: 'Pune Plant PLC & SCADA Installation',
    customer: 'Pixtron Automation Pvt Ltd',
    type: 'Installation',
    priority: 'High',
    startDate: '2026-11-01',
    deadline: '2026-12-28',
    budget: 1850000,
    budgetUsed: 1120000,
    status: 'In Progress',
    manager: 'Sujal Naik',
    description: 'End-to-end PLC panel installation, wiring and SCADA commissioning for Line 1 and 2.',
    createdAt: '2026-10-25',
  },
  {
    id: 'prj-2',
    name: 'Bharat Gears CNC Telemetry Commissioning',
    customer: 'Bharat Precision Gears Ltd',
    type: 'Commissioning',
    priority: 'Critical',
    startDate: '2026-10-15',
    deadline: '2026-11-30',
    budget: 920000,
    budgetUsed: 680000,
    status: 'In Progress',
    manager: 'Aarav Sharma',
    description: 'OPC-UA gateway commissioning and real-time spindle vibration alerts.',
    createdAt: '2026-10-10',
  },
  {
    id: 'prj-3',
    name: 'Apex Semi ERP & MES Integration',
    customer: 'Apex Semiconductors India',
    type: 'Integration',
    priority: 'Medium',
    startDate: '2026-12-01',
    deadline: '2027-01-30',
    budget: 640000,
    budgetUsed: 120000,
    status: 'Planning',
    manager: 'Sneha Iyer',
    description: 'Two-way REST and webhook sync between shop-floor MES and the Pixtron CRM.',
    createdAt: '2026-11-28',
  },
  {
    id: 'prj-4',
    name: 'Vanguard Cold-Chain Sensor Handover',
    customer: 'Vanguard Pharma Exports',
    type: 'Maintenance',
    priority: 'Low',
    startDate: '2026-09-01',
    deadline: '2026-11-15',
    budget: 540000,
    budgetUsed: 510000,
    status: 'Completed',
    manager: 'Priya Patel',
    description: 'Calibration, IQ/OQ testing and final customer handover.',
    createdAt: '2026-08-25',
  },
  {
    id: 'prj-5',
    name: 'Meridian WMS Customization',
    customer: 'Meridian Global Logistics',
    type: 'Customization',
    priority: 'High',
    startDate: '2026-09-15',
    deadline: '2027-02-15',
    budget: 780000,
    budgetUsed: 210000,
    status: 'On Hold',
    manager: 'Vikram Desai',
    description: 'Custom picking and put-away workflows for the Bhiwandi warehouse.',
    createdAt: '2026-09-05',
  },
];

export const SAMPLE_MILESTONES: Milestone[] = [
  { id: 'ms-1', projectId: 'prj-1', name: 'Project Initiation', description: 'Kickoff and site survey.', startDate: '2026-11-01', dueDate: '2026-11-10', status: 'Completed', completionDate: '2026-11-09' },
  { id: 'ms-2', projectId: 'prj-1', name: 'Installation', description: 'Hardware mounting and cabling.', startDate: '2026-11-11', dueDate: '2026-12-15', status: 'In Progress', completionDate: '' },
  { id: 'ms-3', projectId: 'prj-1', name: 'Testing and Commissioning', description: 'Loop checks and SCADA sign-off.', startDate: '2026-12-16', dueDate: '2026-12-28', status: 'Pending', completionDate: '' },
  { id: 'ms-4', projectId: 'prj-2', name: 'Configuration', description: 'Gateway and dashboard setup.', startDate: '2026-10-20', dueDate: '2026-11-25', status: 'Delayed', completionDate: '' },
  { id: 'ms-5', projectId: 'prj-2', name: 'Final Handover', description: 'Training and acceptance.', startDate: '2026-11-26', dueDate: '2026-11-30', status: 'Pending', completionDate: '' },
  { id: 'ms-6', projectId: 'prj-3', name: 'Requirement Gathering', description: 'Interface specs from the MES vendor.', startDate: '2026-12-01', dueDate: '2026-12-12', status: 'In Progress', completionDate: '' },
  { id: 'ms-7', projectId: 'prj-4', name: 'Final Handover', description: 'Signed acceptance certificate.', startDate: '2026-11-01', dueDate: '2026-11-14', status: 'Completed', completionDate: '2026-11-14' },
  { id: 'ms-8', projectId: 'prj-5', name: 'Requirement Gathering', description: 'Warehouse workflow study.', startDate: '2026-09-15', dueDate: '2026-10-05', status: 'Completed', completionDate: '2026-10-04' },
];

export const SAMPLE_TASKS: Task[] = [
  { id: 't-1', projectId: 'prj-1', name: 'Site Electrical Readiness Check', description: 'Verify 415V/24V power rails and earthing.', assignedTo: 'Aarav Sharma', priority: 'High', startDate: '2026-11-02', dueDate: '2026-11-10', status: 'Completed', milestoneId: 'ms-1' },
  { id: 't-2', projectId: 'prj-1', name: 'PLC Rack and I/O Mounting', description: 'Mount the main control cabinet and terminate field I/Os.', assignedTo: 'Priya Patel', priority: 'High', startDate: '2026-11-12', dueDate: '2026-12-15', status: 'In Progress', milestoneId: 'ms-2' },
  { id: 't-3', projectId: 'prj-1', name: 'SCADA Screen Configuration', description: 'Build operator screens for Line 1 and 2.', assignedTo: 'Aarav Sharma', priority: 'Medium', startDate: '2026-12-01', dueDate: '2026-12-20', status: 'To Do', milestoneId: 'ms-3' },
  { id: 't-4', projectId: 'prj-2', name: 'OPC-UA Gateway Configuration', description: 'Map CNC tags to the central broker.', assignedTo: 'Rohan Kulkarni', priority: 'Critical', startDate: '2026-10-20', dueDate: '2026-11-20', status: 'In Progress', milestoneId: 'ms-4' },
  { id: 't-5', projectId: 'prj-2', name: 'Vibration Alert Dashboard', description: 'Threshold alerts for spindle vibration.', assignedTo: 'Aarav Sharma', priority: 'High', startDate: '2026-11-10', dueDate: '2026-11-28', status: 'Review', milestoneId: 'ms-4' },
  { id: 't-6', projectId: 'prj-3', name: 'Collect MES Interface Specs', description: 'Get API documents and sample payloads.', assignedTo: 'Sneha Iyer', priority: 'Medium', startDate: '2026-12-01', dueDate: '2026-12-10', status: 'In Progress', milestoneId: 'ms-6' },
  { id: 't-7', projectId: 'prj-4', name: 'Final Handover Sign-off', description: 'Signed acceptance certificate.', assignedTo: 'Priya Patel', priority: 'Low', startDate: '2026-11-10', dueDate: '2026-11-14', status: 'Completed', milestoneId: 'ms-7' },
  { id: 't-8', projectId: 'prj-4', name: 'IQ/OQ Test Report', description: 'Qualification report for the sensor network.', assignedTo: 'Rohan Kulkarni', priority: 'Medium', startDate: '2026-10-20', dueDate: '2026-11-05', status: 'Completed', milestoneId: 'ms-7' },
  { id: 't-9', projectId: 'prj-5', name: 'Warehouse Workflow Mapping', description: 'Map inbound, put-away and picking flows.', assignedTo: 'Rohan Kulkarni', priority: 'Medium', startDate: '2026-09-15', dueDate: '2026-10-05', status: 'Completed', milestoneId: 'ms-8' },
  { id: 't-10', projectId: 'prj-5', name: 'Custom Picking Module', description: 'Wave picking with bin suggestions.', assignedTo: 'Meera Nair', priority: 'High', startDate: '2026-10-10', dueDate: '2026-12-20', status: 'To Do', milestoneId: '' },
];

export const SAMPLE_MEMBERS: TeamMember[] = [
  { id: 'tm-1', projectId: 'prj-1', name: 'Sujal Naik', designation: 'Senior Project Manager', role: 'Project Manager', email: 'sujal.naik@pixtron.in', assignedDate: '2026-11-01' },
  { id: 'tm-2', projectId: 'prj-1', name: 'Aarav Sharma', designation: 'Automation Engineer', role: 'Engineer', email: 'aarav.sharma@pixtron.in', assignedDate: '2026-11-01' },
  { id: 'tm-3', projectId: 'prj-1', name: 'Priya Patel', designation: 'Commissioning Lead', role: 'Engineer', email: 'priya.patel@pixtron.in', assignedDate: '2026-11-03' },
  { id: 'tm-4', projectId: 'prj-2', name: 'Aarav Sharma', designation: 'Automation Engineer', role: 'Project Manager', email: 'aarav.sharma@pixtron.in', assignedDate: '2026-10-15' },
  { id: 'tm-5', projectId: 'prj-2', name: 'Rohan Kulkarni', designation: 'Field Technician', role: 'Technician', email: 'rohan.k@pixtron.in', assignedDate: '2026-10-16' },
  { id: 'tm-6', projectId: 'prj-3', name: 'Sneha Iyer', designation: 'Integration Developer', role: 'Project Manager', email: 'sneha.iyer@pixtron.in', assignedDate: '2026-12-01' },
  { id: 'tm-7', projectId: 'prj-3', name: 'Sujal Naik', designation: 'Senior Project Manager', role: 'Sales Representative', email: 'sujal.naik@pixtron.in', assignedDate: '2026-12-01' },
  { id: 'tm-8', projectId: 'prj-4', name: 'Priya Patel', designation: 'Commissioning Lead', role: 'Project Manager', email: 'priya.patel@pixtron.in', assignedDate: '2026-09-01' },
  { id: 'tm-9', projectId: 'prj-4', name: 'Rohan Kulkarni', designation: 'Field Technician', role: 'Technician', email: 'rohan.k@pixtron.in', assignedDate: '2026-09-02' },
  { id: 'tm-10', projectId: 'prj-5', name: 'Vikram Desai', designation: 'Sales Manager', role: 'Project Manager', email: 'vikram.desai@pixtron.in', assignedDate: '2026-09-15' },
  { id: 'tm-11', projectId: 'prj-5', name: 'Rohan Kulkarni', designation: 'Field Technician', role: 'Developer', email: 'rohan.k@pixtron.in', assignedDate: '2026-09-16' },
  { id: 'tm-12', projectId: 'prj-5', name: 'Meera Nair', designation: 'Software Developer', role: 'Developer', email: 'meera.nair@pixtron.in', assignedDate: '2026-10-01' },
];

export const SAMPLE_DOCUMENTS: ProjectDocument[] = [
  { id: 'doc-1', projectId: 'prj-1', name: 'Pune_Line1_Electrical_Drawings.pdf', category: 'Drawings', uploadedBy: 'Aarav Sharma', uploadedDate: '2026-11-05', fileType: 'PDF', fileSize: '2.4 MB' },
  { id: 'doc-2', projectId: 'prj-1', name: 'PLC_IO_List.xlsx', category: 'Technical Specifications', uploadedBy: 'Priya Patel', uploadedDate: '2026-11-12', fileType: 'XLSX', fileSize: '186 KB' },
  { id: 'doc-3', projectId: 'prj-2', name: 'CNC_Telemetry_Requirements.docx', category: 'Customer Requirements', uploadedBy: 'Aarav Sharma', uploadedDate: '2026-10-12', fileType: 'DOCX', fileSize: '412 KB' },
  { id: 'doc-4', projectId: 'prj-4', name: 'Handover_Certificate.pdf', category: 'Handover Documents', uploadedBy: 'Priya Patel', uploadedDate: '2026-11-14', fileType: 'PDF', fileSize: '980 KB' },
];

const act = (
  id: string,
  projectId: string,
  description: string,
  employee: string,
  date: string,
  time: string,
  type: ActivityType,
  refId?: string,
): Activity => ({ id, projectId, description, employee, ts: at(date, time), type, refId });

export const SAMPLE_ACTIVITIES: Activity[] = [
  act('a-1', 'prj-1', 'Project Created', 'Sujal Naik', '2026-10-25', '10:00', 'Project'),
  act('a-2', 'prj-1', 'Document Uploaded (Pune_Line1_Electrical_Drawings.pdf)', 'Aarav Sharma', '2026-11-05', '15:20', 'Document', 'doc-1'),
  act('a-3', 'prj-1', 'Task Completed (Site Electrical Readiness Check)', 'Aarav Sharma', '2026-11-09', '17:05', 'Task', 't-1'),
  act('a-4', 'prj-1', 'Milestone Updated (Project Initiation) as Completed', 'Sujal Naik', '2026-11-09', '17:30', 'Milestone', 'ms-1'),
  act('a-5', 'prj-2', 'Project Created', 'Aarav Sharma', '2026-10-10', '09:30', 'Project'),
  act('a-6', 'prj-2', 'Milestone Updated (Configuration) as Delayed', 'Aarav Sharma', '2026-11-26', '11:10', 'Milestone', 'ms-4'),
  act('a-7', 'prj-3', 'Project Created', 'Sneha Iyer', '2026-11-28', '14:00', 'Project'),
  act('a-8', 'prj-3', 'Team Member Added (Sujal Naik as Sales Representative)', 'Sneha Iyer', '2026-12-01', '10:15', 'Team'),
  act('a-9', 'prj-4', 'Task Completed (Final Handover Sign-off)', 'Priya Patel', '2026-11-14', '16:40', 'Task', 't-7'),
  act('a-10', 'prj-4', 'Project Completed', 'Priya Patel', '2026-11-14', '17:15', 'Status'),
  act('a-11', 'prj-5', 'Project Status Changed to On Hold', 'Vikram Desai', '2026-11-20', '12:00', 'Status'),
];
