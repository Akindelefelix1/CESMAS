import { authenticatedRequest } from '@/features/auth/api-auth'

export type AuditEvent = {
  id: string
  actorName: string
  actorEmail: string
  action: string
  target: string
  details: { changedFields?: string[] } | null
  outcome: 'Success' | 'Blocked' | 'Failed'
  httpStatus: number
  ipAddress: string | null
  userAgent: string | null
  requestId: string | null
  createdAt: string
}

export type AuditEventPage = { events: AuditEvent[]; total: number; page: number; pageSize: number; pages: number }
export type AuditEventQuery = { page: number; pageSize: number; search?: string; outcome?: string }

export async function loadAuditEvents(query: AuditEventQuery): Promise<AuditEventPage> {
  const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize) })
  if (query.search?.trim()) params.set('search', query.search.trim())
  if (query.outcome && query.outcome !== 'All events') params.set('outcome', query.outcome)
  const response = await authenticatedRequest(`/auth/audit-log?${params.toString()}`)
  const body = await response.json().catch(() => null) as (AuditEventPage & { message?: string | string[] }) | null
  if (!response.ok) throw new Error(Array.isArray(body?.message) ? body.message.join(', ') : body?.message ?? 'Could not load the audit log.')
  if (!body || !Array.isArray(body.events) || !Number.isFinite(body.total)) throw new Error('The audit log response is invalid.')
  return body
}

export async function recordAuditExport(): Promise<void> {
  const response = await authenticatedRequest('/auth/audit-log/export', { method: 'POST', body: '{}' })
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { message?: string | string[] } | null
    throw new Error(Array.isArray(body?.message) ? body.message.join(', ') : body?.message ?? 'Could not record this audit export.')
  }
}
