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

export async function loadCurrentNavigation(): Promise<{ modules: EnabledModule[]; crmPages: ConnectedCrmPage[]; hrPages: string[]; resourcePages: string[] }> {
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
  return { modules, crmPages, hrPages, resourcePages };
}
