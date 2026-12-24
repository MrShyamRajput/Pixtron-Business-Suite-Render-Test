import { useRef, useState } from 'react';
import pixtronFavicon from '../../assets/pixtron-favicon.png';
import type { PageRoute } from '../../App';
import {
  Home,
  Users,
  TrendingUp,
  ShoppingCart,
  Package,
  CalendarRange,
  Factory,
  IndianRupee,
  Building2,
  Wrench,
  Receipt,
  Warehouse,
  ClipboardList,
  FileText,
  FolderKanban,
  Layers,
  BarChart3,
  ChevronRight,
  LogOut,
  Megaphone,
  Truck,
  X,
} from 'lucide-react';

interface SidebarSubNode {
  label: string;
  children?: (string | SidebarSubNode)[];
}

interface SidebarItem {
  label: string;
  icon: typeof Home;
  subItems?: (string | SidebarSubNode)[];
}

const sidebarItems: SidebarItem[] = [
  { label: 'Dashboard', icon: Home },
  {
    label: 'CRM',
    icon: Users,
    subItems: [
      'Leads',
      'Contacts',
      'Accounts',
      'Opportunities',
      'Follow-ups',
    ],
  },
  {
    label: 'Sales',
    icon: TrendingUp,
    subItems: ['Leads', 'Accounts', 'Quotations', 'Sales Orders', 'Invoices'],
  },
  {
    label: 'Marketing',
    icon: Megaphone,
    subItems: ['Campaign', 'Expo'],
  },
  {
    label: 'Purchase',
    icon: ShoppingCart,
    subItems: [
      'Purchase Requisition (PR)',
      'Request for Quotation (RFQ)',
      'Purchase Order (PO)',
      'Goods Received Notes (GRN)',
      'Warehouse Receipt',
      'Purchase Receipt',
    ],
  },
  {
    label: 'Inventory',
    icon: Package,
    subItems: ['Products', 'Stock Levels', 'Warehouses', 'Stock Movements'],
  },
  {
    label: 'Planning',
    icon: CalendarRange,
    subItems: ['Overview', 'Customization', 'Requirements', 'Schedule', 'Daily Work', 'Completion'],
  },
  {
    label: 'Manufacturing',
    icon: Factory,
  },
  {
    label: 'Projects',
    icon: FolderKanban,
    subItems: [
      'Projects',
      'Tasks',
      'Team & Employee Assignment',
      'Progress Tracking',
    ],
  },
  {
    label: 'Finance',
    icon: IndianRupee,
    subItems: [
      'Cash Flow',
      'Expenses',
      'Payments',
      'Project Costing',
      'Profit & Loss',
    ],
  },
  {
    label: 'HR',
    icon: Building2,
    subItems: ['Employees', 'Departments', 'Attendance', 'Leave', 'Payroll'],
  },
  {
    label: 'Resources',
    icon: Layers,
    subItems: ['Resources', 'Allocation', 'Availability'],
  },
  {
    label: 'Procurement',
    icon: ClipboardList,
    subItems: [
      'Vendors',
      'Purchased Items',
      {
        label: 'Purchase Requisitions',
        children: ['Requisitions', 'Requisition Work Station'],
      },
      'Request for Quotation (RFQ)',
      'Purchase Orders (PO)',
    ],
  },
  {
    label: 'Storage Facility',
    icon: Warehouse,
    subItems: [
      'Warehouses',
      'Inventory',
      'Orders',
      'Handling units',
      'Receipts / Inspections',
    ],
  },
  {
    label: 'Logistics',
    icon: Truck,
    subItems: ['Shipment Board', 'Carriers', 'Exceptions', 'Freight Costs', 'Summary'],
  },
  {
    label: 'Service',
    icon: Wrench,
    subItems: [
      {
        label: 'Master Data',
        children: [
          {
            label: 'General',
            children: ['Checklist', 'Service type', 'Coverage type'],
          },
          {
            label: 'Organization',
            children: ['Employee', 'User profiles', 'Locations', 'Kit Types', 'Kit'],
          },
          'Item – service',
          {
            label: 'Activities',
            children: ['Reference activities', 'Activity Groups'],
          },
          {
            label: 'Configuration management',
            children: ['Serialized Item groups', 'Serialized Items'],
          },
          {
            label: 'Inspections',
            children: ['Inspection Group', 'Measurement Units', 'Measurement Types', 'Positions'],
          },
          {
            label: 'Contract Management',
            children: [
              'Contract types',
              'Coverage types',
              'Warranty Templates',
              'Contract Templates',
              'Instalment Templates',
            ],
          },
          {
            label: 'Call Management',
            children: ['Call Groups', 'Questions', 'Answers', 'Solutions'],
          },
          {
            label: 'Preventive Maintenance',
            children: ['Preventive Maintenance scenarios', 'Measurement units', 'Measurement Types'],
          },
        ],
      },
      {
        label: 'Configuration Management',
        children: [
          'Serialized Items',
          'Installation Groups',
          'Installations',
          'Serialized Items',
          'Physical Breakdown',
          'Repair Cost and Sales Workbench',
        ],
      },
      'Inspections',
      {
        label: 'Contract Management',
        children: ['Warranties', 'Contract Quotes', 'Service Contracts', 'Contract Quote History'],
      },
      {
        label: 'Quotes',
        children: ['Quotes Workbench', 'Quotes', 'Quotes History'],
      },
      {
        label: 'Call Management',
        children: ['Customer Call workbench', 'Calls'],
      },
      'Preventive Maintenance',
      {
        label: 'Field service',
        children: ['Planning'],
      },
      {
        label: 'After Sales service',
        children: ['After Sales Service workbench', 'After Sales Service'],
      },
      {
        label: 'Subcontract Management',
        children: ['Subcontract Agreement', 'Subcontracting Agreement History'],
      },
    ],
  },
  {
    label: 'GST',
    icon: Receipt,
    subItems: ['GST Returns', 'ITC Tracker', 'E-Way Bills', 'E-Invoices'],
  },
  {
    label: 'Documents',
    icon: FileText,
    subItems: ['Business Documents', 'Compliance'],
  },
  {
    label: 'Reports',
    icon: BarChart3,
    subItems: ['Department-wise Reports'],
  },
];

interface SidebarProps {
  onNavigate?: (page: PageRoute) => void;
  isCollapsed?: boolean;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  /** Logged-in user's full name */
  userName?: string;
  /** Subscription plan the user selected, e.g. "Free" */
  planName?: string;
  apiMode?: boolean;
  visibleCrmPages?: string[];
  visibleHrPages?: string[];
  visibleResourcePages?: string[];
  visibleInventoryPages?: string[];
  visiblePlanningPages?: string[];
  visibleProjectPages?: string[];
  onLogout?: () => void;
}

export function Sidebar({
  onNavigate,
  isCollapsed = false,
  isMobileOpen = false,
  onCloseMobile,
  userName = 'Sujal Naik',
  planName = 'Free',
  apiMode = false,
  visibleCrmPages = [],
  visibleHrPages = [],
  visibleResourcePages = [],
  visibleInventoryPages = [],
  visiblePlanningPages = [],
  visibleProjectPages = [],
  onLogout,
}: SidebarProps) {
  const visibleItems: SidebarItem[] = apiMode
    ? [
        ...(visibleCrmPages.length ? [{ label: 'CRM', icon: Users, subItems: visibleCrmPages }] : []),
        ...(visibleHrPages.length ? [{ label: 'HR', icon: Building2, subItems: visibleHrPages }] : []),
        ...(visibleResourcePages.length ? [{ label: 'Resources', icon: Layers, subItems: visibleResourcePages }] : []),
        ...(visibleInventoryPages.length ? [{ label: 'Inventory', icon: Package, subItems: visibleInventoryPages }] : []),
        ...(visiblePlanningPages.length ? [{ label: 'Planning', icon: CalendarRange, subItems: visiblePlanningPages }] : []),
        ...(visibleProjectPages.length ? [{ label: 'Projects', icon: FolderKanban, subItems: visibleProjectPages }] : []),
        { label: 'Settings', icon: Wrench },
      ]
    : sidebarItems;
  const initials = userName
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const [activeItem, setActiveItem] = useState('Dashboard');
  const [expandedMenus, setExpandedMenus] = useState<string[]>(['CRM']);
  const [hoveredFlyout, setHoveredFlyout] = useState<{
    item: SidebarItem;
    top: number;
  } | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const openFlyout = (item: SidebarItem, el: HTMLElement) => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    const rect = el.getBoundingClientRect();
    const maxTop = Math.max(12, window.innerHeight - 260);
    setHoveredFlyout({ item, top: Math.min(rect.top, maxTop) });
  };

  const scheduleCloseFlyout = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      setHoveredFlyout(null);
    }, 120);
  };
  const [activeSubItem, setActiveSubItem] = useState<string | null>(null);

  const handleItemClick = (item: SidebarItem) => {
    setActiveItem(item.label);
    if (item.label === 'Dashboard') {
      setActiveSubItem(null);
      onNavigate?.('Dashboard');
      onCloseMobile?.();
      return;
    }
    if (item.subItems && !isCollapsed) {
      setExpandedMenus((prev) =>
        prev.includes(item.label)
          ? prev.filter((m) => m !== item.label)
          : [...prev, item.label],
      );
      if (item.label === 'Planning') {
        const first = item.subItems[0];
        const target = typeof first === 'string' ? first : first?.label;
        if (target) { setActiveSubItem(target); onNavigate?.(target); }
      }
    } else if (isCollapsed) {
      const rawFirst = item.subItems?.[0];
      const firstLabel =
        typeof rawFirst === 'string' ? rawFirst : rawFirst?.label ?? null;
      const target = firstLabel ?? item.label;
      setActiveSubItem(firstLabel);
      onNavigate?.(target as PageRoute);
      onCloseMobile?.();
    } else {
      setActiveSubItem(null);
      onNavigate?.(item.label as PageRoute);
      onCloseMobile?.();
    }
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-900/50 md:hidden"
        />
      )}

      {/* CHANGED: right border removed (was border-r-2 border-[#359FA0]) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-full w-60 shrink-0 flex-col overflow-hidden bg-[#005e85] text-white transition-all duration-300 ease-in-out md:static md:translate-x-0 ${isMobileOpen ? 'translate-x-0' : '-translate-x-full'
          } ${isCollapsed ? 'md:w-[72px] md:px-1.5' : 'px-3 md:w-52'}`}
      >
        {/* Pinned Top Logo Header */}
        <div
          className={`relative z-10 flex h-[55px] shrink-0 items-center border-b border-[#E1EAEE] bg-gradient-to-r from-white via-[#FFF4D1] to-[#FFE08A] ${isCollapsed
            ? '-mx-3 px-3 md:-mx-1.5 md:justify-center md:px-1.5'
            : '-mx-3 justify-between gap-2 px-3'
            }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center">
              <img
                src={pixtronFavicon}
                alt="Pixtron CRM"
                className="h-full w-full object-contain"
              />
            </div>
            {!isCollapsed && (
              <span className="whitespace-nowrap text-[17px] font-bold tracking-tight text-[#003985]">
                Pixtron CRM
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close menu"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#003985] transition hover:bg-[#003985]/10 md:hidden"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        {/* Scrollable Navigation Items (scrolls behind pinned header & footer) */}
        <nav
          className={`flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto py-3 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${isCollapsed ? 'md:items-center gap-0.5' : 'gap-0.5'
            }`}
        >
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeItem === item.label && !activeSubItem;
            const isExpanded = expandedMenus.includes(item.label);

            if (isCollapsed) {
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  onMouseEnter={(e) => openFlyout(item, e.currentTarget)}
                  onMouseLeave={scheduleCloseFlyout}
                  aria-label={item.label}
                  className="group hidden w-12 items-center justify-center rounded-lg py-1.5 transition-colors hover:bg-white/10 md:flex"
                >
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-lg transition-transform group-hover:scale-105 ${isActive ? 'bg-[#ED691D] shadow-sm' : ''
                      }`}
                  >
                    <Icon className="h-5 w-5 text-white" strokeWidth={1.8} />
                  </div>
                </button>
              );
            }

            return (
              <div key={item.label}>
                <button
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${isActive
                    ? 'bg-white/15 text-white shadow-[inset_3px_0_0_#ED691D]'
                    : isExpanded && item.subItems
                      ? 'bg-white/[0.07] text-white hover:bg-white/10'
                      : 'text-white/85 hover:bg-white/10 hover:text-white'
                    }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0 text-white" strokeWidth={1.8} />
                    <span>{item.label}</span>
                  </span>
                  {item.subItems && (
                    <ChevronRight
                      className={`h-3.5 w-3.5 text-white/75 transition-transform duration-300 ease-in-out ${isExpanded ? 'rotate-90' : ''
                        }`}
                    />
                  )}
                </button>

                {item.subItems && (
                  <div
                    className={`grid transition-all duration-300 ease-in-out ${isExpanded
                      ? 'grid-rows-[1fr] opacity-100'
                      : 'grid-rows-[0fr] opacity-0'
                      }`}
                  >
                    <div className="overflow-hidden">
                      <div className="ml-4 mt-0.5 flex flex-col gap-0.5 border-l border-white/20 pl-3 pb-1">
                        {item.subItems.map((sub) => {
                          const subLabel = typeof sub === 'string' ? sub : sub.label;
                          const subChildren = typeof sub === 'string' ? undefined : sub.children;
                          const subKey = `${item.label}:${subLabel}`;
                          const isSubExpanded = expandedMenus.includes(subKey);
                          const isSubActive = activeSubItem === subLabel;
                          return (
                            <div key={subKey}>
                              <button
                                type="button"
                                onClick={() => {
                                  if (subChildren && subChildren.length > 0) {
                                    setExpandedMenus((prev) =>
                                      prev.includes(subKey)
                                        ? prev.filter((m) => m !== subKey)
                                        : [...prev, subKey],
                                    );
                                    return;
                                  }
                                  setActiveItem(item.label);
                                  setActiveSubItem(subLabel);
                                  onNavigate?.(subLabel);
                                  onCloseMobile?.();
                                }}
                                className={`flex w-full items-center justify-between rounded-md px-2.5 py-1 text-left text-xs transition-colors ${isSubActive
                                  ? 'bg-white/15 font-semibold text-white shadow-[inset_3px_0_0_#ED691D]'
                                  : 'text-white/80 hover:bg-white/10 hover:text-white'
                                  }`}
                              >
                                <span>{subLabel}</span>
                                {subChildren && subChildren.length > 0 && (
                                  <ChevronRight
                                    className={`h-3 w-3 shrink-0 text-white/60 transition-transform ${isSubExpanded ? 'rotate-90' : ''}`}
                                  />
                                )}
                              </button>
                              {subChildren && subChildren.length > 0 && isSubExpanded && (
                                <div className="ml-3 mt-0.5 flex flex-col gap-0.5 border-l border-white/15 pl-2.5 pb-1">
                                  {subChildren.map((child) => {
                                    const childLabel = typeof child === 'string' ? child : child.label;
                                    const grandChildren = typeof child === 'string' ? undefined : child.children;
                                    const childKey = `${subKey}:${childLabel}`;
                                    const isChildExpanded = expandedMenus.includes(childKey);
                                    const isChildActive = activeSubItem === childLabel;
                                    return (
                                      <div key={childKey}>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (grandChildren && grandChildren.length > 0) {
                                              setExpandedMenus((prev) =>
                                                prev.includes(childKey)
                                                  ? prev.filter((m) => m !== childKey)
                                                  : [...prev, childKey],
                                              );
                                              return;
                                            }
                                            setActiveItem(item.label);
                                            setActiveSubItem(childLabel);
                                            onNavigate?.(childLabel);
                                            onCloseMobile?.();
                                          }}
                                          className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-[11px] transition-colors ${isChildActive
                                            ? 'bg-white/15 font-semibold text-white shadow-[inset_3px_0_0_#ED691D]'
                                            : 'text-white/75 hover:bg-white/10 hover:text-white'
                                            }`}
                                        >
                                          <span>{childLabel}</span>
                                          {grandChildren && grandChildren.length > 0 && (
                                            <ChevronRight
                                              className={`h-2.5 w-2.5 shrink-0 text-white/50 transition-transform ${isChildExpanded ? 'rotate-90' : ''}`}
                                            />
                                          )}
                                        </button>
                                        {grandChildren && grandChildren.length > 0 && isChildExpanded && (
                                          <div className="ml-2.5 mt-0.5 flex flex-col gap-0.5 border-l border-white/15 pl-2 pb-0.5">
                                            {grandChildren.map((gc) => {
                                              const gcLabel = typeof gc === 'string' ? gc : gc.label;
                                              return (
                                                <button
                                                  key={`${childKey}:${gcLabel}`}
                                                  type="button"
                                                  onClick={() => {
                                                    setActiveItem(item.label);
                                                    setActiveSubItem(gcLabel);
                                                    onNavigate?.(gcLabel);
                                                    onCloseMobile?.();
                                                  }}
                                                  className={`rounded-md px-2 py-0.5 text-left text-[11px] transition-colors ${activeSubItem === gcLabel
                                                    ? 'bg-white/15 font-semibold text-white shadow-[inset_3px_0_0_#ED691D]'
                                                    : 'text-white/70 hover:bg-white/10 hover:text-white'
                                                    }`}
                                                >
                                                  {gcLabel}
                                                </button>
                                              );
                                            })}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Pinned Bottom: logged-in user + plan, with Logout at the side */}
        <div
          className={`relative z-10 shrink-0 border-t border-white/15 bg-[#005e85] py-2.5 ${isCollapsed ? '-mx-3 px-3 md:-mx-1.5 md:px-1.5' : '-mx-3 px-3'
            }`}
        >
          <div
            className={`flex items-center gap-2.5 rounded-lg bg-[#FBBB0D] p-2 shadow-xs ${isCollapsed ? 'md:flex-col md:px-1' : ''
              }`}
          >
            <div
              title={`${userName} (${planName})`}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-[11px] font-semibold text-white"
            >
              {initials}
            </div>
            <div className={`min-w-0 flex-1 leading-tight ${isCollapsed ? 'md:hidden' : ''}`}>
              <p className="truncate text-[13px] font-bold text-[#003985]" title={userName}>
                {userName}
              </p>
              <p className="truncate text-[11px] font-medium text-[#003985]/80">{planName}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (apiMode) onLogout?.();
                else onNavigate?.('Login');
                onCloseMobile?.();
              }}
              title="Logout"
              aria-label="Logout"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#005e85] transition hover:bg-white/50"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Google-style rounded content corners. Drawn here so no layout change is needed:
          each mask paints the area outside a 24px arc at the page's top-left / bottom-left,
          in the sidebar's own colour. Keep left-52 / left-[72px] in sync with the sidebar width. */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed top-0 z-[49] hidden h-6 w-6 transition-[left] duration-300 ease-in-out md:block ${isCollapsed ? 'left-[72px]' : 'left-52'
          } [background:radial-gradient(circle_at_100%_100%,transparent_23px,#FFE08A_24px)]`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed bottom-0 z-[49] hidden h-6 w-6 transition-[left] duration-300 ease-in-out md:block ${isCollapsed ? 'left-[72px]' : 'left-52'
          } [background:radial-gradient(circle_at_100%_0,transparent_23px,#005e85_24px)]`}
      />

      {/* Collapsed Sidebar Hover Flyout */}
      {isCollapsed && hoveredFlyout && (
        <div
          onMouseEnter={() => {
            if (closeTimerRef.current) {
              window.clearTimeout(closeTimerRef.current);
              closeTimerRef.current = null;
            }
          }}
          onMouseLeave={scheduleCloseFlyout}
          style={{ top: hoveredFlyout.top }}
          className="fixed left-[72px] z-[60] hidden min-w-[215px] max-w-[260px] rounded-xl border border-white/15 bg-[#0B2A4A] py-1.5 text-white shadow-2xl md:block"
        >
          <button
            type="button"
            onClick={() => {
              handleItemClick(hoveredFlyout.item);
              setHoveredFlyout(null);
            }}
            className="flex w-full items-center gap-2.5 border-b border-white/15 px-3.5 py-2 text-left text-xs font-semibold text-white hover:bg-white/10"
          >
            <hoveredFlyout.item.icon className="h-4 w-4 shrink-0 text-white" strokeWidth={1.8} />
            <span>{hoveredFlyout.item.label}</span>
          </button>

          {hoveredFlyout.item.subItems && hoveredFlyout.item.subItems.length > 0 && (
            <div className="max-h-72 overflow-y-auto py-1">
              {hoveredFlyout.item.subItems.map((sub) => {
                const subLabel = typeof sub === 'string' ? sub : sub.label;
                const isSubActive = activeSubItem === subLabel;
                return (
                  <button
                    key={subLabel}
                    type="button"
                    onClick={() => {
                      setActiveItem(hoveredFlyout.item.label);
                      setActiveSubItem(subLabel);
                      onNavigate?.(subLabel as PageRoute);
                      setHoveredFlyout(null);
                      onCloseMobile?.();
                    }}
                    className={`flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs transition-colors ${isSubActive
                      ? 'bg-white/15 font-semibold text-white shadow-[inset_3px_0_0_#ED691D]'
                      : 'text-white/85 hover:bg-white/10 hover:text-white'
                      }`}
                  >
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70" />
                    <span className="truncate">{subLabel}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </>
  );
}
