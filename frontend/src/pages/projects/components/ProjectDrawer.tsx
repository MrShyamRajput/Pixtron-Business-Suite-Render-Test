import { Calendar, FileText, History, ListChecks, Milestone as MilestoneIcon, Pencil, Users } from 'lucide-react';
import { PROJECT_STATUSES } from '../constants';
import type { ProjectsStore } from '../store';
import type { ProjectStatus, ProjectTab } from '../types';
import {
  daysBetween,
  fmtDate,
  formatINR,
  isMilestoneOverdue,
  isProjectOverdue,
  isTaskOverdue,
  priorityBadge,
  projectProgress,
  statusBadge,
  todayISO,
} from '../utils';
import { Badge, btnOutline, Card, Drawer, inlineSelectCls, linkBtn, ProgressBar, type Notify } from './ui';

interface ProjectDrawerProps {
  store: ProjectsStore;
  projectId: string;
  onClose: () => void;
  onEdit: (id: string) => void;
  onGoTab: (tab: ProjectTab, projectId: string) => void;
  onOpenAccount: (name: string) => void;
  notify: Notify;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="p-4">
      <h3 className="mb-3 border-b border-[#E2E8F0] pb-2 text-xs font-bold text-[#003985]">{title}</h3>
      {children}
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1 text-xs">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-800">{children}</span>
    </div>
  );
}

// Quick project details. Everything that belongs to a tab links out to that tab.
export function ProjectDrawer({ store, projectId, onClose, onEdit, onGoTab, onOpenAccount, notify }: ProjectDrawerProps) {
  const project = store.projects.find((p) => p.id === projectId);
  if (!project) return null;

  const tasks = store.tasks.filter((t) => t.projectId === projectId);
  const milestones = store.milestones.filter((m) => m.projectId === projectId);
  const members = store.members.filter((m) => m.projectId === projectId);
  const docs = store.documents.filter((d) => d.projectId === projectId);
  const activityCount = store.activities.filter((a) => a.projectId === projectId).length;

  const progress = projectProgress(project, store.tasks);
  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const overdueTasks = tasks.filter(isTaskOverdue).length;
  const completedMs = milestones.filter((m) => m.status === 'Completed').length;
  const delayedMs = milestones.filter((m) => m.status === 'Delayed' || isMilestoneOverdue(m)).length;

  const duration = project.startDate && project.deadline ? daysBetween(project.startDate, project.deadline) : 0;
  const remaining = project.deadline ? daysBetween(todayISO(), project.deadline) : 0;
  const overdue = isProjectOverdue(project);
  const remainingLabel =
    project.status === 'Completed'
      ? 'Completed'
      : remaining < 0
        ? `${Math.abs(remaining)} day(s) overdue`
        : `${remaining} day(s) remaining`;

  const engineers = members.filter((m) => m.role !== 'Project Manager').map((m) => m.name);

  const links: Array<{ tab: ProjectTab; label: string; count: number; icon: React.ReactNode }> = [
    { tab: 'Tasks', label: 'Tasks', count: tasks.length, icon: <ListChecks size={14} /> },
    { tab: 'Milestones', label: 'Milestones', count: milestones.length, icon: <MilestoneIcon size={14} /> },
    { tab: 'Team', label: 'Team', count: members.length, icon: <Users size={14} /> },
    { tab: 'Documents', label: 'Documents', count: docs.length, icon: <FileText size={14} /> },
    { tab: 'Activity', label: 'Activity', count: activityCount, icon: <History size={14} /> },
  ];

  const changeStatus = (status: ProjectStatus): void => {
    store.changeProjectStatus(projectId, status);
    notify(`Project moved to ${status}.`);
  };

  return (
    <Drawer title={project.name} onClose={onClose}>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={statusBadge(project.status)}>{project.status}</Badge>
          <Badge className={priorityBadge(project.priority)}>{project.priority}</Badge>
          <span className="text-xs text-slate-500">{project.type}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Change project status"
            value={project.status}
            onChange={(e) => changeStatus(e.target.value as ProjectStatus)}
            className={inlineSelectCls}
          >
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => onEdit(projectId)} className={btnOutline}>
            <Pencil size={13} />
            Edit Project
          </button>
        </div>

        <Section title="Project Information">
          <Row label="Customer">
            <button type="button" onClick={() => onOpenAccount(project.customer)} className={linkBtn}>
              {project.customer}
            </button>
          </Row>
          <Row label="Project Manager">{project.manager}</Row>
          <Row label="Type">{project.type}</Row>
          <p className="mt-2 border-t border-[#E2E8F0] pt-2 text-xs text-slate-600">
            {project.description || 'No description provided.'}
          </p>
        </Section>

        <Section title="Timeline">
          <Row label="Start Date">{fmtDate(project.startDate)}</Row>
          <Row label="Deadline">
            <span className={overdue ? 'font-semibold text-red-600' : ''}>{fmtDate(project.deadline)}</span>
          </Row>
          <Row label="Duration">{duration} day(s)</Row>
          <Row label="Days Remaining">
            <span className={`inline-flex items-center gap-1 ${overdue ? 'font-semibold text-red-600' : ''}`}>
              <Calendar size={12} />
              {remainingLabel}
            </span>
          </Row>
        </Section>

        <Section title="Financials">
          <Row label="Project Budget">{formatINR(project.budget)}</Row>
          <Row label="Budget Used">{formatINR(project.budgetUsed)}</Row>
          <Row label="Remaining Budget">
            <span className={project.budget - project.budgetUsed < 0 ? 'text-red-600' : 'text-emerald-700'}>
              {formatINR(project.budget - project.budgetUsed)}
            </span>
          </Row>
        </Section>

        <Section title={`Progress (${progress}%)`}>
          <ProgressBar value={progress} />
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-md bg-emerald-50 p-2">
              <p className="text-base font-bold text-emerald-700">{completedTasks}</p>
              <p className="text-[11px] text-slate-600">Tasks done</p>
            </div>
            <div className="rounded-md bg-sky-50 p-2">
              <p className="text-base font-bold text-[#0176D3]">{tasks.length - completedTasks}</p>
              <p className="text-[11px] text-slate-600">Tasks pending</p>
            </div>
            <div className="rounded-md bg-red-50 p-2">
              <p className="text-base font-bold text-red-600">{overdueTasks}</p>
              <p className="text-[11px] text-slate-600">Tasks overdue</p>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-md bg-emerald-50 p-2">
              <p className="text-base font-bold text-emerald-700">{completedMs}</p>
              <p className="text-[11px] text-slate-600">Milestones done</p>
            </div>
            <div className="rounded-md bg-sky-50 p-2">
              <p className="text-base font-bold text-[#0176D3]">{milestones.length - completedMs}</p>
              <p className="text-[11px] text-slate-600">Milestones pending</p>
            </div>
            <div className="rounded-md bg-red-50 p-2">
              <p className="text-base font-bold text-red-600">{delayedMs}</p>
              <p className="text-[11px] text-slate-600">Delayed</p>
            </div>
          </div>
        </Section>

        <Section title="Team Summary">
          <Row label="Project Manager">{project.manager}</Row>
          <Row label="Total Team Members">{members.length}</Row>
          <Row label="Assigned Engineers">{engineers.length ? engineers.join(', ') : '—'}</Row>
        </Section>

        <Section title="Open in">
          <div className="flex flex-wrap gap-2">
            {links.map((l) => (
              <button
                key={l.tab}
                type="button"
                onClick={() => onGoTab(l.tab, projectId)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3]"
              >
                {l.icon}
                {l.label}
                <span className="rounded-full bg-[#003985]/10 px-1.5 text-[11px]">{l.count}</span>
              </button>
            ))}
          </div>
        </Section>
      </div>
    </Drawer>
  );
}
