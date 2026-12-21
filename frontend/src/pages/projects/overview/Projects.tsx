import { useEffect, useMemo, useRef, useState, useCallback, type ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FolderKanban,
  Info,
  PauseCircle,
  Pencil,
  Plus,
  PlayCircle,
  Upload,
  X,
  ArrowUpDown,
  Check,
  ChevronDown,
  Columns3,
  Filter,
  LayoutGrid,
  List,
  MoreVertical,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { ACCOUNTS, EMPLOYEES, PRIORITIES, PROJECT_STATUSES, PROJECT_TYPES, SORT_LABELS, STATUS_COLOR } from '../constants';
import type { ProjectFormValues, ProjectsStore } from '../store';
import type { Priority, Project, ProjectStatus, ProjectType, SortOption, Task } from '../types';
import { downloadFile, exportTable, fmtDate, formatINR, isNumeric, isProjectOverdue, parseCsv, parseDateInput, priorityBadge, projectProgress, statusBadge, toCsv, todayISO } from '../utils';
import {
  Avatar,
  Badge,
  btnOutline,
  btnPrimary,
  EmptyState,
  linkBtn,
  Modal,
  Pagination,
  ProgressBar,
  type Confirm,
  type Notify,
} from '../components/ui';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';

/* ───────────── Toolbar (same design + behaviour as the Contacts page) ───────────── */

type ViewToggle = { isList: boolean; title: string; onToggle: () => void };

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

/** Column picker dropdown: search box + checkbox list + footer. */
function CheckPanel({
  open, label, options, selected, onToggle, footer, pos,
}: {
  open: boolean; label: string; options: { id: string; label: string }[]; selected: string[];
  onToggle: (id: string) => void; footer?: ReactNode; pos: string;
}) {
  const [q, setQ] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) searchRef.current?.focus();
    else setQ('');
  }, [open]);
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase()));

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

      <div role="listbox" aria-multiselectable="true" className="max-h-72 space-y-0.5 overflow-y-auto p-1.5 [scrollbar-width:thin]">
        {shown.length === 0 && <p className="px-3 py-4 text-center text-xs text-slate-400">No matches found</p>}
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
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors duration-150 ${on ? 'border-[#0176D3] bg-[#0176D3] text-white' : 'border-[#C9C9C9] bg-white'
                  }`}
              >
                {on && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <span className="truncate">{o.label}</span>
            </button>
          );
        })}
      </div>

      {footer && <div className="flex items-center justify-between border-t border-[#ECEBEA] px-3 py-2 text-xs">{footer}</div>}
    </div>
  );
}

function ColumnsMenu({
  columns, visible, onToggle,
}: {
  columns: readonly string[]; visible: string[]; onToggle: (label: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const hidden = visible.length < columns.length;
  const options = columns.map((c) => ({ id: c, label: c }));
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
        className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium ${ANIM} ${open || hidden
          ? 'border-[#003985] bg-[#E6F1FB] text-[#003985]'
          : 'border-[#D4D4D4] bg-white text-slate-700 hover:bg-[#F3F3F3]'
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
            <span className="text-slate-500">{visible.length} of {columns.length} shown</span>
            {hidden && (
              <button
                type="button"
                onClick={() => columns.filter((c) => !visible.includes(c)).forEach(onToggle)}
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

/** Column visibility: at least one column stays visible, original order is kept when re-showing. */
function useListColumns(all: readonly string[]) {
  const [visible, setVisible] = useState<string[]>([...all]);
  const toggle = useCallback(
    (label: string) =>
      setVisible((prev) => {
        if (prev.includes(label)) return prev.length > 1 ? prev.filter((c) => c !== label) : prev;
        return all.filter((c) => c === label || prev.includes(c));
      }),
    [all],
  );
  return { visible, toggle };
}

function ListToolbar<T extends string>({
  searchValue, onSearchChange, searchPlaceholder = 'Search this list...',
  leftSlot, rightSlot, viewToggle, onRefresh,
  columns, visibleColumns, onToggleColumn,
  sortOptions, sortValue, onSort,
  selectedCount, onDelete, onNothingSelected,
  filterTitle, filterActive, onClearFilters, filterPanel,
  itemCount, entityPlural = 'items',
}: {
  searchValue: string;
  onSearchChange: (v: string) => void;
  searchPlaceholder?: string;
  leftSlot?: ReactNode;
  rightSlot?: ReactNode;
  viewToggle?: ViewToggle;
  onRefresh: () => void;
  columns?: readonly string[];
  visibleColumns?: string[];
  onToggleColumn?: (label: string) => void;
  sortOptions: { value: T; label: string }[];
  sortValue: T;
  onSort: (v: T) => void;
  selectedCount: number;
  onDelete: () => void;
  onNothingSelected?: () => void;
  filterTitle: string;
  filterActive: boolean;
  onClearFilters: () => void;
  filterPanel: ReactNode;
  itemCount?: number;
  entityPlural?: string;
}) {
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState('Updated a few seconds ago');

  const sortRef = useDismiss(showSortMenu, () => setShowSortMenu(false));
  const moreRef = useDismiss(showMoreMenu || showFilterPanel, () => {
    setShowMoreMenu(false);
    setShowFilterPanel(false);
  });

  const hasActiveFilters = searchValue.trim() !== '' || filterActive;
  const sortLabel = sortOptions.find((o) => o.value === sortValue)?.label ?? sortOptions[0]?.label;

  const triggerRefresh = () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setTimeout(() => {
      onRefresh();
      setLastUpdatedLabel('Updated just now');
      setIsRefreshing(false);
    }, 700);
  };

  const searchBox = (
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
  );

  return (
    <div>
      {itemCount !== undefined && (
        <p className="mt-1 text-xs text-[#5C5C5C]">
          {itemCount} items &bull; Sorted by {sortLabel} &bull; Filtered by{' '}
          {filterActive ? 'Custom filters' : `All ${entityPlural}`} &bull; {lastUpdatedLabel}
        </p>
      )}

      <div className="mt-3 flex flex-col gap-3 rounded-lg border border-[#D4D4D4] bg-white px-3 py-3 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4">
        {leftSlot ? (
          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-1">
            {leftSlot}
            {searchBox}
          </div>
        ) : (
          searchBox
        )}

        <div className="flex flex-wrap items-center gap-2">
          {rightSlot}

          {viewToggle && (
            <div className="relative inline-flex rounded-md border border-[#D4D4D4] bg-white p-0.5">
              <span
                aria-hidden="true"
                className={`absolute left-0.5 top-0.5 h-[calc(100%-4px)] w-[calc(50%-2px)] rounded-[4px] bg-[#003985] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${viewToggle.isList ? 'translate-x-0' : 'translate-x-full'}`}
              />
              <button
                type="button"
                onClick={() => { if (!viewToggle.isList) viewToggle.onToggle(); }}
                title="List View"
                aria-pressed={viewToggle.isList}
                className={`relative z-10 inline-flex w-[88px] items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors duration-300 ${viewToggle.isList ? 'text-white' : 'text-[#003985] hover:text-[#005e85]'}`}
              >
                <List size={14} />
                List
              </button>
              <button
                type="button"
                onClick={() => { if (viewToggle.isList) viewToggle.onToggle(); }}
                title="Kanban View"
                aria-pressed={!viewToggle.isList}
                className={`relative z-10 inline-flex w-[88px] items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors duration-300 ${!viewToggle.isList ? 'text-white' : 'text-[#003985] hover:text-[#005e85]'}`}
              >
                <LayoutGrid size={14} />
                Kanban
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={triggerRefresh}
            title="Refresh"
            className={`group inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F3F3F3] ${ANIM}`}
          >
            <RefreshCw className={`h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {columns && visibleColumns && onToggleColumn && (
            <ColumnsMenu columns={columns} visible={visibleColumns} onToggle={onToggleColumn} />
          )}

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
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onSort(opt.value);
                      setShowSortMenu(false);
                    }}
                    className={`block w-full px-3 py-1.5 text-left text-xs ${sortValue === opt.value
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
                      onNothingSelected?.();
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
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowFilterPanel(true);
                  }}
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
                <div className="text-xs">{filterPanel}</div>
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
                    onClick={() => setShowFilterPanel(false)}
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

const PROJECT_COLUMNS = ['Project', 'Customer', 'Type', 'Priority', 'Manager', 'Deadline', 'Budget', 'Progress', 'Status'] as const;


interface KpiCardProps {
  label: string;
  value: number | string;
  bg: string;
  fg: string;
  Icon: LucideIcon;
  active?: boolean;
  onClick?: () => void;
}

/** Same design and hover animation as the summary cards in Employees.tsx. */
function KpiCard({ label, value, bg, fg, Icon, active = false, onClick }: KpiCardProps) {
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

interface Props {
  store: ProjectsStore;
  notify: Notify;
  onOpenProject: (id: string) => void;
  onOpenAccount: (name: string) => void;
  onNew: (status?: ProjectStatus) => void;
  /** Optional custom confirm dialog. Falls back to window.confirm. */
  confirm?: Confirm;
  showImport: boolean;
  setShowImport: (v: boolean) => void;
  showExport: boolean;
  setShowExport: (v: boolean) => void;
}

export function OverviewTab({
  store, notify, onOpenProject, onOpenAccount, onNew, confirm,
  showImport, setShowImport, showExport, setShowExport,
}: Props) {
  const [view, setView] = useState<'list' | 'kanban'>('list');
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [selected, setSelected] = useState<string[]>([]);

  const { projects, tasks } = store;
  const filtered = useMemo(() => applyFilters(projects, filters), [projects, filters]);

  // Drop selections that no longer exist or are filtered out.
  useEffect(() => {
    setSelected((s) => s.filter((id) => filtered.some((p) => p.id === id)));
  }, [filtered]);

  const count = (s: ProjectStatus): number => projects.filter((p) => p.status === s).length;
  const overdue = projects.filter(isProjectOverdue).length;
  const setStatusFilter = (s: Filters['status']): void =>
    setFilters((f) => ({ ...f, status: f.status === s ? 'All' : s }));

  const move = (id: string, status: ProjectStatus): void => {
    const p = projects.find((x) => x.id === id);
    if (!p || p.status === status) return;
    store.changeProjectStatus(id, status);
    notify(`"${p.name}" moved to ${status}.`);
  };

  const deleteSelected = (): void => {
    // Uses store.deleteProjects(ids) when the store provides it (same idea as store.deleteTasks).
    const api = store as unknown as { deleteProjects?: (ids: string[]) => void };
    if (!api.deleteProjects) {
      notify('Delete is not available for projects yet.', 'error');
      return;
    }
    const ids = [...selected];
    const run = (): void => {
      api.deleteProjects?.(ids);
      setSelected([]);
      notify(`${ids.length} project(s) deleted.`);
    };
    const message = `Delete ${ids.length} selected project(s)?`;
    if (confirm) confirm(message, run);
    else if (window.confirm(message)) run();
  };

  const importRows = (rows: Parameters<ProjectsStore['addProject']>[0][]): void => {
    rows.forEach((r) => store.addProject(r));
    notify(`${rows.length} project(s) imported.`);
  };

  const projCols = useListColumns(PROJECT_COLUMNS);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <KpiCard label="Total Projects" value={projects.length} Icon={FolderKanban} bg="#E6F1FB" fg="#0C447C" onClick={() => setStatusFilter('All')} />
        <KpiCard label="In Progress" value={count('In Progress')} Icon={PlayCircle} bg="#FEF3C7" fg="#92400E" active={filters.status === 'In Progress'} onClick={() => setStatusFilter('In Progress')} />
        <KpiCard label="Completed" value={count('Completed')} Icon={CheckCircle2} bg="#E1F5EE" fg="#085041" active={filters.status === 'Completed'} onClick={() => setStatusFilter('Completed')} />
        <KpiCard label="On Hold" value={count('On Hold')} Icon={PauseCircle} bg="#FDEBDD" fg="#9A3F10" active={filters.status === 'On Hold'} onClick={() => setStatusFilter('On Hold')} />
        <KpiCard label="Overdue" value={overdue} Icon={AlertTriangle} bg="#FEE2E2" fg="#991B1B" active={filters.status === 'Overdue'} onClick={() => setStatusFilter('Overdue')} />
      </div>

      <ProjectFilters
        filters={filters}
        onChange={setFilters}
        columns={PROJECT_COLUMNS}
        visibleColumns={projCols.visible}
        onToggleColumn={projCols.toggle}
        itemCount={filtered.length}
        viewToggle={{
          isList: view === 'list',
          title: view === 'list' ? 'Switch to Kanban View' : 'Switch to List View',
          onToggle: () => setView((v) => (v === 'list' ? 'kanban' : 'list')),
        }}
        selectedCount={selected.length}
        onDeleteSelected={deleteSelected}
        onNothingSelected={() => notify('Select at least one project to delete.', 'error')}
      />

      {view === 'list' ? (
        <ProjectsList
          visibleCols={projCols.visible}
          projects={filtered}
          tasks={tasks}
          selected={selected}
          onSelect={setSelected}
          onOpen={onOpenProject}
          onOpenAccount={onOpenAccount}
          emptyAction={
            <button type="button" onClick={() => onNew()} className={btnPrimary}>
              <Plus size={14} /> New Project
            </button>
          }
        />
      ) : (
        <ProjectsKanban projects={filtered} tasks={tasks} onOpen={onOpenProject} onMove={move} onAdd={(s) => onNew(s)} />
      )}

      {showImport && <ImportModal onClose={() => setShowImport(false)} onImport={importRows} notify={notify} />}
      {showExport && (
        <ExportModal
          all={projects}
          filtered={filtered}
          selectedIds={selected}
          tasks={tasks}
          onClose={() => setShowExport(false)}
          notify={notify}
        />
      )}
    </div>
  );
}

export interface Filters {
  search: string;
  status: 'All' | 'Overdue' | ProjectStatus;
  priority: 'All' | Priority;
  type: 'All' | ProjectType;
  manager: string; // 'All' or name
  customer: string; // 'All' or name
  startFrom: string;
  startTo: string;
  deadlineFrom: string;
  deadlineTo: string;
  budgetMin: string;
  budgetMax: string;
  sort: SortOption;
}

export const DEFAULT_FILTERS: Filters = {
  search: '',
  status: 'All',
  priority: 'All',
  type: 'All',
  manager: 'All',
  customer: 'All',
  startFrom: '',
  startTo: '',
  deadlineFrom: '',
  deadlineTo: '',
  budgetMin: '',
  budgetMax: '',
  sort: 'recent',
};

export function applyFilters(projects: Project[], f: Filters): Project[] {
  const q = f.search.trim().toLowerCase();
  const min = f.budgetMin.trim() === '' ? null : Number(f.budgetMin);
  const max = f.budgetMax.trim() === '' ? null : Number(f.budgetMax);

  const list = projects.filter((p) => {
    if (q && !`${p.name} ${p.customer} ${p.manager} ${p.type}`.toLowerCase().includes(q)) return false;
    if (f.status === 'Overdue' ? !isProjectOverdue(p) : f.status !== 'All' && p.status !== f.status) return false;
    if (f.priority !== 'All' && p.priority !== f.priority) return false;
    if (f.type !== 'All' && p.type !== f.type) return false;
    if (f.manager !== 'All' && p.manager !== f.manager) return false;
    if (f.customer !== 'All' && p.customer !== f.customer) return false;
    if (f.startFrom && p.startDate < f.startFrom) return false;
    if (f.startTo && p.startDate > f.startTo) return false;
    if (f.deadlineFrom && p.deadline < f.deadlineFrom) return false;
    if (f.deadlineTo && p.deadline > f.deadlineTo) return false;
    if (min !== null && !Number.isNaN(min) && p.budget < min) return false;
    if (max !== null && !Number.isNaN(max) && p.budget > max) return false;
    return true;
  });

  const sorters: Record<SortOption, (a: Project, b: Project) => number> = {
    name_asc: (a, b) => a.name.localeCompare(b.name),
    name_desc: (a, b) => b.name.localeCompare(a.name),
    recent: (a, b) => b.createdAt.localeCompare(a.createdAt),
    oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
    start_date: (a, b) => a.startDate.localeCompare(b.startDate),
    deadline_asc: (a, b) => a.deadline.localeCompare(b.deadline),
    deadline_desc: (a, b) => b.deadline.localeCompare(a.deadline),
    budget_desc: (a, b) => b.budget - a.budget,
    budget_asc: (a, b) => a.budget - b.budget,
  };
  // Array.prototype.sort is stable, so equal keys keep their original (newest-first) order.
  return [...list].sort(sorters[f.sort]);
}

export function ProjectFilters({
  filters,
  onChange,
  viewToggle,
  rightSlot,
  selectedCount = 0,
  onDeleteSelected,
  onNothingSelected,
  columns,
  visibleColumns,
  onToggleColumn,
  itemCount,
}: {
  filters: Filters;
  onChange: (f: Filters) => void;
  viewToggle?: ViewToggle;
  rightSlot?: React.ReactNode;
  selectedCount?: number;
  onDeleteSelected?: () => void;
  onNothingSelected?: () => void;
  columns?: readonly string[];
  visibleColumns?: string[];
  onToggleColumn?: (label: string) => void;
  itemCount?: number;
}) {
  const set = <K extends keyof Filters>(key: K, value: Filters[K]): void => onChange({ ...filters, [key]: value });

  const sortOptions = (Object.keys(SORT_LABELS) as SortOption[]).map((k) => ({ value: k, label: SORT_LABELS[k] }));

  const activeFilterCount = [
    filters.status !== 'All',
    filters.priority !== 'All',
    filters.type !== 'All',
    filters.manager !== 'All',
    filters.customer !== 'All',
    Boolean(filters.startFrom || filters.startTo),
    Boolean(filters.deadlineFrom || filters.deadlineTo),
    Boolean(filters.budgetMin || filters.budgetMax),
  ].filter(Boolean).length;

  return (
    <ListToolbar<SortOption>
      searchValue={filters.search}
      onSearchChange={(v) => set('search', v)}
      searchPlaceholder="Search project, customer, manager..."
      rightSlot={rightSlot}
      columns={columns}
      visibleColumns={visibleColumns}
      onToggleColumn={onToggleColumn}
      itemCount={itemCount}
      entityPlural="projects"
            viewToggle={viewToggle}
            onRefresh={() => onChange(DEFAULT_FILTERS)}
            sortOptions={sortOptions}
            sortValue={filters.sort}
            onSort={(v) => set('sort', v)}
            selectedCount={selectedCount}
            onDelete={() => onDeleteSelected?.()}
            onNothingSelected={onNothingSelected}
            filterTitle="Filter Projects"
            filterActive={activeFilterCount > 0}
            onClearFilters={() => onChange({ ...DEFAULT_FILTERS, sort: filters.sort })}
            filterPanel={
              <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#003985]">
                    Status
                  </span>
                  <select
                    aria-label="Status"
                    value={filters.status}
                    onChange={(e) => set('status', e.target.value as Filters['status'])}
                    className="h-9 w-full rounded-lg border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]"
                  >
                    <option value="All">Status: All</option>
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                    <option value="Overdue">Overdue</option>
                  </select>
                </div>

                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#003985]">
                    Priority
                  </span>
                  <select
                    aria-label="Priority"
                    value={filters.priority}
                    onChange={(e) => set('priority', e.target.value as Filters['priority'])}
                    className="h-9 w-full rounded-lg border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]"
                  >
                    <option value="All">Priority: All</option>
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#003985]">
                    Project Type
                  </span>
                  <select
                    aria-label="Project type"
                    value={filters.type}
                    onChange={(e) => set('type', e.target.value as Filters['type'])}
                    className="h-9 w-full rounded-lg border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]"
                  >
                    <option value="All">Type: All</option>
                    {PROJECT_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#003985]">
                    Project Manager
                  </span>
                  <select
                    aria-label="Project manager"
                    value={filters.manager}
                    onChange={(e) => set('manager', e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]"
                  >
                    <option value="All">Manager: All</option>
                    {EMPLOYEES.map((e) => (
                      <option key={e.name} value={e.name}>{e.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#003985]">
                    Customer
                  </span>
                  <select
                    aria-label="Customer"
                    value={filters.customer}
                    onChange={(e) => set('customer', e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]"
                  >
                    <option value="All">Customer: All</option>
                    {ACCOUNTS.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#003985]">
                    Start Date Range
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input type="date" aria-label="Start date from" value={filters.startFrom} onChange={(e) => set('startFrom', e.target.value)} className="h-9 w-full rounded-lg border border-[#D4D4D4] bg-white px-2 text-xs text-[#003985]" />
                    <span className="text-slate-400">–</span>
                    <input type="date" aria-label="Start date to" value={filters.startTo} onChange={(e) => set('startTo', e.target.value)} className="h-9 w-full rounded-lg border border-[#D4D4D4] bg-white px-2 text-xs text-[#003985]" />
                  </div>
                </div>

                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#003985]">
                    Deadline Range
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input type="date" aria-label="Deadline from" value={filters.deadlineFrom} onChange={(e) => set('deadlineFrom', e.target.value)} className="h-9 w-full rounded-lg border border-[#D4D4D4] bg-white px-2 text-xs text-[#003985]" />
                    <span className="text-slate-400">–</span>
                    <input type="date" aria-label="Deadline to" value={filters.deadlineTo} onChange={(e) => set('deadlineTo', e.target.value)} className="h-9 w-full rounded-lg border border-[#D4D4D4] bg-white px-2 text-xs text-[#003985]" />
                  </div>
                </div>

                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#003985]">
                    Budget Range (₹)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input type="number" min={0} placeholder="Min" aria-label="Minimum budget" value={filters.budgetMin} onChange={(e) => set('budgetMin', e.target.value)} className="h-9 w-full rounded-lg border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]" />
                    <span className="text-slate-400">–</span>
                    <input type="number" min={0} placeholder="Max" aria-label="Maximum budget" value={filters.budgetMax} onChange={(e) => set('budgetMax', e.target.value)} className="h-9 w-full rounded-lg border border-[#D4D4D4] bg-white px-2.5 text-xs text-[#003985]" />
                  </div>
                </div>
              </div>
            }
    />
  );
}

interface ProjectFiltersProps {
  projects: Project[];
  tasks: Task[];
  selected: string[];
  onSelect: (ids: string[]) => void;
  onOpen: (id: string) => void;
  onOpenAccount: (name: string) => void;
  emptyAction?: React.ReactNode;
  visibleCols?: string[];
}

// No Actions column on purpose: click the name to open details, use the drawer to edit.
export function ProjectsList({ projects, tasks, selected, onSelect, onOpen, onOpenAccount, emptyAction, visibleCols }: ProjectFiltersProps) {
  const show = (c: string) => !visibleCols || visibleCols.includes(c);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [infoId, setInfoId] = useState<string | null>(null);

  const totalPages = Math.max(1, Math.ceil(projects.length / perPage));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const rows = projects.slice((page - 1) * perPage, page * perPage);
  const pageIds = rows.map((r) => r.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));

  const toggleAll = (): void =>
    onSelect(allOnPage ? selected.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...selected, ...pageIds])));
  const toggleOne = (id: string): void =>
    onSelect(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);

  if (projects.length === 0) {
    return (
      <div className="rounded-lg border border-[#D4D4D4] bg-white">
        <EmptyState
          icon={<EmptyBoxIllustration size={84} />}
          title="No projects found"
          message="Try changing the filters or create a new project."
          action={emptyAction}
        />
      </div>
    );
  }

  const th = 'whitespace-nowrap px-3 py-2.5 text-left text-[11px] font-semibold text-[#444444]';

  return (
    <div className="overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1000px] text-xs">
          <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3]">
            <tr className="divide-x divide-[#D4D4D4]">
              <th className="w-16 px-3 py-2.5 text-left">
                <input type="checkbox" aria-label="Select all on this page" checked={allOnPage} onChange={toggleAll} />
              </th>
              {show('Project') && (
<th className={th}>Project</th>
)}
              {show('Customer') && (
<th className={th}>Customer</th>
)}
              {show('Type') && (
<th className={th}>Type</th>
)}
              {show('Priority') && (
<th className={th}>Priority</th>
)}
              {show('Manager') && (
<th className={th}>Manager</th>
)}
              {show('Deadline') && (
<th className={th}>Deadline</th>
)}
              {show('Budget') && (
<th className={th}>Budget</th>
)}
              {show('Progress') && (
<th className={th}>Progress</th>
)}
              {show('Status') && (
<th className={th}>Status</th>
)}
              <th className="w-10 px-3 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {rows.map((p) => {
              const progress = projectProgress(p, tasks);
              const isSel = selected.includes(p.id);
              const overdue = isProjectOverdue(p);
              return (
                <tr key={p.id} className={isSel ? 'bg-[#003985]/5' : 'hover:bg-[#F8FAFC]'}>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <input type="checkbox" aria-label={`Select ${p.name}`} checked={isSel} onChange={() => toggleOne(p.id)} />
                      <button
                        type="button"
                        onClick={() => onOpen(p.id)}
                        title="Edit / View Project"
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                      >
                        <Pencil size={13} />
                      </button>
                    </div>
                  </td>
                  {show('Project') && (
<td className="px-3 py-2.5">
                    <button type="button" onClick={() => onOpen(p.id)} className={linkBtn}>
                      {p.name}
                    </button>
                  </td>
)}
                  {show('Customer') && (
<td className="px-3 py-2.5">
                    <button type="button" onClick={() => onOpenAccount(p.customer)} className="text-slate-700 hover:text-[#0176D3] hover:underline">
                      {p.customer}
                    </button>
                  </td>
)}
                  {show('Type') && (
<td className="px-3 py-2.5 text-slate-600">{p.type}</td>
)}
                  {show('Priority') && (
<td className="px-3 py-2.5">
                    <Badge className={priorityBadge(p.priority)}>{p.priority}</Badge>
                  </td>
)}
                  {show('Manager') && (
<td className="px-3 py-2.5">
                    <span className="flex items-center gap-2">
                      <Avatar name={p.manager} size={22} />
                      {p.manager}
                    </span>
                  </td>
)}
                  {show('Deadline') && (
<td className={`whitespace-nowrap px-3 py-2.5 ${overdue ? 'font-semibold text-red-600' : 'text-slate-700'}`}>
                    {fmtDate(p.deadline)}
                  </td>
)}
                  {show('Budget') && (
<td className="whitespace-nowrap px-3 py-2.5 font-medium text-slate-800">{formatINR(p.budget)}</td>
)}
                  {show('Progress') && (
<td className="w-32 px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <ProgressBar value={progress} />
                      <span className="w-8 text-right text-[11px] text-slate-600">{progress}%</span>
                    </div>
                  </td>
)}
                  {show('Status') && (
<td className="px-3 py-2.5">
                    <Badge className={statusBadge(p.status)}>{p.status}</Badge>
                  </td>
)}
                  <td className="relative px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setInfoId(infoId === p.id ? null : p.id)}
                      title="Additional Details"
                      className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                    >
                      <Info size={14} />
                    </button>
                    {infoId === p.id && (
                      <div className="absolute right-8 top-8 z-30 w-64 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-xl">
                        <div className="mb-1.5 flex items-center justify-between border-b border-slate-100 pb-1.5">
                          <span className="text-xs font-bold text-[#003985]">Additional Details</span>
                          <button type="button" onClick={() => setInfoId(null)} className="text-slate-400 hover:text-slate-600">
                            <X size={13} />
                          </button>
                        </div>
                        <div className="space-y-1 text-[11px] text-slate-600">
                          <div><span className="font-semibold text-[#003985]">Start Date:</span> {fmtDate(p.startDate)}</div>
                          <div><span className="font-semibold text-[#003985]">Deadline:</span> {fmtDate(p.deadline)}</div>
                          <div><span className="font-semibold text-[#003985]">Budget:</span> {formatINR(p.budget)}</div>
                          <div><span className="font-semibold text-[#003985]">Progress:</span> {progress}%</div>
                          {p.description && <div className="pt-1 text-slate-500">{p.description}</div>}
                        </div>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pagination
        page={page}
        perPage={perPage}
        total={projects.length}
        noun="projects"
        onPage={setPage}
        onPerPage={(n) => {
          setPerPage(n);
          setPage(1);
        }}
      />
    </div>
  );
}

interface ProjectsListProps {
  projects: Project[];
  tasks: Task[];
  onOpen: (id: string) => void;
  onMove: (id: string, status: ProjectStatus) => void;
  onAdd: (status: ProjectStatus) => void;
}

// Campaign / Expo style Kanban. Drag a card to another column or use the status dropdown.
export function ProjectsKanban({ projects, tasks, onOpen, onMove, onAdd }: ProjectsListProps) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<ProjectStatus | null>(null);

  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {PROJECT_STATUSES.map((status) => {
        const items = projects.filter((p) => p.status === status);
        const total = items.reduce((sum, p) => sum + p.budget, 0);
        const isOver = overCol === status && dragId !== null;
        return (
          <section
            key={status}
            aria-label={`${status} column`}
            onDragOver={(e) => {
              e.preventDefault();
              setOverCol(status);
            }}
            onDragLeave={() => setOverCol((c) => (c === status ? null : c))}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData('text/plain') || dragId;
              if (id) onMove(id, status);
              setDragId(null);
              setOverCol(null);
            }}
            style={{ borderTopColor: STATUS_COLOR[status] }}
            className={`flex min-h-[340px] min-w-[240px] flex-1 flex-col rounded-xl border border-t-4 bg-[#F4F6F9] p-3 shadow-xs ${isOver ? 'border-x-[#ED691D] border-b-[#ED691D] ring-2 ring-[#ED691D]/30' : 'border-x-[#DDDBDA] border-b-[#DDDBDA]'
              }`}
          >
            <div className="mb-2.5 flex items-center justify-between px-1">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#003985]">{status}</span>
                <p className="text-[10px] text-[#5C5C5C]">{formatINR(total)}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-bold text-[#003985] shadow-xs">
                  {items.length}
                </span>
                <button
                  type="button"
                  aria-label={`Add project to ${status}`}
                  onClick={() => onAdd(status)}
                  className="rounded p-0.5 text-[#003985] hover:bg-white"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-2">
              {items.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#D4D4D4] bg-white/50 py-6 text-center text-xs text-slate-400">
                  No projects
                </div>
              ) : (
                items.map((p) => {
                  const progress = projectProgress(p, tasks);
                  return (
                    <div
                      key={p.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', p.id);
                        e.dataTransfer.effectAllowed = 'move';
                        setDragId(p.id);
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setOverCol(null);
                      }}
                      className={`cursor-grab rounded-xl border border-[#DDDBDA] bg-white p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#005e85]/40 hover:shadow-md active:cursor-grabbing ${dragId === p.id ? 'opacity-40' : ''
                        }`}
                    >
                      <button
                        type="button"
                        onClick={() => onOpen(p.id)}
                        className="text-left text-sm font-semibold text-[#003985] hover:text-[#ED691D] hover:underline"
                      >
                        {p.name}
                      </button>
                      <p className="mt-0.5 text-[11px] text-[#5C5C5C]">{p.type} · {p.customer}</p>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <p className="inline-block rounded-md bg-[#ED691D]/10 px-2 py-0.5 text-xs font-semibold text-[#ED691D]">
                          {formatINR(p.budget)}
                        </p>
                        <Badge className={priorityBadge(p.priority)}>{p.priority}</Badge>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <ProgressBar value={progress} color={STATUS_COLOR[p.status]} />
                        <span className="text-[11px] text-slate-600">{progress}%</span>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px]">
                        <span className="flex items-center gap-1.5 text-slate-600">
                          <Avatar name={p.manager} size={18} />
                          {p.manager.split(' ')[0]}
                        </span>
                        <span className={isProjectOverdue(p) ? 'font-semibold text-red-600' : 'text-slate-500'}>
                          {fmtDate(p.deadline)}
                        </span>
                      </div>
                      <select
                        aria-label={`Status of ${p.name}`}
                        value={p.status}
                        onChange={(ev) => onMove(p.id, ev.target.value as ProjectStatus)}
                        className="mt-2.5 w-full rounded-lg border border-[#DDDBDA] bg-[#F4F6F9] px-2 py-1 text-xs font-medium text-[#003985] outline-none focus:border-[#005e85]"
                      >
                        {PROJECT_STATUSES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

const HEADERS = ['Project Name', 'Customer', 'Type', 'Priority', 'Start Date', 'Deadline', 'Budget', 'Status', 'Manager', 'Description'];

const SAMPLE_ROWS: string[][] = [
  ['Warehouse Conveyor Upgrade', ACCOUNTS[0] ?? '', 'Installation', 'High', '01-01-2027', '30-04-2027', '1500000', 'Planning', EMPLOYEES[0]?.name ?? '', 'Upgrade of conveyor lines'],
  ['PLC Migration', ACCOUNTS[1] ?? '', 'Integration', 'Medium', '15-01-2027', '15-03-2027', '800000', 'Not Started', EMPLOYEES[1]?.name ?? '', 'Migrate legacy PLC logic'],
];

interface ParsedRow {
  line: number;
  values: ProjectFormValues | null;
  error: string;
  name: string;
}

const pick = <T extends string>(value: string, list: readonly T[], fallback: T): T =>
  list.find((x) => x.toLowerCase() === value.trim().toLowerCase()) ?? fallback;

function parseRows(text: string): { rows: ParsedRow[]; fileError: string } {
  const table = parseCsv(text);
  const head = table[0]?.map((h) => h.trim().toLowerCase()) ?? [];
  const idx = (name: string): number => head.indexOf(name.toLowerCase());
  if (idx('Project Name') < 0) return { rows: [], fileError: 'Column "Project Name" not found. Download the sample CSV for the right format.' };

  const get = (r: string[], name: string): string => (r[idx(name)] ?? '').trim();
  const rows = table.slice(1).map<ParsedRow>((r, i) => {
    const name = get(r, 'Project Name');
    const line = i + 2;
    if (!name) return { line, values: null, error: 'Project Name is empty', name: '(blank)' };

    const start = get(r, 'Start Date') ? parseDateInput(get(r, 'Start Date')) : todayISO();
    const deadline = get(r, 'Deadline') ? parseDateInput(get(r, 'Deadline')) : start;
    if (!start || !deadline) return { line, values: null, error: 'Invalid date (use dd-mm-yyyy)', name };
    if (deadline < start) return { line, values: null, error: 'Deadline is before Start Date', name };
    const budget = get(r, 'Budget');
    if (budget && !isNumeric(budget)) return { line, values: null, error: 'Budget must be numeric', name };

    return {
      line,
      name,
      error: '',
      values: {
        name,
        customer: get(r, 'Customer') || ACCOUNTS[0] || '',
        type: pick<ProjectType>(get(r, 'Type'), PROJECT_TYPES, 'Other'),
        priority: pick<Priority>(get(r, 'Priority'), PRIORITIES, 'Medium'),
        startDate: start,
        deadline,
        budget,
        budgetUsed: '',
        status: pick<ProjectStatus>(get(r, 'Status'), PROJECT_STATUSES, 'Not Started'),
        manager: get(r, 'Manager') || EMPLOYEES[0]?.name || '',
        description: get(r, 'Description'),
      },
    };
  });
  return { rows, fileError: rows.length === 0 ? 'The file has no data rows.' : '' };
}

export function ImportModal({
  onClose,
  onImport,
  notify,
}: {
  onClose: () => void;
  onImport: (rows: ProjectFormValues[]) => void;
  notify: Notify;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [fileError, setFileError] = useState('');

  const onFile = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    setFileName(file.name);
    setRows([]);
    if (/\.xlsx?$/i.test(file.name)) {
      setFileError('Excel files cannot be read here. In Excel use File → Save As → CSV, then upload the CSV.');
      return;
    }
    if (!/\.csv$/i.test(file.name)) {
      setFileError('Only .csv files are supported.');
      return;
    }
    const parsed = parseRows(await file.text());
    setRows(parsed.rows);
    setFileError(parsed.fileError);
  };

  const valid = rows.filter((r) => r.values);
  const invalid = rows.length - valid.length;

  const sample = (): void =>
    downloadFile('projects-sample.csv', `﻿${toCsv([HEADERS, ...SAMPLE_ROWS])}`, 'text/csv;charset=utf-8');

  const run = (): void => {
    const payload = valid.flatMap((r) => (r.values ? [r.values] : []));
    if (payload.length === 0) {
      notify('No valid rows to import.', 'error');
      return;
    }
    onImport(payload);
    onClose();
  };

  return (
    <Modal title="Import Projects" onClose={onClose} size="lg">
      <div className="space-y-4 p-5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <input ref={input} type="file" accept=".csv,.xls,.xlsx" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
          <button type="button" onClick={() => input.current?.click()} className={btnOutline}>
            <Upload size={13} />
            Choose file
          </button>
          <button type="button" onClick={sample} className={btnOutline}>
            <Download size={13} />
            Sample CSV
          </button>
          <span className="text-slate-500">{fileName || 'No file selected'}</span>
        </div>
        <p className="text-slate-500">
          Required column: <b>Project Name</b>. Other columns: {HEADERS.slice(1).join(', ')}. Dates as dd-mm-yyyy.
        </p>

        {fileError && <p className="rounded-md bg-red-50 p-3 font-medium text-red-700">{fileError}</p>}

        {rows.length > 0 && (
          <>
            <p className="font-semibold text-slate-700">
              <span className="text-emerald-700">{valid.length} valid</span>
              {invalid > 0 && <span className="text-red-600"> • {invalid} with errors (skipped)</span>}
            </p>
            <div className="max-h-56 overflow-auto rounded-md border border-[#D4D4D4]">
              <table className="w-full">
                <thead className="sticky top-0 bg-[#F3F6FB] text-left text-[11px] uppercase text-[#003985]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className="px-3 py-2">Row</th>
                    <th className="px-3 py-2">Project</th>
                    <th className="px-3 py-2">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {rows.map((r) => (
                    <tr key={r.line}>
                      <td className="px-3 py-1.5">{r.line}</td>
                      <td className="px-3 py-1.5">{r.name}</td>
                      <td className={`px-3 py-1.5 ${r.error ? 'text-red-600' : 'text-emerald-700'}`}>{r.error || 'OK'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="flex justify-end gap-2 border-t border-[#D4D4D4] pt-4">
          <button type="button" onClick={onClose} className={btnOutline}>Cancel</button>
          <button type="button" onClick={run} disabled={valid.length === 0} className={`${btnPrimary} disabled:opacity-50`}>
            Import {valid.length > 0 ? `${valid.length} project(s)` : ''}
          </button>
        </div>
      </div>
    </Modal>
  );
}

type Scope = 'filtered' | 'selected' | 'all';

interface ProjectsKanbanProps {
  all: Project[];
  filtered: Project[];
  selectedIds: string[];
  tasks: Task[];
  onClose: () => void;
  notify: Notify;
}

export function ExportModal({ all, filtered, selectedIds, tasks, onClose, notify }: ProjectsKanbanProps) {
  const [format, setFormat] = useState<'CSV' | 'Excel'>('CSV');
  const [scope, setScope] = useState<Scope>(selectedIds.length ? 'selected' : 'filtered');

  const selected = all.filter((p) => selectedIds.includes(p.id));
  const data = scope === 'all' ? all : scope === 'selected' ? selected : filtered;

  const run = (): void => {
    if (data.length === 0) {
      notify('Nothing to export.', 'error');
      return;
    }
    exportTable(
      format,
      'projects',
      ['Project Name', 'Customer', 'Type', 'Priority', 'Start Date', 'Deadline', 'Budget', 'Budget Used', 'Status', 'Manager', 'Progress %', 'Description'],
      data.map((p) => [
        p.name, p.customer, p.type, p.priority, fmtDate(p.startDate), fmtDate(p.deadline),
        p.budget, p.budgetUsed, p.status, p.manager, projectProgress(p, tasks), p.description,
      ]),
    );
    notify(`${data.length} project(s) exported as ${format}.`);
    onClose();
  };

  const opt = (checked: boolean): string =>
    `flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs ${checked ? 'border-[#003985] bg-[#003985]/5 font-semibold text-[#003985]' : 'border-[#D4D4D4] text-slate-700'
    }`;

  return (
    <Modal title="Export Projects" onClose={onClose} size="sm">
      <div className="space-y-4 p-5">
        <fieldset>
          <legend className="mb-1.5 text-xs font-semibold text-[#003985]">Format</legend>
          <div className="grid grid-cols-2 gap-2">
            {(['CSV', 'Excel'] as const).map((f) => (
              <label key={f} className={opt(format === f)}>
                <input type="radio" name="fmt" checked={format === f} onChange={() => setFormat(f)} />
                {f === 'CSV' ? 'CSV (.csv)' : 'Excel (.xls)'}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1.5 text-xs font-semibold text-[#003985]">Projects to export</legend>
          <div className="space-y-2">
            <label className={opt(scope === 'filtered')}>
              <input type="radio" name="scope" checked={scope === 'filtered'} onChange={() => setScope('filtered')} />
              Current filtered list ({filtered.length})
            </label>
            <label className={`${opt(scope === 'selected')} ${selectedIds.length ? '' : 'opacity-50'}`}>
              <input type="radio" name="scope" disabled={!selectedIds.length} checked={scope === 'selected'} onChange={() => setScope('selected')} />
              Selected projects ({selected.length})
            </label>
            <label className={opt(scope === 'all')}>
              <input type="radio" name="scope" checked={scope === 'all'} onChange={() => setScope('all')} />
              All projects ({all.length})
            </label>
          </div>
        </fieldset>
        <div className="flex justify-end gap-2 border-t border-[#D4D4D4] pt-4">
          <button type="button" onClick={onClose} className={btnOutline}>Cancel</button>
          <button type="button" onClick={run} className={btnPrimary}>Export</button>
        </div>
      </div>
    </Modal>
  );
}