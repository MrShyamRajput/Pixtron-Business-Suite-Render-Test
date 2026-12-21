import { useState, type FormEvent } from 'react';
import { MILESTONE_STATUSES } from '../../constants';
import type { ProjectsStore } from '../../store';
import type { MilestoneStatus } from '../../types';
import { todayISO } from '../../utils';
import { btnOutline, btnPrimary, Field, inputCls, Modal, textareaCls, type Notify } from '../../components/ui';

interface Props {
  store: ProjectsStore;
  milestoneId: string | null;
  defaultProjectId: string;
  onClose: () => void;
  notify: Notify;
}

export function MilestoneFormModal({ store, milestoneId, defaultProjectId, onClose, notify }: Props) {
  const editing = milestoneId ? store.milestones.find((m) => m.id === milestoneId) : undefined;
  const [form, setForm] = useState(() =>
    editing
      ? { ...editing }
      : {
          projectId: store.projects.some((p) => p.id === defaultProjectId) ? defaultProjectId : store.projects[0]?.id ?? '',
          name: '',
          description: '',
          startDate: todayISO(),
          dueDate: todayISO(),
          status: 'Pending' as MilestoneStatus,
          completionDate: '',
        },
  );
  const [errors, setErrors] = useState<{ name?: string; dueDate?: string; projectId?: string }>({});
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]): void => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e: FormEvent): void => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!form.projectId) next.projectId = 'Select a project.';
    if (!form.name.trim()) next.name = 'Milestone Name is required.';
    if (form.startDate && form.dueDate && form.dueDate < form.startDate) next.dueDate = 'Due Date cannot be before Start Date.';
    setErrors(next);
    if (Object.keys(next).length) return;

    const values = { ...form, name: form.name.trim(), description: form.description.trim() };
    if (editing) {
      const { projectId: _ignored, ...patch } = values;
      void _ignored;
      store.updateMilestone(editing.id, patch);
      notify('Milestone updated successfully.');
    } else {
      store.addMilestone(values);
      notify('Milestone added successfully.');
    }
    onClose();
  };

  return (
    <Modal title={editing ? 'Edit Milestone' : 'New Milestone'} onClose={onClose} size="md">
      <form onSubmit={submit} noValidate className="space-y-4 p-6">
        <Field label="Project" required error={errors.projectId}>
          <select
            value={form.projectId}
            disabled={Boolean(editing)}
            onChange={(e) => set('projectId', e.target.value)}
            className={`${inputCls} disabled:bg-slate-50`}
          >
            {store.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="Milestone Name" required error={errors.name}>
          <input autoFocus type="text" value={form.name} onChange={(e) => set('name', e.target.value)} className={inputCls} placeholder="e.g. Panel wiring complete" />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Start Date">
            <input type="date" value={form.startDate} onChange={(e) => set('startDate', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Due Date" error={errors.dueDate}>
            <input type="date" value={form.dueDate} onChange={(e) => set('dueDate', e.target.value)} className={inputCls} />
          </Field>
        </div>
        <Field label="Status">
          <select value={form.status} onChange={(e) => set('status', e.target.value as MilestoneStatus)} className={inputCls}>
            {MILESTONE_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Description">
          <textarea rows={3} value={form.description} onChange={(e) => set('description', e.target.value)} className={textareaCls} />
        </Field>
        <div className="flex justify-end gap-2.5 border-t border-[#D4D4D4] pt-4">
          <button type="button" onClick={onClose} className={btnOutline}>Cancel</button>
          <button type="submit" className={btnPrimary}>{editing ? 'Save Changes' : 'Add Milestone'}</button>
        </div>
      </form>
    </Modal>
  );
}
