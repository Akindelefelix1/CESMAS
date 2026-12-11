import type { StudyMode } from '@/features/admissions/applicant-auth'

export type CourseRegistrationStatus = 'Submitted' | 'Approved' | 'Needs changes'
export type CourseOffering = {
  id: string
  code: string
  title: string
  programme: string
  level: string | null
  semester: 'First semester' | 'Second semester'
  credits: number
  capacity: number
  lecturer: string
  studyModes: StudyMode[]
}

export type CourseRegistration = {
  id: string
  studentId: string
  studentName: string
  programme: string
  level: string | null
  courseId: string
  academicSession: string
  semester: CourseOffering['semester']
  status: CourseRegistrationStatus
  studyMode: StudyMode
  submittedAt: string
}

export const registrationStorageKey = 'cesmas.course-registrations.v1'
export const courseOfferingStorageKey = 'cesmas.course-offerings.v1'
export const academicSessions = ['2026/2027', '2025/2026']

const baseCourseOfferings: Omit<CourseOffering, 'studyModes'>[] = [
  { id: 'CSC301', code: 'CSC 301', title: 'Data Structures and Algorithms', programme: 'Computer Science', level: '300 Level', semester: 'First semester', credits: 3, capacity: 120, lecturer: 'Dr. Chinedu Eze' },
  { id: 'CSC302', code: 'CSC 302', title: 'Database Systems', programme: 'Computer Science', level: '300 Level', semester: 'First semester', credits: 3, capacity: 100, lecturer: 'Dr. Amaka Nwosu' },
  { id: 'CSC303', code: 'CSC 303', title: 'Computer Networks', programme: 'Computer Science', level: '300 Level', semester: 'First semester', credits: 3, capacity: 100, lecturer: 'Mr. David Ojo' },
  { id: 'BUS402', code: 'BUS 402', title: 'Strategic Management', programme: 'Business Administration', level: '400 Level', semester: 'First semester', credits: 3, capacity: 100, lecturer: 'Dr. Tunde Adebayo' },
  { id: 'BUS403', code: 'BUS 403', title: 'Business Policy', programme: 'Business Administration', level: '400 Level', semester: 'First semester', credits: 2, capacity: 90, lecturer: 'Mrs. Zainab Bello' },
  { id: 'MGT401', code: 'MGT 401', title: 'Organisational Behaviour', programme: 'Business Administration', level: '400 Level', semester: 'First semester', credits: 3, capacity: 100, lecturer: 'Dr. Amaka Nwosu' },
  { id: 'NUR101', code: 'NUR 101', title: 'Foundations of Nursing', programme: 'Nursing Science', level: '100 Level', semester: 'First semester', credits: 3, capacity: 100, lecturer: 'Dr. Ifeoma Okafor' },
  { id: 'NUR102', code: 'NUR 102', title: 'Human Anatomy I', programme: 'Nursing Science', level: '100 Level', semester: 'First semester', credits: 3, capacity: 100, lecturer: 'Dr. Chisom Umeh' },
  { id: 'BIO101', code: 'BIO 101', title: 'General Biology', programme: 'Nursing Science', level: '100 Level', semester: 'First semester', credits: 2, capacity: 120, lecturer: 'Mr. David Ojo' },
  { id: 'MCM501', code: 'MCM 501', title: 'Media Law and Ethics', programme: 'Mass Communication', level: '500 Level', semester: 'First semester', credits: 3, capacity: 80, lecturer: 'Dr. Chinedu Eze' },
  { id: 'MCM502', code: 'MCM 502', title: 'Broadcast Journalism', programme: 'Mass Communication', level: '500 Level', semester: 'First semester', credits: 3, capacity: 80, lecturer: 'Mrs. Zainab Bello' },
  { id: 'MCM503', code: 'MCM 503', title: 'Development Communication', programme: 'Mass Communication', level: '500 Level', semester: 'First semester', credits: 2, capacity: 80, lecturer: 'Dr. Amaka Nwosu' },
  { id: 'EEE401', code: 'EEE 401', title: 'Power Systems I', programme: 'Electrical Engineering', level: '400 Level', semester: 'First semester', credits: 3, capacity: 90, lecturer: 'Engr. Abdulrahman Musa' },
  { id: 'EEE402', code: 'EEE 402', title: 'Control Systems', programme: 'Electrical Engineering', level: '400 Level', semester: 'First semester', credits: 3, capacity: 90, lecturer: 'Engr. Chinedu Eze' },
  { id: 'MTH401', code: 'MTH 401', title: 'Engineering Mathematics IV', programme: 'Electrical Engineering', level: '400 Level', semester: 'First semester', credits: 3, capacity: 100, lecturer: 'Dr. Tunde Adebayo' },
  { id: 'CSC304', code: 'CSC 304', title: 'Software Engineering', programme: 'Computer Science', level: '300 Level', semester: 'Second semester', credits: 3, capacity: 100, lecturer: 'Dr. Amaka Nwosu' },
  { id: 'BUS404', code: 'BUS 404', title: 'Entrepreneurship and Innovation', programme: 'Business Administration', level: '400 Level', semester: 'Second semester', credits: 2, capacity: 90, lecturer: 'Dr. Tunde Adebayo' },
  { id: 'NUR103', code: 'NUR 103', title: 'Health Assessment', programme: 'Nursing Science', level: '100 Level', semester: 'Second semester', credits: 3, capacity: 100, lecturer: 'Dr. Ifeoma Okafor' },
  { id: 'MCM504', code: 'MCM 504', title: 'Media Research Methods', programme: 'Mass Communication', level: '500 Level', semester: 'Second semester', credits: 3, capacity: 80, lecturer: 'Mrs. Zainab Bello' },
  { id: 'EEE403', code: 'EEE 403', title: 'Electrical Machines', programme: 'Electrical Engineering', level: '400 Level', semester: 'Second semester', credits: 3, capacity: 90, lecturer: 'Engr. Abdulrahman Musa' },
]

export const courseOfferings: CourseOffering[] = baseCourseOfferings.map((course) => ({ ...course, studyModes: ['On-site', 'Virtual'] }))

export function getCourseOfferings(): CourseOffering[] {
  try {
    const saved = localStorage.getItem(courseOfferingStorageKey)
    if (!saved) return courseOfferings
    const parsed: unknown = JSON.parse(saved)
    return Array.isArray(parsed) ? (parsed as Partial<CourseOffering>[]).map((course) => ({ ...course, studyModes: course.studyModes?.length ? course.studyModes : ['On-site'] }) as CourseOffering) : courseOfferings
  } catch {
    return courseOfferings
  }
}

export function saveCourseOfferings(offerings: CourseOffering[]): void {
  localStorage.setItem(courseOfferingStorageKey, JSON.stringify(offerings))
}

const sampleRegistrations: CourseRegistration[] = [
  ['REG-26081', 'CHU/24/0381', 'Amara Okafor', 'Computer Science', '300 Level', 'CSC301', 'Approved'],
  ['REG-26082', 'CHU/24/0381', 'Amara Okafor', 'Computer Science', '300 Level', 'CSC302', 'Approved'],
  ['REG-26083', 'CHU/24/0381', 'Amara Okafor', 'Computer Science', '300 Level', 'CSC303', 'Submitted'],
  ['REG-26079', 'CHU/23/1142', 'Tunde Adebayo', 'Business Administration', '400 Level', 'BUS402', 'Approved'],
  ['REG-26080', 'CHU/23/1142', 'Tunde Adebayo', 'Business Administration', '400 Level', 'BUS403', 'Needs changes'],
  ['REG-26085', 'CHU/23/1142', 'Tunde Adebayo', 'Business Administration', '400 Level', 'MGT401', 'Approved'],
  ['REG-26086', 'CHU/25/0078', 'Zainab Bello', 'Nursing Science', '100 Level', 'NUR101', 'Submitted'],
  ['REG-26087', 'CHU/25/0078', 'Zainab Bello', 'Nursing Science', '100 Level', 'NUR102', 'Submitted'],
  ['REG-26088', 'CHU/25/0078', 'Zainab Bello', 'Nursing Science', '100 Level', 'BIO101', 'Approved'],
  ['REG-26089', 'CHU/22/0633', 'Chinedu Eze', 'Mass Communication', '500 Level', 'MCM501', 'Approved'],
  ['REG-26090', 'CHU/22/0633', 'Chinedu Eze', 'Mass Communication', '500 Level', 'MCM502', 'Approved'],
  ['REG-26091', 'CHU/22/0633', 'Chinedu Eze', 'Mass Communication', '500 Level', 'MCM503', 'Needs changes'],
  ['REG-26092', 'CHU/23/0720', 'Abdulrahman Musa', 'Electrical Engineering', '400 Level', 'EEE401', 'Approved'],
  ['REG-26093', 'CHU/23/0720', 'Abdulrahman Musa', 'Electrical Engineering', '400 Level', 'EEE402', 'Submitted'],
  ['REG-26094', 'CHU/23/0720', 'Abdulrahman Musa', 'Electrical Engineering', '400 Level', 'MTH401', 'Approved'],
].map(([id, studentId, studentName, programme, level, courseId, status]) => ({
  id: id!, studentId: studentId!, studentName: studentName!, programme: programme!, level: level!, courseId: courseId!,
  academicSession: '2026/2027', semester: 'First semester', status: status as CourseRegistrationStatus, studyMode: 'On-site', submittedAt: '28 Nov 2026',
}))

export function getCourseRegistrations(): CourseRegistration[] {
  try {
    const saved = localStorage.getItem(registrationStorageKey)
    if (!saved) return sampleRegistrations
    const parsed: unknown = JSON.parse(saved)
    return Array.isArray(parsed) ? (parsed as Partial<CourseRegistration>[]).map((registration) => ({ ...registration, studyMode: registration.studyMode ?? 'On-site' }) as CourseRegistration) : sampleRegistrations
  } catch {
    return sampleRegistrations
  }
}

export function saveCourseRegistrations(registrations: CourseRegistration[]): void {
  localStorage.setItem(registrationStorageKey, JSON.stringify(registrations))
}
