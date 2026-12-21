import { useState, type FormEvent } from 'react';
import { ACCOUNTS, EMPLOYEES, PRIORITIES, PROJECT_STATUSES, PROJECT_TYPES } from '../constants';
import type { ProjectFormValues, ProjectsStore } from '../store';
import type { Priority, ProjectStatus, ProjectType } from '../types';
import { isNumeric, todayISO } from '../utils';
import { btnOutline, btnPrimary, Field, inputCls, Modal, textareaCls, type Notify } from './ui';

interface ProjectFormModalProps {
  store: ProjectsStore;
  projectId: string | null; // null = new project
  defaultStatus?: ProjectStatus;
  onClose: () => void;
  onSaved?: (projectId: string) => void;
  notify: Notify;
}

type Errors = Partial<Record<keyof ProjectFormValues, string>>;

// One form for New and Edit. It only holds project fields: the team is managed in the Team tab.
export function ProjectFormModal({
  store,
  projectId,
  defaultStatus = 'Not Started',
  onClose,
  onSaved,
  notify,
}: ProjectFormModalProps) {
  const editing = projectId ? store.projects.find((p) => p.id === projectId) : undefined;

  const [form, setForm] = useState<ProjectFormValues>(() =>
    editing
      ? {
          name: editing.name,
          customer: editing.customer,
          type: editing.type,
          priority: editing.priority,
          startDate: editing.startDate,
          deadline: editing.deadline,
          budget: editing.budget ? String(editing.budget) : '',
          budgetUsed: editing.budgetUsed ? String(editing.budgetUsed) : '',
          status: editing.status,
          manager: editing.manager,
          description: editing.description,
        }
      : {
          name: '',
          customer: ACCOUNTS[0] ?? '',
          type: 'Installation',
          priority: 'Medium',
          startDate: todayISO(),
          deadline: todayISO(),
          budget: '',
          budgetUsed: '',
          status: defaultStatus,
          manager: EMPLOYEES[0]?.name ?? '',
          description: '',
        },
  );
  const [errors, setErrors] = useState<Errors>({});

  const set = <K extends keyof ProjectFormValues>(key: K, value: ProjectFormValues[K]): void =>
    setForm((f) => ({ ...f, [key]: value }));

  const customerOptions = ACCOUNTS.includes(form.customer) ? ACCOUNTS : [form.customer, ...ACCOUNTS];
  const managerOptions = EMPLOYEES.some((e) => e.name === form.manager)
    ? EMPLOYEES.map((e) => e.name)
    : [form.manager, ...EMPLOYEES.map((e) => e.name)];

  const validate = (): boolean => {
    const next: Errors = {};
    if (!form.name.trim()) next.name = 'Project Name is required.';
    if (form.startDate && form.deadline && form.deadline < form.startDate) {
      next.deadline = 'Deadline cannot be earlier than Start Date.';
    }
    if (form.budget.trim() && !isNumeric(form.budget)) next.budget = 'Budget must be a numeric value.';
    if (editing && form.budgetUsed.trim() && !isNumeric(form.budgetUsed)) {
      next.budgetUsed = 'Budget Used must be a numeric value.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = (e: FormEvent): void => {
    e.preventDefault();
    if (!validate()) return;
    if (editing) {
      store.updateProject(editing.id, form);
      notify('Project updated successfully.');
      onSaved?.(editing.id);
    } else {
      const created = store.addProject(form);
      notify('Project created successfully.');
      onSaved?.(created.id);
    }
    onClose();
  };

  return (
    <Modal title={editing ? 'Edit Project' : 'New Project'} onClose={onClose} size="lg">
      <form onSubmit={submit} className="p-6" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Project Name" required error={errors.name}>
            <input
              type="text"
              autoFocus
              placeholder="Enter project name"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              className={inputCls}
            />
          </Field>

          <Field label="Customer">
            <select value={form.customer} onChange={(e) => set('customer', e.target.value)} className={inputCls}>
              {customerOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Project Type">
            <select
              value={form.type}
              onChange={(e) => set('type', e.target.value as ProjectType)}
              className={inputCls}
            >
              {PROJECT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Priority">
            <select
              value={form.priority}
              onChange={(e) => set('priority', e.target.value as Priority)}
              className={inputCls}
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Start Date">
            <input
              type="date"
              value={form.startDate}
              onChange={(e) => set('startDate', e.target.value)}
              className={inputCls}
            />
          </Field>

          <Field label="Deadline" error={errors.deadline}>
            <input
              type="date"
              value={form.deadline}
              onChange={(e) => set('deadline', e.target.value)}
              className={inputCls}
            />
          </Field>

          <Field label="Budget (₹)" error={errors.budget}>
            <input
              type="text"
              inputMode="decimal"
              placeholder="Enter project budget"
              value={form.budget}
              onChange={(e) => set('budget', e.target.value)}
              className={inputCls}
            />
          </Field>

          <Field label="Status">
            <select
              value={form.status}
              onChange={(e) => set('status', e.target.value as ProjectStatus)}
              className={inputCls}
            >
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Project Manager">
            <select value={form.manager} onChange={(e) => set('manager', e.target.value)} className={inputCls}>
              {managerOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </Field>

          {editing ? (
            <Field label="Budget Used (₹)" error={errors.budgetUsed}>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Enter amount spent so far"
                value={form.budgetUsed}
                onChange={(e) => set('budgetUsed', e.target.value)}
                className={inputCls}
              />
            </Field>
          ) : (
            <p className="self-end pb-2 text-[11px] text-slate-500">
              The Project Manager is added to the Team tab automatically. Add other members from the Team tab.
            </p>
          )}

          <Field label="Description" className="sm:col-span-2">
            <textarea
              rows={3}
              placeholder="Enter project description..."
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              className={textareaCls}
            />
          </Field>
        </div>

        <div className="mt-6 flex justify-end gap-2.5 border-t border-[#D4D4D4] pt-4">
          <button type="button" onClick={onClose} className={btnOutline}>
            Cancel
          </button>
          <button type="submit" className={btnPrimary}>
            {editing ? 'Save Changes' : 'Create Project'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
