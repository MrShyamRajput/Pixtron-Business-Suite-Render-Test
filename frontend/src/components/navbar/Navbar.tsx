import { useEffect, useRef, useState } from 'react';
import type { PageRoute } from '../../App';
import {
  Search,
  Sparkles,
  Settings,
  Bell,
  UserCircle2,
  Plus,
  Menu,
  PanelLeft,
  Home,
  Users,
  TrendingUp,
  ShoppingCart,
  Package,
  CalendarRange,
  Factory,
  FolderKanban,
  IndianRupee,
  Building2,
  Layers,
  ClipboardList,
  Warehouse,
  Wrench,
  Receipt,
  FileText,
  BarChart3,
  Mic,
  MicOff,
  X,
} from 'lucide-react';

const createRecordItems = [
  { label: 'Dashboard', icon: Home },
  { label: 'CRM', icon: Users },
  { label: 'Sales', icon: TrendingUp },
  { label: 'Purchase', icon: ShoppingCart },
  { label: 'Inventory', icon: Package },
  { label: 'Planning', icon: CalendarRange },
  { label: 'Manufacturing', icon: Factory },
  { label: 'Projects', icon: FolderKanban },
  { label: 'Finance', icon: IndianRupee },
  { label: 'HR', icon: Building2 },
  { label: 'Resources', icon: Layers },
  { label: 'Procurement', icon: ClipboardList },
  { label: 'Storage Facility', icon: Warehouse },
  { label: 'Service', icon: Wrench },
  { label: 'GST', icon: Receipt },
  { label: 'Documents', icon: FileText },
  { label: 'Reports', icon: BarChart3 },
];

const GLOBAL_SEARCH_INDEX: { label: string; category: string; route: PageRoute }[] = [
  { label: 'Dashboard', category: 'Page', route: 'Dashboard' },
  { label: 'Leads', category: 'CRM', route: 'Leads' },
  { label: 'Contacts', category: 'CRM', route: 'Contacts' },
  { label: 'Accounts', category: 'CRM', route: 'Accounts' },
  { label: 'Opportunities', category: 'CRM', route: 'Opportunities' },
  { label: 'Follow-ups', category: 'CRM', route: 'Follow-ups' },
  { label: 'Customers', category: 'CRM', route: 'Customers' },
  { label: 'Quotations', category: 'Sales', route: 'Quotations' },
  { label: 'Planning', category: 'Operations', route: 'Planning' },
  { label: 'Manufacturing', category: 'Operations', route: 'Manufacturing' },
  { label: 'Sales Orders', category: 'Sales', route: 'Sales Orders' },
  { label: 'Invoices', category: 'Sales', route: 'Invoices' },
  { label: 'Projects', category: 'Projects', route: 'Projects' },
  { label: 'Project Tasks', category: 'Projects', route: 'Projects:Tasks' },
  { label: 'Project Milestones', category: 'Projects', route: 'Projects:Milestones' },
  { label: 'Project Team', category: 'Projects', route: 'Projects:Team' },
  { label: 'Reservations', category: 'Inventory', route: 'Reservations' },
  { label: 'Purchase Requisition (PR)', category: 'Purchase', route: 'Purchase Requisition (PR)' },
  { label: 'Request for Quotation (RFQ)', category: 'Purchase', route: 'Request for Quotation (RFQ)' },
  { label: 'Purchase Order (PO)', category: 'Purchase', route: 'Purchase Order (PO)' },
  { label: 'Notifications', category: 'System', route: 'Notifications' },
  { label: 'Profile & Settings', category: 'System', route: 'Profile' },
];

const CRM_TABS = [
  'Leads',
  'Contacts',
  'Accounts',
  'Opportunities',
  'Follow-ups',
  'Customers',
] as const;

const PROJECTS_TABS = [
  { label: 'Projects', route: 'Projects' },
  { label: 'Tasks', route: 'Tasks' },
  { label: 'Team & Employee Assignment', route: 'Team & Employee Assignment' },
  { label: 'Progress Tracking', route: 'Progress Tracking' },
] as const;

const HEADER_SUBTAB_GROUPS: { title: string; tabs: readonly string[] }[] = [
  {
    title: 'HR',
    tabs: ['Employees', 'Departments', 'Attendance', 'Leave', 'Payroll'],
  },
  {
    title: 'Sales',
    tabs: ['Quotations', 'Sales Orders', 'Invoices'],
  },
  {
    title: 'Marketing',
    tabs: ['Campaign', 'Expo'],
  },
  {
    title: 'Purchase',
    tabs: [
      'Purchase Requisition (PR)',
      'Request for Quotation (RFQ)',
      'Purchase Order (PO)',
      'Goods Received Notes (GRN)',
      'Warehouse Receipt',
      'Purchase Receipt',
    ],
  },
  {
    title: 'Inventory',
    tabs: ['Products', 'Stock Levels', 'Warehouses', 'Stock Movements', 'Reservations'],
  },
  {
    title: 'Finance',
    tabs: ['Cash Flow', 'Expenses', 'Payments', 'Project Costing', 'Profit & Loss'],
  },
  {
    title: 'Resources',
    tabs: ['Resources', 'Allocation', 'Availability'],
  },
  { title: 'Planning', tabs: ['Overview', 'Customization', 'Requirements', 'Schedule', 'Daily Work', 'Completion'] },
  {
    title: 'Procurement',
    tabs: [
      'Vendors',
      'Purchased Items',
      'Purchase Requisitions',
      'Request for Quotation (RFQ)',
      'Purchase Orders (PO)',
    ],
  },
  {
    title: 'Storage Facility',
    tabs: ['Warehouses', 'Inventory', 'Orders', 'Handling units', 'Receipts / Inspections'],
  },
  {
    title: 'Service',
    tabs: [
      'Master Data',
      'Configuration Management',
      'Inspections',
      'Contract Management',
      'Quotes',
      'Call Management',
      'Preventive Maintenance',
      'Field service',
      'After Sales service',
      'Subcontract Management',
    ],
  },
  {
    title: 'GST',
    tabs: ['GST Returns', 'ITC Tracker', 'E-Way Bills', 'E-Invoices'],
  },
  {
    title: 'Documents',
    tabs: ['Business Documents', 'Compliance'],
  },
  {
    title: 'Reports',
    tabs: ['Department-wise Reports'],
  },
  {
    title: 'Purchase Requisitions',
    tabs: ['Requisitions', 'Requisition Work Station'],
  },
  {
    title: 'Handling units',
    tabs: ['Generate handling units', 'Print Labels'],
  },
  {
    title: 'Receipts / Inspections',
    tabs: [
      'Print Goods received Notes (GRN)',
      'Receipts',
      'Warehouse Receipts',
      'Purchase Receipts',
      'Receipts overview',
      'Inspections',
      'Inspections Overview',
    ],
  },
];

interface NavbarProps {
  activePage?: PageRoute;
  profilePhoto?: string;
  onOpenMobileMenu?: () => void;
  onToggleSidebar?: () => void;
  onNavigate?: (page: PageRoute) => void;
  apiMode?: boolean;
  visibleCrmPages?: string[];
  visibleHrPages?: string[];
  visibleResourcePages?: string[];
  visiblePlanningPages?: string[];
  visibleProjectPages?: string[];
  visibleInventoryPages?: string[];
}

export function Navbar({
  activePage = 'Dashboard',
  profilePhoto,
  onOpenMobileMenu,
  onToggleSidebar,
  onNavigate,
  apiMode = false,
  visibleCrmPages = [],
  visibleHrPages = [],
  visibleResourcePages = [],
  visiblePlanningPages = [],
  visibleProjectPages = [],
  visibleInventoryPages = [],
}: NavbarProps) {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [createSearch, setCreateSearch] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [activeResultIdx, setActiveResultIdx] = useState(0);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<'overview'>('overview');

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSearchResults(false);
      }
    };
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setShowSearchResults(true);
        setActiveResultIdx(0);
      }
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onGlobalKeyDown);
    };
  }, []);

  const availableSearchIndex = apiMode
    ? GLOBAL_SEARCH_INDEX.filter((item) => visibleCrmPages.includes(item.route) || visiblePlanningPages.includes(item.route) || visibleProjectPages.includes(item.route) || visibleInventoryPages.includes(item.route))
    : GLOBAL_SEARCH_INDEX;
  const searchMatches = availableSearchIndex.filter((item) =>
    `${item.label} ${item.category}`.toLowerCase().includes(globalSearch.trim().toLowerCase()),
  );

  const handleVoiceSearch = () => {
    setVoiceError('');
    type SpeechRecCtor = new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
    };
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setVoiceError('Voice search is supported in Chrome / Edge.');
      setShowSearchResults(true);
      return;
    }
    const recognition = new Rec();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setIsListening(true);
    setShowSearchResults(true);
    recognition.onresult = (event) => {
      const spoken = event.results[0]?.[0]?.transcript?.trim() || '';
      setGlobalSearch(spoken);
      const exact = availableSearchIndex.find(
        (it) => it.label.toLowerCase() === spoken.toLowerCase(),
      );
      if (exact) {
        onNavigate?.(exact.route);
        setShowSearchResults(false);
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
      setVoiceError('Could not hear clearly. Please try again.');
    };
    recognition.onend = () => {
      setIsListening(false);
    };
    recognition.start();
  };

  const isCrmPage = CRM_TABS.includes(activePage as (typeof CRM_TABS)[number]);
  const isProjectsPage =
    PROJECTS_TABS.some((t) => t.route === activePage) || activePage.startsWith('Projects:');
  const activeGroup = HEADER_SUBTAB_GROUPS.find(
    (g) => g.title === activePage || g.tabs.includes(activePage),
  );

  const filteredCreateItems = (apiMode ? [] : createRecordItems).filter((item) =>
    item.label.toLowerCase().includes(createSearch.toLowerCase()),
  );

  return (
    <>
      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900 sm:flex-nowrap sm:px-5">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open menu"
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#005e85] text-white shadow-xs transition hover:bg-[#004a69] active:scale-95 md:hidden"
        >
          <Menu className="h-5 w-5" strokeWidth={2} />
        </button>

        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle sidebar"
          className="hidden h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-[#003985] transition hover:bg-slate-100 md:flex"
        >
          <PanelLeft className="h-4 w-4" strokeWidth={1.8} />
        </button>

        <div className="hidden w-32 md:block" />

        {/* Search Bar (Ctrl + K) */}
        <div
          ref={searchBoxRef}
          className="relative order-last mx-auto flex w-full min-w-0 items-center rounded-xl border border-[#D4D4D4] bg-[#F8FAFC] px-3 py-1.5 shadow-xs transition focus-within:border-[#003985] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#003985]/15 sm:order-none sm:max-w-lg"
        >
          <Search className="mr-2 h-4 w-4 shrink-0 text-[#003985]" />
          <input
            ref={searchInputRef}
            type="text"
            value={globalSearch}
            onFocus={() => {
              setShowSearchResults(true);
              setActiveResultIdx(0);
            }}
            onChange={(e) => {
              setGlobalSearch(e.target.value);
              setVoiceError('');
              setActiveResultIdx(0);
              setShowSearchResults(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveResultIdx((i) =>
                  searchMatches.length ? (i + 1) % searchMatches.length : 0,
                );
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveResultIdx((i) =>
                  searchMatches.length
                    ? (i - 1 + searchMatches.length) % searchMatches.length
                    : 0,
                );
              } else if (e.key === 'Enter' && searchMatches.length > 0) {
                const chosen = searchMatches[activeResultIdx] || searchMatches[0];
                onNavigate?.(chosen.route);
                setShowSearchResults(false);
                setGlobalSearch('');
                searchInputRef.current?.blur();
              } else if (e.key === 'Escape') {
                setShowSearchResults(false);
                searchInputRef.current?.blur();
              }
            }}
            placeholder={isListening ? 'Listening… speak a page name' : 'Search pages, CRM, projects…'}
            className="w-full bg-transparent text-xs text-[#003985] placeholder-[#003985]/50 outline-none"
          />
          {globalSearch && (
            <button
              type="button"
              onClick={() => {
                setGlobalSearch('');
                setActiveResultIdx(0);
              }}
              aria-label="Clear search"
              className="mr-1 rounded p-0.5 text-slate-400 hover:text-[#003985]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          {!apiMode && <button
            type="button"
            onClick={handleVoiceSearch}
            title="Voice Search"
            aria-label="Voice Search"
            className={`mr-1 rounded-md p-1 transition ${isListening
                ? 'animate-pulse bg-red-50 text-red-600'
                : 'text-[#003985]/70 hover:bg-[#003985]/10 hover:text-[#003985]'
              }`}
          >
            {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          </button>}
          {!apiMode && <div className="group relative ml-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (searchMatches.length > 0 && globalSearch.trim()) {
                  onNavigate?.(searchMatches[0].route);
                  setShowSearchResults(false);
                } else {
                  setShowSearchResults((p) => !p);
                }
              }}
              className="flex items-center gap-1 rounded-lg border border-[#93c5fd] bg-gradient-to-r from-[#e0f2fe] via-[#ede9fe] to-[#fce7f3] px-3 py-1 text-xs font-semibold text-[#003985] shadow-xs transition hover:brightness-95"
            >
              <Sparkles className="h-3 w-3 text-[#003985]" />
              Ask
            </button>
            <div className="pointer-events-none absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-lg bg-[#003985] px-3 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
              <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-[#003985]" />
              Ask Pixtron AI
            </div>
          </div>}

          {showSearchResults && (globalSearch.trim().length > 0 || Boolean(voiceError)) && (
            <div className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-[#DDDBDA] bg-white shadow-xl">
              {voiceError && (
                <p className="border-b border-red-100 bg-red-50 px-3 py-1.5 text-[11px] font-medium text-red-600">
                  {voiceError}
                </p>
              )}
              <div className="max-h-64 overflow-y-auto p-1.5">
                {searchMatches.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-slate-400">
                    No matching pages found
                  </p>
                ) : (
                  searchMatches.map((item, idx) => {
                    const isActive = idx === activeResultIdx;
                    return (
                      <button
                        key={item.route}
                        type="button"
                        onMouseEnter={() => setActiveResultIdx(idx)}
                        onClick={() => {
                          onNavigate?.(item.route);
                          setShowSearchResults(false);
                          setGlobalSearch('');
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ${isActive ? 'bg-[#003985]/10' : 'hover:bg-[#005e85]/5'
                          }`}
                      >
                        <span className="font-semibold text-[#003985]">{item.label}</span>
                        <span className="rounded bg-[#F3F3F3] px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          {item.category}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Action Icons */}
        <div className="flex items-center gap-3 text-[#003985]">
          {/* Plus (+) Create Records Button & Popover */}
          {!apiMode && <div className="group relative">
            <button
              type="button"
              onClick={() => setIsCreateOpen((prev) => !prev)}
              aria-label="Create Records"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#005e85] text-white shadow-xs transition hover:bg-[#004a69]"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
            </button>
            {!isCreateOpen && (
              <div className="pointer-events-none absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-lg bg-[#003985] px-3 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-[#003985]" />
                Create Records
              </div>
            )}

            <div
              className={`absolute right-0 top-10 z-50 w-72 origin-top-right rounded-xl border border-slate-200 bg-white p-4 shadow-xl transition-all duration-200 ease-out ${isCreateOpen
                  ? 'pointer-events-auto scale-100 translate-y-0 opacity-100'
                  : 'pointer-events-none scale-95 -translate-y-2 opacity-0'
                }`}
            >
              <h3 className="mb-2.5 text-sm font-semibold text-[#003985]">
                Create Records
              </h3>
              <div className="mb-3 flex items-center rounded-lg border border-[#005e85]/40 bg-white px-2.5 py-1.5 focus-within:border-[#005e85]">
                <Search className="mr-2 h-3.5 w-3.5 shrink-0 text-[#005e85]/60" />
                <input
                  type="text"
                  value={createSearch}
                  onChange={(e) => setCreateSearch(e.target.value)}
                  placeholder="Search"
                  className="w-full bg-transparent text-xs text-[#003985] placeholder-[#003985]/50 outline-none"
                />
              </div>
              <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-0.5">
                {filteredCreateItems.map((record) => {
                  const Icon = record.icon;
                  return (
                    <button
                      key={record.label}
                      type="button"
                      onClick={() => {
                        onNavigate?.(
                          (record.label === 'CRM' ? 'Leads' : record.label) as PageRoute,
                        );
                        setIsCreateOpen(false);
                        setCreateSearch('');
                      }}
                      className="group flex flex-col items-center justify-center rounded-xl px-3 py-3.5 text-center transition hover:bg-[#EBF4FF]"
                    >
                      <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-[#E6F1FB] text-[#005e85] transition group-hover:bg-[#D6E8FA]">
                        <Icon className="h-5 w-5" strokeWidth={1.8} />
                      </div>
                      <span className="text-xs font-semibold text-[#003985]">
                        {record.label}
                      </span>
                      <span className="mt-0.5 text-[11px] text-slate-500">
                        Open {record.label}
                      </span>
                    </button>
                  );
                })}
                {filteredCreateItems.length === 0 && (
                  <p className="col-span-2 py-4 text-center text-xs text-slate-400">
                    No records found
                  </p>
                )}
              </div>
            </div>
          </div>}

          <div className="group relative">
            <button
              type="button"
              onClick={() => onNavigate?.('Settings')}
              aria-label="Settings"
              className="rounded-full p-1 transition hover:bg-slate-100"
            >
              <Settings className="h-5 w-5" strokeWidth={1.7} />
            </button>
            <div className="pointer-events-none absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-lg bg-[#003985] px-3 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
              <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-[#003985]" />
              Settings
            </div>
          </div>

          {!apiMode && <div className="group relative">
            <button
              type="button"
              onClick={() => setIsNotifOpen((prev) => !prev)}
              aria-label="Notifications"
              className="relative rounded-full p-1 transition hover:bg-slate-100"
            >
              <Bell className="h-5 w-5" strokeWidth={1.7} />
              <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#ED691D] text-[10px] font-bold text-white">
                2
              </span>
            </button>
            {!isNotifOpen && (
              <div className="pointer-events-none absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-lg bg-[#003985] px-3 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-[#003985]" />
                Notifications
              </div>
            )}

            {/* Notifications Popover */}
            <div
              className={`absolute right-0 top-10 z-50 w-72 origin-top-right rounded-xl border border-[#DDDBDA] bg-[#FFFFFF] shadow-xl transition-all duration-200 ease-out ${isNotifOpen
                  ? 'pointer-events-auto scale-100 translate-y-0 opacity-100'
                  : 'pointer-events-none scale-95 -translate-y-2 opacity-0'
                }`}
            >
              <div className="border-b border-[#DDDBDA] px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-[#003985]/70">
                NOTIFICATIONS
              </div>
              <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
                <Bell
                  className="mb-2 h-6 w-6 text-[#003985]/40"
                  strokeWidth={1.6}
                />
                <p className="text-xs font-medium text-[#003985]/70">
                  No Notifications
                </p>
              </div>
              <div className="border-t border-[#DDDBDA] p-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsNotifOpen(false);
                    onNavigate?.('Notifications');
                  }}
                  className="w-full rounded-lg border border-[#DDDBDA] bg-[#FFFFFF] py-2 text-xs font-semibold text-[#003985] transition hover:bg-[#F4F6F9]"
                >
                  View All Notifications
                </button>
              </div>
            </div>
          </div>}

          {!apiMode && <div className="group relative">
            <button
              type="button"
              onClick={() => onNavigate?.('Profile')}
              aria-label="Profile"
              className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full transition hover:bg-slate-100"
            >
              {profilePhoto ? (
                <img
                  src={profilePhoto}
                  alt="Profile"
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserCircle2 className="h-6 w-6" strokeWidth={1.7} />
              )}
            </button>
            <div className="pointer-events-none absolute right-0 top-full z-50 mt-2 translate-y-1 whitespace-nowrap rounded-lg bg-[#003985] px-3 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
              <span className="absolute -top-1 right-3 h-2 w-2 rotate-45 bg-[#003985]" />
              Profile
            </div>
          </div>}
        </div>
      </header>

      {/* Sub-header Tab Bar */}
      {(activePage === 'Dashboard' || isCrmPage || isProjectsPage || activeGroup) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-200 bg-white px-3 pt-2 dark:border-slate-800 dark:bg-slate-900 sm:flex-nowrap sm:gap-6 sm:overflow-x-auto sm:px-6">
          <span className="shrink-0 pb-2 text-sm font-semibold text-[#003985] sm:text-base">
            {isCrmPage
              ? 'CRM'
              : isProjectsPage
                ? 'Projects'
                : activeGroup
                  ? activeGroup.title
                  : 'Dashboard'}
          </span>

          <div className="relative flex flex-wrap items-center gap-x-4 gap-y-1 sm:flex-nowrap sm:gap-5">
            {isCrmPage ? (
              CRM_TABS.filter((tab) => !apiMode || visibleCrmPages.includes(tab)).map((tab) => {
                const isActive = activePage === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => onNavigate?.(tab)}
                    className={`relative shrink-0 pb-2 text-xs font-semibold transition-colors duration-200 ${isActive
                        ? 'text-[#003985]'
                        : 'text-[#003985]/60 hover:text-[#003985]'
                      }`}
                  >
                    {tab}
                    <span
                      className={`absolute bottom-0 left-0 h-0.5 w-full bg-[#ED691D] transition-all duration-300 ease-in-out ${isActive
                          ? 'scale-x-100 opacity-100'
                          : 'scale-x-0 opacity-0'
                        }`}
                    />
                  </button>
                );
              })
            ) : isProjectsPage ? (
              PROJECTS_TABS.map((tab) => {
                const isActive = activePage === tab.route;
                return (
                  <button
                    key={tab.route}
                    type="button"
                    onClick={() => onNavigate?.(tab.route)}
                    className={`relative shrink-0 pb-2 text-xs font-semibold transition-colors duration-200 ${isActive
                        ? 'text-[#003985]'
                        : 'text-[#003985]/60 hover:text-[#003985]'
                      }`}
                  >
                    {tab.label}
                    <span
                      className={`absolute bottom-0 left-0 h-0.5 w-full bg-[#ED691D] transition-all duration-300 ease-in-out ${isActive
                          ? 'scale-x-100 opacity-100'
                          : 'scale-x-0 opacity-0'
                        }`}
                    />
                  </button>
                );
              })
            ) : activeGroup ? (
              activeGroup.tabs.filter((tab) => !apiMode || (activeGroup.title === 'HR' ? visibleHrPages.includes(tab) : activeGroup.title === 'Resources' ? visibleResourcePages.includes(tab) : activeGroup.title === 'Planning' ? visiblePlanningPages.includes(tab) : activeGroup.title === 'Projects' ? visibleProjectPages.includes(tab) : activeGroup.title === 'Inventory' ? visibleInventoryPages.includes(tab) : false)).map((tab) => {
                const isActive = activePage === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => onNavigate?.(tab)}
                    className={`relative shrink-0 pb-2 text-xs font-semibold transition-colors duration-200 ${isActive
                        ? 'text-[#003985]'
                        : 'text-[#003985]/60 hover:text-[#003985]'
                      }`}
                  >
                    {tab}
                    <span
                      className={`absolute bottom-0 left-0 h-0.5 w-full bg-[#ED691D] transition-all duration-300 ease-in-out ${isActive
                          ? 'scale-x-100 opacity-100'
                          : 'scale-x-0 opacity-0'
                        }`}
                    />
                  </button>
                );
              })
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`relative shrink-0 pb-2 text-xs font-semibold transition-colors duration-200 ${activeTab === 'overview'
                    ? 'text-[#003985]'
                    : 'text-[#003985]/60 hover:text-[#003985]'
                  }`}
              >
                Business Overview
                <span
                  className={`absolute bottom-0 left-0 h-0.5 w-full bg-[#ED691D] transition-all duration-300 ease-in-out ${activeTab === 'overview'
                      ? 'scale-x-100 opacity-100'
                      : 'scale-x-0 opacity-0'
                    }`}
                />
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
