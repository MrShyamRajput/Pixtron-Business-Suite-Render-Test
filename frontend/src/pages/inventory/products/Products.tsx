import { useMemo, useState, type FormEvent, useEffect, useRef, type ReactNode, useCallback } from 'react';
import {
  ArrowUpDown,
  Box,
  CheckCircle2,
  ChevronDown,
  Columns3,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Filter,
  Info,
  LayoutGrid,
  List,
  MoreVertical,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
  Check,
} from 'lucide-react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';
import {
  CURRENCIES,
  formatMoney,
  getAvailableStock,
  getStockStatus,
  HARDWARE_CATEGORIES,
  HARDWARE_UNITS,
  SOFTWARE_CATEGORIES,
  SOFTWARE_EDITIONS,
  SOFTWARE_NAMES,
  TAX_RATES,
  useProductsStore,
  type HardwareCategory,
  type HardwareProduct,
  type HardwareUnit,
  type ProductCurrency,
  type ProductStatus,
  type SoftwareCategory,
  type SoftwareProduct,
} from './productsStore';

type ActiveTab = 'hardware' | 'software';
type SortDir = 'asc' | 'desc';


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

const HW_COLUMNS = ['Product Name', 'Part Number', 'SKU', 'Cost', 'Price', 'Product Category', 'Unit', 'Created By', 'Date Created', 'Status'] as const;
const SW_COLUMNS = ['Software Name', 'Product Code', 'Software Category', 'Version', 'Edition', 'Cost', 'Price', 'Created By', 'Date Created', 'Status'] as const;

const SORT_OPTIONS: SortOption[] = [
  { id: 'name-asc', label: 'Name (A-Z)' },
  { id: 'name-desc', label: 'Name (Z-A)' },
  { id: 'date-desc', label: 'Recently Created' },
  { id: 'date-asc', label: 'Oldest First' },
  { id: 'price-asc', label: 'Price (Low to High)' },
  { id: 'price-desc', label: 'Price (High to Low)' },
  { id: 'cost-asc', label: 'Cost (Low to High)' },
  { id: 'cost-desc', label: 'Cost (High to Low)' },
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
  actionLabel: string;
  onAction: () => void;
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
          <button type="button" onClick={onAction} className="rounded-lg bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d85b14]">
            {actionLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Products() {
  const store = useProductsStore();
  const [activeTab, setActiveTab] = useState<ActiveTab>('hardware');
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // Shared toolbar / table state
  const [search, setSearch] = useState('');
  const [hwCategory, setHwCategory] = useState<'All' | HardwareCategory>('All');
  const [swCategory, setSwCategory] = useState<'All' | SoftwareCategory>('All');
  const [swVersion, setSwVersion] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | ProductStatus>('All');
  const [sortField, setSortField] = useState<string>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const hwCols = useListColumns(HW_COLUMNS);
  const swCols = useListColumns(SW_COLUMNS);
  const { visible: visibleCols, toggle: toggleCol } = activeTab === 'hardware' ? hwCols : swCols;
  const TOOLBAR_COLUMNS = activeTab === 'hardware' ? HW_COLUMNS : SW_COLUMNS;
  const show = (c: string) => visibleCols.includes(c);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);

  // Modals / Drawers
  const [hwFormOpen, setHwFormOpen] = useState(false);
  const [editingHw, setEditingHw] = useState<HardwareProduct | null>(null);
  const [swFormOpen, setSwFormOpen] = useState(false);
  const [editingSw, setEditingSw] = useState<SoftwareProduct | null>(null);
  const [detailHw, setDetailHw] = useState<HardwareProduct | null>(null);
  const [detailSw, setDetailSw] = useState<SoftwareProduct | null>(null);

  const switchTab = (t: ActiveTab) => {
    setActiveTab(t);
    setSearch('');
    setSelectedIds([]);
    setPage(1);
    setRowMenuId(null);
  };

  const hwVersions = useMemo(
    () => Array.from(new Set(store.software.map((s) => s.version))),
    [store.software]
  );

  const filteredHw = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.hardware
      .filter((p) => {
        if (hwCategory !== 'All' && p.category !== hwCategory) return false;
        if (statusFilter !== 'All' && p.status !== statusFilter) return false;
        if (
          q &&
          !p.productName.toLowerCase().includes(q) &&
          !p.sku.toLowerCase().includes(q) &&
          !p.partNumber.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        if (sortField === 'price') return (a.price - b.price) * dir;
        if (sortField === 'cost') return (a.cost - b.cost) * dir;
        if (sortField === 'date') return a.dateCreated.localeCompare(b.dateCreated) * dir;
        return a.productName.localeCompare(b.productName) * dir;
      });
  }, [store.hardware, search, hwCategory, statusFilter, sortField, sortDir]);

  const filteredSw = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.software
      .filter((p) => {
        if (swCategory !== 'All' && p.category !== swCategory) return false;
        if (swVersion !== 'All' && p.version !== swVersion) return false;
        if (statusFilter !== 'All' && p.status !== statusFilter) return false;
        if (
          q &&
          !p.softwareName.toLowerCase().includes(q) &&
          !p.productCode.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        if (sortField === 'price') return (a.price - b.price) * dir;
        if (sortField === 'cost') return (a.cost - b.cost) * dir;
        if (sortField === 'date') return a.dateCreated.localeCompare(b.dateCreated) * dir;
        return a.softwareName.localeCompare(b.softwareName) * dir;
      });
  }, [store.software, search, swCategory, swVersion, statusFilter, sortField, sortDir]);

  const activeRows = activeTab === 'hardware' ? filteredHw : filteredSw;
  const totalPages = Math.max(1, Math.ceil(activeRows.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageRows = activeRows.slice((safePage - 1) * perPage, safePage * perPage);
  const pageIds = pageRows.map((r) => r.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleAll = () => {
    setSelectedIds(
      allOnPage
        ? selectedIds.filter((id) => !pageIds.includes(id))
        : Array.from(new Set([...selectedIds, ...pageIds]))
    );
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    try {
      const result: any = activeTab === 'hardware' ? await store.deleteHardware(selectedIds) : await store.deleteSoftware(selectedIds);
      notify(`${result?.archived_count ?? count} product(s) archived${result?.blocked?.length ? `; ${result.blocked.length} kept because they still have stock or open transfers.` : '.'}`);
      setSelectedIds([]);
    } catch (error) { notify(error instanceof Error ? error.message : 'Could not delete products.'); }
  };

  const resetFilters = () => {
    setSearch('');
    setHwCategory('All');
    setSwCategory('All');
    setSwVersion('All');
    setStatusFilter('All');
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg bg-[#003985] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          <CheckCircle2 size={15} className="text-[#ED691D]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header + Main Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#005e85] text-white">
            <Package className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">Products</h1>
            <p className="text-xs text-slate-500">
              Manage Hardware and Software products across Inventory, Purchase, Sales &amp; Projects
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'hardware' ? (
            <button
              type="button"
              onClick={() => {
                setEditingHw(null);
                setHwFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#d85a12]"
            >
              <Plus size={14} /> Add Hardware Product
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setEditingSw(null);
                setSwFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#d85a12]"
            >
              <Plus size={14} /> Add Software Product
            </button>
          )}
        </div>
      </div>

      {/* Hardware / Software Tabs */}
      <div className="flex items-center gap-6 border-b border-slate-200 px-1">
        <button
          type="button"
          onClick={() => switchTab('hardware')}
          className={`relative flex items-center gap-2 pb-2.5 text-xs font-semibold transition-colors ${activeTab === 'hardware' ? 'text-[#003985]' : 'text-slate-500 hover:text-[#003985]'
            }`}
        >
          <Box size={14} />
          <span>Hardware Products</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#003985]">
            {store.hardware.length}
          </span>
          {activeTab === 'hardware' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#ED691D]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => switchTab('software')}
          className={`relative flex items-center gap-2 pb-2.5 text-xs font-semibold transition-colors ${activeTab === 'software' ? 'text-[#003985]' : 'text-slate-500 hover:text-[#003985]'
            }`}
        >
          <Cpu size={14} />
          <span>Software Products</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#003985]">
            {store.software.length}
          </span>
          {activeTab === 'software' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#ED691D]" />
          )}
        </button>
      </div>

      {/* Toolbar (same as Contacts) */}
      <ListToolbar
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={activeTab === 'hardware' ? 'Search by Product Name, SKU or Part Number...' : 'Search by Software Name or Product Code...'}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onRefresh={() => {
          resetFilters();
          void store.refresh().then(() => notify('Products refreshed.')).catch((error) => notify(error instanceof Error ? error.message : 'Could not refresh products.'));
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
        filterTitle="Filter Products"
        filterFields={[
                ...(activeTab === 'hardware'
                  ? [
                    {
                      key: 'category',
                      label: 'Category',
                      value: hwCategory,
                      options: withAll('All Categories', HARDWARE_CATEGORIES),
                      onChange: (v: string) => {
                        setHwCategory(v as 'All' | HardwareCategory);
                        setPage(1);
                      },
                    },
                  ]
                  : [
                    {
                      key: 'category',
                      label: 'Category',
                      value: swCategory,
                      options: withAll('All Categories', SOFTWARE_CATEGORIES),
                      onChange: (v: string) => {
                        setSwCategory(v as 'All' | SoftwareCategory);
                        setPage(1);
                      },
                    },
                    {
                      key: 'version',
                      label: 'Version',
                      value: swVersion,
                      options: withAll('All Versions', hwVersions),
                      onChange: (v: string) => {
                        setSwVersion(v);
                        setPage(1);
                      },
                    },
                  ]),
                {
                  key: 'status',
                  label: 'Status',
                  value: statusFilter,
                  options: withAll('All Statuses', ['Active', 'Inactive']),
                  onChange: (v) => {
                    setStatusFilter(v as 'All' | ProductStatus);
                    setPage(1);
                  },
                },
        ]}
        onClearFilters={resetFilters}
        selectedCount={selectedIds.length}
        onDelete={() => setConfirmOpen(true)}
        onNotify={notify}
        itemCount={activeRows.length}
        entityPlural="products"
        entitySingular="product"
      />

      {/* Product Table */}
      <ViewFade viewKey={viewMode}>
      {viewMode === 'kanban' ? (
        <KanbanBoard<HardwareProduct | SoftwareProduct>
          columns={activeTab === 'hardware' ? HARDWARE_CATEGORIES : SOFTWARE_CATEGORIES}
          items={activeRows}
          getId={(p) => p.id}
          getColumn={(p) => p.category}
          selectedIds={selectedIds}
          onToggle={toggleOne}
          onOpen={(p) => ('productName' in p ? setDetailHw(p as HardwareProduct) : setDetailSw(p as SoftwareProduct))}
          renderCard={(p) => (
            <>
              <p className="text-sm font-semibold text-[#003985]">
                {'productName' in p ? p.productName : p.softwareName}
              </p>
              <p className="mt-0.5">{'productName' in p ? p.sku : `${p.productCode}, ${p.version}`}</p>
              <p className="mt-1.5 font-semibold text-slate-900">{formatMoney(p.price, p.currency)}</p>
              <p className="mt-0.5">{p.status}</p>
            </>
          )}
        />
      ) : (
        <div className="overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
          {activeRows.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <EmptyBoxIllustration size={84} />
              <p className="mt-2 text-sm font-semibold text-[#003985]">No products found</p>
              <p className="mt-1 text-xs text-slate-500">Try adjusting your search or filters.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              {activeTab === 'hardware' ? (
                <table className="w-full min-w-[1050px] text-xs">
                  <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                    <tr className="divide-x divide-[#D4D4D4]">
                      <th className="w-16 px-3 py-2.5 text-left">
                        <input type="checkbox" checked={allOnPage} onChange={toggleAll} aria-label="Select all" />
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
                      {show('Cost') && (
<th className="px-3 py-2.5 text-left">Cost</th>
)}
                      {show('Price') && (
<th className="px-3 py-2.5 text-left">Price</th>
)}
                      {show('Product Category') && (
<th className="px-3 py-2.5 text-left">Product Category</th>
)}
                      {show('Unit') && (
<th className="px-3 py-2.5 text-left">Unit</th>
)}
                      {show('Created By') && (
<th className="px-3 py-2.5 text-left">Created By</th>
)}
                      {show('Date Created') && (
<th className="px-3 py-2.5 text-left">Date Created</th>
)}
                      {show('Status') && (
<th className="px-3 py-2.5 text-left">Status</th>
)}
                      <th className="w-10 px-3 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {(pageRows as HardwareProduct[]).map((p) => {
                      const isSel = selectedIds.includes(p.id);
                      return (
                        <tr key={p.id} className={isSel ? 'bg-[#003985]/5' : 'hover:bg-[#F8FAFC]'}>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={isSel}
                                onChange={() => toggleOne(p.id)}
                                aria-label={`Select ${p.productName}`}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingHw(p);
                                  setHwFormOpen(true);
                                }}
                                title="Edit Product"
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                              >
                                <Pencil size={13} />
                              </button>
                            </div>
                          </td>
                          {show('Product Name') && (
<td className="px-3 py-2.5">
                            <button
                              type="button"
                              onClick={() => setDetailHw(p)}
                              className="font-semibold text-[#003985] hover:underline text-left"
                            >
                              {p.productName}
                            </button>
                          </td>
)}
                          {show('Part Number') && (
<td className="px-3 py-2.5 text-slate-600">{p.partNumber}</td>
)}
                          {show('SKU') && (
<td className="px-3 py-2.5 text-slate-600">{p.sku}</td>
)}
                          {show('Cost') && (
<td className="px-3 py-2.5 font-medium text-slate-700">{formatMoney(p.cost, p.currency)}</td>
)}
                          {show('Price') && (
<td className="px-3 py-2.5 font-semibold text-slate-900">{formatMoney(p.price, p.currency)}</td>
)}
                          {show('Product Category') && (
<td className="px-3 py-2.5 text-slate-600">{p.category}</td>
)}
                          {show('Unit') && (
<td className="px-3 py-2.5 text-slate-600">{p.unit}</td>
)}
                          {show('Created By') && (
<td className="px-3 py-2.5 text-slate-600">{p.createdBy}</td>
)}
                          {show('Date Created') && (
<td className="px-3 py-2.5 text-slate-600">{p.dateCreated}</td>
)}
                          {show('Status') && (
<td className="px-3 py-2.5">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${p.status === 'Active'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-200 text-slate-700'
                                }`}
                            >
                              {p.status}
                            </span>
                          </td>
)}
                          <td className="relative px-3 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setDetailHw(p)}
                                title="Product Details"
                                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                              >
                                <Info size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setRowMenuId(rowMenuId === p.id ? null : p.id)}
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                              >
                                <MoreVertical size={14} />
                              </button>
                            </div>
                            {rowMenuId === p.id && (
                              <div className="absolute right-6 top-8 z-30 w-36 rounded-lg border border-slate-200 bg-white py-1 text-left text-xs shadow-lg">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDetailHw(p);
                                    setRowMenuId(null);
                                  }}
                                  className="block w-full px-3 py-1.5 hover:bg-slate-50"
                                >
                                  View Details
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingHw(p);
                                    setHwFormOpen(true);
                                    setRowMenuId(null);
                                  }}
                                  className="block w-full px-3 py-1.5 hover:bg-slate-50"
                                >
                                  Edit Product
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next: ProductStatus = p.status === 'Active' ? 'Inactive' : 'Active';
                                    store.updateHardware(p.id, { status: next });
                                    notify(`${p.productName} marked ${next}.`);
                                    setRowMenuId(null);
                                  }}
                                  className="block w-full px-3 py-1.5 text-[#ED691D] hover:bg-slate-50"
                                >
                                  {p.status === 'Active' ? 'Deactivate' : 'Activate'}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <table className="w-full min-w-[1050px] text-xs">
                  <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                    <tr className="divide-x divide-[#D4D4D4]">
                      <th className="w-16 px-3 py-2.5 text-left">
                        <input type="checkbox" checked={allOnPage} onChange={toggleAll} aria-label="Select all" />
                      </th>
                      {show('Software Name') && (
<th className="px-3 py-2.5 text-left">Software Name</th>
)}
                      {show('Product Code') && (
<th className="px-3 py-2.5 text-left">Product Code</th>
)}
                      {show('Software Category') && (
<th className="px-3 py-2.5 text-left">Software Category</th>
)}
                      {show('Version') && (
<th className="px-3 py-2.5 text-left">Version</th>
)}
                      {show('Edition') && (
<th className="px-3 py-2.5 text-left">Edition</th>
)}
                      {show('Cost') && (
<th className="px-3 py-2.5 text-left">Cost</th>
)}
                      {show('Price') && (
<th className="px-3 py-2.5 text-left">Price</th>
)}
                      {show('Created By') && (
<th className="px-3 py-2.5 text-left">Created By</th>
)}
                      {show('Date Created') && (
<th className="px-3 py-2.5 text-left">Date Created</th>
)}
                      {show('Status') && (
<th className="px-3 py-2.5 text-left">Status</th>
)}
                      <th className="w-10 px-3 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {(pageRows as SoftwareProduct[]).map((p) => {
                      const isSel = selectedIds.includes(p.id);
                      return (
                        <tr key={p.id} className={isSel ? 'bg-[#003985]/5' : 'hover:bg-[#F8FAFC]'}>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={isSel}
                                onChange={() => toggleOne(p.id)}
                                aria-label={`Select ${p.softwareName}`}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSw(p);
                                  setSwFormOpen(true);
                                }}
                                title="Edit Software"
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                              >
                                <Pencil size={13} />
                              </button>
                            </div>
                          </td>
                          {show('Software Name') && (
<td className="px-3 py-2.5">
                            <button
                              type="button"
                              onClick={() => setDetailSw(p)}
                              className="font-semibold text-[#003985] hover:underline text-left"
                            >
                              {p.softwareName}
                            </button>
                          </td>
)}
                          {show('Product Code') && (
<td className="px-3 py-2.5 text-slate-600">{p.productCode}</td>
)}
                          {show('Software Category') && (
<td className="px-3 py-2.5 text-slate-600">{p.category}</td>
)}
                          {show('Version') && (
<td className="px-3 py-2.5 text-slate-700">{p.version}</td>
)}
                          {show('Edition') && (
<td className="px-3 py-2.5 text-slate-700">{p.edition}</td>
)}
                          {show('Cost') && (
<td className="px-3 py-2.5 font-medium text-slate-700">{formatMoney(p.cost, p.currency)}</td>
)}
                          {show('Price') && (
<td className="px-3 py-2.5 font-semibold text-slate-900">{formatMoney(p.price, p.currency)}</td>
)}
                          {show('Created By') && (
<td className="px-3 py-2.5 text-slate-600">{p.createdBy}</td>
)}
                          {show('Date Created') && (
<td className="px-3 py-2.5 text-slate-600">{p.dateCreated}</td>
)}
                          {show('Status') && (
<td className="px-3 py-2.5">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${p.status === 'Active'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-200 text-slate-700'
                                }`}
                            >
                              {p.status}
                            </span>
                          </td>
)}
                          <td className="relative px-3 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setDetailSw(p)}
                                title="Software Details"
                                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                              >
                                <Info size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setRowMenuId(rowMenuId === p.id ? null : p.id)}
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                              >
                                <MoreVertical size={14} />
                              </button>
                            </div>
                            {rowMenuId === p.id && (
                              <div className="absolute right-6 top-8 z-30 w-36 rounded-lg border border-slate-200 bg-white py-1 text-left text-xs shadow-lg">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDetailSw(p);
                                    setRowMenuId(null);
                                  }}
                                  className="block w-full px-3 py-1.5 hover:bg-slate-50"
                                >
                                  View Details
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSw(p);
                                    setSwFormOpen(true);
                                    setRowMenuId(null);
                                  }}
                                  className="block w-full px-3 py-1.5 hover:bg-slate-50"
                                >
                                  Edit Software
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next: ProductStatus = p.status === 'Active' ? 'Inactive' : 'Active';
                                    store.updateSoftware(p.id, { status: next });
                                    notify(`${p.softwareName} marked ${next}.`);
                                    setRowMenuId(null);
                                  }}
                                  className="block w-full px-3 py-1.5 text-[#ED691D] hover:bg-slate-50"
                                >
                                  {p.status === 'Active' ? 'Deactivate' : 'Activate'}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-2.5 text-xs text-slate-600">
            <span>
              Showing {activeRows.length === 0 ? 0 : (safePage - 1) * perPage + 1}–
              {Math.min(safePage * perPage, activeRows.length)} of {activeRows.length} products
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
          message={`${selectedIds.length} product(s) will be permanently deleted.`}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => {
            handleBulkDelete();
            setConfirmOpen(false);
          }}
        />
      )}

      {/* Hardware Form Modal */}
      {hwFormOpen && (
        <HardwareFormModal
          initial={editingHw}
          onClose={() => {
            setHwFormOpen(false);
            setEditingHw(null);
          }}
          onSave={async (data) => {
            if (editingHw) {
              try { await store.updateHardware(editingHw.id, data); notify('Hardware product updated.'); setHwFormOpen(false); setEditingHw(null); }
              catch (error) { notify(error instanceof Error ? error.message : 'Could not update product.'); }
            } else {
              try { await store.addHardware(data); notify('Hardware product added.'); setHwFormOpen(false); }
              catch (error) { notify(error instanceof Error ? error.message : 'Could not add product.'); }
            }
          }}
        />
      )}

      {/* Software Form Modal */}
      {swFormOpen && (
        <SoftwareFormModal
          initial={editingSw}
          onClose={() => {
            setSwFormOpen(false);
            setEditingSw(null);
          }}
          onSave={async (data) => {
            if (editingSw) {
              try { await store.updateSoftware(editingSw.id, data); notify('Software product updated.'); setSwFormOpen(false); setEditingSw(null); }
              catch (error) { notify(error instanceof Error ? error.message : 'Could not update product.'); }
            } else {
              try { await store.addSoftware(data); notify('Software product added.'); setSwFormOpen(false); }
              catch (error) { notify(error instanceof Error ? error.message : 'Could not add product.'); }
            }
          }}
        />
      )}

      {/* Hardware details popup */}
      {detailHw && (
        <DetailModal
          title={detailHw.productName}
          subtitle={`${detailHw.partNumber} · ${detailHw.sku} · ${detailHw.category}`}
          badge={detailHw.status}
          width="max-w-xl"
          actionLabel="Edit Product"
          onClose={() => setDetailHw(null)}
          onAction={() => {
            setDetailHw(null);
            setEditingHw(detailHw);
            setHwFormOpen(true);
          }}
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile tone="blue" label="Selling price" value={formatMoney(detailHw.price, detailHw.currency)} />
            <StatTile tone="orange" label="Cost" value={formatMoney(detailHw.cost, detailHw.currency)} />
            <StatTile tone="green" label="Available stock" value={`${getAvailableStock(detailHw)} ${detailHw.unit}`} />
            <StatTile tone="amber" label="Stock status" value={getStockStatus(detailHw)} />
            <StatTile tone="blue" label="Tax rate" value={`${detailHw.taxRate}%`} />
            <StatTile tone="blue" label="Unit" value={detailHw.unit} />
          </div>
          {detailHw.description && (
            <div>
              <h3 className="mb-1 font-bold text-[#003985]">Description</h3>
              <p className="text-slate-600">{detailHw.description}</p>
            </div>
          )}
          <div>
            <h3 className="mb-1.5 font-bold text-[#003985]">Warehouse-wise Stock</h3>
            <div className="space-y-1.5">
              {detailHw.warehouseStock.map((w) => (
                <div key={w.warehouse} className="flex items-center justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2.5">
                  <span>{w.warehouse}</span>
                  <span className="font-bold text-[#003985]">{w.quantity} {detailHw.unit}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3 className="mb-1.5 font-bold text-[#003985]">Project Material Usage</h3>
            {detailHw.projectUsage.length === 0 ? (
              <p className="text-slate-400">No project allocations yet.</p>
            ) : (
              detailHw.projectUsage.map((u) => (
                <div key={u.project} className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2.5">
                  <div className="font-semibold text-slate-800">{u.project}</div>
                  <div className="text-[11px] text-slate-500">
                    Required: {u.required} · Reserved: {u.reserved} · Consumed: {u.consumed}
                  </div>
                </div>
              ))
            )}
          </div>
        </DetailModal>
      )}

      {/* Software details popup */}
      {detailSw && (
        <DetailModal
          title={detailSw.softwareName}
          subtitle={`${detailSw.productCode} · ${detailSw.version} (${detailSw.edition})`}
          badge={detailSw.status}
          width="max-w-xl"
          actionLabel="Edit Software"
          onClose={() => setDetailSw(null)}
          onAction={() => {
            setDetailSw(null);
            setEditingSw(detailSw);
            setSwFormOpen(true);
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <StatTile tone="blue" label="Selling price" value={formatMoney(detailSw.price, detailSw.currency)} />
            <StatTile tone="orange" label="Cost" value={formatMoney(detailSw.cost, detailSw.currency)} />
          </div>
          <p className="text-slate-500">
            Category: <strong className="text-[#003985]">{detailSw.category}</strong>
          </p>
          {detailSw.description && (
            <div>
              <h3 className="mb-1 font-bold text-[#003985]">Description</h3>
              <p className="text-slate-600">{detailSw.description}</p>
            </div>
          )}
          {detailSw.url && (
            <div>
              <h3 className="mb-1 font-bold text-[#003985]">Product URL</h3>
              <a href={detailSw.url} target="_blank" rel="noreferrer" className="text-[#0176D3] hover:underline">
                {detailSw.url}
              </a>
            </div>
          )}
          <div>
            <h3 className="mb-1.5 font-bold text-[#003985]">Related Projects</h3>
            {detailSw.relatedProjects.length === 0 ? (
              <p className="text-slate-400">No related projects yet.</p>
            ) : (
              detailSw.relatedProjects.map((rp) => (
                <div key={rp.project} className="flex items-center justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2.5">
                  <span>{rp.project}</span>
                  <span className="font-semibold text-[#003985]">{rp.licenseCount} licence(s)</span>
                </div>
              ))
            )}
          </div>
        </DetailModal>
      )}
    </div>
  );
}

function HardwareFormModal({
  initial,
  onClose,
  onSave,
}: {
  initial: HardwareProduct | null;
  onClose: () => void;
  onSave: (
    data: Omit<HardwareProduct, 'id' | 'dateCreated' | 'createdBy' | 'warehouseStock' | 'purchaseHistory' | 'salesHistory' | 'projectUsage' | 'minimumStock' | 'reservedStock'>,
  ) => void | Promise<void>;
}) {
  const [productName, setProductName] = useState(initial?.productName ?? '');
  const [partNumber, setPartNumber] = useState(initial?.partNumber ?? '');
  const [sku, setSku] = useState(initial?.sku ?? '');
  const [category, setCategory] = useState<HardwareCategory>(initial?.category ?? 'Printers');
  const [productType, setProductType] = useState<'Good' | 'Service' | ''>(initial?.productType ?? '');
  const [currency, setCurrency] = useState<ProductCurrency>(initial?.currency ?? 'INR');
  const [cost, setCost] = useState(String(initial?.cost ?? 0));
  const [price, setPrice] = useState(String(initial?.price ?? 0));
  const [unit, setUnit] = useState<HardwareUnit>(initial?.unit ?? 'Piece');
  const [taxRate, setTaxRate] = useState(initial?.taxRate ?? 18);
  const [contact, setContact] = useState(initial?.contact ?? '');
  const [contactNumber, setContactNumber] = useState(initial?.contactNumber ?? '');
  const [url, setUrl] = useState(initial?.url ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [status, setStatus] = useState<ProductStatus>(initial?.status ?? 'Active');

  const [saving, setSaving] = useState(false);
  const submit = async () => {
    if (!productName.trim() || !productType || Number(price) < 0 || Number(cost) < 0) return;
    setSaving(true);
    try { await onSave(
      {
        productName: productName.trim(),
        partNumber: partNumber.trim(),
        sku: sku.trim(),
        category,
        productType,
        currency,
        cost: Number(cost) || 0,
        price: Number(price) || 0,
        unit,
        taxRate,
        contact,
        contactNumber,
        url: url.trim(),
        description: description.trim(),
        status,
      }
    ); } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void submit();
        }}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-[#003985]">
            {initial ? 'Edit Hardware Product' : 'Add Hardware Product'}
          </h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X size={16} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls}>Product Name *</label>
            <input required value={productName} onChange={(e) => setProductName(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Part Number</label>
            <input value={partNumber} onChange={(e) => setPartNumber(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>SKU</label>
            <input value={sku} onChange={(e) => setSku(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Product Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value as HardwareCategory)} className={inputCls}>
              {HARDWARE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Product Type *</label>
            <select required value={productType} onChange={(e) => setProductType(e.target.value as 'Good' | 'Service' | '')} className={inputCls}>
              <option value="">Select product type</option><option value="Good">Good</option><option value="Service">Service</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Currency</label>
            <select value={currency} onChange={(e) => setCurrency(e.target.value as ProductCurrency)} className={inputCls}>
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Unit</label>
            <select value={unit} onChange={(e) => setUnit(e.target.value as HardwareUnit)} className={inputCls}>
              {HARDWARE_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Cost</label>
            <input type="number" min="0" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Price *</label>
            <input required type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Tax Rate (%)</label>
            <select value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} className={inputCls}>
              {TAX_RATES.map((t) => <option key={t} value={t}>{t}%</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Contact</label>
            <input value={contact} onChange={(e) => setContact(e.target.value)} pattern="[A-Za-z][A-Za-z .'-]*" title="Enter a name using letters, spaces, apostrophes, periods, or hyphens" className={inputCls} placeholder="Contact name (optional)" />
          </div>
          <div>
            <label className={labelCls}>Contact Number</label>
            <input type="tel" inputMode="numeric" pattern="[0-9]{10}" minLength={10} maxLength={10} title="Enter a 10-digit mobile number" value={contactNumber} onChange={(e) => setContactNumber(e.target.value.replace(/\D/g, '').slice(0, 10))} className={inputCls} placeholder="10-digit number (optional)" />
          </div>
          <div>
            <label className={labelCls}>URL</label>
            <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as ProductStatus)} className={inputCls}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Description</label>
            <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="rounded-lg bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d85a12] disabled:opacity-60">
            Save
          </button>
        </div>
      </form>
    </div>
  );
}

function SoftwareFormModal({
  initial,
  onClose,
  onSave,
}: {
  initial: SoftwareProduct | null;
  onClose: () => void;
  onSave: (
    data: Omit<SoftwareProduct, 'id' | 'dateCreated' | 'createdBy' | 'relatedSales' | 'relatedProjects'>,
  ) => void | Promise<void>;
}) {
  const [softwareName, setSoftwareName] = useState(initial?.softwareName ?? SOFTWARE_NAMES[0]);
  const [productCode, setProductCode] = useState(initial?.productCode ?? '');
  const [category, setCategory] = useState<SoftwareCategory>(initial?.category ?? 'OCR/OCV Inspection');
  const [version, setVersion] = useState(initial?.version ?? 'v1.0');
  const [edition, setEdition] = useState(initial?.edition ?? SOFTWARE_EDITIONS[0]);
  const [currency, setCurrency] = useState<ProductCurrency>(initial?.currency ?? 'INR');
  const [cost, setCost] = useState(String(initial?.cost ?? 0));
  const [price, setPrice] = useState(String(initial?.price ?? 0));
  const [contact, setContact] = useState(initial?.contact ?? '');
  const [contactNumber, setContactNumber] = useState(initial?.contactNumber ?? '');
  const [url, setUrl] = useState(initial?.url ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [status, setStatus] = useState<ProductStatus>(initial?.status ?? 'Active');

  const [saving, setSaving] = useState(false);
  const submit = async () => {
    if (!softwareName.trim() || Number(price) < 0 || Number(cost) < 0) return;
    setSaving(true);
    try { await onSave(
      {
        softwareName: softwareName.trim(),
        productCode: productCode.trim(),
        category,
        version: version.trim(),
        edition: edition.trim(),
        currency,
        cost: Number(cost) || 0,
        price: Number(price) || 0,
        contact,
        contactNumber,
        url: url.trim(),
        description: description.trim(),
        status,
      }
    ); } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void submit();
        }}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-[#003985]">
            {initial ? 'Edit Software Product' : 'Add Software Product'}
          </h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X size={16} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Software Name *</label>
            <select value={softwareName} onChange={(e) => setSoftwareName(e.target.value)} className={inputCls}>
              {SOFTWARE_NAMES.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Product Code</label>
            <input value={productCode} onChange={(e) => setProductCode(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Software Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value as SoftwareCategory)} className={inputCls}>
              {SOFTWARE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Product Version</label>
            <input value={version} onChange={(e) => setVersion(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Edition</label>
            <select value={edition} onChange={(e) => setEdition(e.target.value)} className={inputCls}>
              {SOFTWARE_EDITIONS.map((ed) => <option key={ed} value={ed}>{ed}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Currency</label>
            <select value={currency} onChange={(e) => setCurrency(e.target.value as ProductCurrency)} className={inputCls}>
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Cost</label>
            <input type="number" min="0" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Price *</label>
            <input required type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Contact</label>
            <input value={contact} onChange={(e) => setContact(e.target.value)} pattern="[A-Za-z][A-Za-z .'-]*" title="Enter a name using letters, spaces, apostrophes, periods, or hyphens" className={inputCls} placeholder="Contact name (optional)" />
          </div>
          <div>
            <label className={labelCls}>Contact Number</label>
            <input type="tel" inputMode="numeric" pattern="[0-9]{10}" minLength={10} maxLength={10} title="Enter a 10-digit mobile number" value={contactNumber} onChange={(e) => setContactNumber(e.target.value.replace(/\D/g, '').slice(0, 10))} className={inputCls} placeholder="10-digit number (optional)" />
          </div>
          <div>
            <label className={labelCls}>Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as ProductStatus)} className={inputCls}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>URL</label>
            <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Description</label>
            <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="rounded-lg bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d85a12] disabled:opacity-60">
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
