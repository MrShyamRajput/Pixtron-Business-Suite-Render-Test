import { useEffect } from 'react';
import { CheckCircle2, KeyRound, Lock, MonitorSmartphone, Shield, ShieldCheck, History, X, AlertTriangle } from 'lucide-react';
import { LiveSettingsPanel, type Section as LiveSection } from '../LiveSettings';
import { SecurityProvider, useSecurity } from './securityStore';
import { ALL_ROLES, type RoleName, type SecuritySection } from './securityTypes';
import { SecurityOverview } from './SecurityOverview';
import { PasswordManagement } from './PasswordManagement';
import { MfaManagement } from './MfaManagement';
import { ActiveSessions } from './ActiveSessions';
import { SessionRevocation } from './SessionRevocation';
import { SecurityPolicies } from './SecurityPolicies';
import { SecurityActivityHistory } from './SecurityActivityHistory';

const NAV_ITEMS: Array<{ id: SecuritySection; label: string; icon: typeof Shield }> = [
  { id: 'Overview', label: 'Security Overview', icon: Shield },
  { id: 'Password Management', label: 'Password Management', icon: KeyRound },
  { id: 'Multi-Factor Authentication', label: 'Multi-Factor Authentication', icon: ShieldCheck },
  { id: 'Active Sessions', label: 'Active Sessions', icon: MonitorSmartphone },
  { id: 'Company Sessions', label: 'Company Sessions', icon: MonitorSmartphone },
  { id: 'Session Revocation', label: 'Session Revocation', icon: Lock },
  { id: 'Security Policies', label: 'Security Policies', icon: Shield },
  { id: 'Activity History', label: 'Activity History', icon: History },
];

function SecurityShell({ initialSection, companyAdmin = false }: { initialSection?: SecuritySection; companyAdmin?: boolean }) {
  const { activeSection, setActiveSection, currentRole, setCurrentRole, toasts, dismissToast } = useSecurity();
  useEffect(() => { if (initialSection) setActiveSection(initialSection); }, [initialSection, setActiveSection]);
  const live = import.meta.env.VITE_AUTH_MODE !== 'demo';
  const liveSection: LiveSection = activeSection === 'Password Management' ? 'Password'
    : activeSection === 'Company Sessions' ? 'Company Sessions'
      : activeSection === 'Active Sessions' || activeSection === 'Session Revocation' ? 'My Sessions' : 'Security';
  const visibleNav = live ? NAV_ITEMS.filter((item) => ['Overview', 'Password Management', 'Active Sessions', 'Session Revocation', 'Security Policies'].includes(item.id) || companyAdmin && item.id === 'Company Sessions') : NAV_ITEMS.filter((item) => item.id !== 'Company Sessions');

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E1E6EF] bg-white px-5 py-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#003985] text-white">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#003985]">Security Management</h2>
            <p className="text-xs text-[#5C6B85]">
              Centralized control over password policies, MFA, active sessions, revocation, and security policies.
            </p>
          </div>
        </div>
        {!live && <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-[#5C6B85]">Simulated Role:</span>
          <select
            value={currentRole}
            onChange={(e) => setCurrentRole(e.target.value as RoleName)}
            className="h-9 rounded-lg border border-[#E1E6EF] bg-white focus:border-[#003985] focus:outline-none focus:ring-2 focus:ring-[#003985]/10 bg-white px-2 text-xs font-semibold text-[#003985]"
          >
            {ALL_ROLES.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>}
      </div>

      {/* Navigation */}
      <div className="flex gap-1 overflow-x-auto rounded-xl border border-[#E1E6EF] bg-white px-3 shadow-sm">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`inline-flex shrink-0 items-center gap-2 border-b-[3px] px-3 py-3 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003985]/40 ${active ? 'border-[#ED691D] font-bold text-[#003985]' : 'border-transparent font-medium text-[#5C6B85] hover:border-[#C9D3E4] hover:text-[#003985]'
                }`}
            >
              <Icon size={14} />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Active Section */}
      {live ? <LiveSettingsPanel section={liveSection} /> : <>
        {activeSection === 'Overview' && <SecurityOverview />}
        {activeSection === 'Password Management' && <PasswordManagement />}
        {activeSection === 'Multi-Factor Authentication' && <MfaManagement />}
        {activeSection === 'Active Sessions' && <ActiveSessions />}
        {activeSection === 'Session Revocation' && <SessionRevocation />}
        {activeSection === 'Security Policies' && <SecurityPolicies />}
        {activeSection === 'Activity History' && <SecurityActivityHistory />}
      </>}

      {/* Toasts */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 space-y-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-semibold shadow-lg ${t.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : t.type === 'warning'
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-red-200 bg-red-50 text-red-800'
                }`}
            >
              {t.type === 'success' ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
              <span>{t.text}</span>
              <button type="button" onClick={() => dismissToast(t.id)} className="ml-2">
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Security({ initialSection, companyAdmin }: { initialSection?: SecuritySection; companyAdmin?: boolean } = {}) {
  return (
    <SecurityProvider>
      <SecurityShell initialSection={initialSection} companyAdmin={companyAdmin} />
    </SecurityProvider>
  );
}

export default Security;
