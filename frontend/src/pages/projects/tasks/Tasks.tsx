import { useEffect, useMemo, useState, type FormEvent, useCallback, useRef, type ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ListChecks,
  Pencil,
  PlayCircle,
  Plus,
  Trash2,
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
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { EMPLOYEES, PRIORITIES, TASK_STATUSES } from '../constants';
import type { ProjectsStore } from '../store';
import type { Priority, Task, TaskStatus } from '../types';
import { fmtDate, isTaskOverdue, priorityBadge, taskStatusBadge, todayISO } from '../utils';
import {
  Avatar,
  Badge,
  btnDanger,
  btnOutline,
  btnPrimary,
  Drawer,
  EmptyState,
  Field,
  inlineSelectCls,
  inputCls,
  KeyValue,
  linkBtn,
  Modal,
  Pagination,
  ProjectFilterSelect,
  textareaCls,
  type Confirm,
  type Notify,
} from '../components/ui';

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

const TASK_COLUMNS = ['Task', 'Project', 'Assigned To', 'Priority', 'Due Date', 'Status'] as const;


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
  onOpenProject: (id: string) => void;
  confirm: Confirm;
  notify: Notify;
}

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

/** Column colour per task status (works with any status names). */
export function taskColumnColor(status: string): string {
  const k = status.toLowerCase();
  if (k.includes('complete') || k.includes('done')) return '#059669';
  if (k.includes('progress')) return '#ED691D';
  if (k.includes('block') || k.includes('hold') || k.includes('cancel')) return '#EF4444';
  if (k.includes('review')) return '#FBBB0D';
  return '#005e85';
}

interface TasksKanbanProps {
  tasks: Task[];
  projectName?: (id: string) => string;
  onOpen?: (id: string) => void;
  onStatus: (id: string, status: TaskStatus) => void;
}

/** Campaign / Expo style Kanban: one column per task status. */
export function TasksKanban({ tasks, projectName, onOpen, onStatus }: TasksKanbanProps) {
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
                    {onOpen ? (
                      <button
                        type="button"
                        onClick={() => onOpen(t.id)}
                        className="text-left text-sm font-semibold text-[#003985] hover:text-[#ED691D] hover:underline"
                      >
                        {t.name}
                      </button>
                    ) : (
                      <p className="text-sm font-semibold text-[#003985]">{t.name}</p>
                    )}
                    <p className="mt-0.5 text-[11px] text-[#5C5C5C]">
                      {projectName ? `${projectName(t.projectId)} · ` : ''}
                      {t.assignedTo || 'Unassigned'}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <p
                        className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${isTaskOverdue(t) ? 'bg-red-50 text-red-600' : 'bg-[#ED691D]/10 text-[#ED691D]'
                          }`}
                      >
                        {fmtDate(t.dueDate)}
                      </p>
                      <Badge className={priorityBadge(t.priority)}>{t.priority}</Badge>
                    </div>
                    <select
                      aria-label={`Status of ${t.name}`}
                      value={t.status}
                      onChange={(ev) => onStatus(t.id, ev.target.value as TaskStatus)}
                      className="mt-2.5 w-full rounded-lg border border-[#DDDBDA] bg-[#F4F6F9] px-2 py-1 text-xs font-medium text-[#003985] outline-none focus:border-[#005e85]"
                    >
                      {TASK_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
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

export function TasksTab({ store, projectFilter, onProjectFilter, onOpenProject, confirm, notify }: Props) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'All' | 'Overdue' | TaskStatus>('All');
  const [priority, setPriority] = useState<'All' | Priority>('All');
  const [assignee, setAssignee] = useState('All');
  const [sortBy, setSortBy] = useState<TaskSort>('due_asc');
  const [selected, setSelected] = useState<string[]>([]);
  const [form, setForm] = useState<{ id: string | null } | null>(null);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [view, setView] = useState<'list' | 'kanban'>('list');
  const { visible: visibleCols, toggle: toggleCol } = useListColumns(TASK_COLUMNS);
  const show = (c: string) => visibleCols.includes(c);

  const projectName = (id: string): string => store.projects.find((p) => p.id === id)?.name ?? '—';

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.tasks
      .filter((t) => projectFilter === 'All' || t.projectId === projectFilter)
      .filter((t) => (status === 'Overdue' ? isTaskOverdue(t) : status === 'All' || t.status === status))
      .filter((t) => priority === 'All' || t.priority === priority)
      .filter((t) => assignee === 'All' || (assignee === 'Unassigned' ? !t.assignedTo : t.assignedTo === assignee))
      .filter((t) => !q || `${t.name} ${t.assignedTo}`.toLowerCase().includes(q))
      .sort(TASK_SORTERS[sortBy]);
  }, [store.tasks, projectFilter, status, priority, assignee, search, sortBy]);

  useEffect(() => setPage(1), [projectFilter, status, priority, assignee, search, sortBy]);
  useEffect(() => setSelected((s) => s.filter((id) => rows.some((t) => t.id === id))), [rows]);

  const pageRows = rows.slice((page - 1) * perPage, page * perPage);
  const pageIds = pageRows.map((t) => t.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
  const toggleAll = (): void =>
    setSelected(allOnPage ? selected.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...selected, ...pageIds])));

  const deleteSelected = (): void =>
    confirm(`Delete ${selected.length} selected task(s)?`, () => {
      store.deleteTasks(selected);
      notify(`${selected.length} task(s) deleted.`);
      setSelected([]);
    });

  const refresh = (): void => {
    setSearch('');
    setStatus('All');
    setPriority('All');
    setAssignee('All');
    setSortBy('due_asc');
    notify('Tasks list refreshed.');
  };

  const filtersActive = status !== 'All' || priority !== 'All' || assignee !== 'All';

  const scoped = store.tasks.filter((t) => projectFilter === 'All' || t.projectId === projectFilter);
  const cards = [
    { label: 'Total Tasks', filter: 'All' as const, value: scoped.length, Icon: ListChecks, bg: '#E6F1FB', fg: '#0C447C' },
    { label: 'Completed', filter: 'Completed' as const, value: scoped.filter((t) => t.status === 'Completed').length, Icon: CheckCircle2, bg: '#E1F5EE', fg: '#085041' },
    { label: 'In Progress', filter: 'In Progress' as const, value: scoped.filter((t) => t.status === 'In Progress').length, Icon: PlayCircle, bg: '#FEF3C7', fg: '#92400E' },
    { label: 'Overdue', filter: 'Overdue' as const, value: scoped.filter(isTaskOverdue).length, Icon: AlertTriangle, bg: '#FEE2E2', fg: '#991B1B' },
  ];

  const th = 'whitespace-nowrap px-3 py-2.5 text-left text-[11px] font-bold uppercase tracking-wide text-[#003985]';

  return (
    <div className="space-y-3">
      <div className="flex justify-end sm:-mt-12 sm:mb-4">
        <button type="button" onClick={() => setForm({ id: null })} className={btnPrimary}>
          <Plus size={14} /> New Task
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ filter, ...card }) => (
          <KpiCard
            key={card.label}
            {...card}
            active={filter !== 'All' && status === filter}
            onClick={() => setStatus(status === filter ? 'All' : filter)}
          />
        ))}
      </div>

      <ListToolbar<TaskSort>
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search task or assignee..."
        leftSlot={<ProjectFilterSelect projects={store.projects} value={projectFilter} onChange={onProjectFilter} />}
        columns={TASK_COLUMNS}
        visibleColumns={visibleCols}
        onToggleColumn={toggleCol}
        itemCount={rows.length}
        entityPlural="tasks"
          viewToggle={{
            isList: view === 'list',
            title: view === 'list' ? 'Switch to Kanban View' : 'Switch to List View',
            onToggle: () => setView((v) => (v === 'list' ? 'kanban' : 'list')),
          }}
          onRefresh={refresh}
          sortOptions={TASK_SORTS}
          sortValue={sortBy}
          onSort={setSortBy}
          selectedCount={selected.length}
          onDelete={deleteSelected}
          onNothingSelected={() => notify('Select at least one task to delete.', 'error')}
          filterTitle="Filter Tasks"
          filterActive={filtersActive}
          onClearFilters={() => {
            setStatus('All');
            setPriority('All');
            setAssignee('All');
          }}
          filterPanel={
            <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">Status</label>
                <select aria-label="Task status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={inputCls}>
                  <option value="All">All statuses</option>
                  {TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}
                  <option value="Overdue">Overdue</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">Priority</label>
                <select aria-label="Task priority" value={priority} onChange={(e) => setPriority(e.target.value as typeof priority)} className={inputCls}>
                  <option value="All">All priorities</option>
                  {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">Assignee</label>
                <select aria-label="Assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)} className={inputCls}>
                  <option value="All">All assignees</option>
                  <option value="Unassigned">Unassigned</option>
                  {EMPLOYEES.map((e) => <option key={e.name}>{e.name}</option>)}
                </select>
              </div>
            </div>
          }
      />

      {selected.length > 0 && (
        <div className="flex items-center gap-3 rounded-lg border border-[#003985]/30 bg-[#003985]/5 px-4 py-2.5 text-xs">
          <span className="font-semibold text-[#003985]">{selected.length} selected</span>
          <button
            type="button"
            className={btnDanger}
            onClick={deleteSelected}
          >
            <Trash2 size={13} /> Delete selected
          </button>
        </div>
      )}

      {view === 'kanban' ? (
        <TasksKanban
          tasks={rows}
          projectName={projectName}
          onOpen={setDrawerId}
          onStatus={(id, st) => {
            store.setTaskStatus(id, st);
            notify(`Task marked ${st}.`);
          }}
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#D4D4D4] bg-white shadow-sm">
          {rows.length === 0 ? (
            <EmptyState
              icon={<ListChecks size={22} />}
              title="No tasks found"
              message="Change the filters or create a new task."
              action={<button type="button" className={btnPrimary} onClick={() => setForm({ id: null })}><Plus size={14} /> New Task</button>}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-xs">
                  <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                    <tr className="divide-x divide-[#D4D4D4]">
                      <th className="w-16 px-3 py-2.5 text-left"><input type="checkbox" aria-label="Select all on this page" checked={allOnPage} onChange={toggleAll} /></th>
                      {show('Task') && (
<th className={th}>Task</th>
)}
                      {show('Project') && (
<th className={th}>Project</th>
)}
                      {show('Assigned To') && (
<th className={th}>Assigned To</th>
)}
                      {show('Priority') && (
<th className={th}>Priority</th>
)}
                      {show('Due Date') && (
<th className={th}>Due Date</th>
)}
                      {show('Status') && (
<th className={th}>Status</th>
)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {pageRows.map((t) => {
                      const overdue = isTaskOverdue(t);
                      return (
                        <tr key={t.id} className={selected.includes(t.id) ? 'bg-[#003985]/5' : 'hover:bg-[#F8FAFC]'}>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                aria-label={`Select ${t.name}`}
                                checked={selected.includes(t.id)}
                                onChange={() => setSelected((s) => (s.includes(t.id) ? s.filter((x) => x !== t.id) : [...s, t.id]))}
                              />
                              <button
                                type="button"
                                onClick={() => setForm({ id: t.id })}
                                title="Edit Task"
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
                              >
                                <Pencil size={13} />
                              </button>
                            </div>
                          </td>
                          {show('Task') && (
<td className="px-3 py-2.5">
                            <button type="button" className={linkBtn} onClick={() => setDrawerId(t.id)}>{t.name}</button>
                          </td>
)}
                          {show('Project') && (
<td className="px-3 py-2.5">
                            <button type="button" className="text-slate-700 hover:text-[#0176D3] hover:underline" onClick={() => onOpenProject(t.projectId)}>
                              {projectName(t.projectId)}
                            </button>
                          </td>
)}
                          {show('Assigned To') && (
<td className="px-3 py-2.5">
                            {t.assignedTo ? (
                              <span className="flex items-center gap-2"><Avatar name={t.assignedTo} size={22} />{t.assignedTo}</span>
                            ) : (
                              <span className="text-slate-400">Unassigned</span>
                            )}
                          </td>
)}
                          {show('Priority') && (
<td className="px-3 py-2.5"><Badge className={priorityBadge(t.priority)}>{t.priority}</Badge></td>
)}
                          {show('Due Date') && (
<td className={`whitespace-nowrap px-3 py-2.5 ${overdue ? 'font-semibold text-red-600' : ''}`}>{fmtDate(t.dueDate)}</td>
)}
                          {show('Status') && (
<td className="px-3 py-2.5">
                            <select
                              aria-label={`Status of ${t.name}`}
                              value={t.status}
                              onChange={(e) => {
                                store.setTaskStatus(t.id, e.target.value as TaskStatus);
                                notify(`Task marked ${e.target.value}.`);
                              }}
                              className={inlineSelectCls}
                            >
                              {TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}
                            </select>
                          </td>
)}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination page={page} perPage={perPage} total={rows.length} noun="tasks" onPage={setPage} onPerPage={(n) => { setPerPage(n); setPage(1); }} />
            </>
          )}
        </div>
      )}

      {form && (
        <TaskFormModal store={store} taskId={form.id} defaultProjectId={projectFilter} onClose={() => setForm(null)} notify={notify} />
      )}
      {drawerId && (
        <TaskDrawer
          store={store}
          taskId={drawerId}
          onClose={() => setDrawerId(null)}
          onEdit={(id) => setForm({ id })}
          onOpenProject={onOpenProject}
          confirm={confirm}
          notify={notify}
        />
      )}
    </div>
  );
}

interface TaskFormModalProps {
  store: ProjectsStore;
  taskId: string | null;
  defaultProjectId: string; // '' or 'All' = user must pick
  onClose: () => void;
  notify: Notify;
}

interface Form {
  projectId: string;
  name: string;
  description: string;
  assignedTo: string;
  priority: Priority;
  startDate: string;
  dueDate: string;
  status: TaskStatus;
  milestoneId: string;
}

export function TaskFormModal({ store, taskId, defaultProjectId, onClose, notify }: TaskFormModalProps) {
  const editing = taskId ? store.tasks.find((t) => t.id === taskId) : undefined;
  const [form, setForm] = useState<Form>(() =>
    editing
      ? { ...editing }
      : {
        projectId: store.projects.some((p) => p.id === defaultProjectId) ? defaultProjectId : store.projects[0]?.id ?? '',
        name: '',
        description: '',
        assignedTo: '',
        priority: 'Medium',
        startDate: todayISO(),
        dueDate: todayISO(),
        status: 'To Do',
        milestoneId: '',
      },
  );
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});

  const set = <K extends keyof Form>(k: K, v: Form[K]): void => setForm((f) => ({ ...f, [k]: v }));

  // Assignee and milestone lists are scoped to the chosen project.
  const people = store.members.filter((m) => m.projectId === form.projectId);
  const milestones = store.milestones.filter((m) => m.projectId === form.projectId);

  const submit = (e: FormEvent): void => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!form.projectId) next.projectId = 'Select a project.';
    if (!form.name.trim()) next.name = 'Task Name is required.';
    if (form.startDate && form.dueDate && form.dueDate < form.startDate) next.dueDate = 'Due Date cannot be before Start Date.';
    setErrors(next);
    if (Object.keys(next).length) return;

    const { projectId, ...rest } = form;
    if (editing) {
      store.updateTask(editing.id, { ...rest, name: form.name.trim(), description: form.description.trim() });
      notify('Task updated successfully.');
    } else {
      store.addTask({ ...form, projectId, name: form.name.trim(), description: form.description.trim() });
      notify('Task created successfully.');
    }
    onClose();
  };

  return (
    <Modal title={editing ? 'Edit Task' : 'New Task'} onClose={onClose} size="lg">
      <form onSubmit={submit} noValidate className="p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Project" required error={errors.projectId}>
            <select
              value={form.projectId}
              disabled={Boolean(editing)}
              onChange={(e) => setForm((f) => ({ ...f, projectId: e.target.value, assignedTo: '', milestoneId: '' }))}
              className={`${inputCls} disabled:bg-slate-50`}
            >
              {store.projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Task Name" required error={errors.name}>
            <input autoFocus type="text" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Enter task name" className={inputCls} />
          </Field>
          <Field label="Assigned To">
            <select value={form.assignedTo} onChange={(e) => set('assignedTo', e.target.value)} className={inputCls}>
              <option value="">Unassigned</option>
              {people.map((m) => (
                <option key={m.id} value={m.name}>{m.name} ({m.role})</option>
              ))}
              {form.assignedTo && !people.some((m) => m.name === form.assignedTo) && (
                <option value={form.assignedTo}>{form.assignedTo}</option>
              )}
            </select>
          </Field>
          <Field label="Milestone">
            <select value={form.milestoneId} onChange={(e) => set('milestoneId', e.target.value)} className={inputCls}>
              <option value="">No milestone</option>
              {milestones.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Priority">
            <select value={form.priority} onChange={(e) => set('priority', e.target.value as Priority)} className={inputCls}>
              {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </Field>
          <Field label="Status">
            <select value={form.status} onChange={(e) => set('status', e.target.value as TaskStatus)} className={inputCls}>
              {TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Start Date">
            <input type="date" value={form.startDate} onChange={(e) => set('startDate', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Due Date" error={errors.dueDate}>
            <input type="date" value={form.dueDate} onChange={(e) => set('dueDate', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <textarea rows={3} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Describe the task..." className={textareaCls} />
          </Field>
        </div>
        <div className="mt-6 flex justify-end gap-2.5 border-t border-[#D4D4D4] pt-4">
          <button type="button" onClick={onClose} className={btnOutline}>Cancel</button>
          <button type="submit" className={btnPrimary}>{editing ? 'Save Changes' : 'Create Task'}</button>
        </div>
      </form>
    </Modal>
  );
}

interface TaskDrawerProps {
  store: ProjectsStore;
  taskId: string;
  onClose: () => void;
  onEdit: (id: string) => void;
  onOpenProject: (id: string) => void;
  confirm: Confirm;
  notify: Notify;
}

export function TaskDrawer({ store, taskId, onClose, onEdit, onOpenProject, confirm, notify }: TaskDrawerProps) {
  const task = store.tasks.find((t) => t.id === taskId);
  if (!task) return null;
  const project = store.projects.find((p) => p.id === task.projectId);
  const milestone = store.milestones.find((m) => m.id === task.milestoneId);
  const overdue = isTaskOverdue(task);

  return (
    <Drawer title={task.name} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={taskStatusBadge(task.status)}>{task.status}</Badge>
          <Badge className={priorityBadge(task.priority)}>{task.priority}</Badge>
          {overdue && <Badge className="bg-red-100 text-red-700">Overdue</Badge>}
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Change task status"
            value={task.status}
            onChange={(e) => {
              store.setTaskStatus(task.id, e.target.value as TaskStatus);
              notify(`Task marked ${e.target.value}.`);
            }}
            className={inlineSelectCls}
          >
            {TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <button type="button" onClick={() => onEdit(task.id)} className={btnOutline}>
            <Pencil size={13} /> Edit
          </button>
          <button
            type="button"
            className={btnDanger}
            onClick={() =>
              confirm(`Delete task "${task.name}"?`, () => {
                store.deleteTasks([task.id]);
                notify('Task deleted.');
                onClose();
              })
            }
          >
            <Trash2 size={13} /> Delete
          </button>
        </div>
        <KeyValue
          rows={[
            ['Project', project ? <button type="button" className={linkBtn} onClick={() => onOpenProject(project.id)}>{project.name}</button> : '—'],
            ['Assigned To', task.assignedTo || 'Unassigned'],
            ['Milestone', milestone?.name ?? '—'],
            ['Start Date', fmtDate(task.startDate)],
            ['Due Date', <span className={overdue ? 'font-semibold text-red-600' : ''}>{fmtDate(task.dueDate)}</span>],
            ['Description', task.description || '—'],
          ]}
        />
        <div>
          <h3 className="mb-2 text-xs font-bold text-[#003985]">Task history</h3>
          <ul className="space-y-1.5 text-xs text-slate-600">
            {store.activities
              .filter((a) => a.refId === task.id)
              .slice(0, 8)
              .map((a) => (
                <li key={a.id} className="rounded bg-[#F8FAFC] px-2.5 py-1.5">
                  {a.description} <span className="text-slate-400">• {new Date(a.ts).toLocaleDateString('en-IN')}</span>
                </li>
              ))}
            {store.activities.every((a) => a.refId !== task.id) && <li className="text-slate-400">No history yet.</li>}
          </ul>
        </div>
      </div>
    </Drawer>
  );
}