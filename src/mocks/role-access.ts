import type { Role } from '../types'
import type { ModulePermission } from '../features/administration/system-modules'

const rolePaths: Partial<Record<Role, string[]>> = {
  Registrar: ['/', '/calendar', '/admissions', '/students', '/academics', '/teaching-staff', '/registration', '/attendance', '/examinations', '/grading', '/results', '/reports', '/administration'],
  'Vice Chancellor': ['/', '/calendar', '/students', '/academics', '/admissions', '/finance', '/hr', '/research', '/quality', '/reports'],
  Dean: ['/', '/calendar', '/students', '/academics', '/registration', '/teaching', '/attendance', '/examinations', '/grading', '/results', '/quality', '/reports'],
  HOD: ['/', '/calendar', '/students', '/academics', '/registration', '/teaching', '/attendance', '/examinations', '/grading', '/results', '/office-hours'],
  'Class Tutor': ['/', '/calendar', '/students', '/academics', '/teaching-staff', '/registration', '/teaching', '/attendance', '/examinations', '/grading'],
  Lecturer: ['/', '/calendar', '/academics', '/registration', '/teaching', '/attendance', '/examinations', '/grading', '/results', '/office-hours'],
  'Course Adviser': ['/', '/calendar', '/students', '/academics', '/registration', '/teaching', '/examinations', '/grading', '/results', '/office-hours'],
  'Finance Officer': ['/', '/calendar', '/finance', '/reports'],
  Bursar: ['/', '/calendar', '/finance', '/reports'],
  'HR Officer': ['/', '/calendar', '/hr', '/reports', '/communication'],
  Librarian: ['/', '/calendar', '/library', '/teaching'],
  'Research Officer': ['/', '/calendar', '/research', '/library', '/reports'],
  'QA Officer': ['/', '/calendar', '/quality', '/academics', '/results', '/reports'],
  Applicant: ['/', '/calendar', '/my-application'],
  Student: ['/', '/calendar', '/my-application', '/academics', '/registration', '/teaching', '/attendance', '/examinations', '/grading', '/results', '/deferments', '/counselling'],
  'Parent / Sponsor': ['/', '/calendar', '/finance', '/results'],
  Alumnus: ['/', '/calendar', '/results', '/library', '/communication'],
}

export function allowedPathsForRole(role: Role, policy?: ModulePermission[] | null): Set<string> | null {
  if (policy) return new Set(policy.filter((module) => module.view).map((module) => module.path))
  const paths = rolePaths[role]
  return paths ? new Set(paths) : null
}
