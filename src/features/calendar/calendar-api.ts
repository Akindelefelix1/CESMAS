import { authenticatedRequest } from '@/features/auth/api-auth'
import type { CalendarEvent } from './calendar-store'

export type CalendarOptions = {
  categories: string[]
  scopeTypes: string[]
  sessions: string[]
  cohorts: string[]
  departments: { id: string; name: string }[]
  units: { id: string; name: string; type: string }[]
  programmes: { id: string; name: string; departmentId?: string }[]
  fixedLectureTimes: { id: string; title: string; programme: string; cohort: string; day: string; startTime: string; endTime: string; location: string; tutorName?: string }[]
  staffGroups: string[]
  myCohort: string
  currentSession: string
  timeZone: string
  permissions: { canCreateEvent: boolean; canScheduleClass: boolean; canApprove: boolean; isClassTutor: boolean }
}

async function read<T>(response: Response, fallback: string): Promise<T> {
  const result = await response.json().catch(() => null) as (T & { message?: string | string[] }) | null
  if (!response.ok) throw new Error(Array.isArray(result?.message) ? result.message.join(', ') : result?.message ?? `${fallback} (${response.status})`)
  if (!result) throw new Error(`${fallback}: the server returned an empty response.`)
  return result
}

export async function loadCalendarOptions(): Promise<CalendarOptions> {
  return read(await authenticatedRequest('/calendar/options'), 'Could not load calendar settings')
}
export async function loadCalendarEvents(): Promise<{ events: CalendarEvent[]; permissions: CalendarOptions['permissions'] }> {
  return read(await authenticatedRequest('/calendar/events'), 'Could not load calendar events')
}
export async function saveCalendarEvent(event: Omit<CalendarEvent, 'id' | 'createdBy' | 'reviewedBy' | 'approvalStatus' | 'reviewNote'> & Partial<Pick<CalendarEvent, 'id'>>): Promise<CalendarEvent> {
  const response = await authenticatedRequest(event.id ? `/calendar/events/${encodeURIComponent(event.id)}` : '/calendar/events', { method: event.id ? 'PATCH' : 'POST', body: JSON.stringify(event) })
  return (await read<{ event: CalendarEvent }>(response, 'Could not save calendar event')).event
}
export async function reviewCalendarClass(id: string, approved: boolean, note?: string): Promise<CalendarEvent> {
  const response = await authenticatedRequest(`/calendar/events/${encodeURIComponent(id)}/review`, { method: 'POST', body: JSON.stringify({ approved, ...(note ? { note } : {}) }) })
  return (await read<{ event: CalendarEvent }>(response, 'Could not review class schedule')).event
}
