import type { StudyMode } from '@/features/admissions/applicant-auth'
import { getCourseRegistrations, type CourseOffering } from '@/features/registration/registration-store'

export type AttendanceStatus = 'Present' | 'Late' | 'Absent'
export type ClassStatus = 'Scheduled' | 'Open' | 'Closed'
export type AttendanceMark = { studentId: string; studentName: string; status: AttendanceStatus; markedBy: 'Student' | 'Tutor'; markedAt: string }
export type ClassSession = {
  id: string; courseId: string; courseCode: string; courseTitle: string; academicSession: string;
  semester: CourseOffering['semester']; date: string; startTime: string; endTime: string; location: string;
  studyMode: StudyMode; tutorName: string; status: ClassStatus; marks: AttendanceMark[]; createdAt: string
}
export type EligibleStudent = { studentId: string; studentName: string }
export const attendanceStorageKey = 'cesmas.attendance-sessions.v1'

export function getAttendanceSessions(): ClassSession[] {
  try {
    const raw = localStorage.getItem(attendanceStorageKey)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed as ClassSession[] : []
  } catch { return [] }
}
export function saveAttendanceSessions(sessions: ClassSession[]): void {
  localStorage.setItem(attendanceStorageKey, JSON.stringify(sessions))
}
export function getEligibleStudents(session: Pick<ClassSession, 'courseId' | 'academicSession' | 'semester' | 'studyMode'>): EligibleStudent[] {
  const students = getCourseRegistrations().filter((row) => row.status === 'Approved' && row.courseId === session.courseId && row.academicSession === session.academicSession && row.semester === session.semester && row.studyMode === session.studyMode)
  return [...new Map(students.map((student) => [student.studentId, { studentId: student.studentId, studentName: student.studentName }])).values()]
}
