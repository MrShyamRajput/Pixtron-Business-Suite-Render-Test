import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Cpu,
  Pencil,
  Save,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/* ---------- KPI cards (Employees jaisa design) ---------- */
const TONES = {
  blue: ['#E6F1FB', '#0C447C'],
  green: ['#E1F5EE', '#085041'],
  gray: ['#F3F4F6', '#374151'],
  orange: ['#FDEBDD', '#9A3F10'],
  red: ['#FDE8E8', '#9B1C1C'],
  purple: ['#EEEDFE', '#3C3489'],
} as const;

interface KpiItem {
  label: string;
  value: number | string;
  Icon: LucideIcon;
  tone: keyof typeof TONES;
  onClick?: () => void;
  active?: boolean;
}

const GRID: Record<number, string> = {
  4: 'sm:grid-cols-2 lg:grid-cols-4',
  5: 'sm:grid-cols-3 lg:grid-cols-5',
  6: 'sm:grid-cols-3 xl:grid-cols-6',
};

function KpiCards({ items }: { items: KpiItem[] }) {
  return (
    <div className={`grid grid-cols-1 gap-4 ${GRID[items.length] ?? GRID[4]}`}>
      {items.map(({ label, value, Icon, tone, onClick, active }) => {
        const [bg, fg] = TONES[tone];
        const Card = onClick ? 'button' : 'div';
        return (
          <Card
            key={label}
            type={onClick ? 'button' : undefined}
            onClick={onClick}
            style={{ background: bg, color: fg, borderColor: active ? fg : 'transparent' }}
            className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-[14px] border-2 p-5 text-left shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-3 -right-2 opacity-15 transition duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:opacity-30 motion-reduce:transition-none">
              <Icon className="h-20 w-20" />
            </span>
            <div className={`font-bold leading-tight tabular-nums ${typeof value === 'number' ? 'text-3xl' : 'text-xl'}`}>{value}</div>
            <div className="mt-2 text-xs font-semibold">{label}</div>
          </Card>
        );
      })}
    </div>
  );
}

const ALL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
type WeekDay = (typeof ALL_DAYS)[number];

const DAY_INDEX: Record<WeekDay, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

const TIMEZONES = ['Asia/Kolkata', 'UTC', 'America/New_York', 'Europe/London', 'Asia/Singapore'];

function countWorkingDays(startIso: string, endIso: string, workingDays: WeekDay[]): number {
  if (!startIso || !endIso || workingDays.length === 0) return 0;
  const start = new Date(`${startIso}T00:00:00`);
  const end = new Date(`${endIso}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return 0;
  const allowed = new Set(workingDays.map((d) => DAY_INDEX[d]));
  let count = 0;
  const cur = new Date(start);
  while (cur <= end) {
    if (allowed.has(cur.getDay())) count += 1;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

export function Schedule() {
  const [startDate, setStartDate] = useState('2026-12-21');
  const [targetDeadline, setTargetDeadline] = useState('2027-01-15');
  const [workingDays, setWorkingDays] = useState<WeekDay[]>(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']);
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [swCapacity, setSwCapacity] = useState(8);
  const [hwCapacity, setHwCapacity] = useState(6);

  // Edit Modal state
  const [editOpen, setEditOpen] = useState(false);
  const [dStart, setDStart] = useState(startDate);
  const [dEnd, setDEnd] = useState(targetDeadline);
  const [dDays, setDDays] = useState<WeekDay[]>(workingDays);
  const [dTz, setDTz] = useState(timezone);
  const [dSw, setDSw] = useState(String(swCapacity));
  const [dHw, setDHw] = useState(String(hwCapacity));
  const [modalError, setModalError] = useState('');

  const [toast, setToast] = useState<string | null>(null);
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const totalWorkingDays = useMemo(
    () => countWorkingDays(startDate, targetDeadline, workingDays),
    [startDate, targetDeadline, workingDays]
  );

  const validationIssues = useMemo(() => {
    const issues: string[] = [];
    if (!startDate) issues.push('Missing Start Date.');
    if (!targetDeadline) issues.push('Missing Target Deadline.');
    if (startDate && targetDeadline && targetDeadline <= startDate) {
      issues.push('Target Deadline must be later than Start Date.');
    }
    if (workingDays.length === 0) issues.push('No Working Days selected.');
    if (swCapacity <= 0 || swCapacity > 24) issues.push('Software daily capacity must be between 1 and 24 hours.');
    if (hwCapacity <= 0 || hwCapacity > 24) issues.push('Hardware daily capacity must be between 1 and 24 hours.');
    return issues;
  }, [startDate, targetDeadline, workingDays, swCapacity, hwCapacity]);

  const isReady = validationIssues.length === 0;

  const openEditModal = () => {
    setDStart(startDate);
    setDEnd(targetDeadline);
    setDDays(workingDays);
    setDTz(timezone);
    setDSw(String(swCapacity));
    setDHw(String(hwCapacity));
    setModalError('');
    setEditOpen(true);
  };

  const handleSaveModal = () => {
    if (!dStart || !dEnd || dEnd <= dStart) {
      setModalError('Target Deadline must be later than Plan Start Date.');
      return;
    }
    if (dDays.length === 0) {
      setModalError('At least one working day must be selected.');
      return;
    }
    const sw = Number(dSw);
    const hw = Number(dHw);
    if (Number.isNaN(sw) || sw <= 0 || sw > 24) {
      setModalError('Software daily capacity must be > 0 and <= 24 hours.');
      return;
    }
    if (Number.isNaN(hw) || hw <= 0 || hw > 24) {
      setModalError('Hardware daily capacity must be > 0 and <= 24 hours.');
      return;
    }
    setStartDate(dStart);
    setTargetDeadline(dEnd);
    setWorkingDays(dDays);
    setTimezone(dTz);
    setSwCapacity(sw);
    setHwCapacity(hw);
    setEditOpen(false);
    notify('Schedule configuration saved.');
  };

  return (
    <div className="space-y-4">
      {/* Header (no breadcrumbs) */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <CalendarDays className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-bold text-[#003985]">Schedule</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openEditModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#003985] hover:bg-[#F4F6F9]"
          >
            <Pencil size={13} /> Edit Schedule
          </button>
          <button
            type="button"
            onClick={() => {
              if (!isReady) {
                notify(validationIssues[0]);
                return;
              }
              notify('Schedule saved and ready for Daily Work.');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#ED691D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#d85b14]"
          >
            <Save size={13} /> Save Schedule
          </button>
        </div>
      </div>

      {/* Readiness Banner */}
      <div
        className={`flex items-center gap-2 rounded-[8px] border px-4 py-2.5 text-xs font-semibold ${isReady
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
            : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
      >
        {isReady ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
        <span>
          Schedule Status: {isReady ? 'Ready for Daily Work' : `Configuration Incomplete — ${validationIssues.join(' ')}`}
        </span>
      </div>

      {/* 5 Overview Cards */}
      <KpiCards
        items={[
          { label: 'Plan Start Date', value: startDate, Icon: CalendarDays, tone: 'blue' },
          { label: 'Target Deadline', value: targetDeadline, Icon: CalendarDays, tone: 'orange' },
          { label: 'Total Working Days', value: totalWorkingDays, Icon: Clock, tone: 'green' },
          { label: 'Software Capacity (hrs/day)', value: swCapacity, Icon: Cpu, tone: 'purple' },
          { label: 'Hardware Capacity (hrs/day)', value: hwCapacity, Icon: Cpu, tone: 'gray' },
        ]}
      />

      {/* Schedule Information + Daily Engineering Capacity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 text-xs">
        <div className="rounded-[14px] border border-[#E6E8EC] bg-white shadow-sm p-4 space-y-3 lg:col-span-6">
          <h3 className="text-sm font-bold text-[#003985]">Schedule Summary</h3>
          <div className="space-y-1.5">
            <div><strong>Plan Start Date:</strong> {startDate}</div>
            <div><strong>Target Deadline:</strong> {targetDeadline}</div>
            <div><strong>Working Days:</strong> {workingDays.join(', ') || 'None'}</div>
            <div><strong>Total Working Days:</strong> {totalWorkingDays} days</div>
            <div><strong>Timezone:</strong> {timezone}</div>
          </div>
        </div>

        <div className="rounded-[14px] border border-[#E6E8EC] bg-white shadow-sm p-4 space-y-3 lg:col-span-6">
          <div>
            <h3 className="text-sm font-bold text-[#003985]">Daily Engineering Capacity</h3>
            <p className="text-[11px] text-[#555555]">
              Maximum available engineering hours per working day (limit: 24 hours).
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFA] p-3">
              <div className="font-semibold text-[#555555]">Software Discipline</div>
              <div className="mt-1 text-lg font-bold text-[#003985]">{swCapacity} Hours / Day</div>
            </div>
            <div className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFA] p-3">
              <div className="font-semibold text-[#555555]">Hardware Discipline</div>
              <div className="mt-1 text-lg font-bold text-[#003985]">{hwCapacity} Hours / Day</div>
            </div>
          </div>
        </div>
      </div>

      {/* Centered Edit Schedule Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DDDBDA] bg-white px-6 py-4">
              <h4 className="text-lg font-bold text-[#003985]">Edit Schedule</h4>
              <button type="button" onClick={() => setEditOpen(false)} aria-label="Close modal" className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#003985]"><X size={16} /></button>
            </div>
            <div className="w-full bg-[#ED691D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
              Schedule Information
            </div>
            <div className="space-y-4 px-6 py-5 text-xs">
              {modalError && (
                <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-700">{modalError}</div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Plan Start Date *</span>
                  <input type="date" value={dStart} onChange={(e) => setDStart(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]" />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Target Deadline *</span>
                  <input type="date" value={dEnd} onChange={(e) => setDEnd(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]" />
                </label>
              </div>
              <div>
                <span className="mb-1 block font-semibold text-[#003985]">Working Days *</span>
                <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[#DDDBDA] bg-white p-2 text-[#003985] outline-none focus:border-[#003985] sm:grid-cols-4">
                  {ALL_DAYS.map((day) => (
                    <label key={day} className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={dDays.includes(day)}
                        onChange={(e) =>
                          setDDays((prev) => (e.target.checked ? [...prev, day] : prev.filter((x) => x !== day)))
                        }
                      />
                      <span>{day.slice(0, 3)}</span>
                    </label>
                  ))}
                </div>
              </div>
              <label className="block">
                <span className="mb-1 block font-semibold text-[#003985]">Timezone</span>
                <select value={dTz} onChange={(e) => setDTz(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]">
                  {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Software Capacity (hrs/day) *</span>
                  <input type="number" min={1} max={24} value={dSw} onChange={(e) => setDSw(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]" />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-[#003985]">Hardware Capacity (hrs/day) *</span>
                  <input type="number" min={1} max={24} value={dHw} onChange={(e) => setDHw(e.target.value)} className="h-9 w-full rounded-lg border border-[#DDDBDA] bg-white px-2 text-[#003985] outline-none focus:border-[#003985]" />
                </label>
              </div>
              <div className="-mx-6 -mb-5 flex justify-end gap-3 border-t border-[#DDDBDA] bg-[#F8FAFC] px-6 py-4">
                <button type="button" onClick={() => setEditOpen(false)} className="rounded-lg px-4 py-2 font-semibold text-slate-600 transition hover:bg-slate-100">Cancel</button>
                <button type="button" onClick={handleSaveModal} className="rounded-lg bg-[#ED691D] px-5 py-2 font-semibold text-white transition hover:brightness-95">Save Changes</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 shadow-lg">
          <CheckCircle2 size={14} /> {toast}
        </div>
      )}
    </div>
  );
}

export default Schedule;