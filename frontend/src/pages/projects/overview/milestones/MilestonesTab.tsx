import { useState } from 'react';
import { Flag, Pencil, Plus, Trash2 } from 'lucide-react';
import { MILESTONE_STATUSES } from '../../constants';
import type { ProjectsStore } from '../../store';
import type { MilestoneStatus } from '../../types';
import { fmtDate, isMilestoneOverdue, MILESTONE_DOT, milestoneBadge } from '../../utils';
import {
  Badge, btnPrimary, Card, EmptyState, iconBtn, inlineSelectCls, linkBtn, ProgressBar, ProjectFilterSelect,
  toolbarSelectCls, type Confirm, type Notify,
} from '../../components/ui';
import { MilestoneFormModal } from './MilestoneFormModal';

interface Props {
  store: ProjectsStore;
  projectFilter: string;
  onProjectFilter: (id: string) => void;
  onOpenProject: (id: string) => void;
  confirm: Confirm;
  notify: Notify;
}

export function MilestonesTab({ store, projectFilter, onProjectFilter, onOpenProject, confirm, notify }: Props) {
  const [status, setStatus] = useState<'All' | MilestoneStatus>('All');
  const [form, setForm] = useState<{ id: string | null } | null>(null);

  const projects = store.projects.filter((p) => projectFilter === 'All' || p.id === projectFilter);
  const groups = projects
    .map((p) => ({
      project: p,
      all: store.milestones.filter((m) => m.projectId === p.id),
      items: store.milestones
        .filter((m) => m.projectId === p.id && (status === 'All' || m.status === status))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#D4D4D4] bg-white p-3 shadow-sm">
        <ProjectFilterSelect projects={store.projects} value={projectFilter} onChange={onProjectFilter} />
        <select aria-label="Milestone status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={toolbarSelectCls}>
          <option value="All">All statuses</option>
          {MILESTONE_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <button type="button" onClick={() => setForm({ id: null })} className={`${btnPrimary} ml-auto`}>
          <Plus size={14} /> New Milestone
        </button>
      </div>

      {groups.length === 0 && (
        <Card>
          <EmptyState
            icon={<Flag size={22} />}
            title="No milestones found"
            message="Add a milestone to start tracking key deliverables."
            action={<button type="button" className={btnPrimary} onClick={() => setForm({ id: null })}><Plus size={14} /> New Milestone</button>}
          />
        </Card>
      )}

      {groups.map(({ project, all, items }) => {
        const done = all.filter((m) => m.status === 'Completed').length;
        const pct = all.length ? Math.round((done / all.length) * 100) : 0;
        return (
          <Card key={project.id} className="p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
              <button type="button" className={`${linkBtn} text-sm`} onClick={() => onOpenProject(project.id)}>{project.name}</button>
              <div className="flex w-56 items-center gap-2 text-[11px] text-slate-600">
                <ProgressBar value={pct} color="#1D9E75" />
                <span className="whitespace-nowrap">{done}/{all.length} done</span>
              </div>
            </div>
            <ol className="relative ml-2 border-l-2 border-[#E2E8F0] pl-6">
              {items.map((m) => {
                const overdue = isMilestoneOverdue(m);
                const linked = store.tasks.filter((t) => t.milestoneId === m.id);
                const linkedDone = linked.filter((t) => t.status === 'Completed').length;
                return (
                  <li key={m.id} className="relative pb-5 last:pb-0">
                    <span
                      className="absolute -left-[33px] top-1 h-4 w-4 rounded-full border-2 border-white shadow"
                      style={{ background: MILESTONE_DOT[m.status] }}
                      aria-hidden="true"
                    />
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-800">{m.name}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {fmtDate(m.startDate)} → <span className={overdue ? 'font-semibold text-red-600' : ''}>{fmtDate(m.dueDate)}</span>
                          {m.completionDate && <> • Completed {fmtDate(m.completionDate)}</>}
                          {linked.length > 0 && <> • Tasks {linkedDone}/{linked.length}</>}
                        </p>
                        {m.description && <p className="mt-1 text-xs text-slate-600">{m.description}</p>}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge className={milestoneBadge(m.status)}>{overdue && m.status !== 'Delayed' ? 'Overdue' : m.status}</Badge>
                        <select
                          aria-label={`Status of ${m.name}`}
                          value={m.status}
                          onChange={(e) => {
                            store.updateMilestone(m.id, { status: e.target.value as MilestoneStatus });
                            notify(`Milestone marked ${e.target.value}.`);
                          }}
                          className={inlineSelectCls}
                        >
                          {MILESTONE_STATUSES.map((s) => <option key={s}>{s}</option>)}
                        </select>
                        <button type="button" aria-label="Edit milestone" className={iconBtn} onClick={() => setForm({ id: m.id })}>
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          aria-label="Delete milestone"
                          className={iconBtn}
                          onClick={() =>
                            confirm(
                              linked.length
                                ? `Delete "${m.name}"? ${linked.length} linked task(s) will be kept but unlinked.`
                                : `Delete milestone "${m.name}"?`,
                              () => {
                                store.deleteMilestone(m.id);
                                notify('Milestone deleted.');
                              },
                            )
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>
        );
      })}

      {form && <MilestoneFormModal store={store} milestoneId={form.id} defaultProjectId={projectFilter} onClose={() => setForm(null)} notify={notify} />}
    </div>
  );
}
