import { useState } from 'react';
import { Columns3, RefreshCw, Search, ArrowUpDown } from 'lucide-react';

export const ANIM = 'transition-colors duration-150';
export const TOOLBAR_SHELL = 'flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4D4D4] bg-white p-3 shadow-sm';

export function ToolbarSearch({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return <label className="relative min-w-[240px] flex-1"><Search size={15} className="absolute left-3 top-2.5 text-slate-400" /><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="w-full rounded-md border border-[#D4D4D4] py-2 pl-9 pr-3 text-xs focus:border-[#003985] focus:outline-none" /></label>;
}

export function RefreshButton({ spinning, onClick }: { spinning: boolean; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="inline-flex items-center gap-2 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs"><RefreshCw size={14} className={spinning ? 'animate-spin' : ''} />Refresh</button>;
}

export function ColumnsMenu({ columns, visible, onToggle }: { columns: string[]; visible: string[]; onToggle: (column: string) => void }) {
  return <details className="relative"><summary className="flex cursor-pointer list-none items-center gap-2 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs"><Columns3 size={14} />Columns</summary><div className="absolute right-0 z-30 mt-1 max-h-64 min-w-44 overflow-y-auto rounded-md border bg-white p-2 shadow-lg">{columns.map((column) => <label key={column} className="flex gap-2 px-2 py-1.5 text-xs"><input type="checkbox" checked={visible.includes(column)} onChange={() => onToggle(column)} />{column}</label>)}</div></details>;
}

export function SortMenu({ options, value, onChange }: { options: { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  return <label className="flex items-center gap-2 rounded-md border border-[#D4D4D4] bg-white px-2.5 text-xs"><ArrowUpDown size={14} /><select aria-label="Sort stock movements" value={value} onChange={(event) => onChange(event.target.value)} className="bg-transparent py-2 outline-none">{options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>;
}

export function useColumns(columns: readonly string[]) {
  const [visible, setVisible] = useState<string[]>([...columns]);
  return { visible, toggle: (column: string) => setVisible((current) => current.includes(column) ? current.filter((item) => item !== column) : [...current, column]) };
}

export function useRefreshSpin() {
  const [spinning, setSpinning] = useState(false);
  return { spinning, run: (work: () => void | Promise<void>) => { setSpinning(true); void Promise.resolve(work()).finally(() => window.setTimeout(() => setSpinning(false), 250)); } };
}
