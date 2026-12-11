import { authenticatedRequest } from '@/features/auth/api-auth'
import type { GradingScheme } from './grading-store'
import type { Role } from '@/types'

export type GradingDashboard = { schemes: GradingScheme[]; approvalPolicy: Role[]; programmes: string[]; sessions: string[]; currentSession: string; permissions: { canManage: boolean; canApprove: boolean } }
type ApiError = { message?: string | string[] }
async function read<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json().catch(() => null) as (T & ApiError) | null
  if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `${fallback} (${response.status}).`)
  if (data === null) throw new Error(`${fallback}: the server returned an empty response.`)
  return data
}
export async function loadGradingDashboard(): Promise<GradingDashboard> { return read(await authenticatedRequest('/grading/dashboard'), 'Could not load grading system') }
export async function saveGradingScheme(input: Omit<GradingScheme, 'id' | 'active'>, id?: string): Promise<GradingDashboard> { return read(await authenticatedRequest(id ? `/grading/schemes/${encodeURIComponent(id)}` : '/grading/schemes', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(input) }), 'Could not save grading scheme') }
export async function setGradingSchemeActive(id: string, active: boolean): Promise<GradingDashboard> { return read(await authenticatedRequest(`/grading/schemes/${encodeURIComponent(id)}/active`, { method: 'PATCH', body: JSON.stringify({ active }) }), 'Could not update grading scheme') }
export async function deleteGradingScheme(id: string): Promise<void> { await read(await authenticatedRequest(`/grading/schemes/${encodeURIComponent(id)}`, { method: 'DELETE' }), 'Could not delete grading scheme') }
export async function saveApprovalPolicy(roles: Role[]): Promise<void> { await read(await authenticatedRequest('/grading/approval-policy', { method: 'PUT', body: JSON.stringify({ roles }) }), 'Could not save approval process') }
export type GradebookStudent = { studentId: string; studentName: string; programme: string; scores: Record<string, number>; status: string; approvalPolicy: Role[]; approvals: { role: Role; approvedBy: string; approvedAt: string }[]; updatedAt: string | null; updatedBy: string | null }
export type GradebookData = { offering: { id: string; code: string; title: string; programme: string; academicSession: string; semester: string; credits: number }; students: GradebookStudent[] }
export async function loadGradebook(offeringId: string): Promise<GradebookData> { return read(await authenticatedRequest(`/grading/gradebook?offeringId=${encodeURIComponent(offeringId)}`), 'Could not load course gradebook') }
export async function saveGradebookMarks(studentNumber: string, offeringId: string, scores: Record<string, number>): Promise<void> { await read(await authenticatedRequest(`/grading/gradebook/${encodeURIComponent(studentNumber)}/${encodeURIComponent(offeringId)}`, { method: 'PUT', body: JSON.stringify({ scores }) }), 'Could not save marks') }
export async function approveGradebookResult(studentNumber: string, offeringId: string): Promise<void> { await read(await authenticatedRequest(`/grading/gradebook/${encodeURIComponent(studentNumber)}/${encodeURIComponent(offeringId)}/approve`, { method: 'POST' }), 'Could not approve result') }
export type GradebookCourse = { id: string; code: string; title: string; programme: string; level: string | null; academicSession: string; semester: 'First semester' | 'Second semester'; credits: number; lecturer: string }
export type TranscriptRecord = { id: string; studentId: string; studentName: string; programme: string; course: Omit<GradebookCourse, 'id' | 'lecturer'>; scores: Record<string, number>; status: string; updatedAt: string; updatedBy: string }
export async function loadGradebookCourses(): Promise<GradebookCourse[]> { return read(await authenticatedRequest('/grading/courses'), 'Could not load transcript courses') }
export async function loadTranscripts(query: { page: number; pageSize: number; academicSession?: string; semester?: string; status?: string }): Promise<{ records: TranscriptRecord[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize) })
  if (query.academicSession) params.set('academicSession', query.academicSession)
  if (query.semester) params.set('semester', query.semester)
  if (query.status) params.set('status', query.status)
  return read(await authenticatedRequest(`/grading/transcripts?${params}`), 'Could not load results and transcripts')
}
