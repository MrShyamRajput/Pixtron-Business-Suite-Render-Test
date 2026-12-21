import { useEffect, useState } from 'react';
import { Download, Plus, Upload } from 'lucide-react';
import { ProjectsHeader } from './components/ProjectsHeader';
import { ProjectDrawer } from './components/ProjectDrawer';
import { ProjectFormModal } from './components/ProjectFormModal';
import { AccountModal } from './components/AccountModal';
import { ToastView, useConfirm, useToast } from './components/ui';
import { useProjectsStore } from './store';
import type { ProjectStatus, ProjectTab } from './types';
import { OverviewTab } from './overview/Projects';
import { TasksTab } from './tasks/Tasks';
import { MilestonesTab } from './overview/milestones/MilestonesTab';
import { TeamTab } from './team-assignment/TeamAssignment';
import { DocumentsTab } from './documents/DocumentsTab';
import { ActivityTab } from './activity/ActivityTab';
import { ProgressTrackingTab } from './progress-tracking/ProgressTracking';

interface ProjectsProps {
  /** Optional: jump to your real Accounts page instead of the built-in account popup. */
  onOpenAccount?: (accountName: string) => void;
  activeTab?: ProjectTab;
  onTabChange?: (tab: ProjectTab) => void;
}

export function Projects({ onOpenAccount, activeTab, onTabChange }: ProjectsProps = {}) {
  const store = useProjectsStore();
  const { toast, notify } = useToast();
  const { confirm, dialog } = useConfirm();

  const [internalTab, setInternalTab] = useState<ProjectTab>('Overview');
  const tab = activeTab ?? internalTab;
  const setTab = (next: ProjectTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };
  const [projectFilter, setProjectFilter] = useState('All');
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [form, setForm] = useState<{ id: string | null; status?: ProjectStatus } | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [showExport, setShowExport] = useState(false);

  // If the filtered project is ever removed, fall back to All.
  useEffect(() => {
    if (projectFilter !== 'All' && !store.projects.some((p) => p.id === projectFilter)) setProjectFilter('All');
  }, [projectFilter, store.projects]);

  const openAccount = (name: string): void => (onOpenAccount ? onOpenAccount(name) : setAccount(name));
  const goToTab = (next: ProjectTab, projectId?: string): void => {
    if (projectId) setProjectFilter(projectId);
    setDrawerId(null);
    setTab(next);
  };

  const common = { store, notify, confirm, projectFilter, onProjectFilter: setProjectFilter, onOpenProject: setDrawerId };

  return (
    <div className="font-['Ubuntu',sans-serif]">
      <div className="space-y-3">
        <ProjectsHeader
          active={tab}
          onChange={setTab}
          actions={
            tab === 'Overview' ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowImport(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3.5 py-2 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3]"
                >
                  <Upload size={14} /> Import
                </button>
                <button
                  type="button"
                  onClick={() => setShowExport(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3.5 py-2 text-xs font-semibold text-[#003985] hover:bg-[#F3F3F3]"
                >
                  <Download size={14} /> Export
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ id: null })}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15]"
                >
                  <Plus size={14} /> New Project
                </button>
              </>
            ) : undefined
          }
        />

        {tab === 'Overview' && (
          <OverviewTab
            store={store}
            notify={notify}
            onOpenProject={setDrawerId}
            onOpenAccount={openAccount}
            onNew={(status) => setForm({ id: null, status })}
            showImport={showImport}
            setShowImport={setShowImport}
            showExport={showExport}
            setShowExport={setShowExport}
          />
        )}
        {tab === 'Tasks' && <TasksTab {...common} />}
        {tab === 'Milestones' && <MilestonesTab {...common} />}
        {tab === 'Team' && <TeamTab {...common} />}
        {tab === 'Documents' && <DocumentsTab {...common} />}
        {(tab as string) === 'Progress' && (
          <ProgressTrackingTab
            store={store}
            projectFilter={projectFilter}
            onProjectFilter={setProjectFilter}
            notify={notify}
          />
        )}
        {tab === 'Activity' && (
          <ActivityTab store={store} projectFilter={projectFilter} onProjectFilter={setProjectFilter} onOpenProject={setDrawerId} />
        )}
      </div>

      {drawerId && (
        <ProjectDrawer
          store={store}
          projectId={drawerId}
          onClose={() => setDrawerId(null)}
          onEdit={(id) => setForm({ id })}
          onGoTab={goToTab}
          onOpenAccount={openAccount}
          notify={notify}
        />
      )}
      {form && (
        <ProjectFormModal
          store={store}
          projectId={form.id}
          defaultStatus={form.status}
          onClose={() => setForm(null)}
          notify={notify}
        />
      )}
      {account && (
        <AccountModal store={store} name={account} onClose={() => setAccount(null)} onOpenProject={setDrawerId} />
      )}
      {dialog}
      <ToastView toast={toast} />
    </div>
  );
}

export default Projects;
