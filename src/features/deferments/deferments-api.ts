import { authenticatedRequest } from '@/features/auth/api-auth'
import type { DefermentRequest, DefermentStatus, DefermentType } from './deferment-store'

export type DefermentsResponse = {
  requests: DefermentRequest[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  summary: { total: number; pending: number; approved: number }
  student: null | { id: string; name: string; programme: string; level: string | null; status: string; entrySession: string | null; canRequestAdmission: boolean }
  deferableCourses: { id: string; label: string; academicSession: string; semester: string }[]
  deferableExaminations: { id: string; label: string; academicSession: string }[]
  currentSession: string
  sessions: string[]
  permissions: { canCreate: boolean; canReview: boolean }
}

type ApiError = { message?: string | string[] }

async function read<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json().catch(() => null) as (T & ApiError) | null
  if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `${fallback} (${response.status}).`)
  if (data === null) throw new Error(`${fallback}: the server returned an empty response.`)
  return data
}

export async function loadDeferments(query: { page: number; pageSize: number; search?: string; status?: string }): Promise<DefermentsResponse> {
  const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize) })
  if (query.search?.trim()) params.set('search', query.search.trim())
  if (query.status && query.status !== 'All requests') params.set('status', query.status)
  return read(await authenticatedRequest(`/deferments?${params}`), 'Could not load deferment requests')
}

export async function createDeferment(input: { type: DefermentType; requestedSession: string; course?: string; reason: string }): Promise<DefermentRequest> {
  return read(await authenticatedRequest('/deferments', { method: 'POST', body: JSON.stringify(input) }), 'Could not submit deferment request')
}

export async function reviewDeferment(id: string, status: Extract<DefermentStatus, 'Approved' | 'Declined'>, adminNote?: string): Promise<DefermentRequest> {
  return read(await authenticatedRequest(`/deferments/${encodeURIComponent(id)}/review`, { method: 'PATCH', body: JSON.stringify({ status, ...(adminNote?.trim() ? { adminNote: adminNote.trim() } : {}) }) }), 'Could not review deferment request')
}
