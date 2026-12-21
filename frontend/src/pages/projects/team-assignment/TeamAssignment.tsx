import { useEffect, useMemo, useState, useCallback, useRef, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Clock,
  MoreVertical,
  Pencil,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
  X,
  ArrowUpDown,
  Check,
  ChevronDown,
  Columns3,
  Filter,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { EMPLOYEES, PROJECT_ROLES } from '../constants';
import type { ProjectsStore } from '../store';
import type { ProjectRole } from '../types';
import {
  Avatar,
  ProjectFilterSelect,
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

const TEAM_COLUMNS = ['Sr. No.', 'Team Name', 'Team Code', 'Department', 'Team Leader', 'Total Members', 'Assigned Date', 'Status'] as const;
const MEMBER_COLUMNS = ['Sr. No.', 'Employee', 'Designation', 'Project Role', 'Allocation', 'Responsibility'] as const;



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

type SubTab = 'Team Assignment' | 'Employee Assignment' | 'Reassignment' | 'Workload & Availability';

interface HrTeam {
  id: string;
  name: string;
  code: string;
  department: string;
  leader: string;
  memberCount: number;
  status: 'Active' | 'Inactive';
}

interface AssignedTeamRecord {
  id: string;
  teamId: string;
  name: string;
  code: string;
  department: string;
  leader: string;
  memberCount: number;
  assignedDate: string;
  status: 'Active' | 'Inactive';
}

interface ResponsibilityRecord {
  id: string;
  employeeName: string;
  role: string;
  title: string;
  dueDate: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Not Started' | 'In Progress' | 'Under Review' | 'Completed' | 'On Hold';
}

interface ReassignmentHistoryItem {
  id: string;
  employeeName: string;
  fromProject: string;
  toProject: string;
  newRole: string;
  allocation: number;
  date: string;
  reason: string;
  status: 'Active' | 'Transferred';
}

const HR_TEAMS: HrTeam[] = [
  { id: 'ht-1', name: 'Core Platform & ERP', code: 'IT-ERP', department: 'IT', leader: 'Aarav Sharma', memberCount: 4, status: 'Active' },
  { id: 'ht-2', name: 'Vision Hardware R&D', code: 'ENG-VIS', department: 'Engineering', leader: 'Sneha Iyer', memberCount: 5, status: 'Active' },
  { id: 'ht-3', name: 'Field Commissioning', code: 'PRJ-COM', department: 'Projects', leader: 'Sujal Naik', memberCount: 6, status: 'Active' },
  { id: 'ht-4', name: 'Enterprise B2B Sales', code: 'SAL-ENT', department: 'Sales', leader: 'Karan Malhotra', memberCount: 3, status: 'Active' },
  { id: 'ht-5', name: 'Legacy Support', code: 'IT-LEG', department: 'IT', leader: 'Vikram Desai', memberCount: 2, status: 'Inactive' },
];

// Saved outside the component so allocation survives switching tabs (not a page reload).
let savedAllocations: Record<string, number> = {};

type MemberSort = 'default' | 'name_asc' | 'name_desc' | 'designation_asc' | 'allocation_desc' | 'allocation_asc';

const MEMBER_SORTS: { value: MemberSort; label: string }[] = [
  { value: 'default', label: 'Default Order' },
  { value: 'name_asc', label: 'Name: A to Z' },
  { value: 'name_desc', label: 'Name: Z to A' },
  { value: 'designation_asc', label: 'Designation: A to Z' },
  { value: 'allocation_desc', label: 'Allocation: High to Low' },
  { value: 'allocation_asc', label: 'Allocation: Low to High' },
];

type TeamSort = 'date_desc' | 'date_asc' | 'name_asc' | 'name_desc' | 'members_desc' | 'members_asc';

const TEAM_SORTS: { value: TeamSort; label: string }[] = [
  { value: 'date_desc', label: 'Assigned Date: Newest First' },
  { value: 'date_asc', label: 'Assigned Date: Oldest First' },
  { value: 'name_asc', label: 'Team Name: A to Z' },
  { value: 'name_desc', label: 'Team Name: Z to A' },
  { value: 'members_desc', label: 'Members: High to Low' },
  { value: 'members_asc', label: 'Members: Low to High' },
];

const HR_DEPARTMENTS = Array.from(new Set(HR_TEAMS.map((t) => t.department)));

const filterSelectCls = 'h-9 w-full rounded-md border border-[#D4D4D4] bg-white px-3';

export function TeamTab({ store, projectFilter, onProjectFilter, confirm, notify }: Props) {
  const [subTab, setSubTab] = useState<SubTab>('Team Assignment');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'All' | ProjectRole>('All');
  const [roleOverrides, setRoleOverrides] = useState<Record<string, ProjectRole>>({});
  const [memberSort, setMemberSort] = useState<MemberSort>('default');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [teamSearch, setTeamSearch] = useState('');
  const [teamDept, setTeamDept] = useState('All');
  const [teamSort, setTeamSort] = useState<TeamSort>('date_desc');
  const [selectedTeamRowIds, setSelectedTeamRowIds] = useState<string[]>([]);
  const [teamView, setTeamView] = useState<'list' | 'kanban'>('list');
  const [memberView, setMemberView] = useState<'list' | 'kanban'>('list');
  const teamCols = useListColumns(TEAM_COLUMNS);
  const memberCols = useListColumns(MEMBER_COLUMNS);
  const showTeam = (c: string) => teamCols.visible.includes(c);
  const showMember = (c: string) => memberCols.visible.includes(c);

  const activeProject =
    store.projects.find((p) => p.id === projectFilter) ?? store.projects[0];

  // Assigned Teams state
  const [assignedTeams, setAssignedTeams] = useState<AssignedTeamRecord[]>([
    {
      id: 'at-1',
      teamId: 'ht-3',
      name: 'Field Commissioning',
      code: 'PRJ-COM',
      department: 'Projects',
      leader: 'Sujal Naik',
      memberCount: 6,
      assignedDate: '2026-11-10',
      status: 'Active',
    },
  ]);

  // Allocations per memberId
  const [allocations, setAllocations] = useState<Record<string, number>>(() => savedAllocations);
  const getAllocation = (m: { projectId: string; name: string }) =>
    allocations[`${m.projectId}:${m.name}`] ?? 40;
  const setAllocation = (projectId: string, name: string, value: number) => {
    savedAllocations = { ...savedAllocations, [`${projectId}:${name}`]: value };
    setAllocations(savedAllocations);
  };

  // Responsibilities
  const [responsibilities, setResponsibilities] = useState<ResponsibilityRecord[]>([
    {
      id: 'res-1',
      employeeName: 'Sujal Naik',
      role: 'Project Manager',
      title: 'Overall Project Delivery & Client Sign-off',
      dueDate: '2026-12-20',
      priority: 'High',
      status: 'In Progress',
    },
  ]);

  // Reassignment History
  const [reassignments, setReassignments] = useState<ReassignmentHistoryItem[]>([]);

  // Modals
  const [assignTeamModal, setAssignTeamModal] = useState(false);
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [assignEmpModal, setAssignEmpModal] = useState(false);
  const [selectedEmpNames, setSelectedEmpNames] = useState<string[]>([]);
  const [empRole, setEmpRole] = useState<ProjectRole>('Engineer');
  const [empAlloc, setEmpAlloc] = useState(40);
  const [respModalMember, setRespModalMember] = useState<string | null>(null);
  const [respTitle, setRespTitle] = useState('');
  const [respDue, setRespDue] = useState('2026-12-30');
  const [respPriority, setRespPriority] = useState<'Low' | 'Medium' | 'High' | 'Critical'>('Medium');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Reassign form
  const [reEmpId, setReEmpId] = useState('');
  const [reTargetProjectId, setReTargetProjectId] = useState(store.projects[1]?.id ?? store.projects[0]?.id ?? '');
  const [reNewRole, setReNewRole] = useState<ProjectRole>('Engineer');
  const [reReason, setReReason] = useState('');

  const projectMembers = useMemo(
    () =>
      store.members.filter(
        (m) => projectFilter === 'All' || m.projectId === projectFilter,
      ),
    [store.members, projectFilter],
  );

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = projectMembers.filter((m) => {
      if (roleFilter !== 'All' && m.role !== roleFilter) return false;
      if (
        q &&
        !`${m.name} ${m.designation} ${m.email}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    const allocOf = (m: { projectId: string; name: string }): number => allocations[`${m.projectId}:${m.name}`] ?? 40;
    const sorters: Record<MemberSort, (a: (typeof list)[number], b: (typeof list)[number]) => number> = {
      default: () => 0,
      name_asc: (a, b) => a.name.localeCompare(b.name),
      name_desc: (a, b) => b.name.localeCompare(a.name),
      designation_asc: (a, b) => a.designation.localeCompare(b.designation),
      allocation_desc: (a, b) => allocOf(b) - allocOf(a),
      allocation_asc: (a, b) => allocOf(a) - allocOf(b),
    };
    return [...list].sort(sorters[memberSort]);
  }, [projectMembers, roleFilter, search, memberSort, allocations]);

  const filteredTeams = useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    const list = assignedTeams.filter(
      (t) =>
        (teamDept === 'All' || t.department === teamDept) &&
        (!q || `${t.name} ${t.code} ${t.leader} ${t.department}`.toLowerCase().includes(q)),
    );
    const sorters: Record<TeamSort, (a: AssignedTeamRecord, b: AssignedTeamRecord) => number> = {
      date_desc: (a, b) => b.assignedDate.localeCompare(a.assignedDate),
      date_asc: (a, b) => a.assignedDate.localeCompare(b.assignedDate),
      name_asc: (a, b) => a.name.localeCompare(b.name),
      name_desc: (a, b) => b.name.localeCompare(a.name),
      members_desc: (a, b) => b.memberCount - a.memberCount,
      members_asc: (a, b) => a.memberCount - b.memberCount,
    };
    return [...list].sort(sorters[teamSort]);
  }, [assignedTeams, teamSearch, teamDept, teamSort]);

  // Drop selections that are no longer visible.
  useEffect(() => {
    setSelectedMemberIds((s) => (s.every((id) => filteredMembers.some((m) => m.id === id)) ? s : s.filter((id) => filteredMembers.some((m) => m.id === id))));
  }, [filteredMembers]);
  useEffect(() => {
    setSelectedTeamRowIds((s) => (s.every((id) => filteredTeams.some((t) => t.id === id)) ? s : s.filter((id) => filteredTeams.some((t) => t.id === id))));
  }, [filteredTeams]);

  const allMembersSelected = filteredMembers.length > 0 && filteredMembers.every((m) => selectedMemberIds.includes(m.id));
  const toggleAllMembers = (): void =>
    setSelectedMemberIds(allMembersSelected ? [] : filteredMembers.map((m) => m.id));
  const allTeamsSelected = filteredTeams.length > 0 && filteredTeams.every((t) => selectedTeamRowIds.includes(t.id));
  const toggleAllTeams = (): void =>
    setSelectedTeamRowIds(allTeamsSelected ? [] : filteredTeams.map((t) => t.id));

  const refreshMembers = (): void => {
    setSearch('');
    setRoleFilter('All');
    setMemberSort('default');
    notify('Employee list refreshed.');
  };
  const deleteSelectedMembers = (): void =>
    confirm(`Remove ${selectedMemberIds.length} selected employee(s) from this project?`, () => {
      selectedMemberIds.forEach((id) => store.removeMember(id));
      notify(`${selectedMemberIds.length} employee(s) removed from project.`);
      setSelectedMemberIds([]);
    }, 'Remove');

  const refreshTeams = (): void => {
    setTeamSearch('');
    setTeamDept('All');
    setTeamSort('date_desc');
    notify('Team list refreshed.');
  };
  const deleteSelectedTeams = (): void =>
    confirm(`Remove ${selectedTeamRowIds.length} selected team(s) from this project? (HR teams remain intact.)`, () => {
      setAssignedTeams((prev) => prev.filter((x) => !selectedTeamRowIds.includes(x.id)));
      notify(`${selectedTeamRowIds.length} team(s) removed from project.`);
      setSelectedTeamRowIds([]);
    }, 'Remove');

  const onLeaveNames: string[] = [];
  const onLeaveCount = new Set(
    projectMembers.filter((m) => onLeaveNames.includes(m.name)).map((m) => m.name),
  ).size;

  const SUB_TABS: SubTab[] = [
    'Team Assignment',
    'Employee Assignment',
    'Reassignment',
    'Workload & Availability',
  ];

  return (
    <div className="space-y-4">
      {/* Top Project Resource Header */}
      <div className="rounded-xl border border-[#D4D4D4] bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#003985]">
                {activeProject ? activeProject.name : 'All Projects'}
              </h2>
              {activeProject && (
                <span className="rounded bg-[#F4F6F9] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#003985]">
                  {activeProject.id.toUpperCase()}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#5C5C5C]">
              Assigned Teams: <strong className="text-[#003985]">{assignedTeams.length}</strong> &bull; Assigned Employees:{' '}
              <strong className="text-[#003985]">{projectMembers.length}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ProjectFilterSelect
              projects={store.projects}
              value={projectFilter}
              onChange={onProjectFilter}
            />
            <button
              type="button"
              onClick={() => {
                setSelectedTeamIds([]);
                setAssignTeamModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#003985] bg-white px-3 py-2 text-xs font-semibold text-[#003985] hover:bg-[#E6F1FB] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <UsersRound className="h-3.5 w-3.5" />
              Assign Team
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedEmpNames([]);
                setAssignEmpModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Assign Employee
            </button>
          </div>
        </div>
      </div>

      {/* 4 Sub-tabs */}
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

      {/* ================================================================= */}
      {/* SUB-TAB 1: TEAM ASSIGNMENT                                        */}
      {/* ================================================================= */}
      {subTab === 'Team Assignment' && (
        <div className="space-y-4">
          <ListToolbar<TeamSort>
            searchValue={teamSearch}
            onSearchChange={setTeamSearch}
            searchPlaceholder="Search team..."
            columns={TEAM_COLUMNS}
            visibleColumns={teamCols.visible}
            onToggleColumn={teamCols.toggle}
            itemCount={filteredTeams.length}
            entityPlural="teams"
              viewToggle={{
                isList: teamView === 'list',
                title: teamView === 'list' ? 'Switch to Kanban View' : 'Switch to List View',
                onToggle: () => setTeamView((v) => (v === 'list' ? 'kanban' : 'list')),
              }}
              onRefresh={refreshTeams}
              sortOptions={TEAM_SORTS}
              sortValue={teamSort}
              onSort={setTeamSort}
              selectedCount={selectedTeamRowIds.length}
              onDelete={deleteSelectedTeams}
              onNothingSelected={() => notify('Select at least one team to delete.', 'error')}
              filterTitle="Filter Teams"
              filterActive={teamDept !== 'All'}
              onClearFilters={() => setTeamDept('All')}
              filterPanel={
                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">Department</label>
                  <select
                    aria-label="Department"
                    value={teamDept}
                    onChange={(e) => setTeamDept(e.target.value)}
                    className={filterSelectCls}
                  >
                    <option value="All">All departments</option>
                    {HR_DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              }
          />

          {teamView === 'kanban' ? (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {(['Active', 'Inactive'] as const).map((st) => {
                const items = filteredTeams.filter((t) => t.status === st);
                return (
                  <div
                    key={st}
                    className={`flex min-h-[340px] min-w-[240px] flex-1 flex-col rounded-xl border border-[#DDDBDA] border-t-4 ${st === 'Active' ? 'border-t-emerald-600' : 'border-t-red-500'} bg-[#F4F6F9] p-3 shadow-xs`}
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
                          No teams
                        </div>
                      ) : (
                        items.map((t) => (
                          <div
                            key={t.id}
                            className="rounded-xl border border-[#DDDBDA] bg-white p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#005e85]/40 hover:shadow-md"
                          >
                            <p className="text-sm font-semibold text-[#003985]">{t.name}</p>
                            <p className="mt-0.5 text-[11px] text-[#5C5C5C]">{t.code} · {t.department} · Leader: {t.leader}</p>
                            <p className="mt-1.5 inline-block rounded-md bg-[#ED691D]/10 px-2 py-0.5 text-xs font-semibold text-[#ED691D]">
                              {t.memberCount} members
                            </p>
                            <p className="mt-1 text-[11px] text-[#5C5C5C]">Assigned: {t.assignedDate}</p>
                            <select
                              aria-label={`Status of ${t.name}`}
                              value={t.status}
                              onChange={(ev) => {
                                const next = ev.target.value as 'Active' | 'Inactive';
                                setAssignedTeams((prev) => prev.map((x) => (x.id === t.id ? { ...x, status: next } : x)));
                                notify(`Team "${t.name}" marked ${next}.`);
                              }}
                              className="mt-2.5 w-full rounded-lg border border-[#DDDBDA] bg-[#F4F6F9] px-2 py-1 text-xs font-medium text-[#003985] outline-none focus:border-[#005e85]"
                            >
                              <option value="Active">Active</option>
                              <option value="Inactive">Inactive</option>
                            </select>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className="w-10 px-3 py-2.5">
                      <input type="checkbox" aria-label="Select all teams" checked={allTeamsSelected} onChange={toggleAllTeams} />
                    </th>
                    {showTeam('Sr. No.') && (
<th className="w-14 px-3 py-2.5">Sr. No.</th>
)}
                    {showTeam('Team Name') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Team Name</th>
)}
                    {showTeam('Team Code') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Team Code</th>
)}
                    {showTeam('Department') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Department</th>
)}
                    {showTeam('Team Leader') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Team Leader</th>
)}
                    {showTeam('Total Members') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Total Members</th>
)}
                    {showTeam('Assigned Date') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Assigned Date</th>
)}
                    {showTeam('Status') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Status</th>
)}
                    <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4D4D4] bg-white">
                  {filteredTeams.map((t, idx) => (
                    <tr key={t.id} className={selectedTeamRowIds.includes(t.id) ? 'bg-[#003985]/5' : 'hover:bg-[#F4F6F9]/80'}>
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          aria-label={`Select ${t.name}`}
                          checked={selectedTeamRowIds.includes(t.id)}
                          onChange={() =>
                            setSelectedTeamRowIds((s) => (s.includes(t.id) ? s.filter((x) => x !== t.id) : [...s, t.id]))
                          }
                        />
                      </td>
                      {showTeam('Sr. No.') && (
<td className="px-3 py-2.5 text-[#5C5C5C]">{idx + 1}</td>
)}
                      {showTeam('Team Name') && (
<td className="px-3 py-2.5 font-semibold text-[#0176D3]">{t.name}</td>
)}
                      {showTeam('Team Code') && (
<td className="px-3 py-2.5 font-mono text-[11px] text-[#003985]">{t.code}</td>
)}
                      {showTeam('Department') && (
<td className="px-3 py-2.5 text-[#444444]">{t.department}</td>
)}
                      {showTeam('Team Leader') && (
<td className="px-3 py-2.5 text-[#444444]">{t.leader}</td>
)}
                      {showTeam('Total Members') && (
<td className="px-3 py-2.5 font-semibold text-[#003985]">{t.memberCount}</td>
)}
                      {showTeam('Assigned Date') && (
<td className="px-3 py-2.5 text-[#444444]">{t.assignedDate}</td>
)}
                      {showTeam('Status') && (
<td className="px-3 py-2.5">
                        <span className="rounded-full bg-[#E1F5EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#085041]">
                          {t.status}
                        </span>
                      </td>
)}
                      <td className="relative px-2 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => setOpenMenuId((p) => (p === t.id ? null : t.id))}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C5C5C] hover:bg-[#F3F3F3]"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                        {openMenuId === t.id && (
                          <div className="absolute right-8 top-2 z-40 w-44 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 text-left shadow-xl">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                confirm(`Remove team "${t.name}" from this project? (HR team remains intact.)`, () => {
                                  setAssignedTeams((prev) => prev.filter((x) => x.id !== t.id));
                                  notify(`Team "${t.name}" removed from project.`);
                                }, 'Remove');
                              }}
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove from Project
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredTeams.length === 0 && (
                    <tr>
                      <td colSpan={10 - (TEAM_COLUMNS.length - teamCols.visible.length)} className="bg-white py-10 text-center text-[#5C5C5C]">
                        No teams found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 2: EMPLOYEE ASSIGNMENT & RESPONSIBILITIES                 */}
      {/* ================================================================= */}
      {subTab === 'Employee Assignment' && (
        <div className="space-y-4">
          <ListToolbar<MemberSort>
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search employee..."
            columns={MEMBER_COLUMNS}
            visibleColumns={memberCols.visible}
            onToggleColumn={memberCols.toggle}
            itemCount={filteredMembers.length}
            entityPlural="employees"
              viewToggle={{
                isList: memberView === 'list',
                title: memberView === 'list' ? 'Switch to Kanban View' : 'Switch to List View',
                onToggle: () => setMemberView((v) => (v === 'list' ? 'kanban' : 'list')),
              }}
              onRefresh={refreshMembers}
              sortOptions={MEMBER_SORTS}
              sortValue={memberSort}
              onSort={setMemberSort}
              selectedCount={selectedMemberIds.length}
              onDelete={deleteSelectedMembers}
              onNothingSelected={() => notify('Select at least one employee to delete.', 'error')}
              filterTitle="Filter Employees"
              filterActive={roleFilter !== 'All'}
              onClearFilters={() => setRoleFilter('All')}
              filterPanel={
                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">Project Role</label>
                  <select
                    aria-label="Role"
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
                    className={filterSelectCls}
                  >
                    <option value="All">All roles</option>
                    {PROJECT_ROLES.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              }
          />

          {memberView === 'kanban' ? (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {PROJECT_ROLES.map((role) => {
                const items = filteredMembers.filter((m) => (roleOverrides[m.id] ?? m.role) === role);
                return (
                  <div
                    key={role}
                    className="flex min-h-[340px] min-w-[240px] flex-1 flex-col rounded-xl border border-[#DDDBDA] border-t-4 border-t-[#005e85] bg-[#F4F6F9] p-3 shadow-xs"
                  >
                    <div className="mb-2.5 flex items-center justify-between px-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#003985]">{role}</span>
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-bold text-[#003985] shadow-xs">
                        {items.length}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col gap-2">
                      {items.length === 0 ? (
                        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#D4D4D4] bg-white/50 py-6 text-center text-xs text-slate-400">
                          No employees
                        </div>
                      ) : (
                        items.map((m) => {
                          const resp = responsibilities.find((r) => r.employeeName === m.name);
                          return (
                            <div
                              key={m.id}
                              className="rounded-xl border border-[#DDDBDA] bg-white p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#005e85]/40 hover:shadow-md"
                            >
                              <div className="flex items-center gap-2">
                                <Avatar name={m.name} />
                                <p className="text-sm font-semibold text-[#003985]">{m.name}</p>
                              </div>
                              <p className="mt-1 text-[11px] text-[#5C5C5C]">{m.designation}</p>
                              <p className="mt-1.5 inline-block rounded-md bg-[#ED691D]/10 px-2 py-0.5 text-xs font-semibold text-[#ED691D]">
                                {getAllocation(m)}% allocated
                              </p>
                              <p className="mt-1 text-[11px] text-[#5C5C5C]">
                                {resp ? resp.title : 'No responsibility defined'}
                              </p>
                              <select
                                aria-label={`Role of ${m.name}`}
                                value={roleOverrides[m.id] ?? m.role}
                                onChange={(ev) => {
                                  const nextRole = ev.target.value as ProjectRole;
                                  setRoleOverrides((prev) => ({ ...prev, [m.id]: nextRole }));
                                  notify(`Updated role for ${m.name} to ${nextRole}.`);
                                }}
                                className="mt-2.5 w-full rounded-lg border border-[#DDDBDA] bg-[#F4F6F9] px-2 py-1 text-xs font-medium text-[#003985] outline-none focus:border-[#005e85]"
                              >
                                {PROJECT_ROLES.map((r) => (
                                  <option key={r} value={r}>{r}</option>
                                ))}
                              </select>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className="w-10 px-3 py-2.5">
                      <input type="checkbox" aria-label="Select all employees" checked={allMembersSelected} onChange={toggleAllMembers} />
                    </th>
                    {showMember('Sr. No.') && (
<th className="w-14 px-3 py-2.5">Sr. No.</th>
)}
                    {showMember('Employee') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Employee</th>
)}
                    {showMember('Designation') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Designation</th>
)}
                    {showMember('Project Role') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Project Role</th>
)}
                    {showMember('Allocation') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Allocation</th>
)}
                    {showMember('Responsibility') && (
<th className="border-l border-[#D4D4D4] px-3 py-2.5">Responsibility</th>
)}
                    <th className="w-10 border-l border-[#D4D4D4] px-2 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4D4D4] bg-white">
                  {filteredMembers.map((m, idx) => {
                    const alloc = getAllocation(m);
                    const resp = responsibilities.find((r) => r.employeeName === m.name);
                    return (
                      <tr key={m.id} className={selectedMemberIds.includes(m.id) ? 'bg-[#003985]/5' : 'hover:bg-[#F4F6F9]/80'}>
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            aria-label={`Select ${m.name}`}
                            checked={selectedMemberIds.includes(m.id)}
                            onChange={() =>
                              setSelectedMemberIds((s) => (s.includes(m.id) ? s.filter((x) => x !== m.id) : [...s, m.id]))
                            }
                          />
                        </td>
                        {showMember('Sr. No.') && (
<td className="px-3 py-2.5 text-[#5C5C5C]">{idx + 1}</td>
)}
                        {showMember('Employee') && (
<td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <Avatar name={m.name} />
                            <span className="font-semibold text-[#0176D3]">{m.name}</span>
                          </div>
                        </td>
)}
                        {showMember('Designation') && (
<td className="px-3 py-2.5 text-[#444444]">{m.designation}</td>
)}
                        {showMember('Project Role') && (
<td className="px-3 py-2.5">
                          <select
                            value={roleOverrides[m.id] ?? m.role}
                            onChange={(e) => {
                              const nextRole = e.target.value as ProjectRole;
                              setRoleOverrides((prev) => ({ ...prev, [m.id]: nextRole }));
                              notify(`Updated role for ${m.name} to ${nextRole}.`);
                            }}
                            className="h-7 rounded border border-[#D4D4D4] bg-white px-2 text-xs text-[#003985]"
                          >
                            {PROJECT_ROLES.map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                        </td>
)}
                        {showMember('Allocation') && (
<td className="px-3 py-2.5 font-semibold text-[#003985]">{alloc}%</td>
)}
                        {showMember('Responsibility') && (
<td className="px-3 py-2.5 text-[#444444]">
                          {resp ? resp.title : <span className="text-slate-400">Not defined</span>}
                        </td>
)}
                        <td className="relative px-2 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => setOpenMenuId((p) => (p === m.id ? null : m.id))}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C5C5C] hover:bg-[#F3F3F3]"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                          {openMenuId === m.id && (
                            <div className="absolute right-8 top-2 z-40 w-48 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white py-1 text-left shadow-xl">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setRespModalMember(m.name);
                                  setRespTitle(resp?.title ?? '');
                                }}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#003985] hover:bg-[#F4F6F9]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Define Responsibility
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  confirm(`Remove ${m.name} from project?`, () => {
                                    store.removeMember(m.id);
                                    notify(`${m.name} removed from project.`);
                                  }, 'Remove');
                                }}
                                className="flex w-full items-center gap-2 border-t border-[#F1F1F1] px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Remove from Project
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredMembers.length === 0 && (
                    <tr>
                      <td colSpan={8 - (MEMBER_COLUMNS.length - memberCols.visible.length)} className="bg-white py-10 text-center text-[#5C5C5C]">
                        No employees found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 3: REASSIGNMENT                                           */}
      {/* ================================================================= */}
      {subTab === 'Reassignment' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[#D4D4D4] bg-white p-5 shadow-xs">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#003985]">
              <ArrowRightLeft className="h-4 w-4 text-[#ED691D]" />
              Reassign Member
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">Select Member</label>
                <select
                  value={reEmpId}
                  onChange={(e) => setReEmpId(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#D4D4D4] bg-white px-3"
                >
                  <option value="">Choose assigned employee</option>
                  {projectMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.role})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">Target Project</label>
                <select
                  value={reTargetProjectId}
                  onChange={(e) => setReTargetProjectId(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#D4D4D4] bg-white px-3"
                >
                  {store.projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">New Project Role</label>
                <select
                  value={reNewRole}
                  onChange={(e) => setReNewRole(e.target.value as ProjectRole)}
                  className="h-9 w-full rounded-md border border-[#D4D4D4] bg-white px-3"
                >
                  {PROJECT_ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">Reason for Reassignment</label>
                <textarea
                  rows={2}
                  value={reReason}
                  onChange={(e) => setReReason(e.target.value)}
                  placeholder="Enter reason..."
                  className="w-full rounded-md border border-[#D4D4D4] p-2.5"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const member = projectMembers.find((m) => m.id === reEmpId);
                  if (!member || !reReason.trim()) {
                    notify('Select a member and enter a reason.', 'error');
                    return;
                  }
                  const targetProj = store.projects.find((p) => p.id === reTargetProjectId);
                  if (!targetProj || targetProj.id === member.projectId) {
                    notify('Choose a different target project.', 'error');
                    return;
                  }
                  if (store.members.some((m) => m.projectId === targetProj.id && m.name === member.name)) {
                    notify(`${member.name} is already on ${targetProj.name}.`, 'error');
                    return;
                  }
                  const allocation = getAllocation(member);
                  setReassignments((prev) => [
                    {
                      id: `rh-${Date.now()}`,
                      employeeName: member.name,
                      fromProject: store.projects.find((p) => p.id === member.projectId)?.name ?? 'Current Project',
                      toProject: targetProj.name,
                      newRole: reNewRole,
                      allocation,
                      date: new Date().toISOString().slice(0, 10),
                      reason: reReason.trim(),
                      status: 'Transferred',
                    },
                    ...prev,
                  ]);
                  setAllocation(targetProj.id, member.name, allocation);
                  store.removeMember(member.id);
                  store.addMember({
                    projectId: targetProj.id,
                    name: member.name,
                    designation: member.designation,
                    email: member.email,
                    role: reNewRole,
                    assignedDate: new Date().toISOString().slice(0, 10),
                  });
                  setReEmpId('');
                  setReReason('');
                  notify(`${member.name} reassigned successfully.`);
                }}
                className="rounded-md bg-[#ED691D] px-4 py-2 font-semibold text-white hover:bg-[#d65b15] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                Confirm Reassignment
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#D4D4D4] bg-white p-5 shadow-xs">
            <h3 className="mb-3 text-sm font-bold text-[#003985]">Assignment History</h3>
            {reassignments.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#5C5C5C]">No reassignments recorded yet.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {reassignments.map((r) => (
                  <div key={r.id} className="rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] p-3">
                    <p className="font-semibold text-[#003985]">
                      {r.employeeName}: {r.fromProject} → {r.toProject} ({r.newRole})
                    </p>
                    <p className="mt-1 text-[11px] text-[#5C5C5C]">
                      {r.date} &bull; {r.reason}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 4: WORKLOAD & AVAILABILITY                                */}
      {/* ================================================================= */}
      {subTab === 'Workload & Availability' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total Assigned Employees', value: projectMembers.length, bg: '#E6F1FB', fg: '#0C447C', Icon: Users },
              { label: 'Available Employees', value: projectMembers.filter((m) => getAllocation(m) < 100).length, bg: '#E1F5EE', fg: '#085041', Icon: UserCheck },
              { label: 'Fully Assigned', value: projectMembers.filter((m) => getAllocation(m) >= 100).length, bg: '#FDEBDD', fg: '#9A3F10', Icon: AlertTriangle },
              { label: 'Employees on Leave', value: onLeaveCount, bg: '#FEF3C7', fg: '#92400E', Icon: Clock },
            ].map((card) => (
              <KpiCard key={card.label} {...card} />
            ))}
          </div>

          <div className="overflow-x-auto rounded-[8px] border border-[#D4D4D4] bg-[#F3F3F3] shadow-xs">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-3 py-2.5">Employee Name</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Project Role</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Allocated Workload</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Available Capacity</th>
                  <th className="border-l border-[#D4D4D4] px-3 py-2.5">Availability Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4] bg-white">
                {projectMembers.map((m) => {
                  const pct = getAllocation(m);
                  const avail = Math.max(0, 100 - pct);
                  return (
                    <tr key={m.id}>
                      <td className="px-3 py-2.5 font-semibold text-[#003985]">{m.name}</td>
                      <td className="px-3 py-2.5 text-[#444444]">{m.role}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full ${pct >= 100 ? 'bg-red-500' : pct >= 80 ? 'bg-[#ED691D]' : 'bg-[#003985]'}`}
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                          <span className="font-semibold text-[#003985]">{pct}%</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-[#085041]">{avail}%</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${pct >= 100
                            ? 'bg-red-50 text-red-700'
                            : pct > 0
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-[#E1F5EE] text-[#085041]'
                            }`}
                        >
                          {pct >= 100 ? 'Fully Assigned' : pct > 0 ? 'Partially Available' : 'Available'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Assign Team Modal */}
      {assignTeamModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F1F1F1] pb-3">
              <h3 className="text-sm font-bold text-[#003985]">Assign Existing HR Teams</h3>
              <button type="button" onClick={() => setAssignTeamModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div className="mt-3 max-h-60 space-y-2 overflow-y-auto text-xs">
              {HR_TEAMS.filter((t) => t.status === 'Active').map((t) => {
                const already = assignedTeams.some((a) => a.teamId === t.id);
                const checked = selectedTeamIds.includes(t.id);
                return (
                  <label
                    key={t.id}
                    className={`flex cursor-pointer items-center justify-between rounded-lg border p-2.5 ${already ? 'cursor-not-allowed bg-slate-50 opacity-50' : 'hover:bg-[#F4F6F9]'
                      }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        disabled={already}
                        checked={checked}
                        onChange={() =>
                          setSelectedTeamIds((prev) =>
                            checked ? prev.filter((x) => x !== t.id) : [...prev, t.id],
                          )
                        }
                        className="accent-[#ED691D]"
                      />
                      <div>
                        <p className="font-semibold text-[#003985]">
                          {t.name} ({t.code})
                        </p>
                        <p className="text-[11px] text-[#5C5C5C]">
                          {t.department} &bull; Leader: {t.leader}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-[#085041]">
                      {already ? 'Assigned' : `${t.memberCount} members`}
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="mt-4 flex justify-end gap-2 border-t border-[#F1F1F1] pt-3">
              <button
                type="button"
                onClick={() => setAssignTeamModal(false)}
                className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const toAdd = HR_TEAMS.filter((t) => selectedTeamIds.includes(t.id)).map((t) => ({
                    id: `at-${Date.now()}-${t.id}`,
                    teamId: t.id,
                    name: t.name,
                    code: t.code,
                    department: t.department,
                    leader: t.leader,
                    memberCount: t.memberCount,
                    assignedDate: new Date().toISOString().slice(0, 10),
                    status: 'Active' as const,
                  }));
                  setAssignedTeams((prev) => [...toAdd, ...prev]);
                  setAssignTeamModal(false);
                  notify(`${toAdd.length} team(s) assigned.`);
                }}
                className="rounded-md bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                Assign Selected Teams
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assign Employee Modal */}
      {assignEmpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F1F1F1] pb-3">
              <h3 className="text-sm font-bold text-[#003985]">Assign Employees</h3>
              <button type="button" onClick={() => setAssignEmpModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">Project Role</label>
                <select
                  value={empRole}
                  onChange={(e) => setEmpRole(e.target.value as ProjectRole)}
                  className="h-8 w-full rounded border border-[#D4D4D4] px-2"
                >
                  {PROJECT_ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">Allocation %</label>
                <input
                  type="number"
                  min={10}
                  max={100}
                  value={empAlloc}
                  onChange={(e) => setEmpAlloc(Number(e.target.value))}
                  className="h-8 w-full rounded border border-[#D4D4D4] px-2"
                />
              </div>
            </div>
            <div className="mt-3 max-h-52 space-y-1.5 overflow-y-auto text-xs">
              {EMPLOYEES.map((e) => {
                const already = projectMembers.some((m) => m.name === e.name);
                const checked = selectedEmpNames.includes(e.name);
                return (
                  <label
                    key={e.name}
                    className={`flex cursor-pointer items-center justify-between rounded-lg border p-2 ${already ? 'cursor-not-allowed bg-slate-50 opacity-50' : 'hover:bg-[#F4F6F9]'
                      }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        disabled={already}
                        checked={checked}
                        onChange={() =>
                          setSelectedEmpNames((prev) =>
                            checked ? prev.filter((x) => x !== e.name) : [...prev, e.name],
                          )
                        }
                        className="accent-[#ED691D]"
                      />
                      <span className="font-semibold text-[#003985]">{e.name}</span>
                      <span className="text-[11px] text-[#5C5C5C]">({e.designation})</span>
                    </div>
                  </label>
                );
              })}
            </div>
            <div className="mt-4 flex justify-end gap-2 border-t border-[#F1F1F1] pt-3">
              <button
                type="button"
                onClick={() => setAssignEmpModal(false)}
                className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!activeProject) return;
                  if (!(empAlloc >= 10 && empAlloc <= 100)) {
                    notify('Allocation must be between 10 and 100%.', 'error');
                    return;
                  }
                  selectedEmpNames.forEach((name) => {
                    const emp = EMPLOYEES.find((x) => x.name === name);
                    if (emp) {
                      setAllocation(activeProject.id, emp.name, empAlloc);
                      store.addMember({
                        projectId: activeProject.id,
                        name: emp.name,
                        designation: emp.designation,
                        email: emp.email,
                        role: empRole,
                        assignedDate: new Date().toISOString().slice(0, 10),
                      });
                    }
                  });
                  setAssignEmpModal(false);
                  notify(`${selectedEmpNames.length} employee(s) assigned.`);
                }}
                className="rounded-md bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                Assign Selected Employees
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Define Responsibility Modal */}
      {respModalMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-[#003985]">
              Define Responsibility — {respModalMember}
            </h3>
            <div className="mt-3 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#003985]">Responsibility Title *</label>
                <input
                  type="text"
                  value={respTitle}
                  onChange={(e) => setRespTitle(e.target.value)}
                  placeholder="e.g., Camera Configuration & Testing"
                  className="h-9 w-full rounded-md border border-[#D4D4D4] px-3"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">Due Date</label>
                  <input
                    type="date"
                    value={respDue}
                    onChange={(e) => setRespDue(e.target.value)}
                    className="h-9 w-full rounded-md border border-[#D4D4D4] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#003985]">Priority</label>
                  <select
                    value={respPriority}
                    onChange={(e) => setRespPriority(e.target.value as typeof respPriority)}
                    className="h-9 w-full rounded-md border border-[#D4D4D4] bg-white px-3"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRespModalMember(null)}
                className="rounded-md border border-[#D4D4D4] px-3.5 py-1.5 text-xs font-semibold text-[#003985] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!respTitle.trim()) return;
                  setResponsibilities((prev) => [
                    {
                      id: `res-${Date.now()}`,
                      employeeName: respModalMember,
                      role: 'Team Member',
                      title: respTitle.trim(),
                      dueDate: respDue,
                      priority: respPriority,
                      status: 'In Progress',
                    },
                    ...prev.filter((r) => r.employeeName !== respModalMember),
                  ]);
                  setRespModalMember(null);
                  notify(`Responsibility saved for ${respModalMember}.`);
                }}
                className="rounded-md bg-[#ED691D] px-4 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                Save Responsibility
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}