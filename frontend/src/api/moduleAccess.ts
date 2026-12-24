import { apiRequest } from './http';

export interface EffectivePermission {
  module: string;
  feature: string;
  action: string;
  scope: 'own' | 'team' | 'department' | 'company' | null;
}

export interface EnabledModule {
  id: string;
  code: string;
  name: string;
}

const CRM_READ_ACTIONS = {
  Leads: ['leads', 'list_leads'],
  Contacts: ['contacts', 'list_contacts'],
  Accounts: ['accounts', 'list_accounts'],
  Opportunities: ['opportunities', 'list_opportunities'],
  'Follow-ups': ['follow-ups', 'list_follow_ups'],
} as const;

export type ConnectedCrmPage = keyof typeof CRM_READ_ACTIONS;

export async function loadCurrentNavigation(): Promise<{ modules: EnabledModule[]; crmPages: ConnectedCrmPage[]; hrPages: string[]; resourcePages: string[]; inventoryPages: string[]; planningPages: string[]; projectPages: string[] }> {
  const [modules, permissions] = await Promise.all([
    apiRequest<EnabledModule[]>('/subscriptions/me/modules'),
    apiRequest<EffectivePermission[]>('/settings/me/permissions'),
  ]);
  const crmEnabled = modules.some((module) => module.code === 'crm');
  const crmPages = crmEnabled
    ? (Object.entries(CRM_READ_ACTIONS) as [ConnectedCrmPage, readonly [string, string]][])
      .filter(([, [feature, action]]) => permissions.some((permission) =>
        permission.module === 'crm' && permission.feature === feature
        && permission.action === action && permission.scope !== null))
      .map(([page]) => page)
    : [];
  const hrPages = modules.some((module) => module.code === 'hr') ? ([
    ['Employees', 'employee', 'list'], ['Departments', 'department', 'list'],
    ['Attendance', 'attendance', 'list'], ['Leave', 'leave', 'list'],
    ['Payroll', 'payroll', 'reports'],
  ] as const).filter(([, feature, action]) => permissions.some((permission) =>
    permission.module === 'hr' && permission.feature === feature && permission.action === action && permission.scope !== null
  )).map(([page]) => page) : [];
  const resourcePages = modules.some((module) => module.code === 'resources') ? ([
    ['Resources', 'inventory', 'list'], ['Allocation', 'allocation', 'list'], ['Availability', 'availability', 'read'],
  ] as const).filter(([, feature, action]) => permissions.some((permission) => permission.module === 'resources' && permission.feature === feature && permission.action === action && permission.scope !== null)).map(([page]) => page) : [];
  const inventoryPermission = (feature: string, action: string) => permissions.some((permission) =>
    permission.module === 'inventory' && permission.feature === feature
    && permission.action === action && permission.scope !== null
  );
  const inventoryPages = modules.some((module) => module.code === 'inventory') ? ([
    ['Products', 'hardware_products', 'list'], ['Stock Levels', 'stock_levels', 'list'],
    ['Warehouses', 'ui_warehouses', 'list'], ['Stock Movements', 'stock_movements', 'list'],
    ['Reservations', 'reservations', 'list'],
  ] as const).filter(([, feature, action]) => inventoryPermission(feature, action)).map(([page]) => page) : [];
  const hasPlanningPermission = (feature: string, action: string) => permissions.some((permission) =>
    permission.module === 'planning' && permission.feature === feature && permission.action === action && permission.scope !== null
  );
  const planningPages = modules.some((module) => module.code === 'planning') ? ([
    ['Overview', 'plans', 'list'], ['Customization', 'customization', 'read'],
    ['Requirements', 'requirements', 'list'], ['Schedule', 'schedule', 'read'],
    ['Daily Work', 'work_items', 'list'], ['Completion', 'plans', 'read'],
  ] as const).filter(([, feature, action]) => hasPlanningPermission(feature, action))
    .map(([page]) => page).filter((page) => page !== 'Completion' || (hasPlanningPermission('requirements', 'list') && hasPlanningPermission('work_items', 'list'))) : [];
  const hasProjectsPermission = (feature: string, action: string) => permissions.some((permission) =>
    permission.module === 'projects' && permission.feature === feature && permission.action === action && permission.scope !== null
  );
  const projectPages = modules.some((module) => module.code === 'projects') ? ([
    ['Projects', 'projects', 'list'], ['Tasks', 'tasks', 'list'],
    ['Team & Employee Assignment', 'teams', 'list'], ['Progress Tracking', 'progress', 'read'],
  ] as const).filter(([, feature, action]) => hasProjectsPermission(feature, action)).map(([page]) => page) : [];
  return { modules, crmPages, hrPages, resourcePages, inventoryPages, planningPages, projectPages };
}
