export type TutorAssignment = { tutorName: string; programmes: string[] }
export const tutorAssignmentsStorageKey = 'cesmas.tutor-assignments.v1'

export function getTutorAssignments(): TutorAssignment[] {
  try {
    const saved = localStorage.getItem(tutorAssignmentsStorageKey)
    const parsed: unknown = saved ? JSON.parse(saved) : []
    return Array.isArray(parsed) ? parsed.filter((item): item is TutorAssignment => Boolean(item && typeof item.tutorName === 'string' && Array.isArray(item.programmes))) : []
  } catch { return [] }
}
export function saveTutorAssignments(assignments: TutorAssignment[]): void {
  localStorage.setItem(tutorAssignmentsStorageKey, JSON.stringify(assignments))
}
export function getAssignedProgrammes(tutorName: string): string[] {
  const key = tutorName.trim().toLowerCase()
  return getTutorAssignments().find((item) => item.tutorName.trim().toLowerCase() === key)?.programmes ?? []
}
