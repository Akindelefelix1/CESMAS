export type GradebookRecord = { studentId: string; courseId: string; academicSession: string; semester: string; scores: Record<string, number>; updatedAt: string; updatedBy: string }
export const gradebookStorageKey = 'cesmas.gradebook.v1'
export function getGradebookRecords(): GradebookRecord[] {
  try { const saved = localStorage.getItem(gradebookStorageKey); const parsed: unknown = saved ? JSON.parse(saved) : []; return Array.isArray(parsed) ? parsed as GradebookRecord[] : [] } catch { return [] }
}
export function saveGradebookRecords(records: GradebookRecord[]): void { localStorage.setItem(gradebookStorageKey, JSON.stringify(records)) }
