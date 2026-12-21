import { useCallback, useEffect, useState } from 'react';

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
  productType: 'Good';
  currency: ProductCurrency;
  cost: number;
  price: number;
  unit: HardwareUnit;
  taxRate: number;
  contact: string;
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

export const INITIAL_HARDWARE_PRODUCTS: HardwareProduct[] = [
  {
    id: 'hw-1',
    productName: 'Pixtron CIJ Industrial Printer P400',
    partNumber: 'PX-PRT-400',
    sku: 'SKU-PX-PRT-400',
    category: 'Printers',
    productType: 'Good',
    currency: 'INR',
    cost: 145000,
    price: 195000,
    unit: 'Piece',
    taxRate: 18,
    contact: 'Aarav Mehta',
    url: 'https://www.pixtron.in/products/printers',
    description: 'High-speed continuous inkjet industrial printer for pharmaceutical and FMCG packaging lines.',
    status: 'Active',
    createdBy: 'Sujal Naik',
    dateCreated: '2026-09-12',
    minimumStock: 5,
    reservedStock: 2,
    warehouseStock: [
      { warehouse: 'Pune Warehouse', quantity: 8 },
      { warehouse: 'Mumbai Warehouse', quantity: 4 },
    ],
    purchaseHistory: [
      { id: 'ph-1', date: '2026-10-04', reference: 'PO-2026-014', party: 'Pixtron Automation Pvt Ltd', quantity: 6, amount: 870000 },
    ],
    salesHistory: [
      { id: 'sh-1', date: '2026-11-18', reference: 'SO-2026-089', party: 'Vanguard Pharma Exports', quantity: 2, amount: 390000 },
    ],
    projectUsage: [
      { project: 'Pharma Packaging Line Vision', required: 2, reserved: 2, consumed: 0 },
    ],
  },
  {
    id: 'hw-2',
    productName: 'Industrial Optical Proximity Sensor',
    partNumber: 'PX-SENS-IR2',
    sku: 'SKU-PX-SENS-IR2',
    category: 'Sensors',
    productType: 'Good',
    currency: 'INR',
    cost: 2800,
    price: 4200,
    unit: 'Piece',
    taxRate: 18,
    contact: 'Priya Nair',
    url: 'https://www.pixtron.in/products/sensors',
    description: 'High-precision optical trigger sensor for conveyor-mounted inspection cameras.',
    status: 'Active',
    createdBy: 'Sujal Naik',
    dateCreated: '2026-09-18',
    minimumStock: 15,
    reservedStock: 10,
    warehouseStock: [
      { warehouse: 'Pune Warehouse', quantity: 30 },
      { warehouse: 'Mumbai Warehouse', quantity: 20 },
    ],
    purchaseHistory: [
      { id: 'ph-2', date: '2026-10-12', reference: 'PO-2026-021', party: 'Apex Semiconductors India', quantity: 40, amount: 112000 },
    ],
    salesHistory: [
      { id: 'sh-2', date: '2026-11-22', reference: 'SO-2026-094', party: 'Bharat Precision Gears Ltd', quantity: 5, amount: 21000 },
    ],
    projectUsage: [
      { project: 'Industrial Printer Installation', required: 2, reserved: 2, consumed: 0 },
    ],
  },
  {
    id: 'hw-3',
    productName: 'Thermal Inkjet Print Head 600 DPI',
    partNumber: 'PX-PH-600',
    sku: 'SKU-PX-PH-600',
    category: 'Print Heads',
    productType: 'Good',
    currency: 'INR',
    cost: 18500,
    price: 26000,
    unit: 'Piece',
    taxRate: 18,
    contact: 'Rohan Kulkarni',
    url: 'https://www.pixtron.in/products/print-heads',
    description: 'High-resolution thermal print head cartridge assembly for batch coding.',
    status: 'Active',
    createdBy: 'Aarav Sharma',
    dateCreated: '2026-10-02',
    minimumStock: 10,
    reservedStock: 3,
    warehouseStock: [
      { warehouse: 'Pune Warehouse', quantity: 5 },
      { warehouse: 'Mumbai Warehouse', quantity: 3 },
    ],
    purchaseHistory: [],
    salesHistory: [],
    projectUsage: [
      { project: 'Industrial Printer Installation', required: 1, reserved: 1, consumed: 0 },
    ],
  },
  {
    id: 'hw-4',
    productName: 'GigE Area Scan Vision Camera 5MP',
    partNumber: 'PX-CAM-5MP',
    sku: 'SKU-PX-CAM-5MP',
    category: 'Cameras',
    productType: 'Good',
    currency: 'INR',
    cost: 42000,
    price: 58000,
    unit: 'Piece',
    taxRate: 18,
    contact: 'Sneha Iyer',
    url: 'https://www.pixtron.in/products/cameras',
    description: '5MP monochrome/color GigE industrial vision camera for high-speed inspection.',
    status: 'Active',
    createdBy: 'Priya Patel',
    dateCreated: '2026-10-15',
    minimumStock: 6,
    reservedStock: 2,
    warehouseStock: [
      { warehouse: 'Pune Warehouse', quantity: 9 },
      { warehouse: 'Mumbai Warehouse', quantity: 4 },
    ],
    purchaseHistory: [],
    salesHistory: [],
    projectUsage: [],
  },
  {
    id: 'hw-5',
    productName: 'Shielded M12 Camera Trigger Cable (5m)',
    partNumber: 'PX-CBL-M12',
    sku: 'SKU-PX-CBL-M12',
    category: 'Accessories',
    productType: 'Good',
    currency: 'INR',
    cost: 950,
    price: 1650,
    unit: 'Piece',
    taxRate: 18,
    contact: 'Vikram Desai',
    url: 'https://www.pixtron.in/products/accessories',
    description: 'Industrial-grade shielded M12 8-pin trigger and power cable.',
    status: 'Inactive',
    createdBy: 'Rohan Verma',
    dateCreated: '2026-11-01',
    minimumStock: 20,
    reservedStock: 0,
    warehouseStock: [
      { warehouse: 'Pune Warehouse', quantity: 0 },
      { warehouse: 'Mumbai Warehouse', quantity: 0 },
    ],
    purchaseHistory: [],
    salesHistory: [],
    projectUsage: [],
  },
];

export const INITIAL_SOFTWARE_PRODUCTS: SoftwareProduct[] = [
  {
    id: 'sw-1',
    softwareName: 'Inspectra',
    productCode: 'PX-SW-INSP',
    category: 'OCR/OCV Inspection',
    version: 'v4.2',
    edition: 'Enterprise',
    currency: 'INR',
    cost: 65000,
    price: 125000,
    contact: 'Sujal Naik',
    url: 'https://www.pixtron.in/software/inspectra',
    description: 'Machine vision software for high-speed OCR/OCV print verification, label inspection, and defect detection.',
    status: 'Active',
    createdBy: 'Sujal Naik',
    dateCreated: '2026-09-05',
    relatedSales: [
      { id: 'sws-1', date: '2026-11-18', reference: 'QT-2026-102', party: 'Vanguard Pharma Exports', quantity: 1, amount: 125000 },
    ],
    relatedProjects: [
      { project: 'Pharma Packaging Line Vision', licenseCount: 2, status: 'Active' },
    ],
  },
  {
    id: 'sw-2',
    softwareName: 'Rapid',
    productCode: 'PX-SW-RAPD',
    category: 'Dot Print Inspection',
    version: 'v3.5',
    edition: 'Professional',
    currency: 'INR',
    cost: 45000,
    price: 89000,
    contact: 'Aarav Sharma',
    url: 'https://www.pixtron.in/software/rapid',
    description: 'High-speed dot-matrix and inkjet batch code inspection software.',
    status: 'Active',
    createdBy: 'Aarav Sharma',
    dateCreated: '2026-09-14',
    relatedSales: [],
    relatedProjects: [],
  },
  {
    id: 'sw-3',
    softwareName: 'Codex',
    productCode: 'PX-SW-CODX',
    category: 'Code Reading and Verification',
    version: 'v2.8',
    edition: 'Enterprise',
    currency: 'INR',
    cost: 52000,
    price: 98000,
    contact: 'Priya Patel',
    url: 'https://www.pixtron.in/software/codex',
    description: '1D/2D barcode, DataMatrix, and QR code reading and ISO grading verification suite.',
    status: 'Active',
    createdBy: 'Priya Patel',
    dateCreated: '2026-09-22',
    relatedSales: [],
    relatedProjects: [],
  },
  {
    id: 'sw-4',
    softwareName: 'Opus',
    productCode: 'PX-SW-OPUS',
    category: 'Geometry Inspection',
    version: 'v3.1',
    edition: 'Professional',
    currency: 'INR',
    cost: 58000,
    price: 110000,
    contact: 'Rohan Verma',
    url: 'https://www.pixtron.in/software/opus',
    description: 'Precision dimensional gauging and geometry inspection software for machined parts.',
    status: 'Active',
    createdBy: 'Rohan Verma',
    dateCreated: '2026-10-04',
    relatedSales: [],
    relatedProjects: [],
  },
  {
    id: 'sw-5',
    softwareName: 'Panorama',
    productCode: 'PX-SW-PANO',
    category: '360° Inspection',
    version: 'v2.4',
    edition: 'Enterprise',
    currency: 'INR',
    cost: 78000,
    price: 148000,
    contact: 'Sujal Naik',
    url: 'https://www.pixtron.in/software/panorama',
    description: '360-degree cylindrical bottle, vial, and container surface & label inspection.',
    status: 'Active',
    createdBy: 'Sujal Naik',
    dateCreated: '2026-10-19',
    relatedSales: [],
    relatedProjects: [],
  },
  {
    id: 'sw-6',
    softwareName: 'Primus',
    productCode: 'PX-SW-PRIM',
    category: 'Colour Inspection',
    version: 'v1.9',
    edition: 'Standard',
    currency: 'INR',
    cost: 38000,
    price: 75000,
    contact: 'Aarav Sharma',
    url: 'https://www.pixtron.in/software/primus',
    description: 'Automated colour matching and shade consistency inspection.',
    status: 'Inactive',
    createdBy: 'Aarav Sharma',
    dateCreated: '2026-11-02',
    relatedSales: [],
    relatedProjects: [],
  },
];

export function getAvailableStock(p: HardwareProduct): number {
  return p.warehouseStock.reduce((sum, w) => sum + w.quantity, 0);
}

export function getStockStatus(p: HardwareProduct): StockStatus {
  const avail = getAvailableStock(p);
  if (avail <= 0) return 'Out of Stock';
  if (avail <= p.minimumStock) return 'Low Stock';
  return 'In Stock';
}

export function formatMoney(amount: number, currency: ProductCurrency = 'INR'): string {
  const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₹';
  return `${symbol}${amount.toLocaleString('en-IN')}`;
}

const HW_KEY = 'pixtron_inventory_hardware_products';
const SW_KEY = 'pixtron_inventory_software_products';

export function useProductsStore() {
  const [hardware, setHardware] = useState<HardwareProduct[]>(() => {
    try {
      const raw = localStorage.getItem(HW_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return INITIAL_HARDWARE_PRODUCTS;
  });

  const [software, setSoftware] = useState<SoftwareProduct[]>(() => {
    try {
      const raw = localStorage.getItem(SW_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return INITIAL_SOFTWARE_PRODUCTS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(HW_KEY, JSON.stringify(hardware));
    } catch {
      // ignore
    }
  }, [hardware]);

  useEffect(() => {
    try {
      localStorage.setItem(SW_KEY, JSON.stringify(software));
    } catch {
      // ignore
    }
  }, [software]);

  const addHardware = useCallback((item: Omit<HardwareProduct, 'id' | 'dateCreated' | 'createdBy' | 'warehouseStock' | 'purchaseHistory' | 'salesHistory' | 'projectUsage' | 'minimumStock' | 'reservedStock'>) => {
    const newItem: HardwareProduct = {
      ...item,
      id: `hw-${Date.now()}`,
      createdBy: 'Sujal Naik',
      dateCreated: new Date().toISOString().slice(0, 10),
      minimumStock: 10,
      reservedStock: 0,
      warehouseStock: [
        { warehouse: 'Pune Warehouse', quantity: 0 },
        { warehouse: 'Mumbai Warehouse', quantity: 0 },
      ],
      purchaseHistory: [],
      salesHistory: [],
      projectUsage: [],
    };
    setHardware((prev) => [newItem, ...prev]);
    return newItem;
  }, []);

  const updateHardware = useCallback((id: string, patch: Partial<HardwareProduct>) => {
    setHardware((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }, []);

  const deleteHardware = useCallback((ids: string[]) => {
    setHardware((prev) => prev.filter((p) => !ids.includes(p.id)));
  }, []);

  const addSoftware = useCallback((item: Omit<SoftwareProduct, 'id' | 'dateCreated' | 'createdBy' | 'relatedSales' | 'relatedProjects'>) => {
    const newItem: SoftwareProduct = {
      ...item,
      id: `sw-${Date.now()}`,
      createdBy: 'Sujal Naik',
      dateCreated: new Date().toISOString().slice(0, 10),
      relatedSales: [],
      relatedProjects: [],
    };
    setSoftware((prev) => [newItem, ...prev]);
    return newItem;
  }, []);

  const updateSoftware = useCallback((id: string, patch: Partial<SoftwareProduct>) => {
    setSoftware((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }, []);

  const deleteSoftware = useCallback((ids: string[]) => {
    setSoftware((prev) => prev.filter((p) => !ids.includes(p.id)));
  }, []);

  return {
    hardware,
    software,
    addHardware,
    updateHardware,
    deleteHardware,
    addSoftware,
    updateSoftware,
    deleteSoftware,
  };
}
