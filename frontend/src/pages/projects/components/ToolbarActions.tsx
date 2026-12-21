import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Columns3,
  ArrowUpDown,
  Check,
  ChevronDown,
  Filter,
  LayoutGrid,
  List,
  MoreVertical,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';

/**
 * Shared toolbar buttons used on the Accounts page:
 * [grid/list toggle ▾] [Refresh] [Sort ▾] [⋮ → Delete / Filter]
 *
 * Put this file next to `ui.tsx` (src/.../components/ToolbarActions.tsx).
 */

export interface SortChoice<T extends string = string> {
  value: T;
  label: string;
}

export interface ViewToggle {
  /** true while the list/table view is showing (the button then shows the grid icon). */
  isList: boolean;
  title: string;
  onToggle: () => void;
}

interface ToolbarActionsProps<T extends string = string> {
  viewToggle?: ViewToggle;
  onRefresh: () => void;
  sortOptions?: SortChoice<T>[];
  sortValue?: T;
  onSort?: (value: T) => void;
  /** Number of rows ticked in the table. Shown next to Delete. */
  selectedCount: number;
  /** Called only when at least one row is selected. */
  onDelete: () => void;
  /** Called when Delete is clicked with nothing selected (show a toast here). */
  onNothingSelected?: () => void;
  filterTitle?: string;
  /** Contents of the filter dropdown. The Filter menu item is hidden when omitted. */
  filterPanel?: ReactNode;
  filterActive?: boolean;
  onClearFilters?: () => void;
}

type MenuName = 'sort' | 'more' | 'filter';

const outlineBtn =
  'inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F3F3F3]';

export function ToolbarActions<T extends string = string>({
  viewToggle,
  onRefresh,
  sortOptions,
  sortValue,
  onSort,
  selectedCount,
  onDelete,
  onNothingSelected,
  filterTitle = 'Filter',
  filterPanel,
  filterActive = false,
  onClearFilters,
}: ToolbarActionsProps<T>) {
  const [open, setOpen] = useState<MenuName | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);

  // Close any open menu on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent): void => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const refresh = (): void => {
    if (refreshing) return;
    setRefreshing(true);
    timer.current = window.setTimeout(() => {
      onRefresh();
      setRefreshing(false);
    }, 700);
  };

  return (
    <div ref={rootRef} className="flex flex-wrap items-center gap-2">
      {viewToggle && (
        <button
          type="button"
          onClick={viewToggle.onToggle}
          title={viewToggle.title}
          aria-label={viewToggle.title}
          className={outlineBtn}
        >
          {viewToggle.isList ? <LayoutGrid size={14} /> : <List size={14} />}
          <ChevronDown size={13} />
        </button>
      )}

      <button type="button" onClick={refresh} className={`group ${outlineBtn}`}>
        <RefreshCw
          size={14}
          className={`h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180 ${refreshing ? 'animate-spin' : ''}`}
        />
        Refresh
      </button>
            <button type="button" title="Columns" aria-label="Columns" className="inline-flex items-center justify-center rounded-md border border-[#D4D4D4] bg-white p-2 text-[#003985] hover:bg-[#F3F3F3]"><Columns3 size={14} /></button>

      {sortOptions && onSort && (
        <div
          className="relative"
          onMouseEnter={() => setOpen('sort')}
          onMouseLeave={() => setOpen((o) => (o === 'sort' ? null : o))}
        >
          <button type="button" onClick={() => setOpen('sort')} className={outlineBtn}>
            <ArrowUpDown size={14} />
            Sort
            <ChevronDown size={13} />
          </button>
          {open === 'sort' && (
            <div className="absolute right-0 top-full z-30 mt-1.5 w-60 rounded-lg border border-[#D4D4D4] bg-white py-1 shadow-lg before:absolute before:-top-2 before:left-0 before:h-2 before:w-full before:content-['']">
              {sortOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onSort(opt.value);
                    setOpen(null);
                  }}
                  className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-xs ${
                    sortValue === opt.value
                      ? 'bg-[#003985]/10 font-semibold text-[#003985]'
                      : 'text-slate-700 hover:bg-[#F3F3F3]'
                  }`}
                >
                  <span>{opt.label}</span>
                  {sortValue === opt.value && <Check size={13} />}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Three-dots menu: Delete + Filter */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((o) => (o === 'more' ? null : 'more'))}
          title="More options"
          aria-label="More options"
          className={`inline-flex items-center justify-center rounded-md border px-2.5 py-2 text-xs font-medium ${
            filterActive || selectedCount > 0
              ? 'border-[#003985] bg-[#003985]/5 text-[#003985]'
              : 'border-[#D4D4D4] bg-white text-slate-700 hover:bg-[#F3F3F3]'
          }`}
        >
          <MoreVertical size={15} />
        </button>

        {open === 'more' && (
          <div className="absolute right-0 z-30 mt-1.5 w-48 overflow-hidden rounded-xl border border-[#D4D4D4] bg-white py-1 shadow-xl">
            <button
              type="button"
              onClick={() => {
                setOpen(null);
                if (selectedCount === 0) {
                  onNothingSelected?.();
                  return;
                }
                onDelete();
              }}
              className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium ${
                selectedCount > 0 ? 'text-red-600 hover:bg-red-50' : 'text-slate-400 hover:bg-[#F3F3F3]'
              }`}
            >
              <Trash2 size={14} />
              <span>Delete{selectedCount > 0 ? ` (${selectedCount})` : ''}</span>
            </button>
            {filterPanel && (
              <button
                type="button"
                onClick={() => setOpen('filter')}
                className="flex w-full items-center gap-2.5 border-t border-[#F1F1F1] px-3.5 py-2 text-left text-xs font-medium text-[#003985] hover:bg-[#F3F3F3]"
              >
                <Filter size={14} />
                <span>Filter</span>
              </button>
            )}
          </div>
        )}

        {open === 'filter' && filterPanel && (
          <div className="absolute right-0 z-30 mt-1.5 w-[min(20rem,calc(100vw-2rem))] rounded-lg border border-[#D4D4D4] bg-white p-4 text-xs shadow-xl">
            <div className="mb-3 flex items-center justify-between border-b border-[#D4D4D4] pb-2">
              <span className="text-xs font-bold text-[#003985]">{filterTitle}</span>
              <button
                type="button"
                onClick={() => setOpen(null)}
                aria-label="Close"
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={14} />
              </button>
            </div>

            {filterPanel}

            <div className="mt-4 flex items-center justify-between border-t border-[#F1F1F1] pt-3">
              <button
                type="button"
                onClick={() => onClearFilters?.()}
                className="text-xs font-bold text-[#003985] hover:underline"
              >
                Clear Filters
              </button>
              <button
                type="button"
                onClick={() => setOpen(null)}
                className="rounded-md bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#d65b15]"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
