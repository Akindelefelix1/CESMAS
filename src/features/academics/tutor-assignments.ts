export type FixedLectureTime = { id: string; title: string; programme: string; cohort: string; day: string; startTime: string; endTime: string; location: string }
export type TutorAssignment = { tutorUserId?: string; tutorName: string; programmes: string[]; fixedLectureTimes?: FixedLectureTime[] }
export const tutorAssignmentsStorageKey = 'cesmas.tutor-assignments.v1'

export function getTutorAssignments(): TutorAssignment[] {
  try {
    const saved = localStorage.getItem(tutorAssignmentsStorageKey)
    const parsed: unknown = saved ? JSON.parse(saved) : []
    return Array.isArray(parsed) ? parsed.filter((item): item is TutorAssignment => Boolean(item && typeof item.tutorName === 'string' && Array.isArray(item.programmes))).map((item) => ({ ...item, fixedLectureTimes: Array.isArray(item.fixedLectureTimes) ? item.fixedLectureTimes : [] })) : []
  } catch { return [] }
}
export function saveTutorAssignments(assignments: TutorAssignment[]): void {
  localStorage.setItem(tutorAssignmentsStorageKey, JSON.stringify(assignments))
}
export function getAssignedProgrammes(tutorName: string): string[] {
  const key = tutorName.trim().toLowerCase()
  return getTutorAssignments().find((item) => item.tutorName.trim().toLowerCase() === key)?.programmes ?? []
}
