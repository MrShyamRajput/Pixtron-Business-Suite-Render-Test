export type PrStatus = 'Draft' | 'Pending Approval' | 'Approved' | 'Rejected' | 'Converted to RFQ';
export type PrPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export interface PrItem {
  id: string;
  itemCode: string;
  itemName: string;
  category: string;
  description: string;
  qty: number;
  unit: string;
  estUnitPrice: number;
}

export interface PrActivity {
  id: string;
  dateTime: string;
  action: string;
  by: string;
  detail: string;
}

export interface PurchaseRequisitionRecord {
  id: string;
  prNumber: string;
  requestDate: string;
  requestedBy: string;
  department: string;
  requiredDate: string;
  priority: PrPriority;
  purpose: string;
  deliveryLocation: string;
  warehouse: string;
  specialInstructions: string;
  notes: string;
  attachments: string[];
  items: PrItem[];
  status: PrStatus;
  approverName?: string;
  approvalDate?: string;
  approvalRemarks?: string;
  rejectionReason?: string;
  linkedRfq?: string;
  activities: PrActivity[];
}

export const prEstimatedTotal = (items: PrItem[]) =>
  items.reduce((s, i) => s + i.qty * i.estUnitPrice, 0);

export const formatInr = (n: number) =>
  `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
