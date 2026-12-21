import { useMemo, useState } from 'react';
import { Download, Eye, FileText, Plus, Trash2 } from 'lucide-react';
import { DOCUMENT_CATEGORIES } from '../constants';
import type { ProjectsStore } from '../store';
import type { DocumentCategory } from '../types';
import { fmtDate } from '../utils';
import {
  Badge, btnPrimary, EmptyState, iconBtn, linkBtn, Pagination, ProjectFilterSelect, SearchInput, toolbarSelectCls,
  type Confirm, type Notify,
} from '../components/ui';
import { UploadDocumentModal } from './UploadDocumentModal';

interface Props {
  store: ProjectsStore;
  projectFilter: string;
  onProjectFilter: (id: string) => void;
  onOpenProject: (id: string) => void;
  confirm: Confirm;
  notify: Notify;
}

export function DocumentsTab({ store, projectFilter, onProjectFilter, onOpenProject, confirm, notify }: Props) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | DocumentCategory>('All');
  const [uploading, setUploading] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.documents
      .filter((d) => projectFilter === 'All' || d.projectId === projectFilter)
      .filter((d) => category === 'All' || d.category === category)
      .filter((d) => !q || d.name.toLowerCase().includes(q))
      .sort((a, b) => b.uploadedDate.localeCompare(a.uploadedDate));
  }, [store.documents, projectFilter, category, search]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(rows.length / perPage)));
  const pageRows = rows.slice((safePage - 1) * perPage, safePage * perPage);
  const projectName = (id: string): string => store.projects.find((p) => p.id === id)?.name ?? '—';

  const view = (url: string | undefined, name: string, download: boolean): void => {
    if (!url) {
      notify(`"${name}" is sample data and has no file attached. Upload a file to try this.`, 'error');
      return;
    }
    const a = document.createElement('a');
    a.href = url;
    if (download) a.download = name;
    else {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const th = 'whitespace-nowrap px-3 py-2.5 text-left text-[11px] font-bold uppercase tracking-wide text-[#003985]';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#D4D4D4] bg-white p-3 shadow-sm">
        <ProjectFilterSelect projects={store.projects} value={projectFilter} onChange={(v) => { onProjectFilter(v); setPage(1); }} />
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search document..." className="w-full sm:w-56" />
        <select aria-label="Category" value={category} onChange={(e) => { setCategory(e.target.value as typeof category); setPage(1); }} className={toolbarSelectCls}>
          <option value="All">All categories</option>
          {DOCUMENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button type="button" onClick={() => setUploading(true)} className={`${btnPrimary} ml-auto`}>
          <Plus size={14} /> Upload Document
        </button>
      </div>

      <div className="overflow-hidden rounded-lg border border-[#D4D4D4] bg-white shadow-sm">
        {rows.length === 0 ? (
          <EmptyState
            icon={<FileText size={22} />}
            title="No documents found"
            message="Upload requirement files, drawings, reports and more."
            action={<button type="button" className={btnPrimary} onClick={() => setUploading(true)}><Plus size={14} /> Upload Document</button>}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-xs">
                <thead className="bg-[#F3F6FB]">
                  <tr className="divide-x divide-[#D4D4D4]">
                    <th className={th}>Document</th>
                    <th className={th}>Project</th>
                    <th className={th}>Category</th>
                    <th className={th}>Type / Size</th>
                    <th className={th}>Uploaded</th>
                    <th className={`${th} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {pageRows.map((d) => (
                    <tr key={d.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-3 py-2.5 font-semibold text-slate-800">
                        <span className="flex items-center gap-2"><FileText size={14} className="text-[#003985]" />{d.name}</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <button type="button" className={linkBtn} onClick={() => onOpenProject(d.projectId)}>{projectName(d.projectId)}</button>
                      </td>
                      <td className="px-3 py-2.5"><Badge className="bg-[#003985]/10 text-[#003985]">{d.category}</Badge></td>
                      <td className="px-3 py-2.5 text-slate-600">{d.fileType} • {d.fileSize}</td>
                      <td className="px-3 py-2.5 text-slate-600">{fmtDate(d.uploadedDate)}<br /><span className="text-[11px] text-slate-400">{d.uploadedBy}</span></td>
                      <td className="px-3 py-2.5">
                        <div className="flex justify-end gap-0.5">
                          <button type="button" aria-label={`View ${d.name}`} className={iconBtn} onClick={() => view(d.url, d.name, false)}><Eye size={14} /></button>
                          <button type="button" aria-label={`Download ${d.name}`} className={iconBtn} onClick={() => view(d.url, d.name, true)}><Download size={14} /></button>
                          <button
                            type="button"
                            aria-label={`Delete ${d.name}`}
                            className={iconBtn}
                            onClick={() => confirm(`Delete document "${d.name}"?`, () => { store.deleteDocument(d.id); notify('Document deleted.'); })}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={safePage} perPage={perPage} total={rows.length} noun="documents" onPage={setPage} onPerPage={(n) => { setPerPage(n); setPage(1); }} />
          </>
        )}
      </div>

      {uploading && <UploadDocumentModal store={store} defaultProjectId={projectFilter} onClose={() => setUploading(false)} notify={notify} />}
    </div>
  );
}
