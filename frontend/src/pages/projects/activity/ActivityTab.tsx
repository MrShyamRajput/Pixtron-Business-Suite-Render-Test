import { useMemo, useState } from 'react';
import { CheckSquare, FileText, Flag, FolderKanban, History, RefreshCw, Users } from 'lucide-react';
import type { ProjectsStore } from '../store';
import type { ActivityType } from '../types';
import { fmtTime, isoFromTs, fmtDate, todayISO } from '../utils';
import { Avatar, Card, EmptyState, linkBtn, ProjectFilterSelect, SearchInput, toolbarSelectCls } from '../components/ui';

const ICONS: Record<ActivityType, { icon: React.ReactNode; color: string }> = {
  Project: { icon: <FolderKanban size={14} />, color: '#003985' },
  Status: { icon: <RefreshCw size={14} />, color: '#ED691D' },
  Task: { icon: <CheckSquare size={14} />, color: '#0176D3' },
  Milestone: { icon: <Flag size={14} />, color: '#7C3AED' },
  Team: { icon: <Users size={14} />, color: '#1D9E75' },
  Document: { icon: <FileText size={14} />, color: '#06607F' },
};

interface Props {
  store: ProjectsStore;
  projectFilter: string;
  onProjectFilter: (id: string) => void;
  onOpenProject: (id: string) => void;
}

function dayLabel(iso: string): string {
  if (iso === todayISO()) return 'Today';
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const yIso = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  return iso === yIso ? 'Yesterday' : fmtDate(iso);
}

export function ActivityTab({ store, projectFilter, onProjectFilter, onOpenProject }: Props) {
  const [type, setType] = useState<'All' | ActivityType>('All');
  const [search, setSearch] = useState('');

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = store.activities
      .filter((a) => projectFilter === 'All' || a.projectId === projectFilter)
      .filter((a) => type === 'All' || a.type === type)
      .filter((a) => !q || `${a.description} ${a.employee}`.toLowerCase().includes(q))
      .sort((a, b) => b.ts - a.ts);
    const map = new Map<string, typeof list>();
    list.forEach((a) => {
      const k = isoFromTs(a.ts);
      map.set(k, [...(map.get(k) ?? []), a]);
    });
    return Array.from(map.entries());
  }, [store.activities, projectFilter, type, search]);

  const projectName = (id: string): string => store.projects.find((p) => p.id === id)?.name ?? '—';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#D4D4D4] bg-white p-3 shadow-sm">
        <ProjectFilterSelect projects={store.projects} value={projectFilter} onChange={onProjectFilter} />
        <SearchInput value={search} onChange={setSearch} placeholder="Search activity..." className="w-full sm:w-56" />
        <select aria-label="Activity type" value={type} onChange={(e) => setType(e.target.value as typeof type)} className={toolbarSelectCls}>
          <option value="All">All types</option>
          {(Object.keys(ICONS) as ActivityType[]).map((t) => <option key={t}>{t}</option>)}
        </select>
        <span className="ml-auto text-[11px] text-slate-500">Entries are added automatically when anything changes.</span>
      </div>

      {groups.length === 0 && (
        <Card>
          <EmptyState icon={<History size={22} />} title="No activity yet" message="Changes to projects, tasks, milestones, team and documents appear here." />
        </Card>
      )}

      {groups.map(([day, items]) => (
        <section key={day}>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#003985]">{dayLabel(day)}</h3>
          <Card>
            <ul className="divide-y divide-[#E2E8F0]">
              {items.map((a) => (
                <li key={a.id} className="flex items-start gap-3 px-4 py-3 text-xs">
                  <span
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ background: ICONS[a.type].color }}
                    aria-label={a.type}
                  >
                    {ICONS[a.type].icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-800">{a.description}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                      <Avatar name={a.employee} size={16} /> {a.employee} • {fmtTime(a.ts)} •{' '}
                      <button type="button" className={`${linkBtn} !font-medium`} onClick={() => onOpenProject(a.projectId)}>
                        {projectName(a.projectId)}
                      </button>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      ))}
    </div>
  );
}
