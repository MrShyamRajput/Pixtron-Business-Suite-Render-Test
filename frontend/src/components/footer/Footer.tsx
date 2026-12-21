import { useState, type FormEvent } from 'react';
import {
  ListTodo,
  Search,
  RefreshCw,
  ArrowUpDown,
  Minus,
  X,
} from 'lucide-react';

interface TodoTask {
  id: string;
  assignedTo: string;
  relatedTo: string;
  subject: string;
  name: string;
  dueDate: string;
  comments: string;
  status: string;
  priority: string;
  createdAt: number;
}

const STATUS_OPTIONS = [
  '--None--',
  'Not Started',
  'In Progress',
  'Completed',
  'Waiting on someone else',
  'Deferred',
];

const PRIORITY_OPTIONS = ['--None--', 'High', 'Normal', 'Low'];

export function Footer() {
  const [isOpen, setIsOpen] = useState(false);
  const [tasks, setTasks] = useState<TodoTask[]>([]);

  // Toolbar popovers (only first 3 icons: Search, Refresh, Sort)
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSort, setShowSort] = useState(false);
  const [sortBy, setSortBy] = useState<
    'Due Date' | 'Last Modified Date' | 'Created Date'
  >('Created Date');
  const [sortDir, setSortDir] = useState<'Ascending' | 'Descending'>(
    'Descending',
  );
  const [draftSortBy, setDraftSortBy] = useState(sortBy);
  const [draftSortDir, setDraftSortDir] = useState(sortDir);

  // New Task Modal
  const [isNewTaskOpen, setIsNewTaskOpen] = useState(false);
  const [assignedTo, setAssignedTo] = useState('');
  const [relatedTo, setRelatedTo] = useState('');
  const [subject, setSubject] = useState('');
  const [name, setName] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [comments, setComments] = useState('');
  const [status, setStatus] = useState('Not Started');
  const [priority, setPriority] = useState('Normal');

  const filteredTasks = tasks
    .filter((t) => {
      const q = searchQuery.toLowerCase();
      return (
        !q ||
        t.subject.toLowerCase().includes(q) ||
        t.assignedTo.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const diff = a.createdAt - b.createdAt;
      return sortDir === 'Ascending' ? diff : -diff;
    });

  const resetTaskForm = () => {
    setAssignedTo('');
    setRelatedTo('');
    setSubject('');
    setName('');
    setDueDate('');
    setComments('');
    setStatus('Not Started');
    setPriority('Normal');
  };

  const saveTask = (keepOpen: boolean) => {
    if (!subject.trim()) return;
    const newTask: TodoTask = {
      id: Date.now().toString(),
      assignedTo: assignedTo.trim() || 'Sujal Naik',
      relatedTo: relatedTo.trim(),
      subject: subject.trim(),
      name: name.trim(),
      dueDate,
      comments: comments.trim(),
      status,
      priority,
      createdAt: Date.now(),
    };
    setTasks((prev) => [newTask, ...prev]);
    resetTaskForm();
    if (!keepOpen) {
      setIsNewTaskOpen(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveTask(false);
  };

  return (
    <div className="relative">
      {/* Floating To Do List Panel */}
      {isOpen && (
        <div className="absolute bottom-full left-3 z-40 flex h-[480px] w-[calc(100vw-24px)] max-w-[380px] flex-col overflow-hidden rounded-t-xl border border-[#DDDBDA] bg-[#FFFFFF] shadow-2xl">
          {/* Panel Header */}
          <div className="flex items-center justify-between border-b-2 border-[#0176D3] bg-[#FFFFFF] px-4 py-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#003985]">
              <ListTodo className="h-4 w-4 text-[#003985]" />
              <span>To Do List</span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Minimize To Do List"
              className="rounded p-1 text-[#0176D3] hover:bg-slate-100"
            >
              <Minus className="h-4 w-4" />
            </button>
          </div>

          {/* Toolbar (Only first 3 icons: Search, Refresh, Sort) */}
          <div className="relative flex items-center justify-between border-b border-[#DDDBDA] bg-[#FFFFFF] px-3 py-2">
            <span className="text-xs font-semibold text-[#003985]">All</span>

            <div className="flex items-center gap-1.5">
              {/* 1. Search */}
              <button
                type="button"
                onClick={() => {
                  setShowSearch((prev) => !prev);
                  setShowSort(false);
                }}
                title="Search"
                className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${
                  showSearch
                    ? 'border-[#0176D3] bg-[#0176D3] text-white'
                    : 'border-[#DDDBDA] text-[#0176D3] hover:bg-[#F4F6F9]'
                }`}
              >
                <Search className="h-3.5 w-3.5" />
              </button>

              {/* 2. Refresh */}
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setShowSearch(false);
                  setShowSort(false);
                }}
                title="Refresh"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-[#DDDBDA] text-[#0176D3] transition hover:bg-[#F4F6F9]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>

              {/* 3. Sort */}
              <button
                type="button"
                onClick={() => {
                  setDraftSortBy(sortBy);
                  setDraftSortDir(sortDir);
                  setShowSort((prev) => !prev);
                  setShowSearch(false);
                }}
                title="Sort"
                className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${
                  showSort
                    ? 'border-[#0176D3] bg-[#0176D3] text-white'
                    : 'border-[#DDDBDA] text-[#0176D3] hover:bg-[#F4F6F9]'
                }`}
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Search Popover */}
            {showSearch && (
              <div className="absolute right-3 top-11 z-50 w-64 rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-2.5 shadow-xl">
                <div className="flex items-center rounded-lg border-2 border-[#003985] px-2.5 py-1.5">
                  <Search className="mr-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search to do items..."
                    className="w-full bg-transparent text-xs text-[#003985] outline-none"
                  />
                </div>
              </div>
            )}

            {/* Sort Popover */}
            {showSort && (
              <div className="absolute right-3 top-11 z-50 w-64 rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-4 shadow-xl">
                <h3 className="mb-2 text-sm font-semibold text-[#3E3E3C]">
                  Sort
                </h3>
                <p className="mb-1.5 text-xs font-semibold text-[#003985]">
                  Sort By
                </p>
                <div className="mb-3 space-y-1.5 text-xs text-[#3E3E3C]">
                  {(
                    ['Due Date', 'Last Modified Date', 'Created Date'] as const
                  ).map((opt) => (
                    <label key={opt} className="flex cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="sortBy"
                        checked={draftSortBy === opt}
                        onChange={() => setDraftSortBy(opt)}
                        className="accent-[#0176D3]"
                      />
                      {opt}
                    </label>
                  ))}
                </div>

                <p className="mb-1.5 text-xs font-semibold text-[#003985]">
                  Direction
                </p>
                <div className="mb-4 space-y-1.5 text-xs text-[#3E3E3C]">
                  {(['Ascending', 'Descending'] as const).map((dir) => (
                    <label key={dir} className="flex cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="sortDir"
                        checked={draftSortDir === dir}
                        onChange={() => setDraftSortDir(dir)}
                        className="accent-[#0176D3]"
                      />
                      {dir}
                    </label>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSort(false)}
                    className="rounded-full border border-[#DDDBDA] px-3 py-1 text-xs font-semibold text-[#0176D3] hover:bg-[#F4F6F9]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftSortBy('Created Date');
                      setDraftSortDir('Descending');
                    }}
                    className="rounded-full border border-[#DDDBDA] px-3 py-1 text-xs font-semibold text-[#0176D3] hover:bg-[#F4F6F9]"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSortBy(draftSortBy);
                      setSortDir(draftSortDir);
                      setShowSort(false);
                    }}
                    className="rounded-full bg-[#0176D3] px-3.5 py-1 text-xs font-semibold text-white hover:bg-[#015ba3]"
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Sub-info */}
          <div className="border-b border-[#DDDBDA] bg-[#F4F6F9]/50 px-3 py-1.5 text-[11px] text-[#5C5C5C]">
            {filteredTasks.length} items &bull; Sort by: {sortBy}
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-4">
            {filteredTasks.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="mb-3 flex h-24 w-36 items-center justify-center rounded-xl bg-[#EBF5FF] text-[#0176D3]">
                  <ListTodo className="h-10 w-10 opacity-70" strokeWidth={1.5} />
                </div>
                <h3 className="text-base font-normal text-[#3E3E3C]">
                  Ahh, a clean slate
                </h3>
                <p className="mt-1 max-w-[240px] text-xs text-[#5C5C5C]">
                  Use the To Do List to see what&apos;s due next. Organize your
                  tasks with colors and Labels.
                </p>
                <button
                  type="button"
                  onClick={() => setIsNewTaskOpen(true)}
                  className="mt-4 rounded-full bg-[#0176D3] px-5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#015ba3]"
                >
                  New Task
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setIsNewTaskOpen(true)}
                    className="rounded-full bg-[#0176D3] px-3.5 py-1 text-xs font-semibold text-white hover:bg-[#015ba3]"
                  >
                    New Task
                  </button>
                </div>
                {filteredTasks.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold text-[#003985]">
                      <span>{t.subject}</span>
                      <span className="rounded bg-[#EBF5FF] px-1.5 py-0.5 text-[10px] text-[#0176D3]">
                        {t.priority}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#5C5C5C]">
                      {t.status} {t.dueDate ? `• Due ${t.dueDate}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* New Task Modal */}
      {isNewTaskOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-[#FFFFFF] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#DDDBDA] px-6 py-3.5">
              <div className="w-6" />
              <h2 className="text-base font-semibold text-[#003985]">
                New Task
              </h2>
              <button
                type="button"
                onClick={() => setIsNewTaskOpen(false)}
                aria-label="Close modal"
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#003985]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto px-6 py-4"
            >
              <p className="mb-2 text-right text-[11px] text-[#5C5C5C]">
                <span className="text-red-600">*</span> = Required Information
              </p>

              {/* Task Information */}
              <div className="mb-3 rounded-md bg-[#F3F3F3] px-3 py-1.5 text-xs font-semibold text-[#003985]">
                Task Information
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#3E3E3C]">
                    <span className="text-red-600">*</span> Assigned To
                  </label>
                  <input
                    type="text"
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    placeholder="Search People..."
                    className="w-full rounded-md border border-[#DDDBDA] px-3 py-1.5 text-xs text-[#003985] outline-none focus:border-[#0176D3]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#3E3E3C]">
                    Related To
                  </label>
                  <input
                    type="text"
                    value={relatedTo}
                    onChange={(e) => setRelatedTo(e.target.value)}
                    placeholder="Search Accounts..."
                    className="w-full rounded-md border border-[#DDDBDA] px-3 py-1.5 text-xs text-[#003985] outline-none focus:border-[#0176D3]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#3E3E3C]">
                    <span className="text-red-600">*</span> Subject
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full rounded-md border border-[#DDDBDA] px-3 py-1.5 text-xs text-[#003985] outline-none focus:border-[#0176D3]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#3E3E3C]">
                    Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Search Contacts..."
                    className="w-full rounded-md border border-[#DDDBDA] px-3 py-1.5 text-xs text-[#003985] outline-none focus:border-[#0176D3]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#3E3E3C]">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-md border border-[#DDDBDA] px-3 py-1.5 text-xs text-[#003985] outline-none focus:border-[#0176D3]"
                  />
                </div>
              </div>

              <div className="mt-3">
                <label className="mb-1 block text-xs font-medium text-[#3E3E3C]">
                  Comments
                </label>
                <textarea
                  rows={3}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Tip: Type Control + period to insert quick text."
                  className="w-full rounded-md border border-[#DDDBDA] px-3 py-1.5 text-xs text-[#003985] outline-none focus:border-[#0176D3]"
                />
              </div>

              {/* Additional Information */}
              <div className="mb-3 mt-4 rounded-md bg-[#F3F3F3] px-3 py-1.5 text-xs font-semibold text-[#003985]">
                Additional Information
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#3E3E3C]">
                    <span className="text-red-600">*</span> Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full rounded-md border border-[#DDDBDA] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#003985] outline-none focus:border-[#0176D3]"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#3E3E3C]">
                    <span className="text-red-600">*</span> Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full rounded-md border border-[#DDDBDA] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#003985] outline-none focus:border-[#0176D3]"
                  >
                    {PRIORITY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-end gap-2 border-t border-[#DDDBDA] pt-3">
                <button
                  type="button"
                  onClick={() => saveTask(true)}
                  className="rounded-full border border-[#DDDBDA] px-4 py-1.5 text-xs font-semibold text-[#0176D3] hover:bg-[#F4F6F9]"
                >
                  Save &amp; New
                </button>
                <button
                  type="button"
                  onClick={() => setIsNewTaskOpen(false)}
                  className="rounded-full border border-[#DDDBDA] px-4 py-1.5 text-xs font-semibold text-[#0176D3] hover:bg-[#F4F6F9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#0176D3] px-5 py-1.5 text-xs font-semibold text-white hover:bg-[#015ba3]"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bottom Bar */}
      <footer className="flex items-center border-t border-slate-200 bg-white px-5 py-2 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="flex items-center gap-2 text-xs font-semibold text-[#003985] transition hover:text-[#ED691D] dark:text-slate-200"
        >
          <ListTodo className="h-4 w-4" />
          To Do List
        </button>
      </footer>
    </div>
  );
}
