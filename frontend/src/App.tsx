import { useEffect, useState } from 'react';
import { login, enrollMfa, verifyMfa, getCurrentUser, requestPasswordReset, hasRenewalOnlyAccess, logout, setupPassword, resetPassword } from './api/auth';
import { ApiError, apiRequest, clearAuthTokens } from './api/http';
import { Layout } from './components/Layout';
import { loadCurrentNavigation, type ConnectedCrmPage } from './api/moduleAccess';
import { Dashboard } from './pages/dashboard/Dashboard';
import { Leads } from './pages/crm/leads/Leads';
import { Contacts } from './pages/crm/contacts/Contacts';
import { Accounts } from './pages/crm/accounts/Accounts';
import { Projects } from './pages/projects';
import { Opportunities } from './pages/crm/opportunities/Opportunities';
import { Customers } from './pages/customers/Customers';
import { FollowUps } from './pages/crm/followups/FollowUps';
import { Notifications } from './pages/notifications/Notifications';
import ProfilePage from './pages/profile/Profile';
import { Login } from './pages/login/Login';
import { Quotations } from './pages/sales/quotations/Quotations';
import { SalesOrders } from './pages/sales/sales-orders/SalesOrders';
import { ShipmentBoard } from './pages/logistics/shipment-board/ShipmentBoard';
import { Carriers } from './pages/logistics/carriers/Carriers';
import { Exceptions } from './pages/logistics/exceptions/Exceptions';
import { FreightCosts } from './pages/logistics/freight-costs/FreightCosts';
import { Summary } from './pages/logistics/summary/Summary';
import { PlanningOverview } from './pages/planning/overview/PlanningOverview';
import { Customization } from './pages/planning/customization/Customization';
import { Requirements } from './pages/planning/requirements/Requirements';
import { Schedule } from './pages/planning/schedule/Schedule';
import { DailyWork } from './pages/planning/daily-task/DailyWork';
import { Completion } from './pages/planning/completion/Completion';
import { PurchaseRequisition } from './pages/purchase/purchase-requisition/PurchaseRequisition';
import { Vendors } from './pages/procurement/vendors/Vendors';
import { Employees } from './pages/hr/employees/Employees';
import { Departments } from './pages/hr/departments/Departments';
import { Attendance } from './pages/hr/attendance/Attendance';
import { Leave } from './pages/hr/leave/Leave';
import { Payroll } from './pages/hr/payroll/Payroll';
import { LiveHrPage } from './pages/hr/LiveHrPage';
import { Settings } from './pages/settings/Settings';
import Products from './pages/inventory/products/Products';
import StockLevels from './pages/inventory/stock-levels/StockLevels';
import Warehouses from './pages/inventory/warehouses/Warehouses';
import StockMovements from './pages/inventory/stock-movements/StockMovements';
import Reservations from './pages/inventory/reservations/Reservations';
import BusinessDocuments from './pages/documents/business-documents/BusinessDocuments';
import Compliance from './pages/documents/compliance/Compliance';
import DepartmentWiseReports from './pages/reports/department-wise-reports/DepartmentWiseReports';
import Campaign from './pages/marketing/campaign/Campaign';
import Expo from './pages/marketing/expo/Expo';
import Invoices from './pages/sales/invoices/Invoices';
import Resources from './pages/resources/Resources';
import Allocation from './pages/resources/allocation/Allocation';
import Availability from './pages/resources/availability/Availability';
import SignInLoader from './components/SignInLoader';

const API_AUTH_ENABLED = import.meta.env.VITE_AUTH_MODE !== 'demo';

export type PageRoute = string;

export function App() {
  const [activePage, setActivePage] = useState<PageRoute>(() => {
    const hasSession = Boolean(window.localStorage.getItem('pixtron.auth.v1') || window.sessionStorage.getItem('pixtron.auth.v1'));
    return API_AUTH_ENABLED && hasSession ? hasRenewalOnlyAccess() ? 'Settings' : 'Dashboard' : 'Login';
  });
  const [checkingSession, setCheckingSession] = useState(() =>
    API_AUTH_ENABLED && !hasRenewalOnlyAccess() && Boolean(window.localStorage.getItem('pixtron.auth.v1') || window.sessionStorage.getItem('pixtron.auth.v1'))
  );
  const [renewalOnly, setRenewalOnly] = useState(() => API_AUTH_ENABLED && hasRenewalOnlyAccess());
  const [userRoles, setUserRoles] = useState<string[]>([]);
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [crmPages, setCrmPages] = useState<ConnectedCrmPage[]>([]);
  const [hrPages, setHrPages] = useState<string[]>([]);
  const [resourcePages, setResourcePages] = useState<string[]>([]);
  const [inventoryPages, setInventoryPages] = useState<string[]>([]);
  const [planningPages, setPlanningPages] = useState<string[]>([]);
  const [projectPages, setProjectPages] = useState<string[]>([]);
  const [accessLoading, setAccessLoading] = useState(API_AUTH_ENABLED);
  const [accessError, setAccessError] = useState('');
  const [accessRevision, setAccessRevision] = useState(0);
  const [profilePhoto, setProfilePhoto] = useState<string | undefined>(undefined);
  const [userName, setUserName] = useState<string>(() => localStorage.getItem('pixtron_user_name') || 'Sujal Naik');
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    if (!checkingSession) return;
    getCurrentUser().then((user) => {
      const name = String(user.full_name ?? user.name ?? user.username ?? user.email ?? '');
      if (name) setUserName(name.includes('@') ? name.split('@')[0] : name);
      setUserRoles(Array.isArray(user.roles) ? user.roles.filter((role): role is string => typeof role === 'string') : []);
      setEmployeeId(typeof user.employee_id === 'string' ? user.employee_id : null);
    }).catch((error) => {
      if (error instanceof ApiError && error.status === 401) {
        clearAuthTokens();
        setActivePage('Login');
      }
    }).finally(() => setCheckingSession(false));
  }, [checkingSession]);
  useEffect(() => {
    if (!API_AUTH_ENABLED || !userRoles.length || userRoles.includes('super_admin') || renewalOnly) return;
    let current = true;
    loadCurrentNavigation().then((result) => {
      if (!current) return;
      setCrmPages(result.crmPages);
      setHrPages(result.hrPages);
      setResourcePages(result.resourcePages);
      setInventoryPages(result.inventoryPages);
      setPlanningPages(result.planningPages);
      setProjectPages(result.projectPages);
      const availablePages = [...result.crmPages, ...result.hrPages, ...result.resourcePages, ...result.inventoryPages, ...result.planningPages, ...result.projectPages];
      setActivePage((page) => page === 'Settings' || availablePages.includes(page)
        ? page : availablePages[0] ?? page);
      setAccessError('');
    }).catch((cause) => {
      if (!current) return;
      setCrmPages([]);
      setHrPages([]);
      setResourcePages([]);
      setInventoryPages([]);
      setPlanningPages([]);
      setProjectPages([]);
      if (cause instanceof ApiError && cause.status === 401) {
        clearAuthTokens(); setUserRoles([]); setActivePage('Login');
      } else {
        setAccessError(cause instanceof Error ? cause.message : 'Access check failed');
      }
    }).finally(() => { if (current) setAccessLoading(false); });
    return () => { current = false; };
  }, [userRoles, accessRevision, renewalOnly]);
  useEffect(() => {
    if (!API_AUTH_ENABLED) return;
    const refresh = () => setAccessRevision((value) => value + 1);
    const onVisibility = () => { if (document.visibilityState === 'visible') refresh(); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisibility);
    return () => { window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', onVisibility); };
  }, []);
  const handleSignIn = async (values?: object) => {
    const v = values as { username?: string; password?: string; remember?: boolean } | undefined;
    if (!v?.username || !v.password) throw new Error('Username/email and password are required.');
    if (!API_AUTH_ENABLED) {
      const name = v.username.trim();
      const clean = name.includes('@') ? name.split('@')[0] : name;
      setUserName(clean);
      localStorage.setItem('pixtron_user_name', clean);
      setSigningIn(true);
      window.setTimeout(() => {
        setSigningIn(false);
        setActivePage('Dashboard');
      }, 500);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.username.trim())) throw new Error('The API guide requires an email address for sign-in.');

    const result = await login(v.username.trim(), v.password, Boolean(v.remember));
    if (result.next_step === 'mfa_enrollment' && result.challenge_id) {
      return { ...result, provisioning_uri: await enrollMfa(result.challenge_id) };
    }
    if (result.next_step === 'mfa_verification') return result;
    if (result.next_step === 'renewal_authenticated') {
      throw new Error('This subscription requires renewal before CRM access.');
    }

    let displayName = v.username.trim();
    try {
      const user = await getCurrentUser();
      displayName = String(user.full_name ?? user.name ?? user.username ?? user.email ?? displayName);
      setUserRoles(Array.isArray(user.roles) ? user.roles.filter((role): role is string => typeof role === 'string') : []);
      setEmployeeId(typeof user.employee_id === 'string' ? user.employee_id : null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) throw error;
    }
    const clean = displayName.includes('@') ? displayName.split('@')[0] : displayName;
    setUserName(clean);
    localStorage.setItem('pixtron_user_name', clean);
    setSigningIn(true);
    window.setTimeout(() => {
      setSigningIn(false);
      setActivePage('Dashboard');
    }, 1500);
    return result;
  };
  const handleMfaVerification = async (values: { challengeId: string; code: string; remember: boolean }) => {
    const result = await verifyMfa(values.challengeId, values.code, values.remember);
    if (result.next_step === 'renewal_authenticated') {
      setRenewalOnly(true);
      setActivePage('Settings');
      return;
    }
    const user = await getCurrentUser();
    const name = String(user.name ?? user.email ?? 'User');
    setUserName(name);
    setUserRoles(Array.isArray(user.roles) ? user.roles.filter((role): role is string => typeof role === 'string') : []);
    setEmployeeId(typeof user.employee_id === 'string' ? user.employee_id : null);
    if ((Array.isArray(user.roles) ? user.roles : []).includes('employee') && user.employee_id) {
      await apiRequest('/attendance/check-in', {
        method: 'POST',
        body: { employeeId: user.employee_id, occurredAt: new Date().toISOString() },
      }).catch(() => {
        // Attendance errors must not prevent sign-in. Manual check-in remains available.
      });
    }
    setActivePage('Dashboard');
  };

  if (checkingSession || signingIn) {
    return <SignInLoader message="Signing inâ€¦" />;
  }

  if (activePage === 'Login') {
    return (
      <Login
        onSubmit={handleSignIn}
        onVerifyMfa={API_AUTH_ENABLED ? handleMfaVerification : undefined}
        onSetupPassword={API_AUTH_ENABLED ? setupPassword : undefined}
        onResetPassword={API_AUTH_ENABLED ? resetPassword : undefined}
        onForgotPassword={API_AUTH_ENABLED ? requestPasswordReset : async () => { throw new Error('Password reset is unavailable in demo login mode.'); }}
      />
    );
  }

  if (renewalOnly) {
    return <Settings renewalOnly onLogout={() => { void logout().catch(() => undefined).finally(() => { setRenewalOnly(false); setUserRoles([]); setActivePage('Login'); }); }} />;
  }

  if (API_AUTH_ENABLED && userRoles.includes('super_admin')) {
    return <Settings onLogout={() => { void logout().catch(() => undefined).finally(() => { setUserRoles([]); setActivePage('Login'); }); }} />;
  }

  const renderPage = () => {
    switch (activePage) {
      case 'Dashboard':
        return <Dashboard />;
      case 'Leads':
        return <Leads />;
      case 'Contacts':
        return <Contacts />;
      case 'Accounts':
        return <Accounts />;
      case 'Projects':
      case 'Tasks':
      case 'Team & Employee Assignment':
      case 'Progress Tracking':
      case 'Projects:Tasks':
      case 'Projects:Milestones':
      case 'Projects:Team':
      case 'Projects:Documents':
      case 'Projects:Activity':
      case 'Projects:Progress': {
        const subTab = (
          activePage === 'Team & Employee Assignment'
            ? 'Team'
            : activePage === 'Progress Tracking'
            ? 'Progress'
            : activePage === 'Tasks'
            ? 'Tasks'
            : activePage.includes(':')
            ? activePage.split(':')[1]
            : 'Overview'
        ) as 'Overview' | 'Tasks' | 'Milestones' | 'Team' | 'Documents' | 'Activity';
        return (
          <Projects
            activeTab={subTab}
            onTabChange={(t) =>
              setActivePage(t === 'Overview' ? 'Projects' : `Projects:${t}`)
            }
            onOpenAccount={() => setActivePage('Accounts')}
          />
        );
      }
      case 'Opportunities':
        return <Opportunities />;
      case 'Customers':
        return <Customers />;
      case 'Follow-ups':
        return <FollowUps />;
      case 'Quotations':
        return <Quotations />;
      case 'Sales Orders':
        return <SalesOrders />;
      case 'Shipment Board':
        return <ShipmentBoard />;
      case 'Carriers':
        return <Carriers />;
      case 'Exceptions':
        return <Exceptions />;
      case 'Freight Costs':
        return <FreightCosts />;
      case 'Summary':
        return <Summary />;
      case 'Overview':
        return <PlanningOverview apiMode={API_AUTH_ENABLED} />;
      case 'Customization':
        return <Customization apiMode={API_AUTH_ENABLED} />;
      case 'Requirements':
        return <Requirements apiMode={API_AUTH_ENABLED} />;
      case 'Schedule':
        return <Schedule apiMode={API_AUTH_ENABLED} />;
      case 'Daily Work':
        return <DailyWork apiMode={API_AUTH_ENABLED} />;
      case 'Completion':
        return <Completion apiMode={API_AUTH_ENABLED} />;
      case 'Purchase Requisition (PR)':
      case 'Purchase Requisition':
        return <PurchaseRequisition />;
      case 'Vendors':
        return <Vendors />;
      case 'Employees':
        return <Employees />;
      case 'Departments':
        return <Departments />;
      case 'Attendance':
        return <Attendance apiMode={API_AUTH_ENABLED} employeeId={employeeId} userName={userName} />;
      case 'Leave':
        return <Leave apiMode={API_AUTH_ENABLED} employeeId={employeeId} />;
      case 'Payroll':
        return API_AUTH_ENABLED ? <LiveHrPage kind="payroll" /> : <Payroll />;
      case 'Settings':
        return <Settings renewalOnly={renewalOnly} onLogout={() => { void logout().catch(() => undefined).finally(() => { setRenewalOnly(false); setUserRoles([]); setActivePage('Login'); }); }} onClose={() => renewalOnly ? undefined : setActivePage('Dashboard')} />;
      case 'Inventory':
      case 'Products':
        return <Products />;
      case 'Stock Levels':
        return <StockLevels />;
      case 'Warehouses':
        return <Warehouses />;
      case 'Stock Movements':
        return <StockMovements />;
      case 'Reservations':
        return <Reservations />;
      case 'Documents':
      case 'Business Documents':
        return <BusinessDocuments />;
      case 'Compliance':
        return <Compliance />;
      case 'Reports':
      case 'Department-wise Reports':
        return <DepartmentWiseReports />;
      case 'Campaign':
        return <Campaign />;
      case 'Expo':
        return <Expo />;
      case 'Invoices':
        return <Invoices />;
      case 'Resources':
        return <Resources apiMode={API_AUTH_ENABLED} />;
      case 'Allocation':
        return <Allocation apiMode={API_AUTH_ENABLED} />;
      case 'Availability':
        return <Availability apiMode={API_AUTH_ENABLED} />;
      case 'Notifications':
        return <Notifications />;
      case 'Profile':
        return (
          <ProfilePage
            user={{
              photoUrl: profilePhoto,
              firstName: 'Sujal',
              lastName: 'Naik',
              email: 'sujal.naik@pixtronsystems.com',
              phone: '+91 98765 43210',
              designation: 'Sales Manager',
              department: 'Sales',
              location: 'Pune, India',
              bio: 'Managing enterprise CRM pipelines and customer relationships.',
              employeeId: 'PX-1024',
              role: 'Admin',
              manager: 'Vikram Deshmukh',
              joinedOn: '12 Jan 2024',
            }}
            sessions={[
              {
                id: '1',
                device: 'Chrome on Windows 11',
                place: 'Pune, India',
                current: true,
              },
            ]}
            onPhotoSelect={(file) => {
              const url = URL.createObjectURL(file);
              setProfilePhoto(url);
              return url;
            }}
            activity={[
              {
                id: '1',
                text: 'Signed in to Pixtron CRM',
                when: 'Today at 10:30 AM',
              },
            ]}
          />
        );
      default:
        return (
          <div>
            <h1 className="text-xl font-bold text-[#003985]">{activePage}</h1>
          </div>
        );
    }
  };

  if (API_AUTH_ENABLED) {
    const businessPages = [...crmPages, ...hrPages, ...resourcePages, ...inventoryPages, ...planningPages, ...projectPages];
    const requestedPage = activePage === 'Planning' ? planningPages[0] : activePage;
    const visiblePage = requestedPage === 'Settings' || businessPages.includes(requestedPage)
      ? requestedPage : businessPages[0] ?? '';
    const exit = () => { void logout().catch(() => undefined).finally(() => {
      setUserRoles([]); setCrmPages([]); setActivePage('Login');
    }); };
    return <Layout
      activePage={visiblePage}
      userName={userName}
      profilePhoto={profilePhoto}
      apiMode
      visibleCrmPages={accessLoading || accessError ? [] : crmPages}
      visibleHrPages={accessLoading || accessError ? [] : hrPages}
      visibleResourcePages={accessLoading || accessError ? [] : resourcePages}
      visibleInventoryPages={accessLoading || accessError ? [] : inventoryPages}
      visiblePlanningPages={accessLoading || accessError ? [] : planningPages}
      visibleProjectPages={accessLoading || accessError ? [] : projectPages}
      onLogout={exit}
      onNavigate={(page) => { const target = page === 'Planning' ? planningPages[0] : page; if (target && (target === 'Settings' || businessPages.includes(target))) setActivePage(target); }}
    >
      {accessLoading ? <p>Loading access…</p> : accessError ? <p role="alert">{accessError}</p> : visiblePage === 'Settings'
        ? <Settings onLogout={exit} onClose={crmPages.length || hrPages.length || resourcePages.length || inventoryPages.length || planningPages.length || projectPages.length ? () => setActivePage(crmPages[0] ?? hrPages[0] ?? resourcePages[0] ?? inventoryPages[0] ?? planningPages[0] ?? projectPages[0]) : undefined} />
        : visiblePage ? renderPage() : <p role="status">No business module is available in your current plan and permissions.</p>}
    </Layout>;
  }

  return (
    <Layout
      activePage={activePage}
      profilePhoto={profilePhoto}
      userName={userName}
      onNavigate={(page) => setActivePage(page)}
    >
      {renderPage()}
    </Layout>
  );
}

export default App;





