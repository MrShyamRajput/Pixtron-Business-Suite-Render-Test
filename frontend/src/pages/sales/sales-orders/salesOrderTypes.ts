export type SalesOrderSection =
  | 'Dashboard'
  | 'Sales Order Register'
  | 'Delivery & Dispatch Tracking'
  | 'Invoice & Payment Tracking';

export type OrderStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Confirmed'
  | 'In Progress'
  | 'Partially Delivered'
  | 'Delivered'
  | 'Partially Invoiced'
  | 'Invoiced'
  | 'Completed'
  | 'Cancelled';

export type PaymentStatus = 'Not Invoiced' | 'Unpaid' | 'Partially Paid' | 'Paid' | 'Overdue';

export type DeliveryStatus =
  | 'Pending'
  | 'Ready for Dispatch'
  | 'Dispatched'
  | 'In Transit'
  | 'Partially Delivered'
  | 'Delivered'
  | 'Delivery Failed'
  | 'Cancelled';

export type OrderLineCategory = 'Hardware' | 'Software' | 'Service';

export interface SalesOrderLine {
  id: string;
  name: string;
  code: string;
  category: OrderLineCategory;
  description: string;
  qty: number;
  deliveredQty: number;
  unit: string;
  unitPrice: number;
  discountType: '%' | '₹';
  discountValue: number;
  gstRate: number;
}

export interface DeliveryRecord {
  id: string; // DEL-26-27-001
  salesOrderId: string;
  salesOrderNumber: string;
  customerName: string;
  warehouse: string;
  dispatchDate: string;
  expectedDeliveryDate: string;
  transporter: string;
  vehicleNumber: string;
  trackingRef: string;
  status: DeliveryStatus;
  stockMovementRef: string;
  remarks?: string;
  items: Array<{ lineId: string; name: string; dispatchedQty: number }>;
}

export interface LinkedInvoice {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  amount: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  status: 'Draft' | 'Pending' | 'Partial Paid' | 'Paid';
  financeRef: string;
}

export interface OrderAmendment {
  id: string;
  date: string;
  reason: string;
  previousValue: string;
  updatedValue: string;
  approvedBy: string;
  status: 'Approved';
}

export interface OrderActivity {
  id: string;
  dateTime: string;
  action: string;
  detail: string;
  performedBy: string;
}

export interface SalesOrder {
  id: string;
  prefix: string;
  manualNumber: string;
  orderNumber: string; // prefix + manualNumber (never auto-generated)
  orderDate: string;
  orderType: 'Standard' | 'Project' | 'Service';
  orderSource: 'Converted from Quotation' | 'Direct Sales Order';
  salesperson: string;
  expectedDeliveryDate: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  description: string;
  remarks: string;

  // Customer
  customerId: string;
  customerName: string;
  customerCode: string;
  contactPerson: string;
  email: string;
  mobile: string;
  gstin: string;
  billingAddress: string;
  shippingAddress: string;

  // Quotation Reference
  quotationNumber?: string;
  quotationDate?: string;
  quotationAmount?: number;

  // Customer PO
  customerPoNumber: string;
  customerPoDate: string;
  customerPoAmount: number;
  customerPoDocName?: string;

  // Lines & Commercial
  lines: SalesOrderLine[];
  paymentTerms: string;
  advancePct: number;
  creditPeriodDays: number;
  deliveryTerms: string;
  warrantyTerms: string;
  installationCharges: number;
  freightCharges: number;

  // Statuses (kept separate)
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  approver?: string;
  approvalDate?: string;
  approvalRemarks?: string;
  cancellationReason?: string;

  deliveries: DeliveryRecord[];
  invoices: LinkedInvoice[];
  amendments: OrderAmendment[];
  activities: OrderActivity[];
}

export function calcLineAmounts(l: SalesOrderLine) {
  const gross = l.qty * l.unitPrice;
  const disc = l.discountType === '%' ? (gross * l.discountValue) / 100 : l.discountValue;
  const taxable = Math.max(0, gross - disc);
  const gst = (taxable * l.gstRate) / 100;
  return { gross, disc, taxable, gst, total: taxable + gst };
}

export function calcOrderTotals(o: SalesOrder) {
  const subtotal = o.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
  const itemDiscounts = o.lines.reduce((s, l) => s + calcLineAmounts(l).disc, 0);
  const lineTaxable = o.lines.reduce((s, l) => s + calcLineAmounts(l).taxable, 0);
  const extraCharges = o.installationCharges + o.freightCharges;
  const taxableAmount = lineTaxable + extraCharges;
  const gstTotal = o.lines.reduce((s, l) => s + calcLineAmounts(l).gst, 0);
  const cgst = gstTotal / 2;
  const sgst = gstTotal / 2;
  const grandTotal = taxableAmount + gstTotal;
  return { subtotal, itemDiscounts, extraCharges, taxableAmount, cgst, sgst, gstTotal, grandTotal };
}

export const formatInr = (n: number) =>
  `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
