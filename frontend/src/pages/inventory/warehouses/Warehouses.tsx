import { useMemo, useState, type FormEvent, useEffect, useRef, type ElementType, type ReactNode, useCallback } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  ChevronDown,
  Columns3,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  LayoutGrid,
  List,
  MoreVertical,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  Warehouse as WarehouseIcon,
  X,
  Check,
} from 'lucide-react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import { getAvailableStock, useProductsStore } from '../products/productsStore';
import { api, apiAll, patch, post, type Envelope, requestKey } from '../api';

type WarehouseType = 'Main Warehouse' | 'Branch Warehouse' | 'Service Storage' | 'Spare Parts Warehouse' | 'Other';
type WarehouseStatus = 'Active' | 'Inactive';
const INDIA_STATES_AND_UTS = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
  'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh',
  'Lakshadweep', 'Puducherry',
];
type TransferStatus = 'Draft' | 'Pending' | 'In Transit' | 'Partially Received' | 'Completed' | 'Cancelled';
type DetailTab = 'Overview' | 'Products & Stock' | 'Stock Movements' | 'Transfers' | 'Activity History';
type SortField = 'name' | 'date';
type SortDir = 'asc' | 'desc';

interface WarehouseRecord {
  id: string;
  name: string;
  code: string;
  type: WarehouseType;
  address: string;
  country: string;
  state: string;
  city: string;
  pinCode: string;
  contactPerson: string;
  contactNumber: string;
  email: string;
  description: string;
  status: WarehouseStatus;
  dateCreated: string;
}

interface TransferLine {
  productId: string;
  quantity: number;
  receivedQty: number;
}

interface TransferRecord {
  id: string;
  transferNumber: string;
  sourceWarehouse: string;
  destinationWarehouse: string;
  transferDate: string;
  status: TransferStatus;
  notes: string;
  lines: TransferLine[];
}

interface WarehouseMovement {
  id: string;
  date: string;
  type:
  | 'Goods Received'
  | 'Warehouse Transfer In'
  | 'Warehouse Transfer Out'
  | 'Project Issue'
  | 'Sales Dispatch'
  | 'Customer Return'
  | 'Stock Adjustment';
  warehouse: string;
  productName: string;
  reference: string;
  quantity: number;
  previousStock: number;
  updatedStock: number;
  relatedModule: string;
  createdBy: string;
}

interface WarehouseActivity {
  id: string;
  warehouse: string;
  action: string;
  date: string;
  by: string;
}

const WAREHOUSE_TYPES: WarehouseType[] = [
  'Main Warehouse',
  'Branch Warehouse',
  'Service Storage',
  'Spare Parts Warehouse',
  'Other',
];





const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#003985] focus:ring-2 focus:ring-[#003985]/15';
const labelCls = 'mb-1 block text-[11px] font-semibold text-[#003985]';

/* ---------- List controls: kanban toggle, actions menu, cards ---------- */

/**
 * ListToolbar — the toolbar from the Contacts page, extracted so every list page
 * (Products, Stock Levels, Stock Movements, Warehouses, ...) gets the exact same
 * design and behaviour:
 *
 *   info line · search · List/Kanban slider · Refresh · Columns · Sort (hover) · ⋮ (Delete / Filter)
 */

type ViewMode = 'list' | 'kanban';

interface SortOption {
  id: string;
  label: string;
}

interface FilterField {
  key: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

/** Builds select options with an "All ..." entry on top. */
const withAll = (allLabel: string, values: readonly string[]) => [
  { value: 'All', label: allLabel },
  ...values.map((v) => ({ value: v, label: v })),
];

/* ───────────────────────── shared bits (copied from Contacts) ───────────────────────── */

type Opt = { id: string; label: string };

const ANIM =
  'transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100';

/** Closes a dropdown on outside click / Escape. Attach the returned ref to the wrapper element. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) closeRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return ref;
}

/** Dropdown panel for the column picker: search box + checkbox list + footer. */
function CheckPanel({
  open,
  label,
  options,
  selected,
  onToggle,
  footer,
  pos,
}: {
  open: boolean;
  label: string;
  options: Opt[];
  selected: string[];
  onToggle: (id: string) => void;
  footer?: ReactNode;
  pos: string;
}) {
  const [q, setQ] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) searchRef.current?.focus();
    else setQ('');
  }, [open]);
  const shown = options.filter((o) =>
    o.label.toLowerCase().includes(q.trim().toLowerCase()),
  );

  return (
    <div
      aria-hidden={!open}
      className={`absolute ${pos} z-40 w-64 rounded-xl border border-[#DDDBDA] bg-white shadow-xl transition-all duration-200 ease-out motion-reduce:transition-none ${open ? 'visible translate-y-0 scale-100 opacity-100' : 'invisible -translate-y-1 scale-95 opacity-0'
        }`}
    >
      <div className="relative border-b border-[#ECEBEA] px-3 py-2.5">
        <Search className="pointer-events-none absolute left-5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          ref={searchRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={label}
          aria-label={`Search ${label}`}
          className="h-7 w-full bg-transparent pl-6 text-sm text-[#003985] outline-none placeholder:text-slate-400"
        />
      </div>

      <div
        role="listbox"
        aria-multiselectable="true"
        className="max-h-72 space-y-0.5 overflow-y-auto p-1.5 [scrollbar-width:thin]"
      >
        {shown.length === 0 && (
          <p className="px-3 py-4 text-center text-xs text-slate-400">
            No matches found
          </p>
        )}
        {shown.map((o) => {
          const on = selected.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              role="option"
              aria-selected={on}
              onClick={() => onToggle(o.id)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 hover:bg-[#E6F1FB] hover:text-[#0176D3] ${on ? 'font-semibold text-[#003985]' : 'text-slate-700'
                }`}
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors duration-150 ${on
                  ? 'border-[#0176D3] bg-[#0176D3] text-white'
                  : 'border-[#C9C9C9] bg-white'
                  }`}
              >
                {on && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <span className="truncate">{o.label}</span>
            </button>
          );
        })}
      </div>

      {footer && (
        <div className="flex items-center justify-between border-t border-[#ECEBEA] px-3 py-2 text-xs">
          {footer}
        </div>
      )}
    </div>
  );
}

const COL_BASE =
  'inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium';
const COL_IDLE = 'border-[#D4D4D4] bg-white text-slate-700 hover:bg-[#F3F3F3]';

/** Columns button + animated, searchable checkbox dropdown. */
function ColumnsMenu({
  columns,
  visible,
  onToggle,
}: {
  columns: readonly string[];
  visible: string[];
  onToggle: (label: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const hidden = visible.length < columns.length;
  const options: Opt[] = columns.map((c) => ({ id: c, label: c }));
  const toggle = (id: string) => {
    if (visible.includes(id) && visible.length === 1) return; // keep at least one column
    onToggle(id);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        title="Columns"
        aria-label="Columns"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`${COL_BASE} ${ANIM} ${open || hidden
          ? 'border-[#003985] bg-[#E6F1FB] text-[#003985]'
          : COL_IDLE
          }`}
      >
        <Columns3 className="h-3.5 w-3.5" />
        Columns
      </button>
      <CheckPanel
        open={open}
        label="Columns"
        options={options}
        selected={visible}
        onToggle={toggle}
        pos="right-0 top-full mt-1.5 origin-top-right"
        footer={
          <>
            <span className="text-slate-500">
              {visible.length} of {columns.length} shown
            </span>
            {hidden && (
              <button
                type="button"
                onClick={() =>
                  columns.filter((c) => !visible.includes(c)).forEach(onToggle)
                }
                className="font-semibold text-[#0176D3] hover:underline"
              >
                Show all
              </button>
            )}
          </>
        }
      />
    </div>
  );
}

/**
 * Column visibility state. Same rules as Contacts: at least one column stays visible
 * and the original column order is preserved when a column is shown again.
 */
function useListColumns(all: readonly string[]) {
  const [visible, setVisible] = useState<string[]>([...all]);
  const toggle = useCallback(
    (label: string) =>
      setVisible((prev) => {
        if (prev.includes(label))
          return prev.length > 1 ? prev.filter((c) => c !== label) : prev;
        return all.filter((c) => c === label || prev.includes(c));
      }),
    [all],
  );
  return { visible, toggle };
}

/** Fade used by Contacts when switching between List and Kanban. */
function ViewFade({
  viewKey,
  children,
}: {
  viewKey: string;
  children: ReactNode;
}) {
  return (
    <div
      key={viewKey}
      style={{ animation: 'viewFade 320ms cubic-bezier(0.4, 0, 0.2, 1)' }}
    >
      <style>{`
        @keyframes viewFade { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @media (prefers-reduced-motion: reduce) { [style*="viewFade"] { animation: none !important; } }
      `}</style>
      {children}
    </div>
  );
}

/* ───────────────────────── the toolbar ───────────────────────── */

interface ListToolbarProps {
  /** Search box */
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;

  /** List / Kanban slider */
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;

  /** Called ~700 ms after Refresh is clicked (reset filters, toast, ...). */
  onRefresh: () => void;

  /** Columns picker */
  columns: readonly string[];
  visibleColumns: string[];
  onToggleColumn: (label: string) => void;

  /** Sort dropdown (single-select, opens on hover) */
  sortOptions: SortOption[];
  sortValue: string;
  onSortChange: (id: string) => void;

  /** ⋮ menu → Filter panel */
  filterTitle: string;
  filterFields: FilterField[];
  onClearFilters: () => void;

  /** ⋮ menu → Delete */
  selectedCount: number;
  onDelete: () => void;
  onNotify: (message: string) => void;

  /** Info line: "N items • Sorted by X • Filtered by Y • Updated …" */
  itemCount: number;
  entityPlural: string; // e.g. "products"
  entitySingular: string; // e.g. "product"
}

function ListToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search this list...',
  viewMode,
  onViewModeChange,
  onRefresh,
  columns,
  visibleColumns,
  onToggleColumn,
  sortOptions,
  sortValue,
  onSortChange,
  filterTitle,
  filterFields,
  onClearFilters,
  selectedCount,
  onDelete,
  onNotify,
  itemCount,
  entityPlural,
  entitySingular,
}: ListToolbarProps) {
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState(
    'Updated a few seconds ago',
  );
  const [draft, setDraft] = useState<Record<string, string>>({});

  const sortRef = useDismiss(showSortMenu, () => setShowSortMenu(false));
  const moreRef = useDismiss(showMoreMenu || showFilterPanel, () => {
    setShowMoreMenu(false);
    setShowFilterPanel(false);
  });

  const activeFilterValues = filterFields
    .filter((f) => f.value !== 'All')
    .map((f) => f.value);
  const hasActiveFilters =
    searchValue.trim() !== '' || activeFilterValues.length > 0;
  const sortLabel =
    sortOptions.find((o) => o.id === sortValue)?.label ?? sortOptions[0]?.label;

  const triggerRefresh = () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setTimeout(() => {
      onRefresh();
      setLastUpdatedLabel('Updated just now');
      setIsRefreshing(false);
    }, 700);
  };

  const openFilterPanel = () => {
    setDraft(Object.fromEntries(filterFields.map((f) => [f.key, f.value])));
    setShowMoreMenu(false);
    setShowFilterPanel(true);
  };

  return (
    <div>
      {/* Info line */}
      <p className="mt-1 text-xs text-[#5C5C5C]">
        {itemCount} items &bull; Sorted by {sortLabel} &bull; Filtered by{' '}
        {activeFilterValues.length > 0
          ? activeFilterValues.join(', ')
          : `All ${entityPlural}`}{' '}
        &bull; {lastUpdatedLabel}
      </p>

      {/* Toolbar */}
      <div className="mt-3 flex flex-col gap-3 rounded-lg border border-[#D4D4D4] bg-white px-3 py-3 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4">
        <div className="relative w-full min-w-0 sm:min-w-[220px] sm:flex-1 sm:max-w-md">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full rounded-md border border-[#D4D4D4] bg-white py-2 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#003985] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* List / Kanban slider */}
          <div className="relative inline-flex rounded-md border border-[#D4D4D4] bg-white p-0.5">
            <span
              aria-hidden="true"
              className={`absolute left-0.5 top-0.5 h-[calc(100%-4px)] w-[calc(50%-2px)] rounded-[4px] bg-[#003985] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${viewMode === 'kanban' ? 'translate-x-full' : 'translate-x-0'}`}
            />
            <button
              type="button"
              onClick={() => onViewModeChange('list')}
              title="List View"
              aria-pressed={viewMode === 'list'}
              className={`relative z-10 inline-flex w-[88px] items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors duration-300 ${viewMode === 'list' ? 'text-white' : 'text-[#003985] hover:text-[#005e85]'}`}
            >
              <List size={14} />
              List
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('kanban')}
              title="Kanban View"
              aria-pressed={viewMode === 'kanban'}
              className={`relative z-10 inline-flex w-[88px] items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors duration-300 ${viewMode === 'kanban' ? 'text-white' : 'text-[#003985] hover:text-[#005e85]'}`}
            >
              <LayoutGrid size={14} />
              Kanban
            </button>
          </div>

          {/* Refresh */}
          <button
            type="button"
            onClick={triggerRefresh}
            title="Refresh"
            className={`group inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F3F3F3] ${ANIM}`}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>

          {/* Columns */}
          <ColumnsMenu
            columns={columns}
            visible={visibleColumns}
            onToggle={onToggleColumn}
          />

          {/* Sort */}
          <div
            ref={sortRef}
            className="relative"
            onMouseEnter={() => {
              setShowSortMenu(true);
              setShowMoreMenu(false);
              setShowFilterPanel(false);
            }}
            onMouseLeave={() => setShowSortMenu(false)}
          >
            <button
              type="button"
              onClick={() => setShowSortMenu(true)}
              title="Sort"
              aria-haspopup="menu"
              aria-expanded={showSortMenu}
              className={`inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F3F3F3] ${ANIM}`}
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              Sort
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            {showSortMenu && (
              <div className="absolute right-0 top-9 z-40 w-48 rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] py-1 shadow-xl before:absolute before:-top-2 before:left-0 before:h-2 before:w-full before:content-['']">
                {sortOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onSortChange(opt.id);
                      setShowSortMenu(false);
                    }}
                    className={`block w-full px-3 py-1.5 text-left text-xs ${sortValue === opt.id
                      ? 'bg-[#ED691D] font-semibold text-white'
                      : 'text-[#003985] hover:bg-[#F4F6F9]'
                      }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Three-dots menu (Delete, Filter) */}
          <div ref={moreRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setShowMoreMenu((prev) => !prev);
                setShowSortMenu(false);
                setShowFilterPanel(false);
              }}
              title="More options"
              aria-label="More options"
              aria-haspopup="menu"
              aria-expanded={showMoreMenu}
              className={`inline-flex items-center justify-center rounded-md border px-2.5 py-2 text-xs font-medium ${ANIM} ${hasActiveFilters || selectedCount > 0
                ? 'border-[#003985] bg-[#003985]/5 text-[#003985]'
                : 'border-[#D4D4D4] bg-white text-slate-700 hover:bg-[#F3F3F3]'
                }`}
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {showMoreMenu && (
              <div className="absolute right-0 top-10 z-40 w-48 overflow-hidden rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] py-1 shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    if (selectedCount === 0) {
                      onNotify(`Select at least one ${entitySingular} to delete.`);
                      return;
                    }
                    onDelete();
                  }}
                  className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium ${selectedCount > 0
                    ? 'text-red-600 hover:bg-red-50'
                    : 'text-slate-400 hover:bg-[#F4F6F9]'
                    }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete{selectedCount > 0 ? ` (${selectedCount})` : ''}</span>
                </button>
                <button
                  type="button"
                  onClick={openFilterPanel}
                  className="flex w-full items-center gap-2.5 border-t border-[#F1F1F1] px-3.5 py-2 text-left text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                >
                  <Filter className="h-3.5 w-3.5" />
                  <span>Filter</span>
                </button>
              </div>
            )}

            {showFilterPanel && (
              <div className="absolute right-0 top-10 z-40 w-72 rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-4 shadow-xl">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-bold text-[#003985]">{filterTitle}</p>
                  <button
                    type="button"
                    onClick={() => setShowFilterPanel(false)}
                    aria-label="Close filters"
                    className="text-slate-400 hover:text-[#003985]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="space-y-2.5 text-xs">
                  {filterFields.map((f) => (
                    <select
                      key={f.key}
                      value={draft[f.key] ?? f.value}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, [f.key]: e.target.value }))
                      }
                      aria-label={f.label}
                      className="w-full rounded-lg border border-[#DDDBDA] bg-white px-2.5 py-1.5"
                    >
                      {f.options.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ))}
                </div>
                <div className="mt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearFilters();
                      setShowFilterPanel(false);
                    }}
                    className="rounded-lg px-3 py-1 text-xs font-semibold text-slate-600"
                  >
                    Clear Filters
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      filterFields.forEach((f) => f.onChange(draft[f.key] ?? f.value));
                      setShowFilterPanel(false);
                    }}
                    className="rounded-lg bg-[#ED691D] px-3 py-1 text-xs font-semibold text-white"
                  >
                    Apply Filters
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const TOOLBAR_COLUMNS = ['Warehouse Name', 'Warehouse Code', 'Warehouse Type', 'Location', 'Contact Person', 'Total Products', 'Total Quantity', 'Status', 'Date Created'] as const;

const SORT_OPTIONS: SortOption[] = [
  { id: 'name-asc', label: 'Warehouse Name (A-Z)' },
  { id: 'name-desc', label: 'Warehouse Name (Z-A)' },
  { id: 'date-desc', label: 'Recently Created' },
  { id: 'date-asc', label: 'Oldest First' },
];

const TOP_BARS = ['border-t-[#003985]', 'border-t-[#ED691D]', 'border-t-[#FBBB0D]'];

function KanbanBoard<T>({
  columns,
  items,
  getId,
  getColumn,
  selectedIds,
  onToggle,
  onOpen,
  renderCard,
}: {
  columns: readonly string[];
  items: T[];
  getId: (item: T) => string;
  getColumn: (item: T) => string;
  selectedIds: string[];
  onToggle: (id: string) => void;
  onOpen: (item: T) => void;
  renderCard: (item: T) => ReactNode;
}) {
  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {columns.map((column, idx) => {
        const rows = items.filter((item) => getColumn(item) === column);
        return (
          <div
            key={column}
            className={`flex min-h-[340px] min-w-[240px] flex-1 flex-col rounded-xl border border-[#DDDBDA] border-t-4 ${TOP_BARS[idx % TOP_BARS.length]} bg-[#F4F6F9] p-3 shadow-xs`}
          >
            <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
              <span className="text-xs font-bold text-[#003985]">{column}</span>
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-bold text-[#003985] shadow-xs">
                {rows.length}
              </span>
            </div>
            <div className="flex flex-1 flex-col gap-2">
              {rows.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#D4D4D4] bg-white/50 py-6 text-xs text-slate-400">
                  No records
                </div>
              ) : (
                rows.map((item) => {
                  const id = getId(item);
                  return (
                    <div
                      key={id}
                      className="flex items-start gap-2 rounded-xl border border-[#DDDBDA] bg-white p-3 shadow-xs hover:border-[#003985]/40 hover:shadow-md"
                    >
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(id)}
                        onChange={() => onToggle(id)}
                        aria-label={`Select ${id}`}
                        className="mt-0.5"
                      />
                      <button type="button" onClick={() => onOpen(item)} className="min-w-0 flex-1 text-left text-[11px] text-[#5C5C5C]">
                        {renderCard(item)}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ConfirmDelete({
  message,
  onCancel,
  onConfirm,
}: {
  message: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
        <h3 className="mb-1 text-base font-bold text-[#003985]">Delete selected records?</h3>
        <p className="mb-4 text-xs text-[#5C5C5C]">{message}</p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100">
            Cancel
          </button>
          <button type="button" onClick={onConfirm} className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-700">
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

const KPI_TONES = {
  blue: { background: '#E6F1FB', color: '#0C447C' },
  green: { background: '#E1F5EE', color: '#085041' },
  orange: { background: '#FDEBDD', color: '#9A3F10' },
  amber: { background: '#FEF3C7', color: '#92400E' },
  red: { background: '#FDECEC', color: '#991B1B' },
};

/** Summary card with the same design and hover animation as the Employees page. */
function KpiCard({
  label,
  value,
  tone,
  Icon,
}: {
  label: string;
  value: number;
  tone: keyof typeof KPI_TONES;
  Icon: ElementType<{ className?: string }>;
}) {
  return (
    <div
      style={KPI_TONES[tone]}
      className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-[14px] border-2 border-transparent p-5 shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-3 -right-2 opacity-15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-30 motion-reduce:transition-none"
      >
        <Icon className="h-20 w-20" />
      </span>
      <div className="text-3xl font-bold leading-tight tabular-nums">{value}</div>
      <div className="mt-2 text-xs font-semibold">{label}</div>
    </div>
  );
}

export default function Warehouses() {
  const store = useProductsStore();
  const [warehouses, setWarehouses] = useState<WarehouseRecord[]>([]);
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);
  const [movements, setMovements] = useState<WarehouseMovement[]>([]);
  const [activities, setActivities] = useState<WarehouseActivity[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    const [warehouseResult, transferResult, movementResult] = await Promise.all([
      apiAll<any>('/api/v1/inventory/warehouses'),
      apiAll<any>('/api/v1/inventory/transfers'),
      apiAll<any>('/api/v1/stock-movements'),
    ]);
    setWarehouses((warehouseResult.items ?? []).map((row: any) => ({
      ...row, type: row.type ?? row.warehouseType ?? 'Other', status: String(row.status).toLowerCase() === 'active' ? 'Active' : 'Inactive',
      pinCode: row.pinCode ?? row.pin_code ?? '', contactPerson: row.contactPerson ?? row.contact_person ?? '',
      contactNumber: row.contactNumber ?? row.contact_number ?? '', dateCreated: row.dateCreated ?? row.created_at ?? '',
    })));
    setTransfers((transferResult.items ?? []).map((row: any) => ({
      id: row.id, transferNumber: row.transferNumber ?? row.transfer_number,
      sourceWarehouse: row.sourceWarehouseName ?? row.source_warehouse_name, destinationWarehouse: row.destinationWarehouseName ?? row.destination_warehouse_name,
      transferDate: row.transferDate ?? row.transfer_date ?? '', status: String(row.status ?? '').replaceAll('_', ' ').replace(/\b\w/g, (char: string) => char.toUpperCase()) as TransferStatus,
      notes: row.notes ?? '', lines: (row.items ?? []).map((line: any) => ({ productId: line.productId ?? line.product_id, quantity: Number(line.requestedQty ?? line.quantity), receivedQty: Number(line.receivedQty ?? line.received_quantity ?? 0) })),
    })));
    setMovements((movementResult.timeline_items ?? []).map((row: any) => ({
      id: row.movement_id, date: row.created_at, type: row.event_type ?? row.movement_type, warehouse: row.warehouse_name ?? '', productName: row.product_name ?? '',
      reference: row.document_number ?? row.remark ?? '', quantity: Number(row.signed_quantity ?? 0), previousStock: Number(row.previous_stock ?? 0),
      updatedStock: Number(row.updated_stock ?? 0), relatedModule: row.source_module ?? '', createdBy: row.actor_name ?? '',
    })));
  }, []);
  useEffect(() => { void refreshData().catch(() => undefined); }, [refreshData]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // List state
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | WarehouseType>('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | WarehouseStatus>('All');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const { visible: visibleCols, toggle: toggleCol } = useListColumns(TOOLBAR_COLUMNS);
  const show = (c: string) => visibleCols.includes(c);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const toggleOne = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);

  // Modals & Detail View
  const [selectedWh, setSelectedWh] = useState<WarehouseRecord | null>(null);
  useEffect(() => {
    if (!selectedWh) return;
    void api<Envelope<any>>(`/api/v1/warehouses/${selectedWh.id}/activity`)
      .then((result) => setActivities((result.items ?? []).map((row: any) => ({
        id: row.id ?? `${row.operation ?? row.event_type}-${row.created_at ?? ''}`,
        warehouse: selectedWh.name,
        action: row.event_type ?? row.operation ?? row.action ?? 'Warehouse activity',
        date: row.created_at ?? row.occurred_at ?? '',
        by: row.created_by ?? row.actor_id ?? '',
      }))))
      .catch(() => setActivities([]));
  }, [selectedWh]);
  const [detailTab, setDetailTab] = useState<DetailTab>('Overview');
  const [whModalOpen, setWhModalOpen] = useState(false);
  const [editingWh, setEditingWh] = useState<WarehouseRecord | null>(null);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);

  const warehouseStats = useMemo(() => {
    const map: Record<string, { products: number; qty: number }> = {};
    warehouses.forEach((w) => {
      map[w.name] = { products: 0, qty: 0 };
    });
    store.hardware.forEach((p) => {
      p.warehouseStock.forEach((ws) => {
        if (!map[ws.warehouse]) map[ws.warehouse] = { products: 0, qty: 0 };
        if (ws.quantity > 0) map[ws.warehouse].products += 1;
        map[ws.warehouse].qty += ws.quantity;
      });
    });
    return map;
  }, [warehouses, store.hardware]);

  const kpi = useMemo(() => {
    const total = warehouses.length;
    const active = warehouses.filter((w) => w.status === 'Active').length;
    const totalStockItems = store.hardware.filter((p) => getAvailableStock(p) > 0).length;
    const pendingTransfers = transfers.filter(
      (t) => t.status === 'Pending' || t.status === 'In Transit' || t.status === 'Partially Received'
    ).length;
    return { total, active, totalStockItems, pendingTransfers };
  }, [warehouses, store.hardware, transfers]);

  const locations = useMemo(
    () => Array.from(new Set(warehouses.map((w) => w.city).filter(Boolean))),
    [warehouses]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return warehouses
      .filter((w) => {
        if (typeFilter !== 'All' && w.type !== typeFilter) return false;
        if (locationFilter !== 'All' && w.city !== locationFilter) return false;
        if (statusFilter !== 'All' && w.status !== statusFilter) return false;
        if (q && !w.name.toLowerCase().includes(q) && !w.code.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        if (sortField === 'date') return a.dateCreated.localeCompare(b.dateCreated) * dir;
        return a.name.localeCompare(b.name) * dir;
      });
  }, [warehouses, search, typeFilter, locationFilter, statusFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  const resetFilters = () => {
    setSearch('');
    setTypeFilter('All');
    setLocationFilter('All');
    setStatusFilter('All');
    setPage(1);
  };

  const pageIds = pageRows.map((w) => w.id);

  // Same safety rule as deactivation: no stock and no open transfers.
  const deleteSelected = () => {
    void api<Envelope<any>>('/api/v1/inventory/warehouses/bulk-delete', post({ ids: selectedIds }))
      .then(async (result) => { await refreshData(); setSelectedIds([]); const item = result.item as any; notify(`${item?.archived_count ?? 0} deleted. ${item?.blocked?.length ?? 0} kept because they have stock or pending transfers.`); })
      .catch((error) => notify(error instanceof Error ? error.message : 'Could not delete warehouses.'));
  };

  const toggleWarehouseStatus = (w: WarehouseRecord) => {
    if (w.status === 'Active') {
      const stats = warehouseStats[w.name] ?? { products: 0, qty: 0 };
      const hasPending = transfers.some(
        (t) =>
          (t.sourceWarehouse === w.name || t.destinationWarehouse === w.name) &&
          (t.status === 'Pending' || t.status === 'In Transit' || t.status === 'Partially Received')
      );
      if (stats.qty > 0 || hasPending) {
        notify(`Cannot deactivate ${w.name}: transfer remaining stock or resolve pending transfers first.`);
        return;
      }
    }
    const next: WarehouseStatus = w.status === 'Active' ? 'Inactive' : 'Active';
    void api(`/api/v1/inventory/warehouses/${w.id}/status`, patch({ status: next.toLowerCase() }))
      .then(async () => { await refreshData(); notify(`${w.name} marked ${next}.`); })
      .catch((error) => notify(error instanceof Error ? error.message : 'Could not update warehouse status.'));
  };

  // Detail View
  if (selectedWh) {
    const whProducts = store.hardware.filter((p) =>
      p.warehouseStock.some((ws) => ws.warehouse === selectedWh.name)
    );
    const whMovements = movements.filter((m) => m.warehouse === selectedWh.name);
    const whTransfers = transfers.filter(
      (t) => t.sourceWarehouse === selectedWh.name || t.destinationWarehouse === selectedWh.name
    );
    const whActivities = activities.filter((a) => a.warehouse === selectedWh.name);

    return (
      <div className="space-y-4">
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg bg-[#003985] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
            <CheckCircle2 size={15} className="text-[#ED691D]" />
            <span>{toast}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedWh(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-slate-50"
            >
              <ArrowLeft size={14} /> Back
            </button>
            <div>
              <h1 className="text-lg font-bold text-[#003985]">{selectedWh.name}</h1>
              <p className="text-xs text-slate-500">
                {selectedWh.code} · {selectedWh.type} · {selectedWh.city}, {selectedWh.state}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTransferModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#003985] bg-white px-3 py-2 text-xs font-semibold text-[#003985] hover:bg-[#003985]/5"
            >
              <ArrowLeftRight size={14} /> Transfer Stock
            </button>
            <button
              type="button"
              onClick={() => setAdjustModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#d85a12]"
            >
              <SlidersHorizontal size={14} /> Stock Adjustment
            </button>
          </div>
        </div>

        {/* Detail Tabs */}
        <div className="flex flex-wrap items-center gap-5 border-b border-slate-200 px-1">
          {(['Overview', 'Products & Stock', 'Stock Movements', 'Transfers', 'Activity History'] as DetailTab[]).map(
            (t) => (
              <button
                key={t}
                type="button"
                onClick={() => setDetailTab(t)}
                className={`relative pb-2.5 text-xs font-semibold transition-colors ${detailTab === t ? 'text-[#003985]' : 'text-slate-500 hover:text-[#003985]'
                  }`}
              >
                {t}
                {detailTab === t && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#ED691D]" />
                )}
              </button>
            )
          )}
        </div>

        {detailTab === 'Overview' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-xs">
              <h3 className="mb-3 font-bold text-[#003985]">Warehouse Information</h3>
              <div className="grid grid-cols-2 gap-2.5">
                <div><span className="text-slate-500">Code:</span> <strong>{selectedWh.code}</strong></div>
                <div><span className="text-slate-500">Type:</span> <strong>{selectedWh.type}</strong></div>
                <div><span className="text-slate-500">Contact:</span> <strong>{selectedWh.contactPerson}</strong></div>
                <div><span className="text-slate-500">Phone:</span> <strong>{selectedWh.contactNumber}</strong></div>
                <div className="col-span-2"><span className="text-slate-500">Email:</span> <strong>{selectedWh.email}</strong></div>
                <div className="col-span-2"><span className="text-slate-500">Address:</span> <strong>{selectedWh.address}, {selectedWh.city} - {selectedWh.pinCode}</strong></div>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-xs">
              <h3 className="mb-3 font-bold text-[#003985]">Stock Summary</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-slate-50 p-3">
                  <div className="text-slate-500">Total Products</div>
                  <div className="mt-1 text-xl font-bold text-[#003985]">
                    {warehouseStats[selectedWh.name]?.products ?? 0}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <div className="text-slate-500">Total Physical Stock</div>
                  <div className="mt-1 text-xl font-bold text-emerald-700">
                    {warehouseStats[selectedWh.name]?.qty ?? 0}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {detailTab === 'Products & Stock' && (
          <div className="overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
            <table className="w-full text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2.5 text-left">Product Name</th>
                  <th className="px-3 py-2.5 text-left">Part Number</th>
                  <th className="px-3 py-2.5 text-left">SKU</th>
                  <th className="px-3 py-2.5 text-left">Category</th>
                  <th className="px-3 py-2.5 text-right">Physical Stock</th>
                  <th className="px-3 py-2.5 text-right">Minimum Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {whProducts.map((p) => {
                  const qty = p.warehouseStock.find((ws) => ws.warehouse === selectedWh.name)?.quantity ?? 0;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-semibold text-[#003985]">{p.productName}</td>
                      <td className="px-3 py-2.5 text-slate-600">{p.partNumber}</td>
                      <td className="px-3 py-2.5 text-slate-600">{p.sku}</td>
                      <td className="px-3 py-2.5 text-slate-600">{p.category}</td>
                      <td className="px-3 py-2.5 text-right font-bold">{qty} {p.unit}</td>
                      <td className="px-3 py-2.5 text-right text-slate-600">{p.minimumStock}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {detailTab === 'Stock Movements' && (
          <div className="overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
            <table className="w-full text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2.5 text-left">Date</th>
                  <th className="px-3 py-2.5 text-left">Movement Type</th>
                  <th className="px-3 py-2.5 text-left">Product Name</th>
                  <th className="px-3 py-2.5 text-left">Reference</th>
                  <th className="px-3 py-2.5 text-right">Qty</th>
                  <th className="px-3 py-2.5 text-right">Prev → Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {whMovements.map((m) => (
                  <tr key={m.id}>
                    <td className="px-3 py-2.5 text-slate-600">{m.date}</td>
                    <td className="px-3 py-2.5 font-medium text-[#003985]">{m.type}</td>
                    <td className="px-3 py-2.5">{m.productName}</td>
                    <td className="px-3 py-2.5 text-slate-600">{m.reference}</td>
                    <td className="px-3 py-2.5 text-right font-semibold">{m.quantity}</td>
                    <td className="px-3 py-2.5 text-right">{m.previousStock} → <strong>{m.updatedStock}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {detailTab === 'Transfers' && (
          <div className="overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
            <table className="w-full text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2.5 text-left">Transfer #</th>
                  <th className="px-3 py-2.5 text-left">Source</th>
                  <th className="px-3 py-2.5 text-left">Destination</th>
                  <th className="px-3 py-2.5 text-left">Date</th>
                  <th className="px-3 py-2.5 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {whTransfers.map((t) => (
                  <tr key={t.id}>
                    <td className="px-3 py-2.5 font-semibold text-[#003985]">{t.transferNumber}</td>
                    <td className="px-3 py-2.5">{t.sourceWarehouse}</td>
                    <td className="px-3 py-2.5">{t.destinationWarehouse}</td>
                    <td className="px-3 py-2.5">{t.transferDate}</td>
                    <td className="px-3 py-2.5">
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {detailTab === 'Activity History' && (
          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-xs">
            {whActivities.map((a) => (
              <div key={a.id} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0">
                <span className="font-medium text-slate-800">{a.action}</span>
                <span className="text-slate-500">{a.date} · {a.by}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg bg-[#003985] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          <CheckCircle2 size={15} className="text-[#ED691D]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#005e85] text-white">
            <WarehouseIcon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Warehouses</h1>
            <p className="text-xs text-slate-500">
              Manage storage locations, warehouse-wise stock, transfers, and adjustments
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAdjustModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#003985] hover:bg-slate-50"
          >
            <SlidersHorizontal size={14} /> Stock Adjustment
          </button>
          <button
            type="button"
            onClick={() => setTransferModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#003985] bg-white px-3 py-2 text-xs font-semibold text-[#003985] hover:bg-[#003985]/5"
          >
            <ArrowLeftRight size={14} /> Transfer Stock
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingWh(null);
              setWhModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#d85a12]"
          >
            <Plus size={14} /> Add Warehouse
          </button>
        </div>
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total Warehouses" value={kpi.total} tone="blue" Icon={Building2} />
        <KpiCard label="Active Warehouses" value={kpi.active} tone="green" Icon={CheckCircle2} />
        <KpiCard label="Total Stock Items" value={kpi.totalStockItems} tone="blue" Icon={Package} />
        <KpiCard label="Pending Transfers" value={kpi.pendingTransfers} tone="orange" Icon={Clock} />
      </div>

      {/* Toolbar (same as Contacts) */}
      <ListToolbar
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={'Search by Warehouse Name or Code...'}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onRefresh={() => {
          resetFilters();
          void Promise.all([refreshData(), store.refresh()]).then(() => notify('Warehouses refreshed.')).catch((error) => notify(error instanceof Error ? error.message : 'Could not refresh warehouses.'));
        }}
        columns={TOOLBAR_COLUMNS}
        visibleColumns={visibleCols}
        onToggleColumn={toggleCol}
        sortOptions={SORT_OPTIONS}
        sortValue={`${sortField}-${sortDir}`}
        onSortChange={(id) => {
          const [f, d] = id.split('-');
          setSortField(f as typeof sortField);
          setSortDir(d as SortDir);
          setPage(1);
        }}
        filterTitle="Filter Warehouses"
        filterFields={[
          {
            key: 'type',
            label: 'Warehouse Type',
            value: typeFilter,
            options: withAll('All Types', WAREHOUSE_TYPES),
            onChange: (v) => {
              setTypeFilter(v as 'All' | WarehouseType);
              setPage(1);
            },
          },
          {
            key: 'location',
            label: 'Location',
            value: locationFilter,
            options: withAll('All Locations', locations),
            onChange: (v) => {
              setLocationFilter(v);
              setPage(1);
            },
          },
          {
            key: 'status',
            label: 'Status',
            value: statusFilter,
            options: withAll('All Statuses', ['Active', 'Inactive']),
            onChange: (v) => {
              setStatusFilter(v as 'All' | WarehouseStatus);
              setPage(1);
            },
          },
        ]}
        onClearFilters={resetFilters}
        selectedCount={selectedIds.length}
        onDelete={() => setConfirmOpen(true)}
        onNotify={notify}
        itemCount={filtered.length}
        entityPlural="warehouses"
        entitySingular="warehouse"
      />

      {/* Warehouse Listing Table */}
      <ViewFade viewKey={viewMode}>
        {viewMode === 'kanban' ? (
          <KanbanBoard
            columns={WAREHOUSE_TYPES}
            items={filtered}
            getId={(w) => w.id}
            getColumn={(w) => w.type}
            selectedIds={selectedIds}
            onToggle={toggleOne}
            onOpen={(w) => {
              setSelectedWh(w);
              setDetailTab('Overview');
            }}
            renderCard={(w) => (
              <>
                <p className="text-sm font-semibold text-[#003985]">{w.name}</p>
                <p className="mt-0.5">
                  {w.code}, {w.city}
                </p>
                <p className="mt-1.5 font-semibold text-slate-900">
                  Quantity: {warehouseStats[w.name]?.qty ?? 0}
                </p>
                <p className="mt-0.5">{w.status}</p>
              </>
            )}
          />
        ) : (
          <div className="overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <EmptyBoxIllustration size={84} />
                <p className="mt-2 text-sm font-semibold text-[#003985]">No warehouses found</p>
                <p className="mt-1 text-xs text-slate-500">Try adjusting your search or filters.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] text-xs">
                  <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                    <tr className="divide-x divide-[#D4D4D4]">
                      <th className="w-16 px-3 py-2.5 text-left">
                        <input
                          type="checkbox"
                          checked={pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id))}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? Array.from(new Set([...prev, ...pageIds]))
                                : prev.filter((id) => !pageIds.includes(id))
                            )
                          }
                          aria-label="Select all"
                        />
                      </th>
                      {show('Warehouse Name') && (
                        <th className="px-3 py-2.5 text-left">Warehouse Name</th>
                      )}
                      {show('Warehouse Code') && (
                        <th className="px-3 py-2.5 text-left">Warehouse Code</th>
                      )}
                      {show('Warehouse Type') && (
                        <th className="px-3 py-2.5 text-left">Warehouse Type</th>
                      )}
                      {show('Location') && (
                        <th className="px-3 py-2.5 text-left">Location</th>
                      )}
                      {show('Contact Person') && (
                        <th className="px-3 py-2.5 text-left">Contact Person</th>
                      )}
                      {show('Total Products') && (
                        <th className="px-3 py-2.5 text-right">Total Products</th>
                      )}
                      {show('Total Quantity') && (
                        <th className="px-3 py-2.5 text-right">Total Quantity</th>
                      )}
                      {show('Status') && (
                        <th className="px-3 py-2.5 text-left">Status</th>
                      )}
                      {show('Date Created') && (
                        <th className="px-3 py-2.5 text-left">Date Created</th>
                      )}
                      <th className="w-10 px-3 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {pageRows.map((w) => {
                      const stats = warehouseStats[w.name] ?? { products: 0, qty: 0 };
                      return (
                        <tr key={w.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={selectedIds.includes(w.id)}
                                onChange={() => toggleOne(w.id)}
                                aria-label={`Select ${w.name}`}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingWh(w);
                                  setWhModalOpen(true);
                                }}
                                title="Edit Warehouse"
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                              >
                                <Pencil size={13} />
                              </button>
                            </div>
                          </td>
                          {show('Warehouse Name') && (
                            <td className="px-3 py-2.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedWh(w);
                                  setDetailTab('Overview');
                                }}
                                className="font-semibold text-[#003985] hover:underline text-left"
                              >
                                {w.name}
                              </button>
                            </td>
                          )}
                          {show('Warehouse Code') && (
                            <td className="px-3 py-2.5 text-slate-600">{w.code}</td>
                          )}
                          {show('Warehouse Type') && (
                            <td className="px-3 py-2.5 text-slate-600">{w.type}</td>
                          )}
                          {show('Location') && (
                            <td className="px-3 py-2.5 text-slate-600">{w.city}</td>
                          )}
                          {show('Contact Person') && (
                            <td className="px-3 py-2.5 text-slate-600">{w.contactPerson}</td>
                          )}
                          {show('Total Products') && (
                            <td className="px-3 py-2.5 text-right font-semibold">{stats.products}</td>
                          )}
                          {show('Total Quantity') && (
                            <td className="px-3 py-2.5 text-right font-bold text-[#003985]">{stats.qty}</td>
                          )}
                          {show('Status') && (
                            <td className="px-3 py-2.5">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${w.status === 'Active'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-slate-200 text-slate-700'
                                  }`}
                              >
                                {w.status}
                              </span>
                            </td>
                          )}
                          {show('Date Created') && (
                            <td className="px-3 py-2.5 text-slate-600">{w.dateCreated}</td>
                          )}
                          <td className="relative px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => setRowMenuId(rowMenuId === w.id ? null : w.id)}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                            >
                              <MoreVertical size={14} />
                            </button>
                            {rowMenuId === w.id && (
                              <div className="absolute right-6 top-8 z-30 w-44 rounded-lg border border-slate-200 bg-white py-1 text-left text-xs shadow-lg">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedWh(w);
                                    setDetailTab('Overview');
                                    setRowMenuId(null);
                                  }}
                                  className="block w-full px-3 py-1.5 hover:bg-slate-50"
                                >
                                  View Details
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingWh(w);
                                    setWhModalOpen(true);
                                    setRowMenuId(null);
                                  }}
                                  className="block w-full px-3 py-1.5 hover:bg-slate-50"
                                >
                                  Edit Warehouse
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTransferModalOpen(true);
                                    setRowMenuId(null);
                                  }}
                                  className="block w-full px-3 py-1.5 hover:bg-slate-50"
                                >
                                  Transfer Stock
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    toggleWarehouseStatus(w);
                                    setRowMenuId(null);
                                  }}
                                  className="block w-full px-3 py-1.5 text-[#ED691D] hover:bg-slate-50"
                                >
                                  {w.status === 'Active' ? 'Deactivate' : 'Activate'}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-2.5 text-xs text-slate-600">
              <span>
                Showing {filtered.length === 0 ? 0 : (safePage - 1) * perPage + 1}–
                {Math.min(safePage * perPage, filtered.length)} of {filtered.length} warehouses
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={perPage}
                  onChange={(e) => {
                    setPerPage(Number(e.target.value));
                    setPage(1);
                  }}
                  className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                >
                  {[5, 10, 25, 50].map((n) => (
                    <option key={n} value={n}>{n} / page</option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded border border-slate-300 p-1 disabled:opacity-40"
                >
                  <ChevronLeft size={14} />
                </button>
                <span>Page {safePage} of {totalPages}</span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded border border-slate-300 p-1 disabled:opacity-40"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>
        )}
      </ViewFade>

      {confirmOpen && (
        <ConfirmDelete
          message={`${selectedIds.length} warehouse(s) selected. Warehouses with stock or pending transfers will be kept.`}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => {
            deleteSelected();
            setConfirmOpen(false);
          }}
        />
      )}

      {/* Centered Add / Edit Warehouse Modal */}
      {whModalOpen && (
        <WarehouseFormModal
          initial={editingWh}
          onClose={() => {
            setWhModalOpen(false);
            setEditingWh(null);
          }}
          onSave={(data) => {
            if (editingWh) {
              void api(`/api/v1/inventory/warehouses/${editingWh.id}`, patch(data))
                .then(async () => { await refreshData(); notify('Warehouse updated.'); setWhModalOpen(false); setEditingWh(null); })
                .catch((error) => notify(error instanceof Error ? error.message : 'Could not update warehouse.'));
            } else {
              void api('/api/v1/inventory/warehouses', post(data))
                .then(async () => { await refreshData(); notify('Warehouse added.'); setWhModalOpen(false); })
                .catch((error) => notify(error instanceof Error ? error.message : 'Could not add warehouse.'));
            }
          }}
        />
      )}

      {/* Centered Transfer Stock Modal */}
      {transferModalOpen && (
        <TransferStockModal
          warehouses={warehouses.filter((w) => w.status === 'Active')}
          products={store.hardware.filter((product) => product.productType !== 'Service')}
          onClose={() => setTransferModalOpen(false)}
          onSubmit={(source, dest, date, productId, qty, notes) => {
            const prod = store.hardware.find((p) => p.id === productId);
            if (!prod) return;
            const sourceId = warehouses.find((row) => row.name === source)?.id;
            const destinationId = warehouses.find((row) => row.name === dest)?.id;
            if (!sourceId || !destinationId) return;
            void api<Envelope<any>>('/api/v1/inventory/transfers', post({ source_warehouse_id: sourceId, destination_warehouse_id: destinationId, transfer_date: date, notes, items: [{ product_id: productId, quantity: qty }] }, requestKey()))
              .then(async (result) => { await Promise.all([refreshData(), store.refresh()]); const transferNo = result.item?.transferNumber ?? ''; notify(`Transfer ${transferNo} dispatched (${qty} ${prod.unit}).`); setTransferModalOpen(false); })
              .catch((error) => notify(error instanceof Error ? error.message : 'Could not dispatch transfer.'));
          }}
        />
      )}

      {/* Centered Stock Adjustment Modal */}
      {adjustModalOpen && (
        <StockAdjustmentModal
          warehouses={warehouses.filter((w) => w.status === 'Active')}
          products={store.hardware.filter((product) => product.productType !== 'Service')}
          onClose={() => setAdjustModalOpen(false)}
          onSubmit={(whName, productId, actualQty, reason) => {
            const prod = store.hardware.find((p) => p.id === productId);
            if (!prod) return;
            const warehouseId = warehouses.find((row) => row.name === whName)?.id;
            if (!warehouseId) return;
            void api('/api/v1/inventory/stock-adjustments', post({ product_id: productId, warehouse_id: warehouseId, actual_quantity: actualQty, reason }, requestKey()))
              .then(async () => { await Promise.all([refreshData(), store.refresh()]); notify(`Stock adjusted for ${prod.productName}.`); setAdjustModalOpen(false); })
              .catch((error) => notify(error instanceof Error ? error.message : 'Could not adjust stock.'));
          }}
        />
      )}
    </div>
  );
}

function WarehouseFormModal({
  initial,
  onClose,
  onSave,
}: {
  initial: WarehouseRecord | null;
  onClose: () => void;
  onSave: (data: Omit<WarehouseRecord, 'id' | 'dateCreated'>) => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [code, setCode] = useState(initial?.code ?? '');
  const [type, setType] = useState<WarehouseType>(initial?.type ?? 'Branch Warehouse');
  const [address, setAddress] = useState(initial?.address ?? '');
  const [country, setCountry] = useState(initial?.country ?? 'India');
  const [state, setState] = useState(initial?.state ?? 'Maharashtra');
  const [city, setCity] = useState(initial?.city ?? '');
  const [pinCode, setPinCode] = useState(initial?.pinCode ?? '');
  const [contactPerson, setContactPerson] = useState(initial?.contactPerson ?? '');
  const [contactNumber, setContactNumber] = useState(initial?.contactNumber ?? '');
  const [email, setEmail] = useState(initial?.email ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [status, setStatus] = useState<WarehouseStatus>(initial?.status ?? 'Active');

  const submit = () => {
    if (!name.trim() || !code.trim() || !address.trim()) return;
    onSave(
      {
        name: name.trim(),
        code: code.trim(),
        type,
        address: address.trim(),
        country: country.trim(),
        state: state.trim(),
        city: city.trim(),
        pinCode: pinCode.trim(),
        contactPerson: contactPerson.trim(),
        contactNumber: contactNumber.trim(),
        email: email.trim(),
        description: description.trim(),
        status,
      }
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          submit();
        }}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-[#003985]">
            {initial ? 'Edit Warehouse' : 'Add Warehouse'}
          </h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X size={16} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Warehouse Name *</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Warehouse Code *</label>
            <input required disabled={Boolean(initial)} value={code} onChange={(e) => setCode(e.target.value)} className={`${inputCls} ${initial ? 'bg-slate-100 text-slate-500' : ''}`} />
          </div>
          <div>
            <label className={labelCls}>Warehouse Type</label>
            <select value={type} onChange={(e) => setType(e.target.value as WarehouseType)} className={inputCls}>
              {WAREHOUSE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as WarehouseStatus)} className={inputCls}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Address *</label>
            <input required value={address} onChange={(e) => setAddress(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Country</label>
            <input value={country} onChange={(e) => setCountry(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>State</label>
            <select required value={state} onChange={(e) => setState(e.target.value)} className={inputCls}>
              <option value="">Select a state or union territory</option>
              {state && !INDIA_STATES_AND_UTS.includes(state) && <option value={state}>{state}</option>}
              {INDIA_STATES_AND_UTS.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>City</label>
            <input value={city} onChange={(e) => setCity(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>PIN Code</label>
            <input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={10} value={pinCode} onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 10))} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Contact Person</label>
            <input value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} pattern="[A-Za-z][A-Za-z .'-]*" title="Enter a name using letters, spaces, apostrophes, periods, or hyphens" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Contact Number</label>
            <input type="tel" inputMode="numeric" pattern="[0-9]{10}" minLength={10} maxLength={10} required title="Enter a 10-digit mobile number" value={contactNumber} onChange={(e) => setContactNumber(e.target.value.replace(/\D/g, '').slice(0, 10))} className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Email *</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Description</label>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            Cancel
          </button>
          <button type="submit" className="rounded-lg bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d85a12]">
            Save
          </button>
        </div>
      </form>
    </div>
  );
}

function TransferStockModal({
  warehouses,
  products,
  onClose,
  onSubmit,
}: {
  warehouses: WarehouseRecord[];
  products: ReturnType<typeof useProductsStore>['hardware'];
  onClose: () => void;
  onSubmit: (source: string, dest: string, date: string, productId: string, qty: number, notes: string) => void;
}) {
  const [source, setSource] = useState(warehouses[0]?.name ?? '');
  const [dest, setDest] = useState(warehouses[1]?.name ?? '');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [qty, setQty] = useState('1');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!warehouses.some((w) => w.name === source)) setSource(warehouses[0]?.name ?? '');
    if (!warehouses.some((w) => w.name === dest) || dest === source) {
      setDest(warehouses.find((w) => w.name !== source)?.name ?? '');
    }
    if (!products.some((p) => p.id === productId)) setProductId(products[0]?.id ?? '');
  }, [warehouses, products, source, dest, productId]);

  const selectedProduct = products.find((p) => p.id === productId);
  const sourceLevel = selectedProduct?.warehouseStock.find((w) => w.warehouse === source);
  const available = Math.max(0, (sourceLevel?.quantity ?? 0) - (sourceLevel?.reservedQuantity ?? 0));

  useEffect(() => {
    setQty(available > 0 ? String(Math.min(1, available)) : '');
  }, [source, productId, available]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          const transferQuantity = Number(qty);
          if (source === dest || !Number.isFinite(transferQuantity) || transferQuantity <= 0 || transferQuantity > available) return;
          onSubmit(source, dest, date, productId, transferQuantity, notes);
        }}
        className="w-full max-w-lg rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-[#003985]">Create Stock Transfer</h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X size={16} />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Source Warehouse *</label>
            <select required value={source} onChange={(e) => setSource(e.target.value)} className={inputCls}>
              <option value="">Select source warehouse</option>
              {warehouses.map((w) => <option key={w.id} value={w.name}>{w.name}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Destination Warehouse *</label>
            <select required value={dest} onChange={(e) => setDest(e.target.value)} className={inputCls}>
              <option value="">Select destination warehouse</option>
              {warehouses.map((w) => <option key={w.id} value={w.name}>{w.name}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Product *</label>
            <select required value={productId} onChange={(e) => setProductId(e.target.value)} className={inputCls}>
              <option value="">Select product</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.productName}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Transfer Date *</label>
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Available in Source</label>
            <input disabled value={`${available} ${selectedProduct?.unit ?? ''}`} className={`${inputCls} bg-slate-100 text-slate-600`} />
            {available <= 0 && <p className="mt-1 text-[11px] text-amber-700">No available stock for this product in the selected source warehouse. Record stock with Stock Adjustment first.</p>}
          </div>
          <div>
            <label className={labelCls}>Transfer Quantity *</label>
            <input type="number" min="0" step="any" max={available > 0 ? available : undefined} required disabled={available <= 0} value={qty} onChange={(e) => setQty(e.target.value)} className={`${inputCls} disabled:bg-slate-100 disabled:text-slate-500`} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700">
            Cancel
          </button>
          <button type="submit" disabled={!source || !dest || source === dest || !productId || warehouses.length < 2 || products.length === 0 || available <= 0 || !qty || Number(qty) <= 0 || Number(qty) > available} className="rounded-lg bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40">
            Confirm Dispatch
          </button>
        </div>
      </form>
    </div>
  );
}

function StockAdjustmentModal({
  warehouses,
  products,
  onClose,
  onSubmit,
}: {
  warehouses: WarehouseRecord[];
  products: ReturnType<typeof useProductsStore>['hardware'];
  onClose: () => void;
  onSubmit: (whName: string, productId: string, actualQty: number, reason: string) => void;
}) {
  const [whName, setWhName] = useState(warehouses[0]?.name ?? '');
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const selectedProduct = products.find((p) => p.id === productId);
  const currentQty = selectedProduct?.warehouseStock.find((w) => w.warehouse === whName)?.quantity ?? 0;
  const [actualQty, setActualQty] = useState(String(currentQty));
  const [reason, setReason] = useState('Physical Audit');

  useEffect(() => {
    if (!warehouses.some((w) => w.name === whName)) setWhName(warehouses[0]?.name ?? '');
    if (!products.some((p) => p.id === productId)) setProductId(products[0]?.id ?? '');
  }, [warehouses, products, whName, productId]);
  useEffect(() => {
    setActualQty(String(currentQty));
  }, [currentQty, whName, productId]);

  const diff = (Number(actualQty) || 0) - currentQty;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          onSubmit(whName, productId, Math.max(0, Number(actualQty) || 0), reason);
        }}
        className="w-full max-w-lg rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-[#003985]">Stock Adjustment</h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X size={16} />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Warehouse *</label>
            <select required value={whName} onChange={(e) => setWhName(e.target.value)} className={inputCls}>
              <option value="">Select warehouse</option>
              {warehouses.map((w) => <option key={w.id} value={w.name}>{w.name}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Product *</label>
            <select required value={productId} onChange={(e) => setProductId(e.target.value)} className={inputCls}>
              <option value="">Select product</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.productName}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>System Quantity</label>
            <input disabled value={currentQty} className={`${inputCls} bg-slate-100 text-slate-600`} />
          </div>
          <div>
            <label className={labelCls}>Actual Physical Quantity *</label>
            <input type="number" min="0" step="any" required value={actualQty} onChange={(e) => setActualQty(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Difference</label>
            <input disabled value={diff >= 0 ? `+${diff}` : String(diff)} className={`${inputCls} bg-slate-100 font-bold`} />
          </div>
          <div>
            <label className={labelCls}>Adjustment Reason *</label>
            <input required value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700">
            Cancel
          </button>
          <button type="submit" disabled={!whName || !productId || warehouses.length === 0 || products.length === 0} className="rounded-lg bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40">
            Confirm Adjustment
          </button>
        </div>
      </form>
    </div>
  );
}
