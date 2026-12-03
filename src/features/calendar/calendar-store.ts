export type CalendarEvent = {
  id: string
  title: string
  category: string
  scopeType: string
  scopeName: string
  academicSession: string
  cohort: string
  startDate: string
  endDate: string
  startTime: string
  endTime: string
  allDay: boolean
  location: string
  description: string
  status: 'Published' | 'Draft' | 'Pending approval'
  eventType?: 'Event' | 'Class'
  courseCode?: string
  createdBy?: string
  approvalStatus?: 'Not required' | 'Pending approval' | 'Approved' | 'Rejected'
  reviewedBy?: string
  reviewNote?: string
}

export const calendarStorageKey = 'cesmas.calendar-events.v1'

export function getCalendarEvents(): CalendarEvent[] {
  try {
    const value = localStorage.getItem(calendarStorageKey)
    return value ? JSON.parse(value) as CalendarEvent[] : []
  } catch {
    return []
  }
}

export function saveCalendarEvent(event: CalendarEvent): CalendarEvent[] {
  const events = [event, ...getCalendarEvents().filter((item) => item.id !== event.id)].sort((a, b) => a.startDate.localeCompare(b.startDate) || a.startTime.localeCompare(b.startTime))
  localStorage.setItem(calendarStorageKey, JSON.stringify(events))
  return events
}
