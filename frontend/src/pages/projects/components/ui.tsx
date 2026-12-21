import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import type { Project } from '../types';

/* ---------- shared class names ---------- */

export const inputCls =
  'h-9 w-full rounded-md border border-[#D4D4D4] bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#003985] focus:outline-none';
export const textareaCls =
  'w-full rounded-md border border-[#D4D4D4] bg-white p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#003985] focus:outline-none';
export const toolbarSelectCls =
  'h-8 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs text-slate-700 focus:border-[#003985] focus:outline-none';
export const inlineSelectCls =
  'rounded border border-[#D4D4D4] bg-white px-2 py-1 text-xs focus:border-[#003985] focus:outline-none';
export const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ED691D]/50';
export const btnOutline =
  'inline-flex items-center justify-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3.5 py-2 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#003985]/40';
export const btnDanger =
  'inline-flex items-center justify-center gap-1.5 rounded-md bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400';
export const linkBtn =
  'text-left font-semibold text-[#0176D3] hover:underline focus:outline-none focus-visible:underline';
export const iconBtn =
  'rounded p-1.5 text-slate-500 hover:bg-[#F3F3F3] hover:text-[#003985] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#003985]/40';

/* ---------- Escape handling (top-most layer closes first) ---------- */

const escStack: Array<() => void> = [];
let escBound = false;

function bindEscape(): void {
  if (escBound) return;
  escBound = true;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') escStack[escStack.length - 1]?.();
  });
}

export function useEscape(handler: () => void): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    bindEscape();
    const fn = (): void => ref.current();
    escStack.push(fn);
    return () => {
      const i = escStack.indexOf(fn);
      if (i >= 0) escStack.splice(i, 1);
    };
  }, []);
}

export function useOutsideClick<T extends HTMLElement>(onOutside: () => void) {
  const ref = useRef<T | null>(null);
  const cb = useRef(onOutside);
  cb.current = onOutside;
  useEffect(() => {
    const onDown = (e: MouseEvent): void => {
      if (ref.current && !ref.current.contains(e.target as Node)) cb.current();
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);
  return ref;
}

/* ---------- toast ---------- */

export type Notify = (message: string, type?: 'success' | 'error') => void;

export interface ToastState {
  message: string;
  type: 'success' | 'error';
}

export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const notify = useCallback<Notify>((message, type = 'success') => {
    setToast({ message, type });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { toast, notify };
}

export function ToastView({ toast }: { toast: ToastState | null }) {
  if (!toast) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-[70] flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-white shadow-lg ${
        toast.type === 'success' ? 'bg-[#003985]' : 'bg-red-600'
      }`}
    >
      {toast.type === 'success' ? <Check size={16} /> : <AlertTriangle size={16} />}
      <span>{toast.message}</span>
    </div>
  );
}

/* ---------- modal / drawer / confirm ---------- */

export function Modal({
  title,
  onClose,
  children,
  size = 'md',
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  useEscape(onClose);
  const width = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`max-h-[92vh] w-full ${width} overflow-y-auto rounded-xl bg-white shadow-2xl`}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#D4D4D4] bg-white px-5 py-3.5">
          <h2 className="text-sm font-bold text-[#003985]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className={iconBtn}>
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Drawer({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEscape(onClose);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#D4D4D4] bg-white px-5 py-3.5">
          <h2 className="truncate pr-3 text-sm font-bold text-[#003985]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className={iconBtn}>
            <X size={16} />
          </button>
        </div>
        <div className="flex-1 p-5">{children}</div>
      </div>
    </div>
  );
}

interface ConfirmState {
  message: string;
  confirmLabel: string;
  onYes: () => void;
}

export function useConfirm() {
  const [state, setState] = useState<ConfirmState | null>(null);
  const confirm = (message: string, onYes: () => void, confirmLabel = 'Delete'): void =>
    setState({ message, onYes, confirmLabel });
  const close = (): void => setState(null);

  const dialog = state ? (
    <ConfirmDialog
      message={state.message}
      confirmLabel={state.confirmLabel}
      onCancel={close}
      onConfirm={() => {
        state.onYes();
        close();
      }}
    />
  ) : null;

  return { confirm, dialog };
}

function ConfirmDialog({
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEscape(onCancel);
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-label="Confirm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
            <AlertTriangle size={18} />
          </span>
          <p className="pt-1.5 text-sm text-slate-700">{message}</p>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className={btnOutline}>
            Cancel
          </button>
          <button type="button" onClick={onConfirm} className={btnDanger}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- small building blocks ---------- */

export function Field({
  label,
  required,
  error,
  children,
  className = '',
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-semibold text-[#003985]">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-[11px] text-red-600">{error}</span>}
    </label>
  );
}

export function Badge({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${className}`}>
      {children}
    </span>
  );
}

export function ProgressBar({ value, color = '#003985' }: { value: number; color?: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-all" style={{ width: `${value}%`, background: color }} />
    </div>
  );
}

const AVATAR_COLORS = ['#003985', '#06607F', '#ED691D', '#0A6CC2', '#7C3AED', '#1D9E75'];

export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
  const color = AVATAR_COLORS[name.length % AVATAR_COLORS.length] ?? '#003985';
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: color, fontSize: size * 0.38 }}
      aria-hidden="true"
    >
      {initials || '?'}
    </span>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  className = '',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search size={14} className="pointer-events-none absolute left-3 top-2.5 text-slate-400" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-8 w-full rounded-md border border-[#D4D4D4] bg-white pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#003985] focus:outline-none"
      />
    </div>
  );
}

export function ProjectFilterSelect({
  projects,
  value,
  onChange,
}: {
  projects: Project[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <select
      aria-label="Filter by project"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`${toolbarSelectCls} max-w-[220px]`}
    >
      <option value="All">All projects</option>
      {projects.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: ReactNode;
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-4 py-12 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#003985]/10 text-[#003985]">
        {icon}
      </div>
      <h3 className="text-base font-bold text-[#003985]">{title}</h3>
      <p className="mt-1 text-xs text-slate-500">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Pagination({
  page,
  perPage,
  total,
  noun,
  onPage,
  onPerPage,
}: {
  page: number;
  perPage: number;
  total: number;
  noun: string;
  onPage: (p: number) => void;
  onPerPage: (n: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const safe = Math.min(page, totalPages);
  const from = total === 0 ? 0 : (safe - 1) * perPage + 1;
  const to = Math.min(safe * perPage, total);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D4D4D4] bg-white px-4 py-3 text-xs text-slate-600">
      <div>
        Showing <span className="font-semibold text-slate-800">{from}</span>–
        <span className="font-semibold text-slate-800">{to}</span> of{' '}
        <span className="font-semibold text-slate-800">{total}</span> {noun}
      </div>
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-1.5">
          <span>Rows:</span>
          <select
            value={perPage}
            onChange={(e) => onPerPage(Number(e.target.value))}
            className="rounded border border-[#D4D4D4] px-2 py-1 text-xs"
          >
            {[5, 10, 25, 50].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={safe <= 1}
            onClick={() => onPage(safe - 1)}
            aria-label="Previous page"
            className="rounded border border-[#D4D4D4] p-1 disabled:opacity-40"
          >
            <ChevronLeft size={14} />
          </button>
          <span className="px-2 font-medium text-[#003985]">
            {safe} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safe >= totalPages}
            onClick={() => onPage(safe + 1)}
            aria-label="Next page"
            className="rounded border border-[#D4D4D4] p-1 disabled:opacity-40"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-lg border border-[#D4D4D4] bg-white shadow-sm ${className}`}>{children}</div>
  );
}

export function KeyValue({ rows }: { rows: Array<[string, ReactNode]> }) {
  return (
    <dl className="grid grid-cols-[130px_1fr] gap-y-2.5 text-xs">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-slate-500">{k}</dt>
          <dd className="font-medium text-slate-800">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export type Confirm = ReturnType<typeof useConfirm>['confirm'];
