import { useEffect, useMemo, useState, useCallback, useRef, type ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListChecks,
  Milestone as MilestoneIcon,
  Play,
  Plus,
  Square,
  Timer,
  Users,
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
import type { ProjectsStore } from '../store';
import type { Task, TaskStatus } from '../types';
import {
  ProjectFilterSelect,
  type Confirm,
  type Notify,
} from '../components/ui';
import { TASK_STATUSES } from '../constants';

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

const TASK_COLUMNS = ['Sr. No.', 'Task Name', 'Assigned To', 'Priority', 'Due Date', 'Status'] as const;
const HOURS_COLUMNS = ['Employee', 'Team', 'Task', 'Date', 'Start – End', 'Duration'] as const;
const OVERDUE_COLUMNS = ['Task Name', 'Assigned To', 'Priority', 'Due Date', 'Days Overdue', 'Status'] as const;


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
  projectFilter: string;
  onProjectFilter: (id: string) => void;
  notify: Notify;
  /** Optional custom confirm dialog. Falls back to window.confirm. */
  confirm?: Confirm;
}

type ProgressSubTab =
  | 'Milestones'
  | 'Task Completion'
  | 'Team & Employee Progress'
  | 'Working Hours'
  | 'Overdue Tasks';

interface TimeEntry {
  id: string;
  employeeName: string;
  team: string;
  taskName: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

const TODAY = new Date().toISOString().slice(0, 10);

const TEAM_NAMES = [
  'Core Platform & ERP',
  'Vision Hardware R&D',
  'Field Commissioning',
  'Enterprise B2B Sales',
  'Legacy Support',
];

// Starts with the team leaders; set everyone else from the table.
let savedTeams: Record<string, string> = {
  'Aarav Sharma': 'Core Platform & ERP',
  'Sneha Iyer': 'Vision Hardware R&D',
  'Sujal Naik': 'Field Commissioning',
  'Karan Malhotra': 'Enterprise B2B Sales',
  'Vikram Desai': 'Legacy Support',
};

type TaskSort = 'due_asc' | 'due_desc' | 'name_asc' | 'name_desc' | 'assignee_asc';

const TASK_SORTS: { value: TaskSort; label: string }[] = [
  { value: 'due_asc', label: 'Due Date: Soonest First' },
  { value: 'due_desc', label: 'Due Date: Latest First' },
  { value: 'name_asc', label: 'Task Name: A to Z' },
  { value: 'name_desc', label: 'Task Name: Z to A' },
  { value: 'assignee_asc', label: 'Assignee: A to Z' },
];

const TASK_SORTERS: Record<TaskSort, (a: Task, b: Task) => number> = {
  due_asc: (a, b) => a.dueDate.localeCompare(b.dueDate),
  due_desc: (a, b) => b.dueDate.localeCompare(a.dueDate),
  name_asc: (a, b) => a.name.localeCompare(b.name),
  name_desc: (a, b) => b.name.localeCompare(a.name),
  assignee_asc: (a, b) => (a.assignedTo || '~').localeCompare(b.assignedTo || '~'),
};

type HoursSort = 'date_desc' | 'date_asc' | 'duration_desc' | 'duration_asc' | 'employee_asc';

const HOURS_SORTS: { value: HoursSort; label: string }[] = [
  { value: 'date_desc', label: 'Date: Newest First' },
  { value: 'date_asc', label: 'Date: Oldest First' },
  { value: 'duration_desc', label: 'Duration: Longest First' },
  { value: 'duration_asc', label: 'Duration: Shortest First' },
  { value: 'employee_asc', label: 'Employee: A to Z' },
];

const HOURS_SORTERS: Record<HoursSort, (a: TimeEntry, b: TimeEntry) => number> = {
  date_desc: (a, b) => b.date.localeCompare(a.date),
  date_asc: (a, b) => a.date.localeCompare(b.date),
  duration_desc: (a, b) => b.durationMinutes - a.durationMinutes,
  duration_asc: (a, b) => a.durationMinutes - b.durationMinutes,
  employee_asc: (a, b) => a.employeeName.localeCompare(b.employeeName),
};

function taskColumnColor(status: string): string {
  const k = status.toLowerCase();
  if (k.includes('complete') || k.includes('done')) return '#059669';
  if (k.includes('progress')) return '#ED691D';
  if (k.includes('block') || k.includes('hold') || k.includes('cancel')) return '#EF4444';
  if (k.includes('review')) return '#FBBB0D';
  return '#005e85';
}

/** Campaign / Expo style Kanban: one column per task status. */
function TasksKanban({ tasks, onStatus }: { tasks: Task[]; onStatus: (id: string, status: TaskStatus) => void }) {
  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {TASK_STATUSES.map((st) => {
        const items = tasks.filter((t) => t.status === st);
        return (
          <div
            key={st}
            style={{ borderTopColor: taskColumnColor(st) }}
            className="flex min-h-[340px] min-w-[240px] flex-1 flex-col rounded-xl border border-t-4 border-x-[#DDDBDA] border-b-[#DDDBDA] bg-[#F4F6F9] p-3 shadow-xs"
          >
            <div className="mb-2.5 flex items-center justify-between px-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#003985]">{st}</span>
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-bold text-[#003985] shadow-xs">
                {items.length}
              </span>
            </div>
            <div className="flex flex-1 flex-col gap-2">
              {items.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#D4D4D4] bg-white/50 py-6 text-center text-xs text-slate-400">
                  No tasks
                </div>
              ) : (
                items.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-[#DDDBDA] bg-white p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#005e85]/40 hover:shadow-md"
                  >
                    <p className="text-sm font-semibold text-[#003985]">{t.name}</p>
                    <p className="mt-0.5 text-[11px] text-[#5C5C5C]">{t.assignedTo || 'Unassigned'} · {t.priority}</p>
                    <p
                      className={`mt-1.5 inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${t.status !== 'Completed' && t.dueDate < TODAY ? 'bg-red-50 text-red-600' : 'bg-[#ED691D]/10 text-[#ED691D]'
                        }`}
                    >
                      {t.dueDate}
                    </p>
                    <select
                      aria-label={`Status of ${t.name}`}
                      value={t.status}
                      onChange={(ev) => onStatus(t.id, ev.target.value as TaskStatus)}
                      className="mt-2.5 w-full rounded-lg border border-[#DDDBDA] bg-[#F4F6F9] px-2 py-1 text-xs font-medium text-[#003985] outline-none focus:border-[#005e85]"
                    >
                      {TASK_STATUSES.map((x) => (
                        <option key={x} value={x}>{x}</option>
                      ))}
                    </select>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const filterSelectCls = 'h-9 w-full rounded-md border border-[#D4D4D4] bg-white px-3';

export function ProgressTrackingTab({
  store,
  projectFilter,
  onProjectFilter,
  notify,
  confirm,
}: Props) {
  const [subTab, setSubTab] = useState<ProgressSubTab>('Milestones');
  const activeProject =
    store.projects.find((p) => p.id === projectFilter) ?? store.projects[0];
  const pid = activeProject?.id;

  const tasks = useMemo(
    () => store.tasks.filter((t) => !pid || t.projectId === pid),
    [store.tasks, pid],
  );
  const milestones = useMemo(
    () => store.milestones.filter((m) => !pid || m.projectId === pid),
    [store.milestones, pid],
  );
  const members = useMemo(
    () => store.members.filter((m) => !pid || m.projectId === pid),
    [store.members, pid],
  );

  // Working Hours & Timer
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([
    {
      id: 'te-1',
      employeeName: 'Aarav Sharma',
      team: 'Core Platform & ERP',
      taskName: 'Configure Inspection Software',
      date: TODAY,
      startTime: '10:00',
      endTime: '12:30',
      durationMinutes: 150,
    },
    {
      id: 'te-2',
      employeeName: 'Sneha Iyer',
      team: 'Vision Hardware R&D',
      taskName: 'Camera Calibration & PLC Link',
      date: TODAY,
      startTime: '14:00',
      endTime: '16:15',
      durationMinutes: 135,
    },
  ]);

  const [timerRunning, setTimerRunning] = useState(false);
  const [timerTask, setTimerTask] = useState('');
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [manualModal, setManualModal] = useState(false);
  const [mEmp, setMEmp] = useState('Aarav Sharma');
  const [mTask, setMTask] = useState('');
  const [mDate, setMDate] = useState(TODAY);
  const [mStart, setMStart] = useState('09:30');
  const [mEnd, setMEnd] = useState('11:30');

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setTimerSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const pendingTasks = tasks.filter((t) => t.status !== 'Completed').length;
  const overdueTasks = tasks.filter(
    (t) => t.status !== 'Completed' && t.dueDate < TODAY,
  );
  const progressPct =
    tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;
  const totalMinutes = timeEntries.reduce((s, e) => s + e.durationMinutes, 0);
  const totalHoursLabel = `${Math.floor(totalMinutes / 60)}h ${String(
    totalMinutes % 60,
  ).padStart(2, '0')}m`;

  // ---- Toolbar (search / sort / refresh / delete / filter) for the list tabs
  const [q, setQ] = useState('');
  const [taskSort, setTaskSort] = useState<TaskSort>('due_asc');
  const [hoursSort, setHoursSort] = useState<HoursSort>('date_desc');
  const [fPriority, setFPriority] = useState('All');
  const [fStatus, setFStatus] = useState('All');
  const [fEmployee, setFEmployee] = useState('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [taskView, setTaskView] = useState<'list' | 'kanban'>('list');

  useEffect(() => {
    setSelectedIds([]);
    setQ('');
    setFPriority('All');
    setFStatus('All');
    setFEmployee('All');
  }, [subTab]);

  const needle = q.trim().toLowerCase();
  const viewTasks = (list: Task[]): Task[] =>
    list
      .filter(
        (t) =>
          (fPriority === 'All' || t.priority === fPriority) &&
          (fStatus === 'All' || t.status === fStatus) &&
          (!needle || `${t.name} ${t.assignedTo}`.toLowerCase().includes(needle)),
      )
      .sort(TASK_SORTERS[taskSort]);
  const taskRows = viewTasks(tasks);
  const overdueRows = viewTasks(overdueTasks);
  const hourRows = timeEntries
    .filter(
      (e) =>
        (fEmployee === 'All' || e.employeeName === fEmployee) &&
        (!needle || `${e.employeeName} ${e.taskName} ${e.team}`.toLowerCase().includes(needle)),
    )
    .sort(HOURS_SORTERS[hoursSort]);

  const isHours = subTab === 'Working Hours';
  const showToolbar = isHours || subTab === 'Task Completion' || subTab === 'Overdue Tasks';
  const taskCols = useListColumns(TASK_COLUMNS);
  const hoursCols = useListColumns(HOURS_COLUMNS);
  const overdueCols = useListColumns(OVERDUE_COLUMNS);
  const activeCols = isHours ? hoursCols : subTab === 'Overdue Tasks' ? overdueCols : taskCols;
  const activeColumns = isHours ? HOURS_COLUMNS : subTab === 'Overdue Tasks' ? OVERDUE_COLUMNS : TASK_COLUMNS;
  const { visible: visibleCols, toggle: toggleCol } = activeCols;
  const show = (c: string) => visibleCols.includes(c);
  const visibleIds = isHours
    ? hourRows.map((e) => e.id)
    : subTab === 'Overdue Tasks'
      ? overdueRows.map((t) => t.id)
      : taskRows.map((t) => t.id);
  const selectedVisible = selectedIds.filter((id) => visibleIds.includes(id));
  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
  const toggleAll = (): void =>
    setSelectedIds(
      allSelected ? selectedIds.filter((id) => !visibleIds.includes(id)) : Array.from(new Set([...selectedIds, ...visibleIds])),
    );
  const toggleId = (id: string): void =>
    setSelectedIds((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const askConfirm = (message: string, run: () => void): void => {
    if (confirm) confirm(message, run);
    else if (window.confirm(message)) run();
  };
  const deleteSelected = (): void => {
    const ids = selectedVisible;
    if (isHours) {
      askConfirm(`Delete ${ids.length} selected time entr${ids.length === 1 ? 'y' : 'ies'}?`, () => {
        setTimeEntries((prev) => prev.filter((e) => !ids.includes(e.id)));
        setSelectedIds([]);
        notify(`${ids.length} time entr${ids.length === 1 ? 'y' : 'ies'} deleted.`);
      });
    } else {
      askConfirm(`Delete ${ids.length} selected task(s)?`, () => {
        store.deleteTasks(ids);
        setSelectedIds([]);
        notify(`${ids.length} task(s) deleted.`);
      });
    }
  };
  const refreshView = (): void => {
    setQ('');
    setFPriority('All');
    setFStatus('All');
    setFEmployee('All');
    setTaskSort('due_asc');
    setHoursSort('date_desc');
    notify('List refreshed.');
  };

  const priorityOptions = Array.from(new Set<string>(tasks.map((t) => String(t.priority))));
  const statusOptions = Array.from(new Set<string>(tasks.map((t) => String(t.status))));
  const employeeOptions = Array.from(new Set<string>(timeEntries.map((e) => e.employeeName)));

  const toolbar = showToolbar ? (
    isHours ? (
        <ListToolbar<HoursSort>
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder={isHours ? 'Search employee or task...' : 'Search task or assignee...'}
          columns={activeColumns}
          visibleColumns={visibleCols}
          onToggleColumn={toggleCol}
          itemCount={hourRows.length}
          entityPlural="time entries"
          onRefresh={refreshView}
          sortOptions={HOURS_SORTS}
          sortValue={hoursSort}
          onSort={setHoursSort}
          selectedCount={selectedVisible.length}
          onDelete={deleteSelected}
          onNothingSelected={() => notify('Select at least one time entry to delete.', 'error')}
          filterTitle="Filter Time Entries"
          filterActive={fEmployee !== 'All'}
          onClearFilters={() => setFEmployee('All')}
          filterPanel={
            <div>
              <label className="mb-1 block font-semibold text-[#003985]">Employee</label>
              <select aria-label="Employee" value={fEmployee} onChange={(e) => setFEmployee(e.target.value)} className={filterSelectCls}>
                <option value="All">All employees</option>
                {employeeOptions.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
          }
        />
    ) : (
        <ListToolbar<TaskSort>
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder={isHours ? 'Search employee or task...' : 'Search task or assignee...'}
          columns={activeColumns}
          visibleColumns={visibleCols}
          onToggleColumn={toggleCol}
          itemCount={subTab === 'Overdue Tasks' ? overdueRows.length : taskRows.length}
          entityPlural="tasks"
          viewToggle={{
            isList: taskView === 'list',
            title: taskView === 'list' ? 'Switch to Kanban View' : 'Switch to List View',
            onToggle: () => setTaskView((v) => (v === 'list' ? 'kanban' : 'list')),
          }}
          onRefresh={refreshView}
          sortOptions={TASK_SORTS}
          sortValue={taskSort}
          onSort={setTaskSort}
          selectedCount={selectedVisible.length}
          onDelete={deleteSelected}
          onNothingSelected={() => notify('Select at least one task to delete.', 'error')}
          filterTitle="Filter Tasks"
          filterActive={fPriority !== 'All' || fStatus !== 'All'}
          onClearFilters={() => {
            setFPriority('All');
            setFStatus('All');
          }}
          filterPanel={
            <div className="space-y-3">
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">Priority</label>
                <select aria-label="Priority" value={fPriority} onChange={(e) => setFPriority(e.target.value)} className={filterSelectCls}>
                  <option value="All">All priorities</option>
                  {priorityOptions.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">Status</label>
                <select aria-label="Status" value={fStatus} onChange={(e) => setFStatus(e.target.value)} className={filterSelectCls}>
                  <option value="All">All statuses</option>
                  {statusOptions.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
            </div>
          }
        />
    )
  ) : null;

  const [teamOf, setTeamOf] = useState<Record<string, string>>(() => savedTeams);
  const changeTeam = (name: string, team: string) => {
    savedTeams = { ...savedTeams, [name]: team };
    setTeamOf(savedTeams);
  };
  const teamRows = [...TEAM_NAMES, 'Unassigned']
    .map((team) => {
      const names = members.map((m) => m.name).filter((n) => (teamOf[n] || 'Unassigned') === team);
      const teamTasks = tasks.filter((t) => names.includes(t.assignedTo));
      const done = teamTasks.filter((t) => t.status === 'Completed').length;
      const pct = teamTasks.length > 0 ? Math.round((done / teamTasks.length) * 100) : 0;
      return { team, people: names.length, total: teamTasks.length, done, pct };
    })
    .filter((r) => r.people > 0);

  const SUB_TABS: ProgressSubTab[] = [
    'Milestones',
    'Task Completion',
    'Team & Employee Progress',
    'Working Hours',
    'Overdue Tasks',
  ];

  return (
    <div className="space-y-4">
      {/* 2.1 Project Information Header */}
      <div className="rounded-xl border border-[#D4D4D4] bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#003985]">
                {activeProject?.name ?? 'All Projects'}
              </h2>
              {activeProject && (
                <span className="rounded bg-[#F4F6F9] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#003985]">
                  {activeProject.customer}
                </span>
              )}
            </div>
            {activeProject && (
              <p className="mt-1 text-xs text-[#5C5C5C]">
                Manager: <strong className="text-[#003985]">{activeProject.manager}</strong> &bull;{' '}
                {activeProject.startDate} → {activeProject.deadline} &bull; Status:{' '}
                <strong className="text-[#ED691D]">{activeProject.status}</strong>
              </p>
            )}
          </div>
          <ProjectFilterSelect
            projects={store.projects}
            value={projectFilter}
            onChange={onProjectFilter}
          />
        </div>
      </div>

      {/* 2.2 6 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Overall Progress" value={`${progressPct}%`} bg="#E6F1FB" fg="#0C447C" Icon={FolderKanban} onClick={() => setSubTab('Task Completion')} />
        <KpiCard label="Total Milestones" value={milestones.length} bg="#EEF0FB" fg="#3730A3" Icon={MilestoneIcon} active={subTab === 'Milestones'} onClick={() => setSubTab('Milestones')} />
        <KpiCard label="Completed Tasks" value={`${completedTasks}/${tasks.length}`} bg="#E1F5EE" fg="#085041" Icon={CheckCircle2} onClick={() => setSubTab('Task Completion')} />
        <KpiCard label="Pending Tasks" value={pendingTasks} bg="#FEF3C7" fg="#92400E" Icon={ListChecks} onClick={() => setSubTab('Task Completion')} />
        <KpiCard label="Overdue Tasks" value={overdueTasks.length} bg="#FEE2E2" fg="#991B1B" Icon={AlertTriangle} active={subTab === 'Overdue Tasks'} onClick={() => setSubTab('Overdue Tasks')} />
        <KpiCard label="Working Hours" value={totalHoursLabel} bg="#FDEBDD" fg="#9A3F10" Icon={Clock} active={subTab === 'Working Hours'} onClick={() => setSubTab('Working Hours')} />
      </div>

      {/* 2.3 Sub-tabs */}
      <div className="flex flex-wrap items-center gap-x-8 gap-y-1 border-b border-slate-200 bg-white px-5 pt-3">
        {SUB_TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setSubTab(t)}
            className={`relative whitespace-nowrap pb-3 text-sm font-semibold transition-colors duration-200 ${subTab === t ? 'text-[#003985]' : 'text-[#003985]/60 hover:text-[#003985]'
              }`}
          >
            {t}
            <span
              aria-hidden="true"
              className={`absolute bottom-0 left-0 h-[3px] w-full bg-[#ED691D] transition-all duration-300 ease-in-out motion-reduce:transition-none ${subTab === t ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                }`}
            />
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: MILESTONES */}
      {subTab === 'Milestones' && (
        <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
              <tr className="divide-x divide-[#D4D4D4]">
                <th className="w-14 px-3 py-2.5">Sr. No.</th>
                <th className="border-l border-[#D4D4D4] px-3 py-2.5">Milestone Name</th>
                <th className="border-l border-[#D4D4D4] px-3 py-2.5">Target Date</th>
                <th className="border-l border-[#D4D4D4] px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4D4D4] bg-white">
              {milestones.map((m, idx) => (
                <tr key={m.id} className="hover:bg-[#F4F6F9]/80">
                  <td className="px-3 py-2.5 text-[#5C5C5C]">{idx + 1}</td>
                  <td className="px-3 py-2.5 font-semibold text-[#003985]">{m.name}</td>
                  <td className="px-3 py-2.5 text-[#444444]">{m.dueDate}</td>
                  <td className="px-3 py-2.5">
                    <span className="rounded-full bg-[#E6F1FB] px-2.5 py-0.5 text-[11px] font-semibold text-[#003985]">
                      {m.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* SUB-TAB 2: TASK COMPLETION */}
      {subTab === 'Task Completion' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#D4D4D4] bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-[#003985]">
              <span>Overall Task Completion</span>
              <span>{progressPct}% ({completedTasks} of {tasks.length} tasks)</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full bg-[#ED691D]" style={{ width: `${progressPct}%` }} />
            </div>
          </div>

          {toolbar}

          {taskView === 'kanban' ? (
            <TasksKanban tasks={taskRows} onStatus={(id, st) => { store.setTaskStatus(id, st); notify(`Task marked ${st}.`); }} />
          ) : (
            <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className="w-10 px-3 py-2.5">
                      <input type="checkbox" aria-label="Select all tasks" checked={allSelected} onChange={toggleAll} />
                    </th>
                    {show('Sr. No.') && (
<th className="w-14 px-3 py-2.5">Sr. No.</th>
)}
                    {show('Task Name') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Task Name</th>
)}
                    {show('Assigned To') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Assigned To</th>
)}
                    {show('Priority') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Priority</th>
)}
                    {show('Due Date') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Due Date</th>
)}
                    {show('Status') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Status</th>
)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4D4D4] bg-white">
                  {taskRows.map((t, idx) => (
                    <tr key={t.id} className={selectedIds.includes(t.id) ? 'bg-[#003985]/5' : 'hover:bg-[#F4F6F9]/80'}>
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          aria-label={`Select ${t.name}`}
                          checked={selectedIds.includes(t.id)}
                          onChange={() => toggleId(t.id)}
                        />
                      </td>
                      {show('Sr. No.') && (
<td className="px-3 py-2.5 text-[#5C5C5C]">{idx + 1}</td>
)}
                      {show('Task Name') && (
<td className="px-3 py-2.5 font-semibold text-[#003985]">{t.name}</td>
)}
                      {show('Assigned To') && (
<td className="px-3 py-2.5 text-[#444444]">{t.assignedTo}</td>
)}
                      {show('Priority') && (
<td className="px-3 py-2.5 text-[#444444]">{t.priority}</td>
)}
                      {show('Due Date') && (
<td className="px-3 py-2.5 text-[#444444]">{t.dueDate}</td>
)}
                      {show('Status') && (
<td className="px-3 py-2.5">
                        <span className="rounded-full bg-[#E6F1FB] px-2.5 py-0.5 text-[11px] font-semibold text-[#003985]">
                          {t.status}
                        </span>
                      </td>
)}
                    </tr>
                  ))}
                  {taskRows.length === 0 && (
                    <tr>
                      <td colSpan={7 - (activeColumns.length - visibleCols.length)} className="bg-white py-10 text-center text-[#5C5C5C]">
                        No tasks found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: TEAM & EMPLOYEE PROGRESS */}
      {subTab === 'Team & Employee Progress' && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2.5">Team</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Members</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Assigned Tasks</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Completed</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {teamRows.map((r) => (
                  <tr key={r.team}>
                    <td className="px-3 py-2.5 font-semibold text-[#003985]">{r.team}</td>
                    <td className="px-3 py-2.5 text-[#444444]">{r.people}</td>
                    <td className="px-3 py-2.5 font-semibold text-[#003985]">{r.total}</td>
                    <td className="px-3 py-2.5 font-semibold text-[#085041]">{r.done}</td>
                    <td className="px-3 py-2.5">
                      {r.total === 0 ? (
                        <span className="text-slate-400">Not Available</span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full bg-[#ED691D]" style={{ width: `${r.pct}%` }} />
                          </div>
                          <span className="font-semibold text-[#003985]">{r.pct}%</span>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2.5">Employee</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Role</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Team</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Assigned Tasks</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Completed</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {members.map((m) => {
                  const empTasks = tasks.filter((t) => t.assignedTo === m.name);
                  const done = empTasks.filter((t) => t.status === 'Completed').length;
                  const pct = empTasks.length > 0 ? Math.round((done / empTasks.length) * 100) : 0;
                  return (
                    <tr key={m.id}>
                      <td className="px-3 py-2.5 font-semibold text-[#003985]">
                        <Users className="mr-1.5 inline h-3.5 w-3.5 text-[#005e85]" />
                        {m.name}
                      </td>
                      <td className="px-3 py-2.5 text-[#444444]">{m.role}</td>
                      <td className="px-3 py-2.5">
                        <select
                          aria-label={`Team of ${m.name}`}
                          value={teamOf[m.name] ?? ''}
                          onChange={(e) => changeTeam(m.name, e.target.value)}
                          className="h-7 rounded border border-[#D4D4D4] bg-white px-2 text-xs text-[#003985]"
                        >
                          <option value="">Unassigned</option>
                          {TEAM_NAMES.map((n) => (
                            <option key={n} value={n}>{n}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-[#003985]">{empTasks.length}</td>
                      <td className="px-3 py-2.5 font-semibold text-[#085041]">{done}</td>
                      <td className="px-3 py-2.5">
                        {empTasks.length === 0 ? (
                          <span className="text-slate-400">Not Available</span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                              <div className="h-full bg-[#ED691D]" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="font-semibold text-[#003985]">{pct}%</span>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: WORKING HOURS */}
      {subTab === 'Working Hours' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4D4D4] bg-white p-3 text-xs shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Timer className="h-4 w-4 text-[#ED691D]" />
              <input
                type="text"
                value={timerTask}
                onChange={(e) => setTimerTask(e.target.value)}
                placeholder="Task name for timer..."
                className="h-8 rounded border border-[#D4D4D4] px-2.5"
              />
              {!timerRunning ? (
                <button
                  type="button"
                  onClick={() => {
                    setTimerSeconds(0);
                    setTimerRunning(true);
                    notify('Project timer started.');
                  }}
                  className="inline-flex items-center gap-1 rounded bg-[#003985] px-3 py-1.5 font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <Play className="h-3 w-3" /> Start Timer
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    const mins = Math.max(15, Math.round(timerSeconds / 60));
                    setTimeEntries((prev) => [
                      {
                        id: `te-${Date.now()}`,
                        employeeName: 'Sujal Naik',
                        team: 'Field Commissioning',
                        taskName: timerTask.trim() || 'Project Work',
                        date: TODAY,
                        startTime: 'Now',
                        endTime: 'Now',
                        durationMinutes: mins,
                      },
                      ...prev,
                    ]);
                    notify(`Timer stopped & logged (${mins} mins).`);
                  }}
                  className="inline-flex items-center gap-1 rounded bg-red-600 px-3 py-1.5 font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <Square className="h-3 w-3" /> Stop ({Math.floor(timerSeconds / 60)}m {timerSeconds % 60}s)
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setManualModal(true)}
              className="inline-flex items-center gap-1 rounded bg-[#ED691D] px-3.5 py-1.5 font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <Plus className="h-3.5 w-3.5" /> Add Time Entry
            </button>
          </div>

          {toolbar}

          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="w-10 px-3 py-2.5">
                    <input type="checkbox" aria-label="Select all time entries" checked={allSelected} onChange={toggleAll} />
                  </th>
                  {show('Employee') && (
<th className="px-3 py-2.5">Employee</th>
)}
                  {show('Team') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Team</th>
)}
                  {show('Task') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Task</th>
)}
                  {show('Date') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Date</th>
)}
                  {show('Start – End') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Start – End</th>
)}
                  {show('Duration') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Duration</th>
)}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {hourRows.map((te) => (
                  <tr key={te.id} className={selectedIds.includes(te.id) ? 'bg-[#003985]/5' : undefined}>
                    <td className="px-3 py-2.5">
                      <input
                        type="checkbox"
                        aria-label={`Select entry ${te.taskName}`}
                        checked={selectedIds.includes(te.id)}
                        onChange={() => toggleId(te.id)}
                      />
                    </td>
                    {show('Employee') && (
<td className="px-3 py-2.5 font-semibold text-[#003985]">{te.employeeName}</td>
)}
                    {show('Team') && (
<td className="px-3 py-2.5 text-[#444444]">{te.team}</td>
)}
                    {show('Task') && (
<td className="px-3 py-2.5 text-[#444444]">{te.taskName}</td>
)}
                    {show('Date') && (
<td className="px-3 py-2.5 text-[#444444]">{te.date}</td>
)}
                    {show('Start – End') && (
<td className="px-3 py-2.5 text-[#444444]">
                      {te.startTime} – {te.endTime}
                    </td>
)}
                    {show('Duration') && (
<td className="px-3 py-2.5 font-semibold text-[#085041]">
                      {Math.floor(te.durationMinutes / 60)}h {te.durationMinutes % 60}m
                    </td>
)}
                  </tr>
                ))}
                {hourRows.length === 0 && (
                  <tr>
                    <td colSpan={7 - (activeColumns.length - visibleCols.length)} className="bg-white py-10 text-center text-[#5C5C5C]">
                      No time entries found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 5: OVERDUE TASKS */}
      {subTab === 'Overdue Tasks' && (
        <div className="space-y-4">
          {toolbar}
          {taskView === 'kanban' ? (
            <TasksKanban tasks={overdueRows} onStatus={(id, st) => { store.setTaskStatus(id, st); notify(`Task marked ${st}.`); }} />
          ) : (
            <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className="w-10 px-3 py-2.5">
                      <input type="checkbox" aria-label="Select all overdue tasks" checked={allSelected} onChange={toggleAll} />
                    </th>
                    {show('Task Name') && (
<th className="px-3 py-2.5">Task Name</th>
)}
                    {show('Assigned To') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Assigned To</th>
)}
                    {show('Priority') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Priority</th>
)}
                    {show('Due Date') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Due Date</th>
)}
                    {show('Days Overdue') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Days Overdue</th>
)}
                    {show('Status') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Status</th>
)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4D4D4] bg-white">
                  {overdueRows.map((t) => {
                    const days = Math.max(
                      1,
                      Math.round(
                        (new Date(TODAY).getTime() - new Date(t.dueDate).getTime()) /
                        86400000,
                      ),
                    );
                    return (
                      <tr key={t.id} className={selectedIds.includes(t.id) ? 'bg-[#003985]/5' : undefined}>
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            aria-label={`Select ${t.name}`}
                            checked={selectedIds.includes(t.id)}
                            onChange={() => toggleId(t.id)}
                          />
                        </td>
                        {show('Task Name') && (
<td className="px-3 py-2.5 font-semibold text-red-700">{t.name}</td>
)}
                        {show('Assigned To') && (
<td className="px-3 py-2.5 text-[#444444]">{t.assignedTo}</td>
)}
                        {show('Priority') && (
<td className="px-3 py-2.5 text-[#444444]">{t.priority}</td>
)}
                        {show('Due Date') && (
<td className="px-3 py-2.5 text-[#444444]">{t.dueDate}</td>
)}
                        {show('Days Overdue') && (
<td className="px-3 py-2.5 font-bold text-red-600">{days} day(s)</td>
)}
                        {show('Status') && (
<td className="px-3 py-2.5">{t.status}</td>
)}
                      </tr>
                    );
                  })}
                  {overdueRows.length === 0 && (
                    <tr>
                      <td colSpan={7 - (activeColumns.length - visibleCols.length)} className="bg-white py-10 text-center text-[#5C5C5C]">
                        {overdueTasks.length === 0 ? 'No overdue tasks for this project.' : 'No tasks match the current filters.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Manual Time Entry Modal */}
      {manualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F1F1F1] pb-3">
              <h3 className="text-sm font-bold text-[#003985]">Add Manual Time Entry</h3>
              <button type="button" onClick={() => setManualModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div className="mt-3 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">Employee</label>
                <input
                  type="text"
                  value={mEmp}
                  onChange={(e) => setMEmp(e.target.value)}
                  className="h-9 w-full rounded border border-[#D4D4D4] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">Task *</label>
                <input
                  type="text"
                  value={mTask}
                  onChange={(e) => setMTask(e.target.value)}
                  placeholder="Enter task name"
                  className="h-9 w-full rounded border border-[#D4D4D4] px-3"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input type="date" value={mDate} onChange={(e) => setMDate(e.target.value)} className="h-9 rounded border border-[#D4D4D4] px-2" />
                <input type="time" value={mStart} onChange={(e) => setMStart(e.target.value)} className="h-9 rounded border border-[#D4D4D4] px-2" />
                <input type="time" value={mEnd} onChange={(e) => setMEnd(e.target.value)} className="h-9 rounded border border-[#D4D4D4] px-2" />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setManualModal(false)}
                className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!mTask.trim()) {
                    notify('Enter a task name.', 'error');
                    return;
                  }
                  const toMinutes = (t: string): number => {
                    const [h, m] = t.split(':').map(Number);
                    return h * 60 + m;
                  };
                  const durationMinutes = toMinutes(mEnd) - toMinutes(mStart);
                  if (!(durationMinutes > 0)) {
                    notify('End time must be after start time.', 'error');
                    return;
                  }
                  setTimeEntries((prev) => [
                    {
                      id: `te-${Date.now()}`,
                      employeeName: mEmp,
                      team: 'Project Team',
                      taskName: mTask.trim(),
                      date: mDate,
                      startTime: mStart,
                      endTime: mEnd,
                      durationMinutes,
                    },
                    ...prev,
                  ]);
                  setManualModal(false);
                  notify('Time entry added.');
                }}
                className="rounded-md bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}