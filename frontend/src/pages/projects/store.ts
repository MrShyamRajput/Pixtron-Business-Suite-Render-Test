import { useState } from 'react';
import { CURRENT_USER, EMPLOYEES } from './constants';
import {
  SAMPLE_ACTIVITIES,
  SAMPLE_DOCUMENTS,
  SAMPLE_MEMBERS,
  SAMPLE_MILESTONES,
  SAMPLE_PROJECTS,
  SAMPLE_TASKS,
} from './data';
import type {
  Activity,
  ActivityType,
  Milestone,
  MilestoneStatus,
  Priority,
  Project,
  ProjectDocument,
  ProjectRole,
  ProjectStatus,
  ProjectType,
  Task,
  TaskStatus,
  TeamMember,
} from './types';
import { fmtDate, todayISO, toNumber, uid } from './utils';

// The project form only holds project fields. Team members are managed in the Team tab.
export interface ProjectFormValues {
  name: string;
  customer: string;
  type: ProjectType;
  priority: Priority;
  startDate: string;
  deadline: string;
  budget: string;
  budgetUsed: string;
  status: ProjectStatus;
  manager: string;
  description: string;
}

export type TaskInput = Omit<Task, 'id'>;
export type MilestoneInput = Omit<Milestone, 'id'>;
export type MemberInput = Omit<TeamMember, 'id'>;
export type DocumentInput = Omit<ProjectDocument, 'id' | 'uploadedBy' | 'uploadedDate'>;

/**
 * Single source of truth for all six tabs. Every list below is flat and keyed by projectId,
 * so each tab reads and writes only its own entity. To go live, replace the useState seeds
 * with API / Firestore calls (one function per entity).
 */
export function useProjectsStore() {
  const [projects, setProjects] = useState<Project[]>(SAMPLE_PROJECTS);
  const [tasks, setTasks] = useState<Task[]>(SAMPLE_TASKS);
  const [milestones, setMilestones] = useState<Milestone[]>(SAMPLE_MILESTONES);
  const [members, setMembers] = useState<TeamMember[]>(SAMPLE_MEMBERS);
  const [documents, setDocuments] = useState<ProjectDocument[]>(SAMPLE_DOCUMENTS);
  const [activities, setActivities] = useState<Activity[]>(SAMPLE_ACTIVITIES);

  const log = (projectId: string, description: string, type: ActivityType, refId?: string): void => {
    setActivities((prev) => [
      { id: uid('act'), projectId, description, employee: CURRENT_USER, ts: Date.now(), type, refId },
      ...prev,
    ]);
  };

  /* ---------- projects ---------- */

  // Keeps the Team tab in sync with the Project Manager chosen on the project.
  const syncManager = (projectId: string, manager: string, previousManager?: string): void => {
    setMembers((prev) => {
      let next = prev;
      if (previousManager && previousManager !== manager) {
        next = next.map((m) =>
          m.projectId === projectId && m.name === previousManager && m.role === 'Project Manager'
            ? { ...m, role: 'Engineer' as ProjectRole }
            : m,
        );
      }
      const existing = next.find((m) => m.projectId === projectId && m.name === manager);
      if (existing) {
        return next.map((m) => (m === existing ? { ...m, role: 'Project Manager' as ProjectRole } : m));
      }
      const emp = EMPLOYEES.find((e) => e.name === manager);
      return [
        ...next,
        {
          id: uid('tm'),
          projectId,
          name: manager,
          designation: emp?.designation ?? '',
          role: 'Project Manager',
          email: emp?.email ?? '',
          assignedDate: todayISO(),
        },
      ];
    });
  };

  const addProject = (v: ProjectFormValues): Project => {
    const project: Project = {
      id: uid('prj'),
      name: v.name.trim(),
      customer: v.customer,
      type: v.type,
      priority: v.priority,
      startDate: v.startDate,
      deadline: v.deadline,
      budget: toNumber(v.budget),
      budgetUsed: 0,
      status: v.status,
      manager: v.manager,
      description: v.description.trim(),
      createdAt: todayISO(),
    };
    setProjects((prev) => [project, ...prev]);
    syncManager(project.id, project.manager);
    log(project.id, 'Project Created', 'Project');
    return project;
  };

  const updateProject = (id: string, v: ProjectFormValues): void => {
    const prev = projects.find((p) => p.id === id);
    if (!prev) return;
    const next: Project = {
      ...prev,
      name: v.name.trim(),
      customer: v.customer,
      type: v.type,
      priority: v.priority,
      startDate: v.startDate,
      deadline: v.deadline,
      budget: toNumber(v.budget),
      budgetUsed: toNumber(v.budgetUsed),
      status: v.status,
      manager: v.manager,
      description: v.description.trim(),
    };
    setProjects((list) => list.map((p) => (p.id === id ? next : p)));
    log(id, 'Project Details Updated', 'Project');
    if (prev.deadline !== next.deadline) {
      log(id, `Deadline Changed (${fmtDate(prev.deadline)} to ${fmtDate(next.deadline)})`, 'Project');
    }
    if (prev.status !== next.status) {
      log(id, `Project Status Changed to ${next.status}`, 'Status');
      if (next.status === 'Completed') log(id, 'Project Completed', 'Status');
    }
    if (prev.manager !== next.manager) {
      syncManager(id, next.manager, prev.manager);
      log(id, `Project Manager Assigned (${next.manager})`, 'Team');
    }
  };

  const changeProjectStatus = (id: string, status: ProjectStatus): void => {
    const prev = projects.find((p) => p.id === id);
    if (!prev || prev.status === status) return;
    setProjects((list) => list.map((p) => (p.id === id ? { ...p, status } : p)));
    log(id, `Project Status Changed to ${status}`, 'Status');
    if (status === 'Completed') log(id, 'Project Completed', 'Status');
  };

  const bulkChangeStatus = (ids: string[], status: ProjectStatus): void => {
    ids.forEach((id) => changeProjectStatus(id, status));
  };

  /* ---------- tasks ---------- */

  const addTask = (v: TaskInput): Task => {
    const task: Task = { ...v, id: uid('t') };
    setTasks((prev) => [task, ...prev]);
    log(task.projectId, `Task Created (${task.name})`, 'Task', task.id);
    return task;
  };

  const updateTask = (id: string, patch: Partial<Omit<Task, 'id'>>): void => {
    const prev = tasks.find((t) => t.id === id);
    if (!prev) return;
    setTasks((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    log(prev.projectId, `Task Updated (${patch.name ?? prev.name})`, 'Task', id);
    if (patch.status && patch.status !== prev.status) {
      log(
        prev.projectId,
        patch.status === 'Completed'
          ? `Task Completed (${prev.name})`
          : `Task Status Changed to ${patch.status} (${prev.name})`,
        'Task',
        id,
      );
    }
  };

  const setTaskStatus = (id: string, status: TaskStatus): void => {
    const prev = tasks.find((t) => t.id === id);
    if (!prev || prev.status === status) return;
    setTasks((list) => list.map((t) => (t.id === id ? { ...t, status } : t)));
    log(
      prev.projectId,
      status === 'Completed'
        ? `Task Completed (${prev.name})`
        : `Task Status Changed to ${status} (${prev.name})`,
      'Task',
      id,
    );
  };

  const deleteTasks = (ids: string[]): void => {
    const removed = tasks.filter((t) => ids.includes(t.id));
    setTasks((list) => list.filter((t) => !ids.includes(t.id)));
    removed.forEach((t) => log(t.projectId, `Task Deleted (${t.name})`, 'Task'));
  };

  /* ---------- milestones ---------- */

  const addMilestone = (v: MilestoneInput): Milestone => {
    const milestone: Milestone = {
      ...v,
      id: uid('ms'),
      completionDate: v.status === 'Completed' ? v.completionDate || todayISO() : '',
    };
    setMilestones((prev) => [...prev, milestone]);
    log(milestone.projectId, `Milestone Added (${milestone.name})`, 'Milestone', milestone.id);
    return milestone;
  };

  const updateMilestone = (id: string, patch: Partial<Omit<Milestone, 'id'>>): void => {
    const prev = milestones.find((m) => m.id === id);
    if (!prev) return;
    const status = patch.status ?? prev.status;
    const completionDate =
      status === 'Completed' ? patch.completionDate || prev.completionDate || todayISO() : '';
    setMilestones((list) =>
      list.map((m) => (m.id === id ? { ...m, ...patch, status, completionDate } : m)),
    );
    log(
      prev.projectId,
      `Milestone Updated (${patch.name ?? prev.name}) as ${status}`,
      'Milestone',
      id,
    );
  };

  const deleteMilestone = (id: string): void => {
    const prev = milestones.find((m) => m.id === id);
    if (!prev) return;
    setMilestones((list) => list.filter((m) => m.id !== id));
    setTasks((list) => list.map((t) => (t.milestoneId === id ? { ...t, milestoneId: '' } : t)));
    log(prev.projectId, `Milestone Deleted (${prev.name})`, 'Milestone');
  };

  /* ---------- team ---------- */

  const addMember = (v: MemberInput): void => {
    setMembers((prev) => [...prev, { ...v, id: uid('tm') }]);
    log(v.projectId, `Team Member Added (${v.name} as ${v.role})`, 'Team');
  };

  const setMemberRole = (id: string, role: ProjectRole): void => {
    const prev = members.find((m) => m.id === id);
    if (!prev || prev.role === role) return;
    setMembers((list) => list.map((m) => (m.id === id ? { ...m, role } : m)));
    log(prev.projectId, `Team Role Changed (${prev.name} to ${role})`, 'Team');
  };

  const removeMember = (id: string): void => {
    const prev = members.find((m) => m.id === id);
    if (!prev) return;
    setMembers((list) => list.filter((m) => m.id !== id));
    log(prev.projectId, `Team Member Removed (${prev.name})`, 'Team');
  };

  /* ---------- documents ---------- */

  const addDocument = (v: DocumentInput): void => {
    const doc: ProjectDocument = {
      ...v,
      id: uid('doc'),
      uploadedBy: CURRENT_USER,
      uploadedDate: todayISO(),
    };
    setDocuments((prev) => [doc, ...prev]);
    log(v.projectId, `Document Uploaded (${v.name})`, 'Document', doc.id);
  };

  const deleteDocument = (id: string): void => {
    const prev = documents.find((d) => d.id === id);
    if (!prev) return;
    setDocuments((list) => list.filter((d) => d.id !== id));
    log(prev.projectId, `Document Deleted (${prev.name})`, 'Document');
  };

  return {
    projects,
    tasks,
    milestones,
    members,
    documents,
    activities,
    addProject,
    updateProject,
    changeProjectStatus,
    bulkChangeStatus,
    addTask,
    updateTask,
    setTaskStatus,
    deleteTasks,
    addMilestone,
    updateMilestone,
    deleteMilestone,
    addMember,
    setMemberRole,
    removeMember,
    addDocument,
    deleteDocument,
  };
}

export type ProjectsStore = ReturnType<typeof useProjectsStore>;

// Used by the milestone form for typing only.
export type { MilestoneStatus };
