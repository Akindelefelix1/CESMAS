import { authenticatedRequest } from '@/features/auth/api-auth'

export type ResearchKind = 'PROJECT' | 'GRANT' | 'PUBLICATION'
export type ResearchStatus = 'DRAFT' | 'ACTIVE' | 'UNDER_REVIEW' | 'COMPLETED' | 'REJECTED'
export type ResearchRecord = { id: string; reference: string; kind: ResearchKind; title: string; lead: string; researchArea: string; details: string; status: ResearchStatus; updatedAt: string }
export type ResearchResponse = { records: ResearchRecord[]; total: number; page: number; pageSize: number; totalPages: number; counts: { projects: number; grants: number; publications: number; activeProjects: number; grantsUnderReview: number }; permissions: { canCreate: boolean; canApprove: boolean; canDelete: boolean } }
type ApiError = { message?: string | string[] }

async function read<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json().catch(() => null) as (T & ApiError) | null
  if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `${fallback} (${response.status}).`)
  if (!data) throw new Error(`${fallback}: the server returned an empty response.`)
  return data
}

export async function loadResearch(query: { page: number; search: string; status: string; kind: string }): Promise<ResearchResponse> {
  const params = new URLSearchParams({ page: String(query.page), pageSize: '24' })
  if (query.search.trim()) params.set('search', query.search.trim())
  if (query.status !== 'All statuses') params.set('status', query.status)
  if (query.kind !== 'All types') params.set('kind', query.kind)
  return read(await authenticatedRequest(`/research?${params}`), 'Could not load research records')
}

export async function saveResearch(input: Partial<ResearchRecord>, id?: string): Promise<ResearchRecord> {
  const response = await authenticatedRequest(id ? `/research/${encodeURIComponent(id)}` : '/research', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(input) })
  return read(response, id ? 'Could not update research record' : 'Could not create research record')
}

export async function deleteResearch(id: string): Promise<void> {
  await read(await authenticatedRequest(`/research/${encodeURIComponent(id)}`, { method: 'DELETE' }), 'Could not delete research record')
}
