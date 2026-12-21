import type { ReactNode } from 'react';
import { FolderKanban } from 'lucide-react';
import type { ProjectTab } from '../types';

interface ProjectsHeaderProps {
  active: ProjectTab;
  onChange: (tab: ProjectTab) => void;
  actions?: ReactNode;
}

export function ProjectsHeader({ active, actions }: ProjectsHeaderProps) {
  const title =
    active === 'Overview'
      ? 'Projects'
      : active === 'Team'
        ? 'Team & Employee Assignment'
        : active === 'Progress'
          ? 'Progress Tracking'
          : active;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-1">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
          <FolderKanban className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-[#003985]">{title}</h1>
        </div>
      </div>

      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
