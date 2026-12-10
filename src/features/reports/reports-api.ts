import { authenticatedRequest } from '@/features/auth/api-auth'

export const reportAreas = ['Enrolment', 'Finance', 'Admissions', 'Staff', 'Academics', 'Attendance', 'Results', 'Registration', 'Library', 'Research', 'Communication', 'Student services'] as const
export type ReportArea = typeof reportAreas[number]
export type ReportMetric = { label: string; value: string; note: string }
export type ReportChartPoint = { label: string; value: number }
export type ReportAnalytics = { area: ReportArea; description: string; available: boolean; unavailableReason?: string; metrics: ReportMetric[]; chart: ReportChartPoint[]; generatedAt: string }
export type SavedReport = { id: string; name: string; area: ReportArea; academicSession: string; status: string; owner: string; updated: string; snapshot: ReportAnalytics }
export type SavedReportSummary = Omit<SavedReport, 'snapshot'>
export type SavedReportList = { reports: SavedReportSummary[]; total: number; page: number; pageSize: number; totalPages: number; permissions: ReportPermissions }
export type ReportPermissions = { canCreate: boolean; canDelete: boolean; canExport: boolean }
export type ReportAreaOption = { area: ReportArea; available: boolean; reason?: string }
type ApiError = { message?: string | string[] }

async function read<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json().catch(() => null) as (T & ApiError) | null
  if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `${fallback} (${response.status}).`)
  if (data === null) throw new Error(`${fallback}: the server returned an empty response.`)
  return data
}

export async function loadReportAreas() {
  return read<{ areas: ReportAreaOption[]; permissions: ReportPermissions }>(await authenticatedRequest('/reports/areas'), 'Could not load report areas')
}

export async function loadReportSessions() {
  return read<string[]>(await authenticatedRequest('/reports/sessions'), 'Could not load academic sessions')
}

export async function loadReportAnalytics(area: ReportArea, session: string) {
  const params = new URLSearchParams({ area, session })
  return read<ReportAnalytics>(await authenticatedRequest(`/reports/analytics?${params}`), 'Could not load report analytics')
}

export async function loadSavedReports(query: { page: number; search?: string }) {
  const params = new URLSearchParams({ page: String(query.page), pageSize: '20' })
  if (query.search?.trim()) params.set('search', query.search.trim())
  return read<SavedReportList>(await authenticatedRequest(`/reports?${params}`), 'Could not load saved reports')
}

export async function generateSavedReport(area: ReportArea, session: string) {
  return read<SavedReport>(await authenticatedRequest('/reports', { method: 'POST', body: JSON.stringify({ area, session }) }), 'Could not generate report')
}

export async function getSavedReport(id: string) {
  return read<SavedReport>(await authenticatedRequest(`/reports/${encodeURIComponent(id)}`), 'Could not load saved report')
}

export async function deleteSavedReport(id: string) {
  await read(await authenticatedRequest(`/reports/${encodeURIComponent(id)}`, { method: 'DELETE' }), 'Could not delete saved report')
}
