import type { Role } from '../types'
import type { ModulePermission } from '../features/administration/system-modules'

const rolePaths: Partial<Record<Role, string[]>> = {
  Registrar: ['/', '/calendar', '/admissions', '/students', '/academics', '/teaching-staff', '/registration', '/attendance', '/examinations', '/grading', '/results', '/reports', '/administration', '/communication'],
  'Vice Chancellor': ['/', '/calendar', '/students', '/academics', '/admissions', '/finance', '/hr', '/research', '/quality', '/reports', '/communication'],
  Dean: ['/', '/calendar', '/students', '/academics', '/registration', '/teaching', '/attendance', '/examinations', '/grading', '/results', '/quality', '/reports', '/communication'],
  HOD: ['/', '/calendar', '/students', '/academics', '/registration', '/teaching', '/attendance', '/examinations', '/grading', '/results', '/office-hours', '/communication'],
  'Class Tutor': ['/', '/calendar', '/students', '/academics', '/teaching-staff', '/registration', '/teaching', '/attendance', '/examinations', '/grading', '/office-hours', '/communication'],
  Lecturer: ['/', '/calendar', '/academics', '/registration', '/teaching', '/attendance', '/examinations', '/grading', '/results', '/office-hours', '/communication'],
  'Course Adviser': ['/', '/calendar', '/students', '/academics', '/registration', '/teaching', '/examinations', '/grading', '/results', '/office-hours', '/communication'],
  'Finance Officer': ['/', '/calendar', '/finance', '/reports', '/communication'],
  Bursar: ['/', '/calendar', '/finance', '/reports', '/communication'],
  'HR Officer': ['/', '/calendar', '/hr', '/reports', '/communication'],
  Librarian: ['/', '/calendar', '/library', '/teaching', '/communication'],
  'Research Officer': ['/', '/calendar', '/research', '/library', '/reports', '/communication'],
  'QA Officer': ['/', '/calendar', '/quality', '/academics', '/results', '/reports', '/communication'],
  Applicant: ['/', '/calendar', '/my-application'],
  Student: ['/', '/calendar', '/my-application', '/academics', '/registration', '/teaching', '/attendance', '/examinations', '/grading', '/results', '/deferments', '/counselling', '/office-hours', '/library', '/communication'],
  'Parent / Sponsor': ['/', '/calendar', '/results', '/communication'],
  Alumnus: ['/', '/calendar', '/results', '/library', '/communication'],
}

export function allowedPathsForRole(role: Role, policy?: ModulePermission[] | null): Set<string> | null {
  if (policy) return new Set(policy.filter((module) => module.view).map((module) => module.path))
  const paths = rolePaths[role]
  return paths ? new Set(paths) : null
}
