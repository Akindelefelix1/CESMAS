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
  notifyOnPublish?: boolean
}
