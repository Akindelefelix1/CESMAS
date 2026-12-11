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
  permissions: { canManage: boolean; canExport: boolean }
}

type ApiError = { message?: string | string[] }

async function read<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json().catch(() => null) as (T & ApiError) | null
  if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `${fallback} (${response.status}).`)
  if (data === null) throw new Error(`${fallback}: the server returned an empty response.`)
  return data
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

export async function removeStudent(id: string): Promise<void> {
  await read(await authenticatedRequest(`/students/${encodeURIComponent(id)}`, { method: 'DELETE' }), 'Could not delete student')
}

export async function removeStudents(ids: string[]): Promise<void> {
  await read(await authenticatedRequest('/students', { method: 'DELETE', body: JSON.stringify({ ids }) }), 'Could not delete selected students')
}
