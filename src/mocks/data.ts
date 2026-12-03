import type { Student, Role } from '../types';
export const roles: Role[] = ['Institution Administrator','Registrar','Vice Chancellor','Dean','HOD','Class Tutor','Lecturer','Course Adviser','Finance Officer','Bursar','HR Officer','Librarian','Research Officer','QA Officer','ICT Administrator','Applicant','Student','Parent / Sponsor','Alumnus'];
export const students: Student[] = [
 {id:'CHU/24/0381',name:'Amara Okafor',programme:'Computer Science',level:'300 Level',status:'Active',balance:85000},
 {id:'CHU/23/1142',name:'Tunde Adebayo',programme:'Business Administration',level:'400 Level',status:'Active',balance:0},
 {id:'CHU/25/0078',name:'Zainab Bello',programme:'Nursing Science',level:'100 Level',status:'Pending',balance:240000},
 {id:'CHU/22/0633',name:'Chinedu Eze',programme:'Mass Communication',level:'500 Level',status:'Active',balance:45000},
 {id:'CHU/24/0912',name:'Ifeoma Nwosu',programme:'Economics',level:'200 Level',status:'On leave',balance:120000},
 {id:'CHU/23/0720',name:'Abdulrahman Musa',programme:'Electrical Engineering',level:'400 Level',status:'Active',balance:0},
];
export const activities = [
 {title:'Course registration closes',detail:'First semester · 2026/2027',date:'Today, 5:00 PM',kind:'Academic'},
 {title:'Senate results review',detail:'Senate Chamber · Admin Block',date:'Tomorrow, 10:30 AM',kind:'Meeting'},
 {title:'JAMB admission list import',detail:'Admissions · 128 records ready',date:'Thu, 3 Dec',kind:'Admissions'},
];
export const transactions = [
 {name:'Amara Okafor',id:'CHU/24/0381',purpose:'Tuition · 300 Level',amount:450000,time:'10:42 AM',status:'Successful'},
 {name:'Tunde Adebayo',id:'CHU/23/1142',purpose:'Acceptance fee',amount:75000,time:'9:18 AM',status:'Successful'},
 {name:'Zainab Bello',id:'APP/25/1834',purpose:'Application fee',amount:25000,time:'Yesterday',status:'Pending'},
 {name:'Chinedu Eze',id:'CHU/22/0633',purpose:'Tuition · 500 Level',amount:320000,time:'Yesterday',status:'Successful'},
 {name:'Ifeoma Nwosu',id:'CHU/24/0912',purpose:'Hostel accommodation',amount:180000,time:'30 Nov 2026',status:'Pending'},
 {name:'Abdulrahman Musa',id:'CHU/23/0720',purpose:'Laboratory levy',amount:45000,time:'29 Nov 2026',status:'Successful'},
 {name:'Mariam Yusuf',id:'CHU/26/0183',purpose:'Tuition · 100 Level',amount:500000,time:'28 Nov 2026',status:'Successful'},
 {name:'Blessing Ekanem',id:'CHU/25/0441',purpose:'Examination fee',amount:35000,time:'27 Nov 2026',status:'Pending'},
];
export interface Applicant { id: string; name: string; programme: string; studyMode?: 'On-site' | 'Virtual'; submitted: string; status: 'Payment required' | 'Under review' | 'Offer issued' | 'Accepted' | 'Documents needed' | 'Declined'; feeStatus?: 'Not required' | 'Pending' | 'Paid'; feeAmount?: number; currency?: string; }
export const applicants: Applicant[] = [
 {id:'APP/26/01834',name:'Mariam Yusuf',programme:'Medicine & Surgery',submitted:'28 Nov 2026',status:'Under review'},
 {id:'APP/26/01792',name:'Oluwaseun Balogun',programme:'Computer Science',submitted:'27 Nov 2026',status:'Documents needed'},
 {id:'APP/26/01711',name:'Chisom Umeh',programme:'Law',submitted:'26 Nov 2026',status:'Offer issued'},
 {id:'APP/26/01658',name:'Fatima Abdullahi',programme:'Nursing Science',submitted:'25 Nov 2026',status:'Under review'},
 {id:'APP/26/01540',name:'David Ojo',programme:'Accounting',submitted:'23 Nov 2026',status:'Documents needed'},
 {id:'APP/26/01488',name:'Blessing Ekanem',programme:'Economics',submitted:'21 Nov 2026',status:'Offer issued'},
];
