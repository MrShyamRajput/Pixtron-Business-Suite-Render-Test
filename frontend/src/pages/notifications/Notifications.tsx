import { Bell } from 'lucide-react';

export function Notifications() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-[#003985]">Notifications</h1>
        <p className="text-xs text-[#003985]/70">
          Everything that needs your attention, in one place.
        </p>
      </div>

      <div className="flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] p-8 text-center shadow-xs">
        <Bell className="mb-2 h-8 w-8 text-[#003985]/40" strokeWidth={1.6} />
        <p className="text-sm font-medium text-[#003985]/70">
          No Notifications
        </p>
      </div>
    </div>
  );
}
