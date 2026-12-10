export type DefermentType = 'Admission' | 'Semester' | 'Course' | 'Examination'
export type DefermentStatus = 'Pending approval' | 'Approved' | 'Declined'
export type DefermentRequest = {
  id: string
  studentId: string
  studentName: string
  programme: string
  type: DefermentType
  requestedSession: string
  course?: string
  reason: string
  submittedAt: string
  status: DefermentStatus
  reviewedAt?: string
  reviewedBy?: string
  adminNote?: string
}
