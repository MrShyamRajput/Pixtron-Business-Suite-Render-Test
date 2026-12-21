import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  Columns3,
  ArrowLeft,
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Filter,
  FolderOpen,
  Info,
  LayoutGrid,
  Link2,
  List,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Upload,
  X,
  type LucideIcon,
} from 'lucide-react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';

type DocStatus = 'Active' | 'Archived';
type RelatedModule =
  | 'Customers'
  | 'Leads'
  | 'Sales'
  | 'Purchase'
  | 'Projects'
  | 'Finance'
  | 'HR'
  | 'Service'
  | 'GST'
  | 'Other';

type DocSort = 'name_asc' | 'name_desc' | 'date_desc' | 'date_asc';

const SORT_LABELS: Record<DocSort, string> = {
  name_asc: 'Document Name (A–Z)',
  name_desc: 'Document Name (Z–A)',
  date_desc: 'Upload Date (Newest)',
  date_asc: 'Upload Date (Oldest)',
};

interface LinkedRecord {
  id: string;
  module: RelatedModule;
  recordName: string;
  referenceNumber: string;
  linkedDate: string;
}

interface DocVersion {
  version: string;
  fileName: string;
  uploadedBy: string;
  uploadDate: string;
  notes: string;
  isCurrent: boolean;
}

interface BusinessDoc {
  id: string;
  name: string;
  docNumber: string;
  category: string;
  fileType: string;
  relatedModule: RelatedModule;
  relatedRecord: string;
  uploadedBy: string;
  uploadDate: string;
  fileSize: string;
  status: DocStatus;
  description: string;
  permissions: string[];
  linkedRecords: LinkedRecord[];
  versions: DocVersion[];
}

const STATUSES: DocStatus[] = ['Active', 'Archived'];
const FILE_TYPES = ['PDF', 'DOCX', 'XLSX', 'PNG', 'JPG'];

const INITIAL_CATEGORIES = [
  'Customer Documents',
  'Sales Documents',
  'Purchase Documents',
  'Technical Documents',
  'Project Documents',
  'Finance Documents',
  'Employee Documents',
  'Agreements',
  'Other Documents',
];

const RELATED_MODULES: RelatedModule[] = [
  'Customers',
  'Leads',
  'Sales',
  'Purchase',
  'Projects',
  'Finance',
  'HR',
  'Service',
  'GST',
  'Other',
];

const RECORDS_BY_MODULE: Record<RelatedModule, string[]> = {
  Customers: ['Pixtron Automation Pvt Ltd', 'Bharat Precision Gears Ltd', 'Vanguard Pharma Exports'],
  Leads: ['Apex Semiconductors Lead', 'Meridian Logistics Inquiry'],
  Sales: ['QT-2026-102', 'SO-2026-089', 'INV-2026-044'],
  Purchase: ['PO-2026-021', 'GRN-2026-041'],
  Projects: ['Pharma Packaging Line Vision', 'Industrial Printer Installation'],
  Finance: ['EXP-2026-012', 'PAY-2026-088'],
  HR: ['Sujal Naik (PX-1001)', 'Aarav Sharma (PX-1002)'],
  Service: ['AMC-2026-019', 'SRV-2026-033'],
  GST: ['GSTR-3B Nov 2026', 'GSTIN-27AABCP1234M1Z5'],
  Other: ['General Company Record'],
};

const INITIAL_DOCS: BusinessDoc[] = [
  {
    id: 'doc-1',
    name: 'Pharma Packaging Line Technical Spec',
    docNumber: 'DOC-2026-001',
    category: 'Project Documents',
    fileType: 'PDF',
    relatedModule: 'Projects',
    relatedRecord: 'Pharma Packaging Line Vision',
    uploadedBy: 'Sujal Naik',
    uploadDate: '2026-12-02',
    fileSize: '2.4 MB',
    status: 'Active',
    description: 'Complete machine vision camera and printer installation specification.',
    permissions: ['View', 'Download', 'Edit Metadata'],
    linkedRecords: [
      { id: 'lr-1', module: 'Projects', recordName: 'Pharma Packaging Line Vision', referenceNumber: 'PRJ-1042', linkedDate: '2026-12-02' },
    ],
    versions: [
      { version: 'v1.0', fileName: 'Pharma_Spec_v1.pdf', uploadedBy: 'Sujal Naik', uploadDate: '2026-11-20', notes: 'Initial draft', isCurrent: false },
      { version: 'v1.1', fileName: 'Pharma_Spec_v1_1.pdf', uploadedBy: 'Sujal Naik', uploadDate: '2026-12-02', notes: 'Updated camera mounting dimensions', isCurrent: true },
    ],
  },
  {
    id: 'doc-2',
    name: 'Vanguard Pharma Approved Quotation',
    docNumber: 'DOC-2026-002',
    category: 'Sales Documents',
    fileType: 'PDF',
    relatedModule: 'Sales',
    relatedRecord: 'QT-2026-102',
    uploadedBy: 'Aarav Sharma',
    uploadDate: '2026-12-05',
    fileSize: '1.1 MB',
    status: 'Active',
    description: 'Signed quotation for 2 Industrial Printers and Inspectra license.',
    permissions: ['View', 'Download'],
    linkedRecords: [
      { id: 'lr-2', module: 'Sales', recordName: 'QT-2026-102', referenceNumber: 'QT-2026-102', linkedDate: '2026-12-05' },
      { id: 'lr-3', module: 'Customers', recordName: 'Vanguard Pharma Exports', referenceNumber: 'ACC-005', linkedDate: '2026-12-05' },
    ],
    versions: [
      { version: 'v1.0', fileName: 'QT-2026-102_Signed.pdf', uploadedBy: 'Aarav Sharma', uploadDate: '2026-12-05', notes: 'Approved by customer', isCurrent: true },
    ],
  },
  {
    id: 'doc-3',
    name: 'Apex Semiconductors PO & Customs',
    docNumber: 'DOC-2026-003',
    category: 'Purchase Documents',
    fileType: 'XLSX',
    relatedModule: 'Purchase',
    relatedRecord: 'PO-2026-021',
    uploadedBy: 'Priya Patel',
    uploadDate: '2026-12-09',
    fileSize: '640 KB',
    status: 'Active',
    description: 'Supplier purchase order and customs packing list.',
    permissions: ['View', 'Download', 'Edit Metadata'],
    linkedRecords: [
      { id: 'lr-4', module: 'Purchase', recordName: 'PO-2026-021', referenceNumber: 'PO-2026-021', linkedDate: '2026-12-09' },
    ],
    versions: [
      { version: 'v1.0', fileName: 'PO_2026_021_Packing.xlsx', uploadedBy: 'Priya Patel', uploadDate: '2026-12-09', notes: 'Initial upload', isCurrent: true },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Shared styles (same tokens as Opportunities)                        */
/* ------------------------------------------------------------------ */

const inputCls =
  'h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-3 text-xs text-[#003985] outline-none focus:border-[#003985] disabled:bg-[#F3F3F3] disabled:text-slate-500';
const textareaCls =
  'w-full rounded-lg border border-[#DDDBDA] px-3 py-2 text-xs text-[#003985] outline-none focus:border-[#003985]';
const fileInputCls =
  'w-full rounded-lg border border-[#DDDBDA] bg-white px-2 py-1.5 text-xs text-[#003985] outline-none focus:border-[#003985] file:mr-3 file:rounded-md file:border-0 file:bg-[#E6F1FB] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#003985]';
const labelCls = 'mb-1 block text-xs font-semibold text-[#003985]';

const MOTION =
  ' transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0';

const FILE_TINTS: Record<string, { bg: string; fg: string }> = {
  PDF: { bg: '#FDEBDD', fg: '#9A3F10' },
  DOCX: { bg: '#E6F1FB', fg: '#0C447C' },
  XLSX: { bg: '#E1F5EE', fg: '#085041' },
  PNG: { bg: '#EEF0FB', fg: '#3730A3' },
  JPG: { bg: '#EEF0FB', fg: '#3730A3' },
};
const fileTint = (t: string) => FILE_TINTS[t] ?? { bg: '#E6F1FB', fg: '#0C447C' };
const STATUS_CLS: Record<DocStatus, string> = {
  Active: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Archived: 'border-slate-300 bg-slate-100 text-slate-600',
};
const TOGGLE_COLS = ['Document Number', 'Category', 'File Type', 'Related To', 'Uploaded By', 'Upload Date', 'Status'];

const toolbarBtn =
  'inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F3F3F3]' + MOTION;
const headerBtn =
  'inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3.5 py-2 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3]' + MOTION;
const primaryBtn =
  'inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15]' + MOTION;

const statusSelectCls =
  'rounded-full border px-2.5 py-1 text-xs font-semibold outline-none focus:border-[#005e85]';
const statusCls = (st: DocStatus) => `${statusSelectCls} ${STATUS_CLS[st]}`;

const POPOVER_W = 256;
const POPOVER_H = 230;
const calcPopoverPos = (r: DOMRect) => ({
  left: Math.max(8, Math.min(r.left - POPOVER_W - 8, window.innerWidth - POPOVER_W - 8)),
  top: Math.max(8, Math.min(r.top + r.height / 2 - POPOVER_H / 2, window.innerHeight - POPOVER_H - 8)),
});

/* ------------------------------------------------------------------ */
/* Small shared components                                             */
/* ------------------------------------------------------------------ */

function Toast({ message }: { message: string }) {
  return (
    <div className="fixed bottom-5 right-5 z-[60] flex items-center gap-2 rounded-lg bg-[#003985] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
      <Check className="h-4 w-4 text-[#ED691D]" />
      <span>{message}</span>
    </div>
  );
}

function SectionBar({ children }: { children: ReactNode }) {
  return (
    <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold tracking-wider text-white uppercase">
      {children}
    </div>
  );
}

function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className={labelCls}>{label}</label>
      {children}
    </div>
  );
}

/** Same design and hover animation as the summary cards in Employees.tsx. */
function KpiCard({
  label,
  value,
  bg,
  fg,
  Icon,
  active = false,
  onClick,
}: {
  label: string;
  value: number;
  bg: string;
  fg: string;
  Icon: LucideIcon;
  active?: boolean;
  onClick?: () => void;
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick, 'aria-pressed': active } : {})}
      style={{ background: bg, color: fg, borderColor: active ? fg : 'transparent' }}
      className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-[14px] border-2 p-5 text-left shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-3 -right-2 opacity-15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-30 motion-reduce:transition-none"
      >
        <Icon className="h-20 w-20" />
      </span>
      <div className="text-3xl font-bold leading-tight tabular-nums">{value}</div>
      <div className="mt-2 text-xs font-semibold">{label}</div>
    </Tag>
  );
}

function ModalShell({
  title,
  onClose,
  onSubmit,
  submitLabel,
  cancelLabel = 'Cancel',
  maxW = 'max-w-md',
  children,
}: {
  title: string;
  onClose: () => void;
  onSubmit?: () => void;
  submitLabel?: string;
  cancelLabel?: string;
  maxW?: string;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className={`max-h-[90vh] w-full ${maxW} overflow-y-auto rounded-2xl bg-white shadow-2xl`}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
          <h2 className="text-lg font-bold text-[#003985]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#003985]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            onSubmit?.();
          }}
        >
          {children}
          <div className="flex items-center justify-end gap-3 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
            >
              {cancelLabel}
            </button>
            {submitLabel && (
              <button
                type="submit"
                className="rounded-lg bg-[#ED691D] px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#d85b14]"
              >
                {submitLabel}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

const TH = 'border-l border-[#D4D4D4] px-3 py-2.5';

/* ------------------------------------------------------------------ */
/* Main page                                                           */
/* ------------------------------------------------------------------ */

export default function BusinessDocuments() {
  const [docs, setDocs] = useState<BusinessDoc[]>(INITIAL_DOCS);
  const [categories, setCategories] = useState<string[]>(INITIAL_CATEGORIES);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // View, filters, sort & selection
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [moduleFilter, setModuleFilter] = useState('All');
  const [fileTypeFilter, setFileTypeFilter] = useState('All');
  const [quick, setQuick] = useState<'all' | 'recent' | 'linked'>('all');
  const [hiddenCols, setHiddenCols] = useState<string[]>([]);
  const [showCols, setShowCols] = useState(false);
  const show = (c: string) => !hiddenCols.includes(c);
  const [sortBy, setSortBy] = useState<DocSort>('date_desc');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Info popover
  const [infoDocId, setInfoDocId] = useState<string | null>(null);
  const [infoPos, setInfoPos] = useState<{ top: number; left: number } | null>(null);

  // Modals & detail
  const [formOpen, setFormOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<BusinessDoc | null>(null);
  const [detailDoc, setDetailDoc] = useState<BusinessDoc | null>(null);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [versionModalOpen, setVersionModalOpen] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  useEffect(() => {
    if (!infoPos) return;
    const close = () => {
      setInfoPos(null);
      setInfoDocId(null);
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [infoPos]);

  const triggerRefresh = (action: () => void) => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setTimeout(() => {
      action();
      setIsRefreshing(false);
    }, 700);
  };

  // "Recently uploaded" = the last 30 days
  const recentCutoff = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const kpi = {
    total: docs.length,
    totalCats: categories.length,
    recent: docs.filter((d) => d.uploadDate >= recentCutoff).length,
    linked: docs.filter((d) => d.linkedRecords.length > 0).length,
  };

  const q = search.trim().toLowerCase();
  const filtered = docs
    .filter((d) => {
      if (categoryFilter !== 'All' && d.category !== categoryFilter) return false;
      if (moduleFilter !== 'All' && d.relatedModule !== moduleFilter) return false;
      if (fileTypeFilter !== 'All' && d.fileType !== fileTypeFilter) return false;
      if (quick === 'recent' && d.uploadDate < recentCutoff) return false;
      if (quick === 'linked' && d.linkedRecords.length === 0) return false;
      if (
        q &&
        !d.name.toLowerCase().includes(q) &&
        !d.docNumber.toLowerCase().includes(q) &&
        !d.relatedRecord.toLowerCase().includes(q) &&
        !d.uploadedBy.toLowerCase().includes(q)
      )
        return false;
      return true;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'name_asc':
          return a.name.localeCompare(b.name);
        case 'name_desc':
          return b.name.localeCompare(a.name);
        case 'date_asc':
          return a.uploadDate.localeCompare(b.uploadDate);
        default:
          return b.uploadDate.localeCompare(a.uploadDate);
      }
    });

  const activeFilters = [categoryFilter, moduleFilter, fileTypeFilter]
    .filter((f) => f !== 'All')
    .concat(quick === 'all' ? [] : [quick === 'recent' ? 'Recently uploaded' : 'Linked']);
  const filterLabel = activeFilters.length === 0 ? 'All' : activeFilters.join(', ');

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * perPage, safePage * perPage);
  const pageIds = pageRows.map((r) => r.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleSelectAll = () => {
    setSelectedIds(
      allOnPage ? selectedIds.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...selectedIds, ...pageIds]))
    );
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    setDocs((prev) => prev.filter((d) => !selectedIds.includes(d.id)));
    notify(`${selectedIds.length} document(s) deleted.`);
    setSelectedIds([]);
  };

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('All');
    setModuleFilter('All');
    setFileTypeFilter('All');
    setQuick('all');
    setPage(1);
  };

  const handleStatusChange = (id: string, status: DocStatus) => {
    setDocs((prev) => prev.map((d) => (d.id === id ? { ...d, status } : d)));
  };

  const openCreateModal = () => {
    setEditingDoc(null);
    setFormOpen(true);
  };

  const openEditModal = (doc: BusinessDoc) => {
    setEditingDoc(doc);
    setFormOpen(true);
  };

  const handleSaveDoc = (doc: BusinessDoc) => {
    if (editingDoc) {
      setDocs((prev) => prev.map((d) => (d.id === doc.id ? doc : d)));
      notify(`Document "${doc.name}" updated.`);
    } else {
      setDocs((prev) => [doc, ...prev]);
      notify(`Document "${doc.name}" uploaded.`);
    }
    setFormOpen(false);
    setEditingDoc(null);
  };

  const handleExportCsv = () => {
    const headers = [
      'Document Name',
      'Document Number',
      'Category',
      'File Type',
      'Related Module',
      'Related Record',
      'Uploaded By',
      'Upload Date',
      'File Size',
      'Status',
    ];
    const rows = filtered.map((d) => [
      d.name,
      d.docNumber,
      d.category,
      d.fileType,
      d.relatedModule,
      d.relatedRecord,
      d.uploadedBy,
      d.uploadDate,
      d.fileSize,
      d.status,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pixtron-business-documents.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const addCategory = () => {
    const name = newCatName.trim();
    if (!name) return;
    setCategories((prev) => [...prev, name]);
    setNewCatName('');
    notify('Category added.');
  };

  const formModal = formOpen && (
    <DocumentFormModal
      categories={categories}
      editing={editingDoc}
      onClose={() => {
        setFormOpen(false);
        setEditingDoc(null);
      }}
      onSubmit={handleSaveDoc}
    />
  );

  /* ------------------------------ Detail view ------------------------------ */
  if (detailDoc) {
    const currentDoc = docs.find((d) => d.id === detailDoc.id) ?? detailDoc;
    const cardCls = 'rounded-xl border border-[#DDDBDA] bg-white p-4 text-xs shadow-xs';
    const tint = fileTint(currentDoc.fileType);

    return (
      <div className="space-y-3">
        {toast && <Toast message={toast} />}

        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setDetailDoc(null)} className={headerBtn}>
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#003985]">{currentDoc.name}</h1>
              <p className="text-xs text-[#5C5C5C]">
                {currentDoc.docNumber} · {currentDoc.category} · {currentDoc.fileType} ({currentDoc.fileSize})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => openEditModal(currentDoc)} className={headerBtn}>
              <Pencil className="h-3.5 w-3.5" /> Edit
            </button>
            <button type="button" onClick={() => setLinkModalOpen(true)} className={headerBtn}>
              <Link2 className="h-3.5 w-3.5" /> Link Record
            </button>
            <button type="button" onClick={() => setVersionModalOpen(true)} className={headerBtn}>
              <Upload className="h-3.5 w-3.5" /> Upload New Version
            </button>
            <button type="button" onClick={() => notify(`Downloading ${currentDoc.name}...`)} className={primaryBtn}>
              <Download className="h-3.5 w-3.5" /> Download
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          {/* Preview */}
          <div
            style={{ background: tint.bg }}
            className="relative flex flex-col items-center justify-center overflow-hidden rounded-xl border border-[#DDDBDA] p-8 text-center lg:col-span-2"
          >
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-6 -right-4 opacity-10" style={{ color: tint.fg }}>
              <FileText className="h-40 w-40" />
            </span>
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-sm" style={{ color: tint.fg }}>
              <FileText className="h-8 w-8" />
            </div>
            <span className="mt-2 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold" style={{ color: tint.fg }}>
              {currentDoc.fileType}
            </span>
            <p className="mt-3 text-sm font-bold text-[#003985]">{currentDoc.name}</p>
            <p className="mt-1 text-xs text-[#5C5C5C]">
              {currentDoc.fileType} Document · {currentDoc.fileSize} · Uploaded by {currentDoc.uploadedBy} on {currentDoc.uploadDate}
            </p>
            {currentDoc.description && (
              <p className="mt-3 max-w-md text-xs text-slate-600">{currentDoc.description}</p>
            )}
          </div>

          <div className="space-y-3">
            <div className={cardCls}>
              <h3 className="mb-2 font-bold text-[#003985]">Document Details</h3>
              <div className="space-y-1.5 text-[#444444]">
                <p><span className="font-semibold text-black">Number: </span>{currentDoc.docNumber}</p>
                <p><span className="font-semibold text-black">Category: </span>{currentDoc.category}</p>
                <p><span className="font-semibold text-black">Primary Module: </span>{currentDoc.relatedModule}</p>
                <p><span className="font-semibold text-black">Primary Record: </span>{currentDoc.relatedRecord}</p>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-black">Status:</span>
                  <select
                    value={currentDoc.status}
                    onChange={(e) => handleStatusChange(currentDoc.id, e.target.value as DocStatus)}
                    className={statusCls(currentDoc.status)}
                  >
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div className={cardCls}>
              <h3 className="mb-2 flex items-center gap-1.5 font-bold text-[#003985]">
                <Shield className="h-3.5 w-3.5" /> Access Permissions (RBAC)
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {currentDoc.permissions.map((perm) => (
                  <span key={perm} className="rounded-full bg-[#E6F1FB] px-2.5 py-0.5 text-[10px] font-semibold text-[#003985]">
                    {perm}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Linked Records */}
        <div>
          <h3 className="mb-2 px-1 text-sm font-bold text-[#003985]">
            Linked CRM Records ({currentDoc.linkedRecords.length})
          </h3>
          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2.5">Module</th>
                  <th className={TH}>Record Name</th>
                  <th className={TH}>Reference</th>
                  <th className={TH}>Linked Date</th>
                  <th className={`${TH} w-12`} />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {currentDoc.linkedRecords.map((lr) => (
                  <tr key={lr.id} className="transition hover:bg-[#F4F6F9]/70">
                    <td className="px-3 py-2.5 font-semibold text-[#003985]">{lr.module}</td>
                    <td className="px-3 py-2.5 text-black">{lr.recordName}</td>
                    <td className="px-3 py-2.5 text-black">{lr.referenceNumber}</td>
                    <td className="px-3 py-2.5 text-black">{lr.linkedDate}</td>
                    <td className="px-3 py-2.5 text-center">
                      <button
                        type="button"
                        title="Unlink record"
                        aria-label={`Unlink ${lr.recordName}`}
                        onClick={() => {
                          setDocs((prev) =>
                            prev.map((d) =>
                              d.id === currentDoc.id
                                ? { ...d, linkedRecords: d.linkedRecords.filter((x) => x.id !== lr.id) }
                                : d
                            )
                          );
                          notify('Record unlinked.');
                        }}
                        className="rounded p-1 text-[#5C5C5C] hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {currentDoc.linkedRecords.length === 0 && (
              <div className="bg-[#F8FAFC] px-4 py-8 text-center text-xs text-slate-500">No linked records yet.</div>
            )}
          </div>
        </div>

        {/* Version History */}
        <div>
          <h3 className="mb-2 px-1 text-sm font-bold text-[#003985]">
            Version History ({currentDoc.versions.length})
          </h3>
          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2.5">Version</th>
                  <th className={TH}>File Name</th>
                  <th className={TH}>Uploaded By</th>
                  <th className={TH}>Upload Date</th>
                  <th className={TH}>Revision Notes</th>
                  <th className={TH}>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {currentDoc.versions.map((v) => (
                  <tr key={v.version} className="transition hover:bg-[#F4F6F9]/70">
                    <td className="px-3 py-2.5 font-semibold text-[#003985]">{v.version}</td>
                    <td className="px-3 py-2.5 text-black">{v.fileName}</td>
                    <td className="px-3 py-2.5 text-black">{v.uploadedBy}</td>
                    <td className="px-3 py-2.5 text-black">{v.uploadDate}</td>
                    <td className="px-3 py-2.5 text-black">{v.notes || '—'}</td>
                    <td className="px-3 py-2.5">
                      {v.isCurrent ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Current
                        </span>
                      ) : (
                        <span className="text-slate-400">Previous</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {formModal}

        {linkModalOpen && (
          <LinkRecordModal
            onClose={() => setLinkModalOpen(false)}
            onLink={(mod, rec) => {
              setDocs((prev) =>
                prev.map((d) =>
                  d.id === currentDoc.id
                    ? {
                      ...d,
                      linkedRecords: [
                        ...d.linkedRecords,
                        {
                          id: `lr-${Date.now()}`,
                          module: mod,
                          recordName: rec,
                          referenceNumber: rec,
                          linkedDate: new Date().toISOString().slice(0, 10),
                        },
                      ],
                    }
                    : d
                )
              );
              notify(`Linked to ${mod}: ${rec}`);
              setLinkModalOpen(false);
            }}
          />
        )}

        {versionModalOpen && (
          <NewVersionModal
            nextVersion={`v1.${currentDoc.versions.length}`}
            onClose={() => setVersionModalOpen(false)}
            onUpload={(fileName, notes) => {
              const ver = `v1.${currentDoc.versions.length}`;
              const today = new Date().toISOString().slice(0, 10);
              setDocs((prev) =>
                prev.map((d) =>
                  d.id === currentDoc.id
                    ? {
                      ...d,
                      uploadDate: today,
                      versions: [
                        ...d.versions.map((v) => ({ ...v, isCurrent: false })),
                        { version: ver, fileName, uploadedBy: 'Sujal Naik', uploadDate: today, notes, isCurrent: true },
                      ],
                    }
                    : d
                )
              );
              notify(`Uploaded ${ver}.`);
              setVersionModalOpen(false);
            }}
          />
        )}
      </div>
    );
  }

  /* ------------------------------- List view ------------------------------- */
  const infoDoc = infoDocId ? docs.find((d) => d.id === infoDocId) : undefined;

  return (
    <div className="space-y-3">
      {toast && <Toast message={toast} />}

      {/* Click-away layer for the ⋮ menu and filter popover */}
      {(showMoreMenu || showFilters || showCols) && (
        <div
          className="fixed inset-0 z-30"
          onClick={() => {
            setShowMoreMenu(false);
            setShowFilters(false);
            setShowCols(false);
          }}
        />
      )}

      {/* Header & Toolbar */}
      <div className="px-1">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
              <FolderOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#003985]">Business Documents</h1>
              <p className="text-xs text-[#5C5C5C]">
                Upload, categorize, preview, and link documents across CRM modules
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setCatModalOpen(true)} className={headerBtn}>
              Categories ({categories.length})
            </button>
            <button type="button" onClick={handleExportCsv} className={headerBtn}>
              <Download className="h-3.5 w-3.5" />
              Export
            </button>
            <button type="button" onClick={openCreateModal} className={primaryBtn}>
              <Plus className="h-3.5 w-3.5" />
              Upload Document
            </button>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Total Documents" value={kpi.total} bg="#E6F1FB" fg="#0C447C" Icon={FileText} onClick={resetFilters} />
          <KpiCard label="Total Categories" value={kpi.totalCats} bg="#EEF0FB" fg="#3730A3" Icon={FolderOpen} onClick={() => setCatModalOpen(true)} />
          <KpiCard
            label="Recently Uploaded"
            value={kpi.recent}
            bg="#E1F5EE"
            fg="#085041"
            Icon={Upload}
            active={quick === 'recent'}
            onClick={() => {
              setQuick(quick === 'recent' ? 'all' : 'recent');
              setPage(1);
            }}
          />
          <KpiCard
            label="Linked Documents"
            value={kpi.linked}
            bg="#FDEBDD"
            fg="#9A3F10"
            Icon={Link2}
            active={quick === 'linked'}
            onClick={() => {
              setQuick(quick === 'linked' ? 'all' : 'linked');
              setPage(1);
            }}
          />
        </div>

        {/* Sub-info */}
        <p className="mt-2 text-xs text-[#5C5C5C]">
          {filtered.length} items &bull; Sorted by {SORT_LABELS[sortBy]} &bull; Filtered by {filterLabel}
        </p>

        {/* Toolbar Row */}
        <div className="mt-3 flex flex-col gap-3 rounded-lg border border-[#D4D4D4] bg-white px-3 py-3 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4">
          <div className="relative w-full min-w-0 sm:min-w-[220px] sm:max-w-md sm:flex-1">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by document name, number or record..."
              className="w-full rounded-md border border-[#D4D4D4] bg-white py-2 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#003985] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode((prev) => (prev === 'list' ? 'grid' : 'list'))}
              title={viewMode === 'list' ? 'Switch to Grid View' : 'Switch to Table View'}
              className={toolbarBtn}
            >
              {viewMode === 'list' ? <LayoutGrid className="h-3.5 w-3.5" /> : <List className="h-3.5 w-3.5" />}
              <ChevronDown className="h-3 w-3" />
            </button>

            <button
              type="button"
              onClick={() => triggerRefresh(resetFilters)}
              title="Refresh"
              className={`group ${toolbarBtn}`}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180 ${isRefreshing ? 'animate-spin' : ''
                  }`}
              />
              Refresh
            </button>
            <div className="relative">
              <button
                type="button"
                title="Columns"
                aria-label="Columns"
                aria-expanded={showCols}
                onClick={() => {
                  setShowCols((v) => !v);
                  setShowMoreMenu(false);
                  setShowFilters(false);
                }}
                className={`inline-flex items-center justify-center rounded-md border border-[#D4D4D4] bg-white p-2 text-[#003985] hover:bg-[#F3F3F3]${MOTION}`}
              >
                <Columns3 size={14} />
              </button>
              {showCols && (
                <div className="absolute right-0 top-10 z-40 w-52 rounded-xl border border-[#DDDBDA] bg-white p-2 shadow-xl">
                  <p className="px-2 pb-1 text-[11px] font-semibold text-slate-500">Show columns</p>
                  {TOGGLE_COLS.map((c) => (
                    <label key={c} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs text-slate-700 hover:bg-[#E6F1FB]">
                      <input
                        type="checkbox"
                        className="accent-[#003985]"
                        checked={show(c)}
                        onChange={() => setHiddenCols((h) => (h.includes(c) ? h.filter((x) => x !== c) : [...h, c]))}
                      />
                      {c}
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Sort */}
            <div
              className="relative"
              onMouseEnter={() => {
                setShowSortMenu(true);
                setShowMoreMenu(false);
                setShowFilters(false);
              }}
              onMouseLeave={() => setShowSortMenu(false)}
            >
              <button type="button" onClick={() => setShowSortMenu(true)} title="Sort" className={toolbarBtn}>
                <ArrowUpDown className="h-3.5 w-3.5" />
                Sort
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {showSortMenu && (
                <div className="absolute right-0 top-full z-40 mt-1.5 w-56 rounded-lg border border-[#D4D4D4] bg-white py-1 shadow-lg before:absolute before:-top-2 before:left-0 before:h-2 before:w-full before:content-['']">
                  {(Object.keys(SORT_LABELS) as DocSort[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setSortBy(opt);
                        setShowSortMenu(false);
                      }}
                      className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs ${sortBy === opt
                        ? 'bg-[#003985]/10 font-semibold text-[#003985]'
                        : 'text-slate-700 hover:bg-[#F3F3F3]'
                        }`}
                    >
                      <span>{SORT_LABELS[opt]}</span>
                      {sortBy === opt && <Check className="h-3.5 w-3.5" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* More (Delete / Filter) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu((prev) => !prev);
                  setShowFilters(false);
                  setShowCols(false);
                }}
                title="More options"
                aria-label="More options"
                className={`inline-flex items-center justify-center rounded-md border px-2.5 py-2 text-xs font-medium ${activeFilters.length > 0 || selectedIds.length > 0
                  ? 'border-[#003985] bg-[#003985]/5 text-[#003985]'
                  : 'border-[#D4D4D4] bg-white text-slate-700 hover:bg-[#F3F3F3]'
                  }`}
              >
                <MoreVertical className="h-4 w-4" />
              </button>

              {showMoreMenu && (
                <div className="absolute right-0 top-10 z-40 w-48 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      handleBulkDelete();
                    }}
                    className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium ${selectedIds.length > 0 ? 'text-red-600 hover:bg-red-50' : 'text-slate-400 hover:bg-[#F4F6F9]'
                      }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setShowFilters(true);
                    }}
                    className="flex w-full items-center gap-2.5 border-t border-[#F1F1F1] px-3.5 py-2 text-left text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                  >
                    <Filter className="h-3.5 w-3.5" />
                    <span>Filter</span>
                  </button>
                </div>
              )}

              <div
                className={`absolute right-0 top-10 z-40 w-64 origin-top-right rounded-xl border border-[#DDDBDA] bg-white p-3 shadow-xl transition-all duration-200 ease-out ${showFilters
                  ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
                  : 'pointer-events-none -translate-y-2 scale-95 opacity-0'
                  }`}
              >
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#003985]/70">
                  Filter Documents
                </p>
                <div className="space-y-2.5">
                  <Field label="Category">
                    <select
                      value={categoryFilter}
                      onChange={(e) => {
                        setCategoryFilter(e.target.value);
                        setPage(1);
                      }}
                      className={inputCls}
                    >
                      <option value="All">All Categories</option>
                      {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </Field>
                  <Field label="Related Module">
                    <select
                      value={moduleFilter}
                      onChange={(e) => {
                        setModuleFilter(e.target.value);
                        setPage(1);
                      }}
                      className={inputCls}
                    >
                      <option value="All">All Modules</option>
                      {RELATED_MODULES.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </Field>
                  <Field label="File Type">
                    <select
                      value={fileTypeFilter}
                      onChange={(e) => {
                        setFileTypeFilter(e.target.value);
                        setPage(1);
                      }}
                      className={inputCls}
                    >
                      <option value="All">All File Types</option>
                      {FILE_TYPES.map((ft) => <option key={ft} value={ft}>{ft}</option>)}
                    </select>
                  </Field>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="w-full rounded-lg bg-[#ED691D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#d85b14]"
                  >
                    Clear Filters
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Table View / Grid View */}
      {viewMode === 'list' ? (
        <div className="overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="w-20 px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={allOnPage}
                      onChange={toggleSelectAll}
                      aria-label="Select all documents"
                      className="rounded border-[#D4D4D4]"
                    />
                  </th>
                  <th className={TH}>Document Name</th>
                  {show('Document Number') && <th className={TH}>Document Number</th>}
                  {show('Category') && <th className={TH}>Category</th>}
                  {show('File Type') && <th className={TH}>File Type</th>}
                  {show('Related To') && <th className={TH}>Related To</th>}
                  {show('Uploaded By') && <th className={TH}>Uploaded By</th>}
                  {show('Upload Date') && <th className={TH}>Upload Date</th>}
                  {show('Status') && <th className={TH}>Status</th>}
                  <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" aria-label="Additional Details" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {pageRows.map((d) => (
                  <tr
                    key={d.id}
                    className={`transition ${selectedIds.includes(d.id) ? 'bg-[#003985]/5' : 'hover:bg-[#E6F1FB]/50'}`}
                  >
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(d.id)}
                          onChange={() => toggleSelectOne(d.id)}
                          aria-label={`Select ${d.name}`}
                          className="rounded border-[#D4D4D4]"
                        />
                        <button
                          type="button"
                          onClick={() => openEditModal(d)}
                          title="Edit Document"
                          aria-label={`Edit ${d.name}`}
                          className="rounded p-1 text-[#5C5C5C] hover:bg-[#E6F1FB] hover:text-[#003985]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                          style={{ background: fileTint(d.fileType).bg, color: fileTint(d.fileType).fg }}
                        >
                          <FileText className="h-4 w-4" />
                        </span>
                        <button
                          type="button"
                          onClick={() => setDetailDoc(d)}
                          title="Open document"
                          className="text-left font-semibold text-[#003985] hover:underline"
                        >
                          {d.name}
                        </button>
                      </div>
                    </td>
                    {show('Document Number') && <td className="px-3 py-2.5 font-medium text-[#003985]">{d.docNumber}</td>}
                    {show('Category') && <td className="px-3 py-2.5 text-black">{d.category}</td>}
                    {show('File Type') && (
                      <td className="px-3 py-2.5">
                        <span
                          className="inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                          style={{ background: fileTint(d.fileType).bg, color: fileTint(d.fileType).fg }}
                        >
                          {d.fileType}
                        </span>
                      </td>
                    )}
                    {show('Related To') && (
                      <td className="px-3 py-2.5 text-black">
                        <span className="font-medium">{d.relatedModule}</span>
                        <span className="text-[#5C5C5C]"> · {d.relatedRecord}</span>
                      </td>
                    )}
                    {show('Uploaded By') && <td className="px-3 py-2.5 text-black">{d.uploadedBy}</td>}
                    {show('Upload Date') && <td className="whitespace-nowrap px-3 py-2.5 text-black">{d.uploadDate}</td>}
                    {show('Status') && (
                      <td className="px-3 py-2.5">
                        <select
                          aria-label={`Status of ${d.name}`}
                          value={d.status}
                          onChange={(e) => handleStatusChange(d.id, e.target.value as DocStatus)}
                          className={statusCls(d.status)}
                        >
                          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                    )}
                    <td className="px-2 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setInfoPos(calcPopoverPos(rect));
                          setInfoDocId((prev) => (prev === d.id ? null : d.id));
                        }}
                        title="Additional Details"
                        aria-label={`Additional details for ${d.name}`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-black hover:bg-[#E6F1FB]"
                      >
                        <Info className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {filtered.length === 0 && <EmptyState hasDocs={docs.length > 0} onClear={resetFilters} onCreate={openCreateModal} />}
          </div>

          {/* Pagination */}
          <Pagination
            total={filtered.length}
            page={safePage}
            perPage={perPage}
            totalPages={totalPages}
            onPerPage={(n) => {
              setPerPage(n);
              setPage(1);
            }}
            onPage={setPage}
          />
        </div>
      ) : (
        <div>
          {filtered.length === 0 ? (
            <div className="overflow-hidden rounded-[8px] border border-[#D4D4D4] shadow-xs">
              <EmptyState hasDocs={docs.length > 0} onClear={resetFilters} onCreate={openCreateModal} />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {pageRows.map((d) => (
                <div
                  key={d.id}
                  className="rounded-xl border border-[#DDDBDA] bg-white p-4 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#005e85]/40 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                        style={{ background: fileTint(d.fileType).bg, color: fileTint(d.fileType).fg }}
                      >
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setDetailDoc(d)}
                          className="block max-w-full truncate text-left text-sm font-semibold text-[#003985] hover:underline"
                        >
                          {d.name}
                        </button>
                        <p className="mt-0.5 text-[11px] text-[#5C5C5C]">{d.docNumber} · {d.category}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditModal(d)}
                      title="Edit Document"
                      aria-label={`Edit ${d.name}`}
                      className="rounded p-1 text-[#5C5C5C] hover:bg-[#E6F1FB] hover:text-[#003985]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="mt-2 text-[11px] text-[#444444]">
                    <span className="font-semibold text-black">{d.relatedModule}:</span> {d.relatedRecord}
                  </p>
                  <p
                    className="mt-1.5 inline-block rounded-md px-2 py-0.5 text-xs font-semibold"
                    style={{ background: fileTint(d.fileType).bg, color: fileTint(d.fileType).fg }}
                  >
                    {d.fileType} · {d.fileSize}
                  </p>
                  <p className="mt-1.5 text-[11px] text-[#5C5C5C]">
                    {d.uploadedBy} · {d.uploadDate}
                  </p>
                  <select
                    value={d.status}
                    onChange={(e) => handleStatusChange(d.id, e.target.value as DocStatus)}
                    className={`mt-2.5 w-full ${statusCls(d.status)}`}
                  >
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              ))}
            </div>
          )}

          {filtered.length > 0 && (
            <div className="mt-3 overflow-hidden rounded-[8px] border border-[#D4D4D4]">
              <Pagination
                total={filtered.length}
                page={safePage}
                perPage={perPage}
                totalPages={totalPages}
                onPerPage={(n) => {
                  setPerPage(n);
                  setPage(1);
                }}
                onPage={setPage}
              />
            </div>
          )}
        </div>
      )}

      {/* Info popover */}
      {infoDoc && (
        <div
          style={infoPos ? { top: infoPos.top, left: infoPos.left } : undefined}
          className="fixed z-50 w-64 rounded-xl border border-[#DDDBDA] bg-white p-3.5 text-left text-xs shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between border-b border-[#ECEBEA] pb-1.5">
            <span className="font-bold text-black">Additional Details</span>
            <button
              type="button"
              onClick={() => {
                setInfoDocId(null);
                setInfoPos(null);
              }}
              aria-label="Close additional details"
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-1.5 text-[11px] leading-relaxed text-[#444444]">
            <p><span className="font-semibold text-black">File Size: </span>{infoDoc.fileSize}</p>
            <p>
              <span className="font-semibold text-black">Current Version: </span>
              {infoDoc.versions.find((v) => v.isCurrent)?.version ?? '—'}
            </p>
            <p><span className="font-semibold text-black">Linked Records: </span>{infoDoc.linkedRecords.length}</p>
            <p><span className="font-semibold text-black">Permissions: </span>{infoDoc.permissions.join(', ') || '—'}</p>
            <p><span className="font-semibold text-black">Description: </span>{infoDoc.description || '—'}</p>
          </div>
        </div>
      )}

      {/* Upload / Edit Document Modal */}
      {formModal}

      {/* Categories Modal */}
      {catModalOpen && (
        <ModalShell
          title="Manage Document Categories"
          onClose={() => setCatModalOpen(false)}
          onSubmit={addCategory}
          cancelLabel="Close"
        >
          <SectionBar>Categories</SectionBar>
          <div className="space-y-3 px-6 py-5">
            <div className="flex gap-2">
              <input
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="New category name..."
                className={inputCls}
              />
              <button
                type="button"
                onClick={addCategory}
                className="shrink-0 rounded-lg bg-[#ED691D] px-4 text-xs font-semibold text-white hover:bg-[#d85b14]"
              >
                Add
              </button>
            </div>
            <div className="max-h-64 space-y-1.5 overflow-y-auto text-xs">
              {categories.map((c) => {
                const count = docs.filter((d) => d.category === c).length;
                const inUse = count > 0;
                return (
                  <div
                    key={c}
                    className="flex items-center justify-between rounded-lg border border-[#DDDBDA] px-3 py-2"
                  >
                    <span className="font-medium text-black">
                      {c}
                      {inUse && <span className="ml-2 text-[11px] font-normal text-[#5C5C5C]">({count})</span>}
                    </span>
                    <button
                      type="button"
                      disabled={inUse}
                      onClick={() => setCategories((prev) => prev.filter((x) => x !== c))}
                      title={inUse ? 'Category in use' : 'Delete category'}
                      className="rounded p-1 text-[#5C5C5C] hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </ModalShell>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* List helpers                                                        */
/* ------------------------------------------------------------------ */

function EmptyState({
  hasDocs,
  onClear,
  onCreate,
}: {
  hasDocs: boolean;
  onClear: () => void;
  onCreate: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center bg-[#F8FAFC] px-4 py-14 text-center">
      <div className="mb-3">
        <EmptyBoxIllustration size={88} />
      </div>
      {hasDocs ? (
        <>
          <h2 className="text-base font-bold text-[#003985]">No documents found</h2>
          <p className="mt-1 text-xs text-slate-500">Try changing your search or filter criteria.</p>
          <button
            type="button"
            onClick={onClear}
            className="mt-4 rounded-md border border-[#003985] bg-white px-4 py-2 text-xs font-semibold text-[#003985] hover:bg-[#003985]/5"
          >
            Clear Filters
          </button>
        </>
      ) : (
        <>
          <h2 className="text-base font-bold text-[#003985]">No documents yet</h2>
          <p className="mt-1 text-xs text-slate-500">
            Upload contracts, quotations and specs and link them to your CRM records.
          </p>
          <button type="button" onClick={onCreate} className={`mt-4 ${primaryBtn}`}>
            <Plus className="h-3.5 w-3.5" />
            Upload a Document
          </button>
        </>
      )}
    </div>
  );
}

function Pagination({
  total,
  page,
  perPage,
  totalPages,
  onPerPage,
  onPage,
}: {
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
  onPerPage: (n: number) => void;
  onPage: (updater: (p: number) => number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D4D4D4] bg-[#F8FAFC] px-4 py-2.5 text-xs text-[#444444]">
      <span>
        Showing {total === 0 ? 0 : (page - 1) * perPage + 1}–{Math.min(page * perPage, total)} of {total} documents
      </span>
      <div className="flex items-center gap-2">
        <select
          value={perPage}
          onChange={(e) => onPerPage(Number(e.target.value))}
          className="rounded-md border border-[#D4D4D4] bg-white px-2 py-1 text-xs outline-none focus:border-[#003985]"
        >
          {[5, 10, 25, 50].map((n) => <option key={n} value={n}>{n} / page</option>)}
        </select>
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage((p) => Math.max(1, p - 1))}
          aria-label="Previous page"
          className="rounded-md border border-[#D4D4D4] bg-white p-1 hover:bg-[#F3F3F3] disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <span>Page {page} of {totalPages}</span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPage((p) => Math.min(totalPages, p + 1))}
          aria-label="Next page"
          className="rounded-md border border-[#D4D4D4] bg-white p-1 hover:bg-[#F3F3F3] disabled:opacity-40"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modals                                                              */
/* ------------------------------------------------------------------ */

function DocumentFormModal({
  categories,
  editing,
  onClose,
  onSubmit,
}: {
  categories: string[];
  editing: BusinessDoc | null;
  onClose: () => void;
  onSubmit: (doc: BusinessDoc) => void;
}) {
  const [name, setName] = useState(editing?.name ?? '');
  const [docNumber, setDocNumber] = useState(
    () => editing?.docNumber ?? `DOC-2026-${String(Math.floor(Math.random() * 900) + 100)}`
  );
  const [category, setCategory] = useState(editing?.category ?? categories[0] ?? 'Customer Documents');
  const [relatedModule, setRelatedModule] = useState<RelatedModule>(editing?.relatedModule ?? 'Customers');
  const [relatedRecord, setRelatedRecord] = useState(editing?.relatedRecord ?? RECORDS_BY_MODULE.Customers[0]);
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState(editing?.fileType ?? 'PDF');
  const [description, setDescription] = useState(editing?.description ?? '');

  const handleModuleChange = (mod: RelatedModule) => {
    setRelatedModule(mod);
    setRelatedRecord(RECORDS_BY_MODULE[mod][0] ?? '');
  };

  const baseRecords = RECORDS_BY_MODULE[relatedModule] ?? [];
  const recordOptions = baseRecords.includes(relatedRecord) || !relatedRecord ? baseRecords : [relatedRecord, ...baseRecords];

  const handleSubmit = () => {
    if (!name.trim()) return;

    if (editing) {
      onSubmit({
        ...editing,
        name: name.trim(),
        docNumber: docNumber.trim(),
        category,
        relatedModule,
        relatedRecord,
        description: description.trim(),
      });
      return;
    }

    if (!fileName.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    onSubmit({
      id: `doc-${Date.now()}`,
      name: name.trim(),
      docNumber: docNumber.trim(),
      category,
      fileType,
      relatedModule,
      relatedRecord,
      uploadedBy: 'Sujal Naik',
      uploadDate: today,
      fileSize: '1.2 MB',
      status: 'Active',
      description: description.trim(),
      permissions: ['View', 'Download', 'Edit Metadata'],
      linkedRecords: [
        { id: `lr-${Date.now()}`, module: relatedModule, recordName: relatedRecord, referenceNumber: relatedRecord, linkedDate: today },
      ],
      versions: [
        { version: 'v1.0', fileName, uploadedBy: 'Sujal Naik', uploadDate: today, notes: 'Initial upload', isCurrent: true },
      ],
    });
  };

  return (
    <ModalShell
      title={editing ? 'Edit Document' : 'Upload Document'}
      maxW="max-w-3xl"
      onClose={onClose}
      onSubmit={handleSubmit}
      submitLabel={editing ? 'Save' : 'Upload'}
    >
      <SectionBar>Document Information</SectionBar>
      <div className="grid grid-cols-1 gap-4 px-6 py-5 sm:grid-cols-2">
        <Field label="Document Name *">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Signed Quotation — Vanguard Pharma"
            className={inputCls}
          />
        </Field>
        <Field label="Document Number">
          <input value={docNumber} onChange={(e) => setDocNumber(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Document Category *">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="File Type">
          <input disabled value={fileType} className={inputCls} />
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Document description..."
            className={textareaCls}
          />
        </Field>
      </div>

      <SectionBar>Related To</SectionBar>
      <div className="grid grid-cols-1 gap-4 px-6 py-5 sm:grid-cols-2">
        <Field label="Related Module">
          <select
            value={relatedModule}
            onChange={(e) => handleModuleChange(e.target.value as RelatedModule)}
            className={inputCls}
          >
            {RELATED_MODULES.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Related Record">
          <select value={relatedRecord} onChange={(e) => setRelatedRecord(e.target.value)} className={inputCls}>
            {recordOptions.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </Field>
      </div>

      {!editing && (
        <>
          <SectionBar>File</SectionBar>
          <div className="px-6 py-5">
            <Field label="Upload File *">
              <input
                type="file"
                required
                accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png"
                className={fileInputCls}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setFileName(f.name);
                    setFileType(f.name.split('.').pop()?.toUpperCase() || 'PDF');
                  }
                }}
              />
            </Field>
            <p className="mt-1.5 text-[11px] text-[#5C5C5C]">Allowed: PDF, DOCX, XLSX, JPG, PNG</p>
          </div>
        </>
      )}
    </ModalShell>
  );
}

function LinkRecordModal({
  onClose,
  onLink,
}: {
  onClose: () => void;
  onLink: (mod: RelatedModule, rec: string) => void;
}) {
  const [mod, setMod] = useState<RelatedModule>('Customers');
  const [rec, setRec] = useState(RECORDS_BY_MODULE.Customers[0]);

  return (
    <ModalShell title="Link CRM Record" onClose={onClose} onSubmit={() => onLink(mod, rec)} submitLabel="Link Document">
      <SectionBar>Record Information</SectionBar>
      <div className="space-y-4 px-6 py-5">
        <Field label="Select Module">
          <select
            value={mod}
            onChange={(e) => {
              const m = e.target.value as RelatedModule;
              setMod(m);
              setRec(RECORDS_BY_MODULE[m][0] ?? '');
            }}
            className={inputCls}
          >
            {RELATED_MODULES.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Select Record">
          <select value={rec} onChange={(e) => setRec(e.target.value)} className={inputCls}>
            {(RECORDS_BY_MODULE[mod] ?? []).map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </Field>
      </div>
    </ModalShell>
  );
}

function NewVersionModal({
  nextVersion,
  onClose,
  onUpload,
}: {
  nextVersion: string;
  onClose: () => void;
  onUpload: (fileName: string, notes: string) => void;
}) {
  const [fileName, setFileName] = useState('');
  const [notes, setNotes] = useState('');

  return (
    <ModalShell
      title={`Upload New Version (${nextVersion})`}
      onClose={onClose}
      onSubmit={() => {
        if (!fileName.trim()) return;
        onUpload(fileName, notes);
      }}
      submitLabel="Upload Version"
    >
      <SectionBar>Version Details</SectionBar>
      <div className="space-y-4 px-6 py-5">
        <Field label="Select File *">
          <input
            type="file"
            required
            className={fileInputCls}
            onChange={(e) => setFileName(e.target.files?.[0]?.name ?? '')}
          />
        </Field>
        <Field label="Revision Notes">
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="What changed in this version?"
            className={textareaCls}
          />
        </Field>
      </div>
    </ModalShell>
  );
}