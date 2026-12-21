export interface DepartmentReportMeta {
  id: string;
  name: string;
  description: string;
  columns: string[];
  rows: Record<string, string | number>[];
}

export interface DepartmentMeta {
  id: string;
  name: string;
  description: string;
  reports: string[];
}

export const DEPARTMENTS_DATA: DepartmentMeta[] = [
  {
    id: 'crm',
    name: 'CRM',
    description: 'Leads, customers, follow-ups, opportunities, and salesperson performance.',
    reports: [
      'Lead Summary Report',
      'Lead Status Report',
      'Lead Source Report',
      'Lead Conversion Report',
      'Customer Report',
      'Follow-up Report',
      'Opportunity Report',
      'Salesperson Performance Report',
    ],
  },
  {
    id: 'sales',
    name: 'Sales',
    description: 'Quotations, sales orders, revenue, product-wise sales, and discounts.',
    reports: [
      'Sales Summary Report',
      'Quotation Report',
      'Quotation Status Report',
      'Sales Order Report',
      'Revenue Report',
      'Product-wise Sales Report',
      'Customer-wise Sales Report',
      'Discount Report',
    ],
  },
  {
    id: 'marketing',
    name: 'Marketing',
    description: 'Campaign performance, expo leads, conversions, and marketing expenses.',
    reports: [
      'Campaign Summary Report',
      'Campaign Performance Report',
      'Campaign-wise Leads Report',
      'Campaign Conversion Report',
      'Marketing Expense Report',
      'Expo Summary Report',
      'Expo Lead Report',
      'Expo Expense Report',
    ],
  },
  {
    id: 'purchase',
    name: 'Purchase',
    description: 'Purchase orders, supplier-wise purchases, goods receipts, and returns.',
    reports: [
      'Purchase Summary Report',
      'Purchase Order Report',
      'Supplier-wise Purchase Report',
      'Product-wise Purchase Report',
      'Goods Receipt Report',
      'Pending Purchase Report',
      'Purchase Return Report',
    ],
  },
  {
    id: 'inventory',
    name: 'Inventory',
    description: 'Stock levels, warehouse stock, movements, valuation, and low-stock alerts.',
    reports: [
      'Stock Summary Report',
      'Stock Levels Report',
      'Warehouse-wise Stock Report',
      'Stock Movement Report',
      'Stock Valuation Report',
      'Low Stock Report',
      'Out of Stock Report',
      'Stock Transfer Report',
      'Stock Adjustment Report',
      'Reserved Stock Report',
    ],
  },
  {
    id: 'planning',
    name: 'Planning',
    description: 'Production plans, material requirements, schedules, and resource planning.',
    reports: [
      'Planning Summary Report',
      'Production Plan Report',
      'Material Requirement Report',
      'Planned vs Actual Report',
      'Schedule Report',
      'Resource Planning Report',
    ],
  },
  {
    id: 'manufacturing',
    name: 'Manufacturing',
    description: 'Work orders, production output, material consumption, quality, and efficiency.',
    reports: [
      'Manufacturing Summary Report',
      'Work Order Report',
      'Production Output Report',
      'Material Consumption Report',
      'Production Cost Report',
      'Rejection Report',
      'Quality Report',
      'Production Efficiency Report',
    ],
  },
  {
    id: 'projects',
    name: 'Projects',
    description: 'Project status, progress, tasks, employee assignments, delays, and costs.',
    reports: [
      'Project Summary Report',
      'Project Status Report',
      'Project Progress Report',
      'Task Report',
      'Employee Assignment Report',
      'Project Delay Report',
      'Project Cost Report',
      'Project Completion Report',
    ],
  },
  {
    id: 'finance',
    name: 'Finance',
    description: 'Income, expenses, payments received/pending, outstanding, and cash flow.',
    reports: [
      'Finance Summary Report',
      'Income Report',
      'Expense Report',
      'Payment Received Report',
      'Payment Pending Report',
      'Supplier Payment Report',
      'Customer Outstanding Report',
      'Expense Category Report',
      'Cash Flow Report',
    ],
  },
  {
    id: 'hr',
    name: 'HR',
    description: 'Employees, attendance, leave, department headcount, and performance.',
    reports: [
      'Employee Summary Report',
      'Employee Details Report',
      'Attendance Report',
      'Leave Report',
      'Department-wise Employee Report',
      'Employee Joining Report',
      'Employee Status Report',
      'Employee Performance Report',
    ],
  },
  {
    id: 'resources',
    name: 'Resources',
    description: 'Resource allocation, employee utilization, availability, and workload.',
    reports: [
      'Resource Allocation Report',
      'Employee Utilization Report',
      'Resource Availability Report',
      'Workload Report',
      'Project Resource Report',
      'Resource Assignment History',
    ],
  },
  {
    id: 'procurement',
    name: 'Procurement',
    description: 'Purchase requisitions, vendor comparisons, approvals, and procurement costs.',
    reports: [
      'Procurement Summary Report',
      'Purchase Requisition Report',
      'Vendor Comparison Report',
      'Procurement Status Report',
      'Approval Report',
      'Pending Procurement Report',
      'Procurement Cost Report',
    ],
  },
  {
    id: 'storage',
    name: 'Storage Facility',
    description: 'Location-wise stock, storage capacity, occupancy, and inward/outward.',
    reports: [
      'Storage Summary Report',
      'Location-wise Stock Report',
      'Storage Capacity Report',
      'Occupancy Report',
      'Material Inward Report',
      'Material Outward Report',
      'Storage Movement Report',
    ],
  },
  {
    id: 'logistics',
    name: 'Logistics',
    description: 'Dispatches, delivery status, shipment tracking, transport costs, and delays.',
    reports: [
      'Logistics Summary Report',
      'Dispatch Report',
      'Delivery Status Report',
      'Shipment Tracking Report',
      'Transport Cost Report',
      'Delivery Delay Report',
      'Logistics Performance Report',
    ],
  },
  {
    id: 'service',
    name: 'Service',
    description: 'Service requests, engineer-wise service, AMC, warranty, and maintenance.',
    reports: [
      'Service Summary Report',
      'Service Request Report',
      'Service Status Report',
      'Engineer-wise Service Report',
      'Customer Service History Report',
      'AMC Report',
      'Warranty Report',
      'Resolution Report',
      'Preventive Maintenance Report',
    ],
  },
  {
    id: 'gst',
    name: 'GST',
    description: 'Sales GST, purchase GST, input/output tax, GSTR-1, GSTR-3B, and HSN summary.',
    reports: [
      'GST Summary Report',
      'Sales GST Report',
      'Purchase GST Report',
      'Input Tax Report',
      'Output Tax Report',
      'GSTR-1 Summary',
      'GSTR-3B Summary',
      'GST Payment Report',
      'HSN-wise Report',
    ],
  },
  {
    id: 'documents',
    name: 'Documents',
    description: 'Business documents, linked records, compliance, expiring, and renewals.',
    reports: [
      'Document Summary Report',
      'Category-wise Documents Report',
      'Recently Uploaded Documents',
      'Linked Documents Report',
      'Document Type Report',
      'Compliance Summary Report',
      'Expiring Documents Report',
      'Expired Documents Report',
      'Renewal Report',
    ],
  },
];

export function buildSampleRows(deptName: string, reportName: string): {
  columns: string[];
  rows: Record<string, string | number>[];
} {
  return {
    columns: ['Reference', 'Title / Entity', 'Owner', 'Date', 'Value / Qty', 'Status'],
    rows: [
      {
        Reference: `${deptName.slice(0, 3).toUpperCase()}-1001`,
        'Title / Entity': `${reportName} — Pixtron Automation Pvt Ltd`,
        Owner: 'Sujal Naik',
        Date: '2026-12-02',
        'Value / Qty': '₹1,85,000',
        Status: 'Completed',
      },
      {
        Reference: `${deptName.slice(0, 3).toUpperCase()}-1002`,
        'Title / Entity': `${reportName} — Bharat Precision Gears Ltd`,
        Owner: 'Aarav Sharma',
        Date: '2026-12-06',
        'Value / Qty': '₹92,400',
        Status: 'In Progress',
      },
      {
        Reference: `${deptName.slice(0, 3).toUpperCase()}-1003`,
        'Title / Entity': `${reportName} — Vanguard Pharma Exports`,
        Owner: 'Priya Patel',
        Date: '2026-12-09',
        'Value / Qty': '₹2,40,000',
        Status: 'Approved',
      },
      {
        Reference: `${deptName.slice(0, 3).toUpperCase()}-1004`,
        'Title / Entity': `${reportName} — Apex Semiconductors India`,
        Owner: 'Rohan Verma',
        Date: '2026-12-11',
        'Value / Qty': '₹64,000',
        Status: 'Pending',
      },
    ],
  };
}
