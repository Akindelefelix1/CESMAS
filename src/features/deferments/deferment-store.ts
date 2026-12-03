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

export const defermentStorageKey = 'cesmas.deferment-requests.v1'

export function getDefermentRequests(): DefermentRequest[] {
  try {
    const saved = localStorage.getItem(defermentStorageKey)
    if (!saved) return []
    const parsed: unknown = JSON.parse(saved)
    return Array.isArray(parsed) ? parsed as DefermentRequest[] : []
  } catch { return [] }
}

export function saveDefermentRequests(requests: DefermentRequest[]): void {
  localStorage.setItem(defermentStorageKey, JSON.stringify(requests))
}
