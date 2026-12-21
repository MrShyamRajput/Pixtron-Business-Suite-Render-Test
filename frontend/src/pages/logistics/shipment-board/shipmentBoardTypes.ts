export type SourceFlow =
  | 'Sales Outbound'
  | 'Purchase Inbound'
  | 'Inventory Transfer'
  | 'Service Part Shipment';

export type SourceModule = 'Sales' | 'Purchase' | 'Inventory' | 'Service';

export type ShipmentStatus =
  | 'Draft'
  | 'Booked'
  | 'Ready for Dispatch'
  | 'Dispatched'
  | 'In Transit'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Exception'
  | 'Cancelled';

export type ShipmentType = 'Outbound' | 'Inbound' | 'Inter-Warehouse' | 'Service Parts';

export interface CarrierOption {
  id: string;
  name: string;
  service: string;
  active: boolean;
}

export interface EligibleSourceRecord {
  id: string;
  sourceFlow: SourceFlow;
  sourceModule: SourceModule;
  shipmentType: ShipmentType;
  sourceReference: string;
  partyName: string;
  origin: string;
  destination: string;
  itemsSummary: string;
  qtySummary: string;
  hasActiveShipment: boolean;
  validationError?: string;
}

export interface ShipmentRecord {
  id: string; // SHP-26-27-001
  shipmentReference: string;
  sourceType: SourceFlow;
  sourceReference: string;
  shipmentType: ShipmentType;
  sourceModule: SourceModule;
  carrierId: string;
  carrierService: string;
  trackingNumber: string;
  destination: string;
  eta: string;
  status: ShipmentStatus;
  isLate: boolean;
  openExceptions: number;
  pendingHandoff: string;
  origin: string;
  itemsSummary: string;
  createdAt: string;
}
