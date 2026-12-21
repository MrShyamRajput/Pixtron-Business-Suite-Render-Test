import { apiRequest } from './http';
export type ResourceCategory = 'Laptop' | 'Computer' | 'Machine' | 'Software License' | 'Tool' | 'Other';
export type ResourceStatus = 'Available' | 'Allocated' | 'Under Maintenance' | 'Unavailable';
export interface ApiResource { id:string; assetTag:string; name:string; category:ResourceCategory; status:ResourceStatus; description:string|null; manufacturer:string|null; model:string|null; serialNumber:string|null; purchaseDate:string|null; warrantyEndDate:string|null; purchaseCost:string|number|null; currency:string; location:string|null; notes:string|null; createdAt:string; updatedAt:string; archivedAt:string|null }
export interface ApiAllocation { id:string; resourceId:string; assigneeType:'Employee'|'Team'; assigneeId:string; status:'Active'|'Returned'|'Transferred'|'Reallocated'; issuedAt:string; expectedReturnAt:string|null; returnedAt:string|null; endedAt:string|null; notes:string|null; events:Array<Record<string,unknown>> }
export interface ApiAvailabilityEvent { id:string; resourceId:string; previousStatus:ResourceStatus; status:ResourceStatus; reason:string|null; changedAt:string }
interface Page<T>{items:T[];total:number;page:number;limit:number;pages:number}
async function allPages<T>(path:string):Promise<T[]>{const all:T[]=[];for(let page=1;;page++){const result=await apiRequest<Page<T>>(`${path}${path.includes('?')?'&':'?'}page=${page}&limit=100`);all.push(...result.items);if(page>=result.pages)return all}}
export const listResources=()=>allPages<ApiResource>('/resources');
export const createResource=(body:Record<string,unknown>)=>apiRequest<ApiResource>('/resources',{method:'POST',body});
export const updateResource=(id:string,body:Record<string,unknown>)=>apiRequest<ApiResource>(`/resources/${encodeURIComponent(id)}`,{method:'PATCH',body});
export const archiveResource=(id:string)=>apiRequest<ApiResource>(`/resources/${encodeURIComponent(id)}`,{method:'DELETE'});
export const getAvailability=(id:string)=>apiRequest<{resourceId:string;status:ResourceStatus;isAvailable:boolean;checkedAt:string}>(`/resources/${encodeURIComponent(id)}/availability`);
export const changeAvailability=(id:string,status:ResourceStatus,reason:string)=>apiRequest(`/resources/${encodeURIComponent(id)}/availability`,{method:'PATCH',body:{status,reason}});
export const getAvailabilityHistory=(id:string)=>apiRequest<ApiAvailabilityEvent[]>(`/resources/${encodeURIComponent(id)}/availability/history`);
export const listAllocations=()=>allPages<ApiAllocation>('/allocations');
export const resourceAllocationHistory=(id:string)=>apiRequest<ApiAllocation[]>(`/resources/${encodeURIComponent(id)}/allocations`);
export const issueAllocation=(resourceId:string,body:Record<string,unknown>)=>apiRequest<ApiAllocation>(`/resources/${encodeURIComponent(resourceId)}/allocations`,{method:'POST',body});
export const returnAllocation=(id:string,body:Record<string,unknown>={})=>apiRequest<ApiAllocation>(`/allocations/${encodeURIComponent(id)}/return`,{method:'POST',body});
export const transferAllocation=(id:string,body:Record<string,unknown>)=>apiRequest<ApiAllocation>(`/allocations/${encodeURIComponent(id)}/transfer`,{method:'POST',body});
export const reallocateResource=(id:string,body:Record<string,unknown>)=>apiRequest<ApiAllocation>(`/allocations/${encodeURIComponent(id)}/reallocate`,{method:'POST',body});
