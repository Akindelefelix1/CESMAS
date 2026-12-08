export const systemModules = [
  { path: '/', label: 'Overview', group: 'Overview' }, { path: '/calendar', label: 'Calendar', group: 'Overview' },
  { path: '/admissions', label: 'Admissions', group: 'Academic services' }, { path: '/students', label: 'Students', group: 'Academic services' },
  { path: '/academics', label: 'Academics', group: 'Academic services' }, { path: '/teaching-staff', label: 'Teaching staff & times', group: 'Academic services' },
  { path: '/registration', label: 'Course registration', group: 'Academic services' }, { path: '/teaching', label: 'Teaching & learning', group: 'Academic services' },
  { path: '/attendance', label: 'Attendance', group: 'Academic services' }, { path: '/examinations', label: 'Examinations', group: 'Academic services' },
  { path: '/results', label: 'Results & transcripts', group: 'Academic services' }, { path: '/grading', label: 'Grading system', group: 'Academic services' },
  { path: '/deferments', label: 'Deferments', group: 'Student services' }, { path: '/counselling', label: 'Guidance & counselling', group: 'Student services' },
  { path: '/office-hours', label: 'Office hours', group: 'Student services' }, { path: '/finance', label: 'Finance', group: 'Institution' },
  { path: '/library', label: 'E-Library', group: 'Institution' }, { path: '/hr', label: 'Human Resources', group: 'Institution' },
  { path: '/research', label: 'Research', group: 'Institution' }, { path: '/quality', label: 'Quality & accreditation', group: 'Institution' },
  { path: '/communication', label: 'Communication', group: 'Institution' }, { path: '/reports', label: 'Reports & analytics', group: 'Institution' },
  { path: '/administration', label: 'Administration', group: 'Platform' }, { path: '/ai', label: 'AI assistants', group: 'Platform' },
] as const

export type ModulePermission = { path: string; label: string; view: boolean; create: boolean; approve: boolean; export: boolean }
export type AccessPolicy = { role: string; modules: ModulePermission[] }
export const accessPolicyChangedEvent = 'cesmas-access-policy-change'
