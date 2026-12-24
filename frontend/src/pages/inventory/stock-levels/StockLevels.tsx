import { useMemo, useState, type FormEvent, useEffect, useRef, type ElementType, type ReactNode, useCallback } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Boxes,
  CheckCircle2,
  ChevronDown,
  Columns3,
  ChevronLeft,
  ChevronRight,
  Filter,
  Info,
  LayoutGrid,
  List,
  MoreVertical,
  PackageCheck,
  PackageX,
  RefreshCw,
  Search,
  Trash2,
  X,
  Check,
} from 'lucide-react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import { apiAll } from '../api';
import {
  HARDWARE_CATEGORIES,
  useProductsStore,
  type HardwareCategory,
  type HardwareProduct,
  type StockStatus,
} from '../products/productsStore';

type SortField = 'available' | 'updated' | 'name';
type SortDir = 'asc' | 'desc';

interface StockMovementRecord {
  id: string;
  productId: string;
  date: string;
  type:
  | 'Goods Received'
  | 'Stock Reserved'
  | 'Stock Released'
  | 'Stock Dispatched'
  | 'Stock Returned'
  | 'Warehouse Transfer'
  | 'Project Issue';
  reference: string;
  warehouse: string;
  quantity: number;
  previousStock: number;
  updatedStock: number;
  remarks: string;
}

const STATUS_BADGE: Record<StockStatus, string> = {
  'In Stock': 'bg-emerald-100 text-emerald-700',
  'Low Stock': 'bg-amber-100 text-amber-800',
  'Out of Stock': 'bg-red-100 text-red-700',
};

function computeRowStock(p: HardwareProduct, warehouseFilter: string) {
  const physical =
    warehouseFilter === 'All'
      ? p.warehouseStock.reduce((sum, row) => sum + row.quantity, 0)
      : p.warehouseStock.find((w) => w.warehouse === warehouseFilter)?.quantity ?? 0;
  const reserved = warehouseFilter === 'All'
    ? p.warehouseStock.reduce((sum, row) => sum + (row.reservedQuantity ?? 0), 0)
    : p.warehouseStock.find((w) => w.warehouse === warehouseFilter)?.reservedQuantity ?? 0;
  const available = Math.max(0, physical - reserved);
  const status: StockStatus =
    available <= 0 ? 'Out of Stock' : p.minimumStock > 0 && available < p.minimumStock ? 'Low Stock' : 'In Stock';
  return { physical, reserved, available, status };
}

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

const TOOLBAR_COLUMNS = ['Product Name', 'Part Number', 'SKU', 'Product Category', 'Warehouse', 'Available Stock', 'Reserved Stock', 'Minimum Stock', 'Stock Status', 'Last Updated'] as const;

const SORT_OPTIONS: SortOption[] = [
  { id: 'name-asc', label: 'Product Name (A-Z)' },
  { id: 'name-desc', label: 'Product Name (Z-A)' },
  { id: 'available-asc', label: 'Available Stock (Low to High)' },
  { id: 'available-desc', label: 'Available Stock (High to Low)' },
  { id: 'updated-desc', label: 'Recently Updated' },
  { id: 'updated-asc', label: 'Oldest Updated' },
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

/* ---------- Centered details popup ---------- */

const TILE_TONES = {
  blue: 'bg-[#E6F1FB] text-[#0C447C]',
  green: 'bg-[#E1F5EE] text-[#085041]',
  amber: 'bg-[#FEF3C7] text-[#92400E]',
  orange: 'bg-[#FDEBDD] text-[#9A3F10]',
};

function StatTile({ label, value, tone }: { label: string; value: ReactNode; tone: keyof typeof TILE_TONES }) {
  return (
    <div className={`rounded-xl p-3 ${TILE_TONES[tone]}`}>
      <div className="text-[11px] font-medium">{label}</div>
      <div className="mt-1 text-base font-bold tabular-nums">{value}</div>
    </div>
  );
}

function DetailModal({
  title,
  subtitle,
  badge,
  width,
  actionLabel,
  onAction,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  badge: string;
  width: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[90vh] w-full ${width} flex-col overflow-hidden rounded-2xl bg-white shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-3 border-b-4 border-[#FBBB0D] bg-[#005e85] px-5 py-4 text-white">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold">{title}</h2>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#005e85]">{badge}</span>
            </div>
            <p className="mt-1 text-xs text-white/80">{subtitle}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-white hover:bg-white/15">
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">{children}</div>
        <div className="flex justify-end gap-2 border-t border-slate-200 bg-[#F8FAFC] px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200">
            Close
          </button>
          {actionLabel && (
            <button type="button" onClick={onAction} className="rounded-lg bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d85b14]">
              {actionLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function StockLevels() {
  const store = useProductsStore();
  const [movementHistory, setMovementHistory] = useState<StockMovementRecord[]>([]);
  useEffect(() => {
    void apiAll<any>('/api/v1/stock-movements')
      .then((result) => setMovementHistory((result.timeline_items ?? []).map((row: any) => ({
        id: row.movement_id, productId: row.product_id, date: row.created_at, type: row.event_type ?? row.movement_type,
        reference: row.document_number ?? row.remark ?? '', warehouse: row.warehouse_name ?? '', quantity: Number(row.signed_quantity ?? 0),
        previousStock: Number(row.previous_stock ?? 0), updatedStock: Number(row.updated_stock ?? 0), remarks: row.remark ?? '',
      }))))
      .catch(() => setMovementHistory([]));
  }, []);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | HardwareCategory>('All');
  const [warehouseFilter, setWarehouseFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | StockStatus>('All');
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

  const [alertsOpen, setAlertsOpen] = useState(false);
  const [detailProduct, setDetailProduct] = useState<HardwareProduct | null>(null);
  const [minStockProduct, setMinStockProduct] = useState<HardwareProduct | null>(null);
  const [minStockInput, setMinStockInput] = useState('');

  const warehouses = useMemo(() => {
    const set = new Set<string>();
    store.hardware.forEach((p) => p.warehouseStock.forEach((w) => set.add(w.warehouse)));
    return Array.from(set);
  }, [store.hardware]);

  const enriched = useMemo(() => {
    return store.hardware.filter((p) => p.productType !== 'Service').map((p) => {
      const calc = computeRowStock(p, warehouseFilter);
      const stockedWarehouses = p.warehouseStock
        .filter((warehouseStock) => warehouseStock.quantity > 0)
        .map((warehouseStock) => warehouseStock.warehouse);
      const warehouseLabel = warehouseFilter === 'All'
        ? [...new Set(stockedWarehouses)].join(', ') || '—'
        : stockedWarehouses.includes(warehouseFilter) ? warehouseFilter : '—';
      return { product: p, ...calc, warehouseLabel };
    });
  }, [store.hardware, warehouseFilter]);

  const kpi = useMemo(() => {
    const total = enriched.length;
    const inStock = enriched.filter((r) => r.status === 'In Stock').length;
    const lowStock = enriched.filter((r) => r.status === 'Low Stock').length;
    const outOfStock = enriched.filter((r) => r.status === 'Out of Stock').length;
    return { total, inStock, lowStock, outOfStock };
  }, [enriched]);

  const lowStockAlerts = useMemo(
    () => enriched.filter((r) => r.product.minimumStock > 0 && r.available < r.product.minimumStock),
    [enriched]
  );

  useEffect(() => {
    setAlertsOpen(lowStockAlerts.length > 0);
  }, [lowStockAlerts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched
      .filter((r) => {
        if (categoryFilter !== 'All' && r.product.category !== categoryFilter) return false;
        if (statusFilter !== 'All' && r.status !== statusFilter) return false;
        if (
          q &&
          !r.product.productName.toLowerCase().includes(q) &&
          !r.product.partNumber.toLowerCase().includes(q) &&
          !r.product.sku.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        if (sortField === 'available') return (a.available - b.available) * dir;
        if (sortField === 'updated') return a.product.dateCreated.localeCompare(b.product.dateCreated) * dir;
        return a.product.productName.localeCompare(b.product.productName) * dir;
      });
  }, [enriched, search, categoryFilter, statusFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  const pageIds = pageRows.map((r) => r.product.id);

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('All');
    setWarehouseFilter('All');
    setStatusFilter('All');
    setPage(1);
  };

  const openMinStockModal = (p: HardwareProduct) => {
    setMinStockProduct(p);
    setMinStockInput(String(p.minimumStock));
  };

  const saveMinStock = async (e: FormEvent) => {
    e.preventDefault();
    if (!minStockProduct) return;
    const val = Number(minStockInput);
    if (Number.isNaN(val) || val < 0) return;
    try {
      await store.updateHardware(minStockProduct.id, { minimumStock: val });
      notify(`Minimum stock updated for ${minStockProduct.productName}.`);
      setMinStockProduct(null);
    } catch (error) { notify(error instanceof Error ? error.message : 'Could not update minimum stock.'); }
  };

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
            <Boxes className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Stock Levels</h1>
            <p className="text-xs text-slate-500">
              Monitor physical, reserved, and available hardware stock across warehouses
            </p>
          </div>
        </div>

        {lowStockAlerts.length > 0 && (
          <button
            type="button"
            onClick={() => setAlertsOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#ED691D]/40 bg-[#FDEBDD] px-3 py-2 text-xs font-bold text-[#9A3F10] transition hover:shadow-md"
          >
            <AlertTriangle size={14} className="text-[#ED691D]" />
            Stock Alerts
            <span className="rounded-full bg-[#ED691D] px-2 py-0.5 text-[11px] text-white">{lowStockAlerts.length}</span>
          </button>
        )}
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total Products" value={kpi.total} tone="blue" Icon={Boxes} />
        <KpiCard label="In Stock" value={kpi.inStock} tone="green" Icon={PackageCheck} />
        <KpiCard label="Low Stock" value={kpi.lowStock} tone="amber" Icon={AlertTriangle} />
        <KpiCard label="Out of Stock" value={kpi.outOfStock} tone="red" Icon={PackageX} />
      </div>

      {/* Toolbar (same as Contacts) */}
      <ListToolbar
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={'Search by Product Name, Part Number, or SKU...'}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onRefresh={() => {
          resetFilters();
          void Promise.all([store.refresh(), apiAll<any>('/api/v1/stock-movements').then((result) => setMovementHistory((result.timeline_items ?? []).map((row: any) => ({ id: row.movement_id, productId: row.product_id, date: row.created_at, type: row.event_type ?? row.movement_type, reference: row.document_number ?? row.remark ?? '', warehouse: row.warehouse_name ?? '', quantity: Number(row.signed_quantity ?? 0), previousStock: Number(row.previous_stock ?? 0), updatedStock: Number(row.updated_stock ?? 0), remarks: row.remark ?? '' }))))]).then(() => notify('Stock levels refreshed.')).catch((error) => notify(error instanceof Error ? error.message : 'Could not refresh stock levels.'));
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
        filterTitle="Filter Stock Levels"
        filterFields={[
          {
            key: 'category',
            label: 'Category',
            value: categoryFilter,
            options: withAll('All Categories', HARDWARE_CATEGORIES),
            onChange: (v) => {
              setCategoryFilter(v as 'All' | HardwareCategory);
              setPage(1);
            },
          },
          {
            key: 'warehouse',
            label: 'Warehouse',
            value: warehouseFilter,
            options: withAll('All Warehouses', warehouses),
            onChange: (v) => {
              setWarehouseFilter(v);
              setPage(1);
            },
          },
          {
            key: 'status',
            label: 'Stock Status',
            value: statusFilter,
            options: withAll('All Stock Statuses', ['In Stock', 'Low Stock', 'Out of Stock']),
            onChange: (v) => {
              setStatusFilter(v as 'All' | StockStatus);
              setPage(1);
            },
          },
        ]}
        onClearFilters={resetFilters}
        selectedCount={selectedIds.length}
        onDelete={() => setConfirmOpen(true)}
        onNotify={notify}
        itemCount={filtered.length}
        entityPlural="stock records"
        entitySingular="stock record"
      />

      {/* Stock Levels Table */}
      <ViewFade viewKey={viewMode}>
        {viewMode === 'kanban' ? (
          <KanbanBoard
            columns={['In Stock', 'Low Stock', 'Out of Stock']}
            items={filtered}
            getId={(r) => r.product.id}
            getColumn={(r) => r.status}
            selectedIds={selectedIds}
            onToggle={toggleOne}
            onOpen={(r) => setDetailProduct(r.product)}
            renderCard={(r) => (
              <>
                <p className="text-sm font-semibold text-[#003985]">{r.product.productName}</p>
                <p className="mt-0.5">{r.product.sku}</p>
                <p className="mt-1.5 font-semibold text-slate-900">
                  Available: {r.available} {r.product.unit}
                </p>
                <p className="mt-0.5">{r.warehouseLabel}</p>
              </>
            )}
          />
        ) : (
          <div className="overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <EmptyBoxIllustration size={84} />
                <p className="mt-2 text-sm font-semibold text-[#003985]">No stock records found</p>
                <p className="mt-1 text-xs text-slate-500">Try adjusting your search or filters.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] text-xs">
                  <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                    <tr className="divide-x divide-[#D4D4D4]">
                      <th className="w-10 px-3 py-2.5 text-left">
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
                      {show('Product Name') && (
                        <th className="px-3 py-2.5 text-left">Product Name</th>
                      )}
                      {show('Part Number') && (
                        <th className="px-3 py-2.5 text-left">Part Number</th>
                      )}
                      {show('SKU') && (
                        <th className="px-3 py-2.5 text-left">SKU</th>
                      )}
                      {show('Product Category') && (
                        <th className="px-3 py-2.5 text-left">Product Category</th>
                      )}
                      {show('Warehouse') && (
                        <th className="px-3 py-2.5 text-left">Warehouse</th>
                      )}
                      {show('Available Stock') && (
                        <th className="px-3 py-2.5 text-right">Available Stock</th>
                      )}
                      {show('Reserved Stock') && (
                        <th className="px-3 py-2.5 text-right">Reserved Stock</th>
                      )}
                      {show('Minimum Stock') && (
                        <th className="px-3 py-2.5 text-right">Minimum Stock</th>
                      )}
                      {show('Stock Status') && (
                        <th className="px-3 py-2.5 text-left">Stock Status</th>
                      )}
                      {show('Last Updated') && (
                        <th className="px-3 py-2.5 text-left">Last Updated</th>
                      )}
                      <th className="w-12 px-3 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {pageRows.map((row) => (
                      <tr key={row.product.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(row.product.id)}
                            onChange={() => toggleOne(row.product.id)}
                            aria-label={`Select ${row.product.productName}`}
                          />
                        </td>
                        {show('Product Name') && (
                          <td className="px-3 py-2.5">
                            <button
                              type="button"
                              onClick={() => setDetailProduct(row.product)}
                              className="font-semibold text-[#003985] hover:underline text-left"
                            >
                              {row.product.productName}
                            </button>
                          </td>
                        )}
                        {show('Part Number') && (
                          <td className="px-3 py-2.5 text-slate-600">{row.product.partNumber}</td>
                        )}
                        {show('SKU') && (
                          <td className="px-3 py-2.5 text-slate-600">{row.product.sku}</td>
                        )}
                        {show('Product Category') && (
                          <td className="px-3 py-2.5 text-slate-600">{row.product.category}</td>
                        )}
                        {show('Warehouse') && (
                          <td className="px-3 py-2.5 text-slate-600">{row.warehouseLabel}</td>
                        )}
                        {show('Available Stock') && (
                          <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                            {row.available} {row.product.unit}
                          </td>
                        )}
                        {show('Reserved Stock') && (
                          <td className="px-3 py-2.5 text-right text-slate-600">
                            {row.reserved} {row.product.unit}
                          </td>
                        )}
                        {show('Minimum Stock') && (
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => openMinStockModal(row.product)}
                              className="font-semibold text-[#0176D3] hover:underline"
                              title="Click to edit minimum stock"
                            >
                              {row.product.minimumStock}
                            </button>
                          </td>
                        )}
                        {show('Stock Status') && (
                          <td className="px-3 py-2.5">
                            <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[row.status]}`}>
                              {row.status}
                            </span>
                          </td>
                        )}
                        {show('Last Updated') && (
                          <td className="px-3 py-2.5 text-slate-600">{row.product.dateCreated}</td>
                        )}
                        <td className="relative px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setDetailProduct(row.product)}
                              title="Stock Details"
                              className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                            >
                              <Info size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRowMenuId(rowMenuId === row.product.id ? null : row.product.id)}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                            >
                              <MoreVertical size={14} />
                            </button>
                          </div>
                          {rowMenuId === row.product.id && (
                            <div className="absolute right-6 top-8 z-30 w-44 rounded-lg border border-slate-200 bg-white py-1 text-left text-xs shadow-lg">
                              <button
                                type="button"
                                onClick={() => {
                                  setDetailProduct(row.product);
                                  setRowMenuId(null);
                                }}
                                className="block w-full px-3 py-1.5 hover:bg-slate-50"
                              >
                                View Stock Details
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  openMinStockModal(row.product);
                                  setRowMenuId(null);
                                }}
                                className="block w-full px-3 py-1.5 text-[#003985] hover:bg-slate-50"
                              >
                                Edit Minimum Stock
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-2.5 text-xs text-slate-600">
              <span>
                Showing {filtered.length === 0 ? 0 : (safePage - 1) * perPage + 1}–
                {Math.min(safePage * perPage, filtered.length)} of {filtered.length} products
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
                <span>
                  Page {safePage} of {totalPages}
                </span>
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
          message={`${selectedIds.length} product(s) will be deleted from the product catalogue, not only from this stock list.`}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={async () => {
            try {
              const result: any = await store.deleteHardware(selectedIds);
              notify(`${result?.archived_count ?? selectedIds.length} product(s) archived${result?.blocked?.length ? `; ${result.blocked.length} kept because stock or open transfers remain.` : '.'}`);
              setSelectedIds([]);
              setConfirmOpen(false);
            } catch (error) { notify(error instanceof Error ? error.message : 'Could not archive products.'); }
          }}
        />
      )}

      {/* Edit Minimum Stock Modal */}
      {minStockProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={saveMinStock} className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h2 className="text-sm font-bold text-[#003985]">Edit Minimum Stock Level</h2>
              <button type="button" onClick={() => setMinStockProduct(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="font-semibold text-[#003985]">{minStockProduct.productName}</div>
                <div className="text-slate-500">SKU: {minStockProduct.sku} · Current Min: {minStockProduct.minimumStock}</div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#003985]">
                  New Minimum Stock Level *
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={minStockInput}
                  onChange={(e) => setMinStockInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-[#003985]"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMinStockProduct(null)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d85a12]"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Low stock alerts popup */}
      {alertsOpen && (
        <DetailModal
          title="Low Stock & Replenishment Alerts"
          subtitle="Select a product to see its stock details"
          badge={`${lowStockAlerts.length} alert(s)`}
          width="max-w-2xl"
          onClose={() => setAlertsOpen(false)}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {lowStockAlerts.map((a) => {
              const out = a.status === 'Out of Stock';
              const min = a.product.minimumStock;
              const percent = min > 0 ? Math.max(0, Math.min(100, (a.available / min) * 100)) : 0;
              return (
                <button
                  key={a.product.id}
                  type="button"
                  onClick={() => {
                    setAlertsOpen(false);
                    setDetailProduct(a.product);
                  }}
                  className={`rounded-xl border border-l-4 bg-white p-3 text-left transition hover:shadow-md ${out ? 'border-red-200 border-l-red-600' : 'border-amber-200 border-l-amber-500'
                    }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#003985]" title={a.product.productName}>
                        {a.product.productName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{a.product.sku}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[a.status]}`}>
                      {a.status}
                    </span>
                  </div>

                  <div className="mt-3 flex items-baseline justify-between text-[11px] text-slate-600">
                    <span>
                      <strong className={`text-base ${out ? 'text-red-700' : 'text-amber-700'}`}>{a.available}</strong>{' '}
                      available
                    </span>
                    <span>
                      Minimum <strong className="text-slate-800">{min}</strong>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${out ? 'bg-red-600' : 'bg-amber-500'}`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </DetailModal>
      )}

      {/* Product stock details popup */}
      {detailProduct && (() => {
        const calc = computeRowStock(detailProduct, 'All');
        return (
          <DetailModal
            title={detailProduct.productName}
            subtitle={`${detailProduct.partNumber} · ${detailProduct.sku} · ${detailProduct.category}`}
            badge={calc.status}
            width="max-w-2xl"
            actionLabel="Edit Minimum Stock"
            onClose={() => setDetailProduct(null)}
            onAction={() => {
              setDetailProduct(null);
              openMinStockModal(detailProduct);
            }}
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile tone="blue" label="Total physical" value={`${calc.physical} ${detailProduct.unit}`} />
              <StatTile tone="orange" label="Reserved" value={`${calc.reserved} ${detailProduct.unit}`} />
              <StatTile tone="green" label="Available" value={`${calc.available} ${detailProduct.unit}`} />
              <StatTile tone="amber" label="Minimum stock" value={`${detailProduct.minimumStock} ${detailProduct.unit}`} />
            </div>

            {/* Warehouse-wise Stock */}
            <div>
              <h3 className="mb-2 text-xs font-bold text-[#003985]">Warehouse-wise Stock</h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs">
                  <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                    <tr className="divide-x divide-[#D4D4D4]">
                      <th className="px-3 py-2 text-left">Warehouse</th>
                      <th className="px-3 py-2 text-right">Physical Stock</th>
                      <th className="px-3 py-2 text-right">Available Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detailProduct.warehouseStock.map((w) => (
                      <tr key={w.warehouse}>
                        <td className="px-3 py-2 font-medium text-slate-800">{w.warehouse}</td>
                        <td className="px-3 py-2 text-right">{w.quantity} {detailProduct.unit}</td>
                        <td className="px-3 py-2 text-right font-semibold text-[#003985]">{w.quantity} {detailProduct.unit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Stock Movement History */}
            <div>
              <h3 className="mb-2 text-xs font-bold text-[#003985]">Stock Movement History</h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs">
                  <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                    <tr className="divide-x divide-[#D4D4D4]">
                      <th className="px-3 py-2 text-left">Date</th>
                      <th className="px-3 py-2 text-left">Movement Type</th>
                      <th className="px-3 py-2 text-left">Reference</th>
                      <th className="px-3 py-2 text-left">Warehouse</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Prev → Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {movementHistory.filter((movement) => movement.productId === detailProduct.id).map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 text-slate-600">{m.date}</td>
                        <td className="px-3 py-2 font-medium text-[#003985]">{m.type}</td>
                        <td className="px-3 py-2 text-slate-600">{m.reference}</td>
                        <td className="px-3 py-2 text-slate-600">{m.warehouse}</td>
                        <td className="px-3 py-2 text-right font-semibold">{m.quantity}</td>
                        <td className="px-3 py-2 text-right text-slate-600">
                          {m.previousStock} → <strong>{m.updatedStock}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </DetailModal>
        );
      })()}
    </div>
  );
}
