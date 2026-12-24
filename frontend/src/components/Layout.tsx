import { useState, type ReactNode } from 'react';
import { Sidebar } from './sidebar/Sidebar';
import { Navbar } from './navbar/Navbar';
import { Footer } from './footer/Footer';
import type { PageRoute } from '../App';

interface LayoutProps {
  children: ReactNode;
  activePage: PageRoute;
  profilePhoto?: string;
  userName?: string;
  onNavigate?: (page: PageRoute) => void;
  apiMode?: boolean;
  visibleCrmPages?: string[];
  visibleHrPages?: string[];
  visibleResourcePages?: string[];
  visibleInventoryPages?: string[];
  visiblePlanningPages?: string[];
  visibleProjectPages?: string[];
  onLogout?: () => void;
}

export function Layout({
  children,
  activePage,
  profilePhoto,
  userName,
  onNavigate,
  apiMode = false,
  visibleCrmPages = [],
  visibleHrPages = [],
  visibleResourcePages = [],
  visibleInventoryPages = [],
  visiblePlanningPages = [],
  visibleProjectPages = [],
  onLogout,
}: LayoutProps) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#003985] dark:bg-slate-900 dark:text-slate-100 md:flex-row lg:h-screen lg:overflow-hidden">
      <Sidebar
        onNavigate={onNavigate}
        apiMode={apiMode}
        visibleCrmPages={visibleCrmPages}
        visibleHrPages={visibleHrPages}
        visibleResourcePages={visibleResourcePages}
        visibleInventoryPages={visibleInventoryPages}
        visiblePlanningPages={visiblePlanningPages}
        visibleProjectPages={visibleProjectPages}
        onLogout={onLogout}
        userName={userName}
        isCollapsed={isCollapsed}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <Navbar
          activePage={activePage}
          profilePhoto={profilePhoto}
          onOpenMobileMenu={() => setIsMobileOpen(true)}
          onToggleSidebar={() => setIsCollapsed((prev) => !prev)}
          onNavigate={onNavigate}
          apiMode={apiMode}
          visibleCrmPages={visibleCrmPages}
          visibleHrPages={visibleHrPages}
          visibleResourcePages={visibleResourcePages}
          visibleInventoryPages={visibleInventoryPages}
          visiblePlanningPages={visiblePlanningPages}
          visibleProjectPages={visibleProjectPages}
        />
        <main className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-[#F4F6F9] p-3 sm:p-4 lg:p-5">
          {children}
        </main>
        <Footer />
      </div>
    </div>
  );
}
