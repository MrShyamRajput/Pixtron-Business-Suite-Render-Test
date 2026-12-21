import { apiRequest } from './http';

export interface HrDepartment {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  managerId: string | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HrEmployee {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  designation: string | null;
  departmentId: string | null;
  reportingManagerId: string | null;
  employmentStatus: 'Active' | 'On Leave' | 'Inactive' | 'Terminated';
  employmentType: string | null;
  joiningDate: string | null;
  address: string | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

interface HrPage<T> { items: T[]; total: number; page: number; limit: number; pages: number }

export interface HrTeam {
  id: string; name: string; code: string | null; description: string | null;
  departmentId: string; managerId: string | null; status: 'Active' | 'Inactive';
  employeeIds: string[]; archived: boolean; createdAt: string; updatedAt: string;
}

export async function listHrEmployees(): Promise<HrEmployee[]> {
  const rows: HrEmployee[] = [];
  for (let page = 1; ; page += 1) {
    const result = await apiRequest<HrPage<HrEmployee>>(`/employees?page=${page}&limit=100`);
    rows.push(...result.items);
    if (page >= result.pages) return rows;
  }
}

export function listHrDepartments(): Promise<HrDepartment[]> {
  return apiRequest<HrDepartment[]>('/departments');
}

export async function listHrTeams(): Promise<HrTeam[]> {
  const rows: HrTeam[] = [];
  for (let page = 1; ; page += 1) {
    const result = await apiRequest<HrPage<HrTeam>>(`/teams?page=${page}&limit=100`);
    rows.push(...result.items);
    if (page >= result.pages) return rows;
  }
}

export function createHrEmployee(body: Record<string, unknown>): Promise<HrEmployee> {
  return apiRequest<HrEmployee>('/employees', { method: 'POST', body });
}

export function updateHrEmployee(id: string, body: Record<string, unknown>): Promise<HrEmployee> {
  return apiRequest<HrEmployee>(`/employees/${encodeURIComponent(id)}`, { method: 'PATCH', body });
}

export function setHrEmployeeStatus(id: string, employmentStatus: HrEmployee['employmentStatus']): Promise<HrEmployee> {
  return apiRequest<HrEmployee>(`/employees/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { employmentStatus } });
}

export function archiveHrEmployee(id: string): Promise<HrEmployee> {
  return apiRequest<HrEmployee>(`/employees/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function createHrDepartment(body: Record<string, unknown>): Promise<HrDepartment> {
  return apiRequest<HrDepartment>('/departments', { method: 'POST', body });
}

export function updateHrDepartment(id: string, body: Record<string, unknown>): Promise<HrDepartment> {
  return apiRequest<HrDepartment>(`/departments/${encodeURIComponent(id)}`, { method: 'PATCH', body });
}

export function archiveHrDepartment(id: string): Promise<HrDepartment> {
  return apiRequest<HrDepartment>(`/departments/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
