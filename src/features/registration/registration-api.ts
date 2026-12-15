import { authenticatedRequest } from '@/features/auth/api-auth'
import type { CourseOffering, CourseRegistration, CourseRegistrationStatus } from './registration-store'

export type RegistrationOffering = CourseOffering & {
  academicSession: string
  isOpen: boolean
  registered: number
  approved: number
  submitted: number
  changes: number
  onSite: number
  virtual: number
}

export type RegistrationRow = CourseRegistration & {
  studentRecordId: string
  course: { code: string; title: string; credits: number }
}

export type ProgrammeOption = { name: string; type: 'Academic' | 'Professional'; durationValue?: number; durationUnit?: 'Weeks' | 'Months' }

export type RegistrationDashboard = {
  student: null | { id: string; recordId: string; name: string; email: string; programme: string; level: string | null; status: string }
  offerings: RegistrationOffering[]
  registrations: RegistrationRow[]
  summary: { registrationCount: number; studentsRegistered: number; totalCredits: number }
  programmes: string[]
  programmeOptions: ProgrammeOption[]
  levels: string[]
  sessions: string[]
  currentSession: string
  permissions: { canManageCourses: boolean; canReview: boolean; canExport: boolean }
}

export type RegistrationQuery = { academicSession: string; semester: CourseOffering['semester']; programme: string; level: string }
type ApiError = { message?: string | string[] }

async function read<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json().catch(() => null) as (T & ApiError) | null
  if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `${fallback} (${response.status}).`)
  if (data === null) throw new Error(`${fallback}: the server returned an empty response.`)
  return data
}

export async function loadRegistrationDashboard(query: RegistrationQuery): Promise<RegistrationDashboard> {
  const params = new URLSearchParams(query)
  return read(await authenticatedRequest(`/registration/dashboard?${params}`), 'Could not load course registration')
}

export async function createCourseOffering(input: Omit<CourseOffering, 'id'> & { academicSession: string }): Promise<RegistrationOffering> {
  return read(await authenticatedRequest('/registration/offerings', { method: 'POST', body: JSON.stringify(input) }), 'Could not create course offering')
}

export async function submitCourseSelections(input: { academicSession: string; semester: CourseOffering['semester']; selections: { offeringId: string; studyMode: string }[] }): Promise<RegistrationRow[]> {
  return read(await authenticatedRequest('/registration/selections', { method: 'POST', body: JSON.stringify(input) }), 'Could not submit course selections')
}

export async function updateCourseRegistration(id: string, status: CourseRegistrationStatus): Promise<RegistrationRow> {
  return read(await authenticatedRequest(`/registration/selections/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status }) }), 'Could not update course registration')
}

export async function loadCourseRoster(query: RegistrationQuery, offeringId: string, page = 1) {
  const params = new URLSearchParams({ page: String(page), pageSize: '100', offeringId, academicSession: query.academicSession, semester: query.semester })
  return read<{ registrations: RegistrationRow[]; total: number; page: number; pageSize: number; totalPages: number }>(await authenticatedRequest(`/registration/selections?${params}`), 'Could not load course roster')
}

export async function loadCurrentStudentRegistrationDashboard(): Promise<RegistrationDashboard> {
  return read(await authenticatedRequest('/registration/dashboard'), 'Could not load your student overview')
}

export async function loadRegistrationPage(query: RegistrationQuery, page: number, pageSize = 100) {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), academicSession: query.academicSession, semester: query.semester, export: 'true' })
  if (query.programme !== 'All programmes') params.set('programme', query.programme)
  if (query.level !== 'All levels') params.set('level', query.level)
  return read<{ registrations: RegistrationRow[]; total: number; page: number; pageSize: number; totalPages: number }>(await authenticatedRequest(`/registration/selections?${params}`), 'Could not load registrations')
}

