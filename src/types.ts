export type Role = 'Institution Administrator' | 'Registrar' | 'Vice Chancellor' | 'Dean' | 'HOD' | 'Class Tutor' | 'Lecturer' | 'Course Adviser' | 'Finance Officer' | 'Bursar' | 'HR Officer' | 'Librarian' | 'Research Officer' | 'QA Officer' | 'ICT Administrator' | 'Applicant' | 'Student' | 'Parent / Sponsor' | 'Alumnus';
export interface Student { id: string; name: string; programme: string; level: string | null; status: 'Active' | 'Pending' | 'On leave'; balance: number; }
export interface ModuleItem { label: string; path: string; icon: string; roles?: Role[]; }
