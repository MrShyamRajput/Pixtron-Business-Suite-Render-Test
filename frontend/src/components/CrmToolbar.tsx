import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  Columns3,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
} from 'lucide-react';

/**
 * Shared CRM toolbar pieces — identical look & behaviour to the Contacts page toolbar.
 * Place this file in `src/components/` (next to EmptyBoxIllustration).
 */

/* ── Animation classes shared by every toolbar button ── */
export const ANIM =
  'transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100';

export const TB_BTN =
  'inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F3F3F3]';

/** Outer white bar that holds search (left) and the actions (right). */
export const TOOLBAR_SHELL =
  'mt-3 flex flex-col gap-3 rounded-lg border border-[#D4D4D4] bg-white px-3 py-3 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4';

/** Closes a dropdown on outside click / Escape. Attach the returned ref to the wrapper element. */
export function useDismiss(open: boolean, close: () => void) {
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

/* ── Search box ── */
export function ToolbarSearch({
  value,
  onChange,
  placeholder = 'Search this list...',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative w-full min-w-0 sm:min-w-[220px] sm:flex-1 sm:max-w-md">
      <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-md border border-[#D4D4D4] bg-white py-2 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#003985] focus:outline-none"
      />
    </div>
  );
}

/* ── List / Kanban sliding toggle ── */
export function ViewSwitch({
  mode,
  onChange,
}: {
  mode: 'list' | 'kanban';
  onChange: (m: 'list' | 'kanban') => void;
}) {
  return (
    <div className="relative inline-flex rounded-md border border-[#D4D4D4] bg-white p-0.5">
      <span
        aria-hidden="true"
        className={`absolute left-0.5 top-0.5 h-[calc(100%-4px)] w-[calc(50%-2px)] rounded-[4px] bg-[#003985] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${mode === 'kanban' ? 'translate-x-full' : 'translate-x-0'}`}
      />
      <button
        type="button"
        onClick={() => onChange('list')}
        title="List View"
        aria-pressed={mode === 'list'}
        className={`relative z-10 inline-flex w-[88px] items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors duration-300 ${mode === 'list' ? 'text-white' : 'text-[#003985] hover:text-[#005e85]'}`}
      >
        <List size={14} />
        List
      </button>
      <button
        type="button"
        onClick={() => onChange('kanban')}
        title="Kanban View"
        aria-pressed={mode === 'kanban'}
        className={`relative z-10 inline-flex w-[88px] items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors duration-300 ${mode === 'kanban' ? 'text-white' : 'text-[#003985] hover:text-[#005e85]'}`}
      >
        <LayoutGrid size={14} />
        Kanban
      </button>
    </div>
  );
}

/* ── Refresh (icon spins on hover, and while refreshing) ── */
export function RefreshButton({
  onClick,
  spinning = false,
}: {
  onClick: () => void;
  spinning?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Refresh"
      aria-label="Refresh"
      className={`group ${TB_BTN} ${ANIM}`}
    >
      <RefreshCw
        className={`h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180 ${spinning ? 'animate-spin' : ''}`}
      />
      Refresh
    </button>
  );
}

/** Small helper: gives a refresh button a short spinning state. */
export function useRefreshSpin(ms = 600) {
  const [spinning, setSpinning] = useState(false);
  const run = (fn: () => void) => {
    setSpinning(true);
    fn();
    window.setTimeout(() => setSpinning(false), ms);
  };
  return { spinning, run };
}

/* ── Sort (opens on hover or click, selected row is orange) ── */
export interface SortOpt {
  id: string;
  label: string;
  /** optional small badge on the selected row, e.g. "ASC" */
  badge?: string;
}

export function SortMenu({
  options,
  value,
  onChange,
  onOpen,
}: {
  options: SortOpt[];
  value: string;
  onChange: (id: string) => void;
  onOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="relative"
      onMouseEnter={() => {
        setOpen(true);
        onOpen?.();
      }}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Sort"
        className={`${TB_BTN} ${ANIM}`}
      >
        <ArrowUpDown className="h-3.5 w-3.5" />
        Sort
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div className="absolute right-0 top-9 z-40 w-48 rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] py-1 shadow-xl before:absolute before:-top-2 before:left-0 before:h-2 before:w-full before:content-['']">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => {
                onChange(o.id);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs ${
                value === o.id
                  ? 'bg-[#ED691D] font-semibold text-white'
                  : 'text-[#003985] hover:bg-[#F4F6F9]'
              }`}
            >
              <span>{o.label}</span>
              {value === o.id && o.badge && (
                <span className="text-[10px] uppercase">{o.badge}</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Columns dropdown ── */
type Opt = { id: string; label: string };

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
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div
      aria-hidden={!open}
      className={`absolute ${pos} z-40 w-64 rounded-xl border border-[#DDDBDA] bg-white shadow-xl transition-all duration-200 ease-out motion-reduce:transition-none ${
        open ? 'visible translate-y-0 scale-100 opacity-100' : 'invisible -translate-y-1 scale-95 opacity-0'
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
          <p className="px-3 py-4 text-center text-xs text-slate-400">No matches found</p>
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
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 hover:bg-[#E6F1FB] hover:text-[#0176D3] ${
                on ? 'font-semibold text-[#003985]' : 'text-slate-700'
              }`}
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors duration-150 ${
                  on ? 'border-[#0176D3] bg-[#0176D3] text-white' : 'border-[#C9C9C9] bg-white'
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

export function ColumnsMenu({
  columns,
  visible,
  onToggle,
}: {
  columns: string[];
  visible: string[];
  onToggle: (label: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const hidden = visible.length < columns.length;
  const options: Opt[] = columns.map((c) => ({ id: c, label: c }));
  const toggle = (id: string) => {
    if (visible.includes(id) && visible.length === 1) return;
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
        className={`${TB_BTN} ${ANIM} ${
          open || hidden ? '!border-[#003985] !bg-[#E6F1FB] !text-[#003985]' : ''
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

/**
 * Hook that keeps the "which columns are visible" state in table order,
 * exactly like Contacts does. Returns [visible, toggle, show].
 */
export function useColumns<T extends string>(all: readonly T[]) {
  const [visible, setVisible] = useState<T[]>([...all]);
  const toggle = (label: string) =>
    setVisible((prev) => {
      if (prev.includes(label as T)) return prev.length > 1 ? prev.filter((c) => c !== label) : prev;
      return all.filter((c) => c === label || prev.includes(c));
    });
  const show = (c: T) => visible.includes(c);
  return { visible, toggle, show };
}
