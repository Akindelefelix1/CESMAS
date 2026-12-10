import { authenticatedRequest } from '@/features/auth/api-auth'

export type CounsellingStatus = 'Requested' | 'Assigned' | 'Confirmed' | 'Completed' | 'Declined' | 'Cancelled'
export type CounsellingCategory = { id: string; name: string; counsellor: string; description: string; active: boolean }
export type CounsellingRequest = { id: string; categoryId: string; categoryName: string; studentId: string; studentName: string; preferredDate: string; preferredTime: string; details: string; submittedAt: string; assignedTo: string; status: CounsellingStatus; adminNote?: string; reviewedAt?: string; lastActionBy?: string }
export type CounsellingResponse = { categories: CounsellingCategory[]; requests: CounsellingRequest[]; total: number; page: number; pageSize: number; totalPages: number; summary: { total: number; awaiting: number }; permissions: { canManage: boolean; canRequest: boolean }; student: null | { id: string; name: string } }
type ApiError = { message?: string | string[] }

async function read<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json().catch(() => null) as (T & ApiError) | null
  if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `${fallback} (${response.status}).`)
  if (data === null) throw new Error(`${fallback}: the server returned an empty response.`)
  return data
}

export async function loadCounselling(page = 1): Promise<CounsellingResponse> {
  return read(await authenticatedRequest(`/counselling?page=${page}`), 'Could not load counselling workspace')
}

export async function createCounsellingCategory(input: Pick<CounsellingCategory, 'name' | 'counsellor' | 'description'>): Promise<CounsellingCategory> {
  return read(await authenticatedRequest('/counselling/categories', { method: 'POST', body: JSON.stringify(input) }), 'Could not create counselling option')
}

export async function updateCounsellingCategory(id: string, active: boolean): Promise<CounsellingCategory> {
  return read(await authenticatedRequest(`/counselling/categories/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ active }) }), 'Could not update counselling option')
}

export async function createCounsellingRequest(input: { categoryId: string; preferredDate: string; preferredTime: string; details: string }): Promise<CounsellingRequest> {
  return read(await authenticatedRequest('/counselling/requests', { method: 'POST', body: JSON.stringify(input) }), 'Could not send counselling request')
}

export async function updateCounsellingRequest(id: string, input: { status: CounsellingStatus; assignedTo: string; adminNote: string }): Promise<CounsellingRequest> {
  return read(await authenticatedRequest(`/counselling/requests/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) }), 'Could not update counselling request')
}

export async function cancelCounsellingRequest(id: string): Promise<void> {
  await read(await authenticatedRequest(`/counselling/requests/${encodeURIComponent(id)}/cancel`, { method: 'PATCH' }), 'Could not cancel counselling request')
}
