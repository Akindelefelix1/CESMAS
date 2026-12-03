export type CounsellingCategory = { id: string; name: string; counsellor: string; description: string; active: boolean }
export type CounsellingRequest = { id: string; studentId: string; studentName: string; categoryId: string; categoryName: string; preferredDate: string; preferredTime: string; details: string; submittedAt: string; assignedTo: string; status: 'Requested' | 'Assigned' | 'Confirmed' | 'Completed' | 'Declined'; adminNote?: string }
export type CounsellingData = { categories: CounsellingCategory[]; requests: CounsellingRequest[] }
export const counsellingStorageKey = 'cesmas.counselling.v1'
const defaults: CounsellingData = {
  categories: [
    { id: 'academic-support', name: 'Academic support', counsellor: 'Student Support Office', description: 'Study concerns, academic stress or adjustment.', active: true },
    { id: 'wellbeing', name: 'Personal wellbeing', counsellor: 'Student Wellbeing Counsellor', description: 'Personal support and wellbeing conversations.', active: true },
    { id: 'career-guidance', name: 'Career guidance', counsellor: 'Career Guidance Adviser', description: 'Career planning, transitions and professional goals.', active: true },
  ], requests: [],
}
export function getCounsellingData(): CounsellingData {
  try {
    const value = localStorage.getItem(counsellingStorageKey)
    if (!value) return defaults
    const parsed = JSON.parse(value) as Partial<CounsellingData>
    return { categories: Array.isArray(parsed.categories) ? parsed.categories : defaults.categories, requests: Array.isArray(parsed.requests) ? parsed.requests : [] }
  } catch { return defaults }
}
export function saveCounsellingData(data: CounsellingData): void { localStorage.setItem(counsellingStorageKey, JSON.stringify(data)) }
