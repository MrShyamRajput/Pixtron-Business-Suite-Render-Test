import { useCallback, useEffect, useState } from 'react';
import { api, apiAll, patch, post, type Envelope } from '../api';

export type ProductStatus = 'Active' | 'Inactive';
export type ProductCurrency = 'INR' | 'USD' | 'EUR';
export type StockStatus = 'In Stock' | 'Low Stock' | 'Out of Stock';

export type HardwareCategory =
  | 'Printers'
  | 'Print Heads'
  | 'Cameras'
  | 'Sensors'
  | 'Spare Parts'
  | 'Consumables'
  | 'Accessories'
  | 'Electrical Components'
  | 'Other';

export type HardwareUnit =
  | 'Piece'
  | 'Box'
  | 'Set'
  | 'Meter'
  | 'Litre'
  | 'Kilogram'
  | 'Pack'
  | 'Other';

export type SoftwareCategory =
  | 'Dot Print Inspection'
  | 'OCR/OCV Inspection'
  | 'Code Reading and Verification'
  | 'Geometry Inspection'
  | 'Colour Inspection'
  | '360° Inspection'
  | 'Custom Inspection Software'
  | 'Other';

export interface WarehouseStockItem {
  warehouse: string;
  quantity: number;
  reservedQuantity?: number;
}

export interface ProductHistoryEntry {
  id: string;
  date: string;
  reference: string;
  party: string;
  quantity: number;
  amount: number;
  note?: string;
}

export interface HardwareProduct {
  id: string;
  productName: string;
  partNumber: string;
  sku: string;
  category: HardwareCategory;
  productType: 'Good' | 'Service';
  currency: ProductCurrency;
  cost: number;
  price: number;
  unit: HardwareUnit;
  taxRate: number;
  contact: string;
  contactNumber: string;
  url: string;
  description: string;
  imageUrl?: string;
  status: ProductStatus;
  createdBy: string;
  dateCreated: string;
  minimumStock: number;
  reservedStock: number;
  warehouseStock: WarehouseStockItem[];
  purchaseHistory: ProductHistoryEntry[];
  salesHistory: ProductHistoryEntry[];
  projectUsage: { project: string; required: number; reserved: number; consumed: number }[];
}

export interface SoftwareProduct {
  id: string;
  softwareName: string;
  productCode: string;
  category: SoftwareCategory;
  version: string;
  edition: string;
  currency: ProductCurrency;
  cost: number;
  price: number;
  contact: string;
  contactNumber: string;
  url: string;
  description: string;
  imageUrl?: string;
  status: ProductStatus;
  createdBy: string;
  dateCreated: string;
  relatedSales: ProductHistoryEntry[];
  relatedProjects: { project: string; licenseCount: number; status: string }[];
}

export const HARDWARE_CATEGORIES: HardwareCategory[] = [
  'Printers',
  'Print Heads',
  'Cameras',
  'Sensors',
  'Spare Parts',
  'Consumables',
  'Accessories',
  'Electrical Components',
  'Other',
];

export const HARDWARE_UNITS: HardwareUnit[] = [
  'Piece',
  'Box',
  'Set',
  'Meter',
  'Litre',
  'Kilogram',
  'Pack',
  'Other',
];

export const SOFTWARE_NAMES = [
  'Inspectra',
  'Rapid',
  'Codex',
  'Opus',
  'Panorama',
  'Primus',
  'Other',
] as const;

export const SOFTWARE_CATEGORIES: SoftwareCategory[] = [
  'Dot Print Inspection',
  'OCR/OCV Inspection',
  'Code Reading and Verification',
  'Geometry Inspection',
  'Colour Inspection',
  '360° Inspection',
  'Custom Inspection Software',
  'Other',
];

export const SOFTWARE_EDITIONS = ['Standard', 'Professional', 'Enterprise', 'OEM'];
export const TAX_RATES = [0, 5, 12, 18, 28];
export const CURRENCIES: ProductCurrency[] = ['INR', 'USD', 'EUR'];

export function getAvailableStock(p: HardwareProduct): number {
  return p.warehouseStock.reduce((sum, w) => sum + Math.max(0, w.quantity - (w.reservedQuantity ?? 0)), 0);
}

export function getStockStatus(p: HardwareProduct): StockStatus {
  const avail = getAvailableStock(p);
  if (avail <= 0) return 'Out of Stock';
  if (p.minimumStock > 0 && avail < p.minimumStock) return 'Low Stock';
  return 'In Stock';
}

export function formatMoney(amount: number, currency: ProductCurrency = 'INR'): string {
  const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₹';
  return `${symbol}${amount.toLocaleString('en-IN')}`;
}

export function useProductsStore() {
  const [hardware, setHardware] = useState<HardwareProduct[]>([]);
  const [software, setSoftware] = useState<SoftwareProduct[]>([]);

  const refresh = useCallback(async () => {
    const [hw, sw] = await Promise.all([
      apiAll<any>('/api/v1/inventory/hardware-products'),
      apiAll<any>('/api/v1/inventory/software-products'),
    ]);
    const hardwareRows = await Promise.all((hw.items ?? []).map(async (row: any) => {
      const [balances, related] = await Promise.all([
        api<Envelope<any>>(`/api/v1/inventory/hardware-products/${row.id}/stock`),
        api<Envelope<any>>(`/api/v1/inventory/hardware-products/${row.id}/related-records`),
      ]);
      const relatedRows = related.items ?? [];
      return {
        ...row, productName: row.productName ?? row.name, status: String(row.status).toLowerCase() === 'active' ? 'Active' : 'Inactive',
        partNumber: row.partNumber ?? '', category: row.category ?? 'Other', productType: row.productType === 'Service' ? 'Service' : 'Good', currency: row.currency ?? 'INR',
        cost: Number(row.cost ?? 0), price: Number(row.price ?? 0), unit: row.unit ?? 'Piece', taxRate: Number(row.taxRate ?? 0),
        contact: row.contact ?? '', contactNumber: row.contactNumber ?? row.contact_number ?? '', url: row.url ?? '', description: row.description ?? '', createdBy: row.createdBy ?? '', dateCreated: row.dateCreated ?? '',
        minimumStock: Number(row.minimumStock ?? 10), reservedStock: Number(row.reservedStock ?? 0),
        warehouseStock: (balances.items ?? []).map((level: any) => ({ warehouse: level.warehouse_name ?? level.warehouseName ?? '', quantity: Number(level.physical_quantity ?? 0), reservedQuantity: Number(level.reserved_stock ?? 0) })),
        purchaseHistory: relatedRows.filter((item: any) => item.module === 'purchase').map((item: any) => ({ id: item.movement_id ?? item.record_id ?? '', date: item.created_at ?? '', reference: item.document_number ?? '', party: '', quantity: Number(item.quantity ?? 0), amount: 0, note: item.movement_type ?? '' })),
        salesHistory: relatedRows.filter((item: any) => item.module === 'sales').map((item: any) => ({ id: item.movement_id ?? item.record_id ?? '', date: item.created_at ?? '', reference: item.document_number ?? '', party: '', quantity: Number(item.quantity ?? 0), amount: 0, note: item.movement_type ?? '' })),
        projectUsage: relatedRows.filter((item: any) => item.module === 'projects').map((item: any) => ({ project: item.record_id ?? item.document_number ?? '', required: Number(item.quantity ?? 0), reserved: 0, consumed: Number(item.quantity ?? 0) })),
      } as HardwareProduct;
    }));
    const softwareRows = await Promise.all((sw.items ?? []).map(async (row: any) => {
      const related = await api<Envelope<any>>(`/api/v1/inventory/software-products/${row.id}/related-records`);
      const linked = related.items ?? [];
      return {
      ...row, softwareName: row.softwareName ?? row.name, productCode: row.productCode ?? row.sku ?? '',
      status: String(row.status).toLowerCase() === 'active' ? 'Active' : 'Inactive', category: row.category ?? 'Other', version: row.version ?? '',
      edition: row.edition ?? 'Standard', currency: row.currency ?? 'INR', cost: Number(row.cost ?? 0), price: Number(row.price ?? 0),
      contact: row.contact ?? '', contactNumber: row.contactNumber ?? row.contact_number ?? '', url: row.url ?? '', description: row.description ?? '', createdBy: row.createdBy ?? '', dateCreated: row.dateCreated ?? '',
      relatedSales: linked.filter((item: any) => item.module === 'sales').map((item: any) => ({ id: item.record_id ?? '', date: item.linked_at ?? '', reference: item.record_id ?? '', party: item.label ?? '', quantity: Number(item.licenseCount ?? item.license_count ?? 0), amount: 0 })),
      relatedProjects: linked.filter((item: any) => item.module === 'projects').map((item: any) => ({ project: item.label ?? item.record_id ?? '', licenseCount: Number(item.licenseCount ?? item.license_count ?? 0), status: item.status ?? '' })),
      } as SoftwareProduct;
    }));
    setHardware(hardwareRows);
    setSoftware(softwareRows);
  }, []);

  useEffect(() => { void refresh().catch(() => undefined); }, [refresh]);


  const addHardware = useCallback(async (item: Omit<HardwareProduct, 'id' | 'dateCreated' | 'createdBy' | 'warehouseStock' | 'purchaseHistory' | 'salesHistory' | 'projectUsage' | 'minimumStock' | 'reservedStock'>) => { await api('/api/v1/inventory/hardware-products', post({ ...item, status: item.status.toLowerCase() })); await refresh(); }, [refresh]);

  const updateHardware = useCallback(async (id: string, changes: Partial<HardwareProduct>) => {
    if ('minimumStock' in changes && Object.keys(changes).length === 1) await api(`/api/v1/inventory/hardware-products/${id}/minimum-stock`, patch({ minimumStock: changes.minimumStock }));
    else if ('status' in changes && Object.keys(changes).length === 1) await api(`/api/v1/inventory/hardware-products/${id}/status`, patch({ status: changes.status!.toLowerCase() }));
    else {
      const body: any = { ...changes, status: changes.status?.toLowerCase() };
      for (const key of ['warehouseStock', 'reservedStock', 'purchaseHistory', 'salesHistory', 'projectUsage']) delete body[key];
      await api(`/api/v1/inventory/hardware-products/${id}`, patch(body));
    }
    await refresh();
  }, [refresh]);

  const deleteHardware = useCallback(async (ids: string[]) => { const result = await api<Envelope<any>>('/api/v1/inventory/hardware-products/bulk-delete', post({ ids })); await refresh(); return result.item; }, [refresh]);

  const addSoftware = useCallback(async (item: Omit<SoftwareProduct, 'id' | 'dateCreated' | 'createdBy' | 'relatedSales' | 'relatedProjects'>) => { await api('/api/v1/inventory/software-products', post({ ...item, status: item.status.toLowerCase() })); await refresh(); }, [refresh]);

  const updateSoftware = useCallback(async (id: string, changes: Partial<SoftwareProduct>) => {
    if ('status' in changes && Object.keys(changes).length === 1) await api(`/api/v1/inventory/software-products/${id}/status`, patch({ status: changes.status!.toLowerCase() }));
    else await api(`/api/v1/inventory/software-products/${id}`, patch({ ...changes, status: changes.status?.toLowerCase() }));
    await refresh();
  }, [refresh]);

  const deleteSoftware = useCallback(async (ids: string[]) => { const result = await api<Envelope<any>>('/api/v1/inventory/software-products/bulk-delete', post({ ids })); await refresh(); return result.item; }, [refresh]);

  return {
    hardware,
    software,
    addHardware,
    updateHardware,
    deleteHardware,
    addSoftware,
    updateSoftware,
    deleteSoftware,
    refresh,
  };
}
