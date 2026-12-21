import { useMemo, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { useSecurity } from './securityStore';
import type { SecurityActivityRecord } from './securityTypes';

export function SecurityActivityHistory() {
  const { activities } = useSecurity();
  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState('All');
  const [selected, setSelected] = useState<SecurityActivityRecord | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activities.filter((a) => {
      if (resultFilter !== 'All' && a.result !== resultFilter) return false;
      if (
        q &&
        !a.id.toLowerCase().includes(q) &&
        !a.activityType.toLowerCase().includes(q) &&
        !a.description.toLowerCase().includes(q) &&
        !(a.affectedEmployeeName ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [activities, resultFilter, search]);

  if (selected) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-[8px] border border-[#D4D4D4] bg-white p-4">
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="inline-flex items-center gap-1 rounded-md border border-[#D4D4D4] px-2.5 py-1.5 text-xs font-semibold text-[#003985]"
          >
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <h3 className="text-sm font-bold text-[#003985]">Security Activity — {selected.id}</h3>
            <p className="text-xs text-[#555555]">Append-only security audit record</p>
          </div>
        </div>
        <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 text-xs space-y-2">
          <div><strong>Activity ID:</strong> {selected.id}</div>
          <div><strong>Activity Type:</strong> {selected.activityType}</div>
          <div><strong>Module:</strong> {selected.module}</div>
          <div><strong>Description:</strong> {selected.description}</div>
          <div><strong>Performed By:</strong> {selected.performedBy}</div>
          <div><strong>Affected Employee:</strong> {selected.affectedEmployeeName ?? '—'}</div>
          <div><strong>Related Record:</strong> {selected.relatedRecordId ?? '—'}</div>
          <div><strong>Date & Time:</strong> {selected.timestamp}</div>
          <div><strong>Result:</strong> {selected.result}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[8px] border border-[#D4D4D4] bg-white p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative w-64">
          <Search size={14} className="absolute left-2.5 top-2 text-[#777777]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search activity, employee, ID..."
            className="h-8 w-full rounded-md border border-[#D4D4D4] pl-8 pr-2 text-xs"
          />
        </div>
        <select
          value={resultFilter}
          onChange={(e) => setResultFilter(e.target.value)}
          className="h-8 rounded-md border border-[#D4D4D4] px-2 text-xs text-[#003985]"
        >
          {['All', 'Success', 'Warning', 'Blocked'].map((r) => (
            <option key={r} value={r}>{r === 'All' ? 'All Results' : r}</option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-[6px] border border-[#D4D4D4]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F3F3F3] text-[11px] font-semibold uppercase text-[#555555]">
            <tr className="divide-x divide-[#D4D4D4]">
              <th className="px-3 py-2">Activity ID</th>
              <th className="px-3 py-2">Activity Type</th>
              <th className="px-3 py-2">Description</th>
              <th className="px-3 py-2">Performed By</th>
              <th className="px-3 py-2">Affected Employee</th>
              <th className="px-3 py-2">Date & Time</th>
              <th className="px-3 py-2">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFEFEF]">
            {filtered.map((a) => (
              <tr key={a.id} className="hover:bg-[#F9FAFB]">
                <td className="px-3 py-2 font-semibold text-[#003985]">
                  <button type="button" onClick={() => setSelected(a)} className="hover:underline">
                    {a.id}
                  </button>
                </td>
                <td className="px-3 py-2 font-medium text-[#003985]">{a.activityType}</td>
                <td className="px-3 py-2 text-[#555555]">{a.description}</td>
                <td className="px-3 py-2 text-[#555555]">{a.performedBy}</td>
                <td className="px-3 py-2 text-[#555555]">{a.affectedEmployeeName ?? '—'}</td>
                <td className="px-3 py-2 text-[#555555]">{a.timestamp}</td>
                <td className="px-3 py-2 font-semibold">{a.result}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
