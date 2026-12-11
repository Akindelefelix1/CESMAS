import { authenticatedRequest } from '@/features/auth/api-auth'
import type { Student } from '@/types'

export type StudentProgrammeOption = { name: string; type: 'Academic' | 'Professional'; durationValue?: number; durationUnit?: 'Weeks' | 'Months' }

export type StudentRecord = Omit<Student, 'balance'> & {
  balance: number | null
  email: string
  phone: string | null
  dateOfBirth: string | null
  gender: string | null
  faculty: string | null
  entrySession: string | null
  gpa: number | null
  completedCredits: number | null
  adviser: string | null
  adviserEmail: string | null
  emergencyContactName: string | null
  emergencyContactRelationship: string | null
  emergencyContactPhone: string | null
  residence: string | null
  createdAt: string
  updatedAt: string
  institutionName?: string
}

export type StudentList = {
  students: StudentRecord[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  summary: { total: number; active: number; pending: number }
  programmes: string[]
  programmeOptions: StudentProgrammeOption[]
  permissions: { canManage: boolean; canExport: boolean; canReviewProfileChanges?: boolean }
}

export type StudentProfileChanges = Partial<Pick<StudentRecord, 'name' | 'email' | 'phone' | 'dateOfBirth' | 'gender' | 'residence' | 'emergencyContactName' | 'emergencyContactRelationship' | 'emergencyContactPhone'>>
export type StudentProfileChangeRequest = { id: string; studentId: string; studentName: string; studentEmail: string; programme: string; level: string | null; changes: StudentProfileChanges; reason: string; status: 'PENDING' | 'APPROVED' | 'REJECTED'; submittedAt: string; reviewedAt: string | null; reviewedByName: string | null; decisionNote: string | null; currentProfile: StudentProfileChanges }

type ApiError = { message?: string | string[] }

async function read<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json().catch(() => null) as (T & ApiError) | null
  if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `${fallback} (${response.status}).`)
  if (data === null) throw new Error(`${fallback}: the server returned an empty response.`)
  return data
}

export async function loadMyProfileChangeRequests() {
  return read<{ currentProfile: StudentRecord; requests: StudentProfileChangeRequest[] }>(await authenticatedRequest('/students/profile-change-requests'), 'Could not load your profile change requests')
}

export async function submitMyProfileChangeRequest(changes: StudentProfileChanges, reason: string) {
  return read<StudentProfileChangeRequest>(await authenticatedRequest('/students/profile-change-requests', { method: 'POST', body: JSON.stringify({ changes, reason }) }), 'Could not submit your profile change request')
}

export async function loadProfileChangeRequests(status = 'All') {
  return read<{ requests: StudentProfileChangeRequest[] }>(await authenticatedRequest(`/students/profile-change-requests?status=${encodeURIComponent(status)}`), 'Could not load student profile change requests')
}

export async function reviewProfileChangeRequest(id: string, decision: 'Approved' | 'Rejected', decisionNote: string) {
  return read<StudentProfileChangeRequest>(await authenticatedRequest(`/students/profile-change-requests/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ decision, decisionNote }) }), 'Could not review this student profile change request')
}

export async function loadStudents(query: { search: string; status: string; programme: string; page: number; pageSize: number }): Promise<StudentList> {
  const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize) })
  if (query.search.trim()) params.set('search', query.search.trim())
  if (query.status !== 'All statuses') params.set('status', query.status)
  if (query.programme !== 'All programmes') params.set('programme', query.programme)
  return read(await authenticatedRequest(`/students?${params}`), 'Could not load students')
}

export async function loadStudent(id: string): Promise<StudentRecord> {
  return read(await authenticatedRequest(`/students/${encodeURIComponent(id)}`), 'Could not load student profile')
}

export async function saveStudent(input: Record<string, unknown>, id?: string): Promise<StudentRecord> {
  return read(await authenticatedRequest(id ? `/students/${encodeURIComponent(id)}` : '/students', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(input) }), id ? 'Could not update student' : 'Could not create student')
}

export async function requestStudentDeletionConfirmation(studentNumbers: string[]): Promise<{ challengeId: string; recipient: string; expiresAt: string; recordCount: number }> {
  return read(await authenticatedRequest('/students/deletion-confirmations', { method: 'POST', body: JSON.stringify({ studentNumbers }) }), 'Could not send the deletion confirmation code')
}

export async function confirmStudentDeletion(challengeId: string, code: string): Promise<{ success: boolean; deleted: number }> {
  return read(await authenticatedRequest(`/students/deletion-confirmations/${encodeURIComponent(challengeId)}/confirm`, { method: 'POST', body: JSON.stringify({ code }) }), 'Could not confirm student deletion')
}
