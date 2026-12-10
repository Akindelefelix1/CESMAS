import { authenticatedRequest } from '@/features/auth/api-auth'

export type OfficeHourStaff = { id: string; name: string; role: string }
export type OfficeHourSlot = {
  id: string; staffId: string; staffName: string; staffRole: string; course: string; date: string; startTime: string; endTime: string
  location: string; mode: 'In person' | 'Online'; meetingLink: string | null; status: 'Available' | 'Booked' | 'Cancelled'; updatedAt: string
  booking?: { studentId: string; studentName: string; note: string; bookedAt: string; isMine: boolean }
}
export type OfficeHoursDashboard = { staff: OfficeHourStaff[]; slots: OfficeHourSlot[]; total: number; page: number; pageSize: number; totalPages: number; permissions: { canManage: boolean; canBook: boolean; canAssignStaff: boolean; currentStaffId: string; isStudent: boolean }; summary: { staff: number; open: number; bookings: number } }
type ApiError = { message?: string | string[] }

async function read<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json().catch(() => null) as (T & ApiError) | null
  if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `${fallback} (${response.status}).`)
  if (data === null) throw new Error(`${fallback}: the server returned an empty response.`)
  return data
}

export async function loadOfficeHours(query: { page: number; pageSize: number; search?: string; status?: string; staffId?: string }): Promise<OfficeHoursDashboard> {
  const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize) })
  if (query.search?.trim()) params.set('search', query.search.trim())
  if (query.status) params.set('status', query.status)
  if (query.staffId) params.set('staffId', query.staffId)
  return read(await authenticatedRequest(`/office-hours/dashboard?${params}`), 'Could not load office hours')
}
export async function saveOfficeHour(input: { staffId?: string; course: string; date: string; startTime: string; endTime: string; location: string; mode: 'In person' | 'Online'; meetingLink?: string }, id?: string): Promise<OfficeHourSlot> {
  return read(await authenticatedRequest(id ? `/office-hours/${encodeURIComponent(id)}` : '/office-hours', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(input) }), 'Could not save office hour slot')
}
export async function cancelOfficeHour(id: string): Promise<OfficeHourSlot> { return read(await authenticatedRequest(`/office-hours/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status: 'Cancelled' }) }), 'Could not cancel office hour slot') }
export async function deleteOfficeHour(id: string): Promise<void> { await read(await authenticatedRequest(`/office-hours/${encodeURIComponent(id)}`, { method: 'DELETE' }), 'Could not delete office hour slot') }
export async function bookOfficeHour(id: string, note: string): Promise<void> { await read(await authenticatedRequest(`/office-hours/${encodeURIComponent(id)}/book`, { method: 'POST', body: JSON.stringify({ note }) }), 'Could not book office hour slot') }
export async function cancelOfficeHourBooking(id: string): Promise<void> { await read(await authenticatedRequest(`/office-hours/${encodeURIComponent(id)}/book`, { method: 'DELETE' }), 'Could not cancel your appointment') }
