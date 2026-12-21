import { useRef, useState, type FormEvent } from 'react';
import { Upload } from 'lucide-react';
import { DOCUMENT_CATEGORIES } from '../constants';
import type { ProjectsStore } from '../store';
import type { DocumentCategory } from '../types';
import { docTypeFromName, fmtFileSize } from '../utils';
import { btnOutline, btnPrimary, Field, inputCls, Modal, type Notify } from '../components/ui';

interface Props {
  store: ProjectsStore;
  defaultProjectId: string;
  onClose: () => void;
  notify: Notify;
}

const MAX_BYTES = 10 * 1024 * 1024;

export function UploadDocumentModal({ store, defaultProjectId, onClose, notify }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [projectId, setProjectId] = useState(
    store.projects.some((p) => p.id === defaultProjectId) ? defaultProjectId : store.projects[0]?.id ?? '',
  );
  const [category, setCategory] = useState<DocumentCategory>('Customer Requirements');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');

  const pick = (f: File | undefined): void => {
    if (!f) return;
    if (f.size > MAX_BYTES) {
      setFile(null);
      setError('File is larger than 10 MB.');
      return;
    }
    setError('');
    setFile(f);
  };

  const submit = (e: FormEvent): void => {
    e.preventDefault();
    if (!file) {
      setError('Choose a file to upload.');
      return;
    }
    store.addDocument({
      projectId,
      name: file.name,
      category,
      fileType: docTypeFromName(file.name),
      fileSize: fmtFileSize(file.size),
      url: URL.createObjectURL(file),
    });
    notify('Document uploaded successfully.');
    onClose();
  };

  return (
    <Modal title="Upload Document" onClose={onClose} size="sm">
      <form onSubmit={submit} noValidate className="space-y-4 p-5">
        <Field label="Project" required>
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={inputCls}>
            {store.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="Category">
          <select value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)} className={inputCls}>
            {DOCUMENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <div>
          <span className="mb-1 block text-xs font-semibold text-[#003985]">File <span className="text-red-500">*</span></span>
          <input ref={input} type="file" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex w-full flex-col items-center gap-1 rounded-md border-2 border-dashed border-[#D4D4D4] px-4 py-6 text-xs text-slate-500 hover:border-[#003985] hover:text-[#003985]"
          >
            <Upload size={18} />
            {file ? <b className="text-slate-800">{file.name} ({fmtFileSize(file.size)})</b> : 'Click to choose a file (max 10 MB)'}
          </button>
          {error && <span className="mt-1 block text-[11px] text-red-600">{error}</span>}
        </div>
        <div className="flex justify-end gap-2.5 border-t border-[#D4D4D4] pt-4">
          <button type="button" onClick={onClose} className={btnOutline}>Cancel</button>
          <button type="submit" className={btnPrimary}>Upload</button>
        </div>
      </form>
    </Modal>
  );
}
