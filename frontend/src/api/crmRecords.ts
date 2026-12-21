import { crmFetch, type CrmPage, type CrmResponse } from './crmClient';

export type CrmResource = 'leads' | 'contacts' | 'accounts' | 'opportunities' | 'follow-ups';

export function listCrmRecords<T>(resource: CrmResource, page = 1, limit = 50) {
  return crmFetch<CrmResponse<CrmPage<T>>>(`/api/v1/${resource}?page=${page}&limit=${limit}`);
}

export async function listAllCrmRecords<T>(resource: CrmResource): Promise<T[]> {
  const first = await listCrmRecords<T>(resource, 1, 50);
  const rest = await Promise.all(Array.from({ length: Math.max(0, first.data.pages - 1) }, (_, index) =>
    listCrmRecords<T>(resource, index + 2, 50)));
  return [first, ...rest].flatMap((page) => page.data.items);
}

export function createCrmRecord<T>(resource: CrmResource, payload: unknown) {
  return crmFetch<CrmResponse<T>>(`/api/v1/${resource}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateCrmRecord<T>(resource: CrmResource, id: string, payload: unknown) {
  return crmFetch<CrmResponse<T>>(`/api/v1/${resource}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteCrmRecord(resource: CrmResource, id: string) {
  return crmFetch<CrmResponse<unknown>>(`/api/v1/${resource}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

