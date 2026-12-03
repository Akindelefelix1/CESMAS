import type { StudyMode } from '@/features/admissions/applicant-auth'
import { getCourseRegistrations, type CourseOffering } from '@/features/registration/registration-store'

export type AttendanceStatus = 'Present' | 'Late' | 'Absent'
export type ClassStatus = 'Pending approval' | 'Scheduled' | 'Open' | 'Closed'
export type AttendanceMark = { studentId: string; studentName: string; status: AttendanceStatus; markedBy: 'Student' | 'Tutor' | 'System'; markedAt: string }
export type GeoFence = { latitude: number; longitude: number; radiusMeters: number }
export type ClassSession = {
  id: string; courseId: string; courseCode: string; courseTitle: string; academicSession: string;
  semester: CourseOffering['semester']; date: string; startTime: string; endTime: string; location: string;
  studyMode: StudyMode; tutorName: string; status: ClassStatus; marks: AttendanceMark[]; createdAt: string; geoFence?: GeoFence
}
export type EligibleStudent = { studentId: string; studentName: string }
export const attendanceStorageKey = 'cesmas.attendance-sessions.v1'
export function institutionClassTime(date: string, time: string): number { return Date.parse(`${date}T${time}:00+01:00`) }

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
export function distanceMeters(from: Pick<GeolocationCoordinates, 'latitude' | 'longitude'>, to: Pick<GeoFence, 'latitude' | 'longitude'>): number {
  const radians = (degrees: number) => degrees * Math.PI / 180
  const dLat = radians(to.latitude - from.latitude)
  const dLon = radians(to.longitude - from.longitude)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(from.latitude)) * Math.cos(radians(to.latitude)) * Math.sin(dLon / 2) ** 2
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}
export function getEligibleStudents(session: Pick<ClassSession, 'courseId' | 'academicSession' | 'semester' | 'studyMode'>): EligibleStudent[] {
  const students = getCourseRegistrations().filter((row) => row.status === 'Approved' && row.courseId === session.courseId && row.academicSession === session.academicSession && row.semester === session.semester && row.studyMode === session.studyMode)
  return [...new Map(students.map((student) => [student.studentId, { studentId: student.studentId, studentName: student.studentName }])).values()]
}
export function closeAttendanceSession(session: ClassSession, closedAt = new Date().toISOString()): ClassSession {
  const markedIds = new Set(session.marks.map((mark) => mark.studentId))
  const absences: AttendanceMark[] = getEligibleStudents(session)
    .filter((student) => !markedIds.has(student.studentId))
    .map((student) => ({ studentId: student.studentId, studentName: student.studentName, status: 'Absent', markedBy: 'System', markedAt: closedAt }))
  return { ...session, status: 'Closed', marks: [...session.marks, ...absences] }
}
