import { Building2 } from 'lucide-react';
import type { ProjectsStore } from '../store';
import { formatINR, statusBadge } from '../utils';
import { Badge, Modal } from './ui';

// Fallback account view. Pass `onOpenAccount` to <Projects /> to jump to your real Accounts page instead.
export function AccountModal({
  store,
  name,
  onClose,
  onOpenProject,
}: {
  store: ProjectsStore;
  name: string;
  onClose: () => void;
  onOpenProject: (id: string) => void;
}) {
  const own = store.projects.filter((p) => p.customer === name);
  const total = own.reduce((sum, p) => sum + p.budget, 0);

  return (
    <Modal title="Account Details" onClose={onClose} size="md">
      <div className="space-y-4 p-5 text-xs">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#003985]/10 text-[#003985]">
            <Building2 size={18} />
          </span>
          <div>
            <p className="text-sm font-bold text-[#003985]">{name}</p>
            <p className="text-slate-500">
              {own.length} project(s) • Total budget {formatINR(total)}
            </p>
          </div>
        </div>
        <ul className="divide-y divide-[#E2E8F0] rounded-md border border-[#D4D4D4]">
          {own.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenProject(p.id);
                }}
                className="text-left font-semibold text-[#0176D3] hover:underline"
              >
                {p.name}
              </button>
              <Badge className={statusBadge(p.status)}>{p.status}</Badge>
            </li>
          ))}
          {own.length === 0 && <li className="px-3 py-6 text-center text-slate-500">No projects yet.</li>}
        </ul>
      </div>
    </Modal>
  );
}
