import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Activity, ArrowDownLeft, ArrowRight, ArrowUpRight, Bell, BookOpen, Building2, CalendarDays, Check, ChevronLeft, ChevronRight, ChevronDown, CircleHelp, CreditCard, GraduationCap, LayoutDashboard, Library, Menu, Moon, MoreHorizontal, Settings2, ShieldCheck, Sparkles, Users, Wallet, X, Download, PanelLeftClose, PanelLeftOpen, ClipboardList, CalendarClock, HeartHandshake, CalendarCheck2, FileCheck2, BadgeCheck, Building, MessageSquare, ChartNoAxesCombined } from 'lucide-react';
import { Toaster, toast } from 'sonner';
import { roles } from './mocks/data';
import type { Role } from './types';
import { format } from 'date-fns';
import { workspaceByPath } from './mocks/modules';
import { RouteErrorBoundary } from './shared/RouteErrorBoundary';
import { LoadingState } from './shared/LoadingState';
import { GlobalSearch } from './shared/GlobalSearch';
import { getInstitutionToday } from './features/admissions/applicant-auth';
import { clearApiAuth, getApiAuth, getApiProfile, signOut as signOutApi, type AuthResponse } from './features/auth/api-auth';
import { ProfileSettingsPage } from './features/auth/ProfileSettingsPage';
import { allowedPathsForRole } from './mocks/role-access';
import { loadCurrentAccessPolicy } from './features/administration/role-permissions-api';
import { institutionBrandingChangedEvent } from './features/administration/institution-settings-api';
import { accessPolicyChangedEvent, type ModulePermission } from './features/administration/system-modules';
import { academicStructureChangedEvent, academicStructureStorageKey, getAcademicStructure, loadAcademicStructure } from './features/academics/academic-structure';
import './features/academics/admin-academic-overview.css';
import { loadCalendarEvents } from './features/calendar/calendar-api';
import type { CalendarEvent } from './features/calendar/calendar-store';
import { loadAdmissionReviewCount, loadAdmissionSummary, type AdmissionSummary } from './features/admissions/admissions-api';
import { loadAnnouncements, type Announcement } from './features/workspaces/announcements-api';
import { loadFinanceDashboard, loadFinanceTransactions, type FinanceDashboard, type FinanceTransaction } from './features/finance/finance-api';
import { loadReportSessions } from './features/reports/reports-api';
const StudentsPage = lazy(() => import('./features/students/StudentsPage'));
const StudentDetailPage = lazy(() => import('./features/students/StudentDetailPage'));
const AdmissionsPage = lazy(() => import('./features/admissions/AdmissionsPage'));
const DefermentsPage = lazy(() => import('./features/deferments/DefermentsPage'));
const AcademicStructurePage = lazy(() => import('./features/academics/AcademicStructurePage'));
const TeachingStaffPage = lazy(() => import('./features/academics/TeachingStaffPage'));
const CalendarPage = lazy(() => import('./features/calendar/CalendarPage'));
const RegistrationPage = lazy(() => import('./features/registration/RegistrationPage'));
const AttendancePage = lazy(() => import('./features/attendance/AttendancePage'));
const OfficeHoursPage = lazy(() => import('./features/office-hours/OfficeHoursPage'));
const ApplicationDetailPage = lazy(() => import('./features/admissions/ApplicationDetailPage'));
const ApplicantOwnApplicationPage = lazy(() => import('./features/admissions/ApplicationDetailPage').then((module) => ({ default: module.ApplicantOwnApplicationPage })));
const PublicApplicationPage = lazy(() => import('./features/admissions/ApplicantAccessPages').then((module) => ({ default: module.PublicApplicationPage })));
const PublicPaymentResultPage = lazy(() => import('./features/admissions/ApplicantAccessPages').then((module) => ({ default: module.PublicPaymentResultPage })));
const ApplicantLoginPage = lazy(() => import('./features/admissions/ApplicantAccountPages').then((module) => ({ default: module.ApplicantLoginPage })));
const StudentLoginPage = lazy(() => import('./features/admissions/ApplicantAccountPages').then((module) => ({ default: module.StudentLoginPage })));
const ApplicantRegisterPage = lazy(() => import('./features/admissions/ApplicantAccountPages').then((module) => ({ default: module.ApplicantRegisterPage })));
const ApplicantPortalPage = lazy(() => import('./features/admissions/ApplicantAccountPages').then((module) => ({ default: module.ApplicantPortalPage })));
const StudentApplicationPage = lazy(() => import('./features/admissions/ApplicantAccountPages').then((module) => ({ default: module.StudentApplicationPage })));
const InstitutionOnboardingPage = lazy(() => import('./features/auth/InstitutionOnboardingPage').then((module) => ({ default: module.InstitutionOnboardingPage })));
const InstitutionLoginPage = lazy(() => import('./features/auth/InstitutionLoginPage').then((module) => ({ default: module.InstitutionLoginPage })));
const PasswordResetPage = lazy(() => import('./features/auth/PasswordResetPage').then((module) => ({ default: module.PasswordResetPage })));
const InstitutionInvitationAcceptPage = lazy(() => import('./features/auth/InstitutionInvitationAcceptPage'));
const LoginAlertUnsubscribePage = lazy(() => import('./features/auth/LoginAlertUnsubscribePage').then((module) => ({ default: module.LoginAlertUnsubscribePage })));
const FinancePage = lazy(() => import('./features/finance/FinancePage'));
const TransactionDetailPage = lazy(() => import('./features/finance/TransactionDetailPage'));
const ReportsPage = lazy(() => import('./features/reports/ReportsPage'));
const GradingPage = lazy(() => import('./features/grading/GradingPage'));
const ResultsPage = lazy(() => import('./features/grading/ResultsPage'));
const SavedReportDetailPage = lazy(() => import('./features/reports/ReportsPage').then((module) => ({ default: module.SavedReportDetailPage })));
const AdministrationPage = lazy(() => import('./features/administration/AdministrationPage'));
import './index.css';
import './app-shell.css';
import './notification-popover.css';

const WorkspacePage = lazy(() => import('./features/workspaces/WorkspacePage'));
const ResearchPage = lazy(() => import('./features/workspaces/ResearchPage'));
const HumanResourcesPage = lazy(() => import('./features/workspaces/HumanResourcesPage'));
const LibraryPage = lazy(() => import('./features/workspaces/LibraryPage'));
const CommunicationPage = lazy(() => import('./features/workspaces/CommunicationPage'));
const EnrollmentChart = lazy(() => import('./features/dashboard/EnrollmentChart'));
const RoleDashboard = lazy(() => import('./features/dashboard/RoleDashboard').then((module) => ({ default: module.RoleDashboard })));
type AcademicSession = string;
const roleForAuth = (auth: AuthResponse | null): Role => auth && roles.includes(auth.user.role as Role) ? auth.user.role as Role : 'Institution Administrator';
const GuidanceCounsellingPage = lazy(() => import('./features/student-services/GuidanceCounsellingPage'));
const ExaminationsPage = lazy(() => import('./features/examinations/ExaminationsPage'));
const AiAssistantsPage = lazy(() => import('./features/student-services/AiAssistantsPage'));
const nav: {group:string;items:[string,string,string][]}[] = [
 {group:'OVERVIEW', items:[['Overview','/','LayoutDashboard'],['Calendar','/calendar','CalendarDays']]},
 {group:'ACADEMIC SERVICES', items:[['Admissions','/admissions','ArrowDownLeft'],['Students','/students','Users'],['Academics','/academics','GraduationCap'],['Teaching staff & times','/teaching-staff','CalendarClock'],['Course registration','/registration','ClipboardList'],['Teaching & learning','/teaching','BookOpen'],['Attendance','/attendance','Check'],['Examinations','/examinations','BookOpen'],['Results & transcripts','/results','FileCheck2'],['Grading system','/grading','Settings2']]},
 {group:'STUDENT SERVICES',items:[['Deferments','/deferments','CalendarClock'],['Guidance & counselling','/counselling','HeartHandshake'],['Office hours','/office-hours','CalendarCheck2']]},
 {group:'INSTITUTION', items:[['Finance','/finance','Wallet'],['E-Library','/library','Library'],['Human Resources','/hr','Building2'],['Research','/research','Sparkles'],['Quality & accreditation','/quality','BadgeCheck'],['Announcements','/communication','MessageSquare'],['Reports & analytics','/reports','ChartNoAxesCombined']]},
 {group:'PLATFORM', items:[['Administration','/administration','Settings2'],['AI assistants','/ai','Sparkles']]},
];
const iconMap: Record<string, typeof LayoutDashboard> = {LayoutDashboard,CalendarDays,ArrowDownLeft,Users,GraduationCap,Check,BookOpen,Wallet,Library,Building2,Sparkles,Activity,Settings2,ClipboardList,CalendarClock,HeartHandshake,CalendarCheck2,FileCheck2,BadgeCheck,Building,MessageSquare,ChartNoAxesCombined};
function App(){
 const [apiAuth,setApiAuth]=useState<AuthResponse|null>(()=>getApiAuth()); const [institutionName,setInstitutionName]=useState('Institution'); const [role,setRole]=useState<Role>(()=>roleForAuth(getApiAuth())); const [accessModules,setAccessModules]=useState<ModulePermission[]|null>(null); const [accessPolicyLoading,setAccessPolicyLoading]=useState(Boolean(getApiAuth())); const [admissionReviewCount,setAdmissionReviewCount]=useState<number|null>(null); const [notifications,setNotifications]=useState<Announcement[]>([]); const [collapsed,setCollapsed]=useState(false); const [expandedGroup,setExpandedGroup]=useState(()=>{try{return localStorage.getItem('cesmas.sidebar-groups.v1')??'OVERVIEW'}catch{return 'OVERVIEW'}}); const [mobileOpen,setMobileOpen]=useState(false); const [dark,setDark]=useState(false); const [notice,setNotice]=useState(false); const [profileOpen,setProfileOpen]=useState(false);  const [confirmLogout,setConfirmLogout]=useState(false);
 const [mutationBusy,setMutationBusy]=useState(false)
 const notificationRef=useRef<HTMLDivElement>(null); const profileRef=useRef<HTMLDivElement>(null);
 const location=useLocation(); const navigate=useNavigate();
  const profileName=apiAuth?.user.name??'Adesuwa Okonkwo'; const profileInitials=profileName.split(/\s+/).slice(0,2).map((part)=>part[0]).join('').toUpperCase();
 const onInstitutionLogin=()=>{const session=getApiAuth();setApiAuth(session);setRole(roleForAuth(session));const returnTo=(location.state as {from?:unknown}|null)?.from;navigate(typeof returnTo==='string'&&returnTo.startsWith('/')&&!returnTo.startsWith('//')?returnTo:'/',{replace:true})};
 const onSignOut=()=>{const signedOutRole=role;setProfileOpen(false);setConfirmLogout(false);void signOutApi().finally(()=>{clearApiAuth();setApiAuth(null);setRole('Institution Administrator');navigate(signedOutRole==='Student'?'/student/login':'/institution/login',{replace:true})})};
  const authenticatedUserId=apiAuth?.user.id; const authenticatedSessionExpiry=apiAuth?.sessionExpiresAt; const authenticatedLoginPath=apiAuth?.user.role==='Student'?'/student/login':'/institution/login';
 useEffect(()=>{if(!authenticatedUserId||!authenticatedSessionExpiry)return;const timeout=window.setTimeout(()=>{clearApiAuth();setApiAuth(null);setRole('Institution Administrator');navigate(authenticatedLoginPath,{replace:true})},Math.max(0,Date.parse(authenticatedSessionExpiry)-Date.now()));return()=>window.clearTimeout(timeout)},[authenticatedUserId,authenticatedSessionExpiry,authenticatedLoginPath,navigate]);
 useEffect(()=>{const syncAuth=()=>{const latest=getApiAuth();setApiAuth(latest);if(latest)setRole(roleForAuth(latest));else setAccessModules(null)};window.addEventListener('cesmas-auth-change',syncAuth);window.addEventListener('storage',syncAuth);return()=>{window.removeEventListener('cesmas-auth-change',syncAuth);window.removeEventListener('storage',syncAuth)}},[]);
 useEffect(()=>{let active=true;const refreshBranding=()=>{if(!getApiAuth()){setInstitutionName('Institution');return}void getApiProfile().then((profile)=>{if(active)setInstitutionName(profile.institutionName.trim()||'Institution')}).catch(()=>{if(active)setInstitutionName('Institution')})};refreshBranding();window.addEventListener(institutionBrandingChangedEvent,refreshBranding);window.addEventListener('cesmas-auth-change',refreshBranding);return()=>{active=false;window.removeEventListener(institutionBrandingChangedEvent,refreshBranding);window.removeEventListener('cesmas-auth-change',refreshBranding)}},[apiAuth?.user.id]);
 useEffect(()=>{const update=(event:Event)=>setMutationBusy(Boolean((event as CustomEvent<{active:boolean}>).detail?.active));window.addEventListener('cesmas:mutation-state',update);return()=>window.removeEventListener('cesmas:mutation-state',update)},[])
 useEffect(()=>{let active=true;const refresh=()=>{if(!getApiAuth()){setAccessModules(null);setAccessPolicyLoading(false);return}setAccessPolicyLoading(true);void loadCurrentAccessPolicy().then((policy)=>{if(active){setRole(policy.role as Role);setAccessModules(policy.modules)}}).catch(()=>{if(active)setAccessModules([])}).finally(()=>{if(active)setAccessPolicyLoading(false)})};refresh();window.addEventListener(accessPolicyChangedEvent,refresh);window.addEventListener('cesmas-auth-change',refresh);return()=>{active=false;window.removeEventListener(accessPolicyChangedEvent,refresh);window.removeEventListener('cesmas-auth-change',refresh)}},[apiAuth?.user.id]);
 useEffect(()=>{if(!apiAuth)return;void loadAcademicStructure().catch(()=>undefined)},[apiAuth?.user.id]);
  useEffect(()=>{if(!authenticatedUserId||!allowedPathsForRole(role,accessModules)?.has('/admissions')){setAdmissionReviewCount(null);return}let active=true;const refreshAdmissionCount=()=>{void loadAdmissionReviewCount().then((count)=>{if(active)setAdmissionReviewCount(count)}).catch(()=>{if(active)setAdmissionReviewCount(null)})};refreshAdmissionCount();const interval=window.setInterval(refreshAdmissionCount,60_000);window.addEventListener('cesmas-admissions-changed',refreshAdmissionCount);return()=>{active=false;window.clearInterval(interval);window.removeEventListener('cesmas-admissions-changed',refreshAdmissionCount)}},[authenticatedUserId,role,accessModules]);
 useEffect(()=>{if(!notice&&!profileOpen&&!mobileOpen)return;const closeOnOutside=(event:PointerEvent)=>{const target=event.target;if(!(target instanceof Node))return;if(notice&&!notificationRef.current?.contains(target))setNotice(false);if(profileOpen&&!profileRef.current?.contains(target))setProfileOpen(false)};const closeOnEscape=(event:KeyboardEvent)=>{if(event.key==='Escape'){setNotice(false);setProfileOpen(false);setMobileOpen(false)}};document.addEventListener('pointerdown',closeOnOutside);document.addEventListener('keydown',closeOnEscape);return()=>{document.removeEventListener('pointerdown',closeOnOutside);document.removeEventListener('keydown',closeOnEscape)}},[notice,profileOpen,mobileOpen]);
  const current=nav.flatMap(g=>g.items).find(i=>i[1]===location.pathname)?.[0] ?? (location.pathname==='/my-application'?'My application':location.pathname.startsWith('/students/')?'Student record':location.pathname.startsWith('/admissions/application/')?'Application review':location.pathname.startsWith('/finance/transaction/')?'Transaction details':location.pathname.startsWith('/reports/saved/')?'Report details':location.pathname==='/settings/profile'?'Profile settings':'Overview');
 useEffect(()=>{const activeGroup=nav.find(group=>group.items.some(([,path])=>path===location.pathname));if(activeGroup){setExpandedGroup(activeGroup.group);localStorage.setItem('cesmas.sidebar-groups.v1',activeGroup.group)}},[location.pathname]);
 const allowedPaths=allowedPathsForRole(role,accessModules);
 const canViewAnnouncements=Boolean(allowedPaths?.has('/communication'));
 useEffect(()=>{if(!apiAuth||!canViewAnnouncements){setNotifications([]);return}let active=true;const refresh=()=>{void loadAnnouncements({page:1,pageSize:3}).then((result)=>{if(active)setNotifications(result.announcements)}).catch(()=>{if(active)setNotifications([])})};refresh();const interval=window.setInterval(refresh,30_000);window.addEventListener('cesmas-announcements-changed',refresh);window.addEventListener('cesmas-calendar-changed',refresh);return()=>{active=false;window.clearInterval(interval);window.removeEventListener('cesmas-announcements-changed',refresh);window.removeEventListener('cesmas-calendar-changed',refresh)}},[apiAuth?.user.id,canViewAnnouncements]);
 const canManageAcademics=accessModules?.find((module)=>module.path==='/academics')?.create??(role==='Institution Administrator'||role==='Registrar');
 const canManageStudents=accessModules?.find((module)=>module.path==='/students')?.create??(role==='Institution Administrator'||role==='Registrar');
 const canManageTeachingDirectory=canManageAcademics&&(accessModules?.find((module)=>module.path==='/administration')?.view??(role==='Institution Administrator'||role==='Registrar'))&&(accessModules?.find((module)=>module.path==='/administration')?.create??(role==='Institution Administrator'||role==='Registrar'));
 const canScheduleTeaching=canManageAcademics||(role==='Class Tutor'&&(accessModules?.find((module)=>module.path==='/teaching-staff')?.create??false));
  const routeAllowed=location.pathname==='/save'||location.pathname==='/simulations'||location.pathname==='/settings/profile'||!allowedPaths||allowedPaths.has(location.pathname)||(location.pathname.startsWith('/students/')&&allowedPaths.has('/students'))||(location.pathname.startsWith('/admissions/application/')&&allowedPaths.has('/admissions'))||(location.pathname.startsWith('/finance/transaction/')&&allowedPaths.has('/finance'))||(location.pathname.startsWith('/reports/saved/')&&allowedPaths.has('/reports'));
 const displayedNav=allowedPaths?nav.map(group=>({...group,items:group.items.filter(item=>allowedPaths.has(item[1]))})).filter(group=>group.items.length):nav;
  if(location.pathname==='/apply/payment-result')return <Suspense fallback={<LoadingState label="Loading payment status..."/>}><PublicPaymentResultPage/></Suspense>;
  if(location.pathname.startsWith('/apply/'))return <Suspense fallback={<LoadingState label="Loading application form..."/>}><Routes><Route path="/apply/:slug" element={<PublicApplicationPage/>}/></Routes></Suspense>;
  if(location.pathname==='/applicant/login')return <Suspense fallback={<LoadingState label="Loading applicant sign in..."/>}><ApplicantLoginPage/></Suspense>;
  if(location.pathname==='/student/login')return <Suspense fallback={<LoadingState label="Loading student sign in..."/>}><StudentLoginPage/></Suspense>;
  if(location.pathname==='/student/dashboard')return <Navigate to={apiAuth?.user.role==='Student'?'/':'/student/login'} replace/>;
  if(location.pathname==='/student/forgot-password')return <Suspense fallback={<LoadingState label="Loading password reset..."/>}><PasswordResetPage audience="student"/></Suspense>;
  if(location.pathname==='/applicant/forgot-password')return <Suspense fallback={<LoadingState label="Loading password reset..."/>}><PasswordResetPage audience="applicant"/></Suspense>;
  if(location.pathname==='/applicant/register')return <Suspense fallback={<LoadingState label="Loading applicant registration..."/>}><ApplicantRegisterPage/></Suspense>;
  if(location.pathname==='/applicant/portal')return <Suspense fallback={<LoadingState label="Loading your applications..."/>}><ApplicantPortalPage/></Suspense>;
  if(location.pathname==='/my-application')return <Suspense fallback={<LoadingState label="Loading your application..."/>}>{apiAuth?.user.role==='Student'?<StudentApplicationPage/>:<ApplicantPortalPage/>}</Suspense>;
  if(location.pathname==='/institution/onboarding')return <Suspense fallback={<LoadingState label="Loading institution onboarding..."/>}><InstitutionOnboardingPage/></Suspense>;
  if(location.pathname==='/institution/login')return <Suspense fallback={<LoadingState label="Loading institution sign in..."/>}><InstitutionLoginPage onLogin={onInstitutionLogin}/></Suspense>;
  if(location.pathname==='/institution/forgot-password')return <Suspense fallback={<LoadingState label="Loading password reset..."/>}><PasswordResetPage audience="institution"/></Suspense>;
  if(location.pathname==='/institution/invitation/accept')return <Suspense fallback={<LoadingState label="Loading institution invitation..."/>}><InstitutionInvitationAcceptPage/></Suspense>;
  if(location.pathname==='/student/activate')return <Suspense fallback={<LoadingState label="Loading student account setup..."/>}><InstitutionInvitationAcceptPage/></Suspense>;
  if(location.pathname==='/institution/login-alerts/unsubscribe')return <Suspense fallback={<LoadingState label="Loading notification settings..."/>}><LoginAlertUnsubscribePage/></Suspense>;
  if(!apiAuth)return <Navigate to="/institution/login" replace state={{from:location.pathname}}/>;
 if(apiAuth&&accessPolicyLoading)return <LoadingState label="Loading your institution permissions..."/>;
 return <div className={dark?'app dark':'app'}>
  {mutationBusy&&<div className="global-mutation-progress" role="status" aria-live="polite"><span/>Saving your changes…</div>}
  <aside id="app-sidebar" className={`sidebar ${collapsed?'collapsed':''} ${mobileOpen?'mobile-open':''}`}>
    <div className="brand"><span className="brand-mark"><GraduationCap size={19}/></span>{!collapsed&&<span className="brand-copy" title={institutionName}><b>{institutionName}</b><small>INSTITUTION</small></span>}<button className="icon-button sidebar-collapse" onClick={()=>setCollapsed(!collapsed)} aria-label={collapsed?'Expand sidebar':'Collapse sidebar'} title={collapsed?'Expand sidebar':'Collapse sidebar'} aria-expanded={!collapsed} aria-controls="app-sidebar">{collapsed?<PanelLeftOpen size={17}/>:<PanelLeftClose size={17}/>}</button><button className="icon-button sidebar-close" onClick={()=>setMobileOpen(false)} aria-label="Close navigation"><X size={18}/></button></div>
   <div className="side-scroll">{displayedNav.map(group=>{const open=collapsed||expandedGroup===group.group;return <div className={`nav-group ${open?'open':'closed'}`} key={group.group}>{!collapsed&&<button className="nav-label nav-group-toggle" aria-expanded={open} onClick={()=>{const next=open?'':group.group;setExpandedGroup(next);localStorage.setItem('cesmas.sidebar-groups.v1',next)}}><span>{group.group}</span><ChevronDown size={13}/></button>}{open&&group.items.map(([label,path,icon])=>{const Icon=iconMap[icon]??LayoutDashboard;return <NavLink end={path==='/'} key={path} to={path} title={collapsed?label:undefined} className={({isActive})=>`nav-link ${isActive?'active':''}`} onClick={()=>setMobileOpen(false)}><Icon size={17}/>{!collapsed&&<span>{label}</span>}{!collapsed&&label==='Admissions'&&admissionReviewCount!==null&&admissionReviewCount>0&&<i className="nav-count">{admissionReviewCount}</i>}</NavLink>})}</div>})}</div>
    <div className="sidebar-bottom"><div className="role-preview"><span className="role-icon"><ShieldCheck size={16}/></span>{!collapsed&&<label>ACCOUNT ROLE<span>{role}</span></label>}</div><div className="profile"><div className="avatar">{profileInitials}</div>{!collapsed&&<div className="profile-info"><b>{profileName}</b><small>{role}</small></div>}{!collapsed&&<MoreHorizontal size={17} className="muted"/>}</div></div>
  </aside>
  {mobileOpen&&<button className="scrim" aria-label="Close navigation" onClick={()=>setMobileOpen(false)}/>}
  <main className="workspace">
    <header className="topbar"><div className="top-left"><button className="icon-button mobile-menu" onClick={()=>setMobileOpen(true)} aria-label="Open navigation" aria-expanded={mobileOpen} aria-controls="app-sidebar"><Menu size={19}/></button><div className="breadcrumbs" aria-label="Breadcrumb"><span>{institutionName}</span><ChevronRight size={14} aria-hidden="true"/><b aria-current="page">{current}</b></div></div><div className="top-actions"><GlobalSearch allowedPaths={allowedPaths} onNavigate={navigate}/><button className="icon-button" aria-label="Help" onClick={()=>toast.info('Help centre', {description:'Contact your institution administrator for assistance.'})}><CircleHelp size={18}/></button><button className="icon-button theme-toggle" onClick={()=>setDark(!dark)} aria-label={dark?'Switch to light theme':'Switch to dark theme'} aria-pressed={dark}><Moon size={17}/></button><div className="notification-wrap" ref={notificationRef}><button className="icon-button" aria-label={`Notifications${notifications.length ? `, ${notifications.length} recent announcements` : ''}`} aria-expanded={notice} aria-controls="notification-menu" onClick={()=>setNotice(!notice)}><Bell size={18}/>{notifications.length > 0 && <i/>}</button>{notice&&<div className="popover notification-pop" id="notification-menu" role="region" aria-label="Notifications"><div className="notification-pop-head"><div><b>Recent announcements</b><p>{notifications.length ? 'Notices delivered to your account' : 'No recent announcements'}</p></div>{notifications.length > 0 && <span className="notification-count">{notifications.length}</span>}</div><div className="notification-list">{notifications.length ? notifications.map((item)=><button className="notice-row" key={item.id} onClick={()=>{setNotice(false);navigate('/communication')}}><b>{item.subject}</b><span>{item.audience}{item.department ? ` · ${item.department}` : ''}</span><time>{new Intl.DateTimeFormat(undefined,{dateStyle:'medium'}).format(new Date(item.createdAt))}</time></button>) : <div className="notification-empty">You’re all caught up.</div>}</div><div className="notification-pop-actions">{notifications.length > 0 && <button className="notification-view-all" onClick={()=>{setNotice(false);navigate('/communication')}}>View all announcements <ChevronRight size={14}/></button>}<button className="notification-close" onClick={()=>setNotice(false)}>Close</button></div></div>}</div><div className="profile-menu-wrap" ref={profileRef}><button className="top-avatar" aria-label="Open profile menu" aria-expanded={profileOpen} aria-controls="profile-menu" onClick={()=>setProfileOpen(!profileOpen)}>{profileInitials}</button>{profileOpen&&<div className="popover profile-pop" id="profile-menu" role="region" aria-label="Profile menu"><b>{profileName}</b><p>{role}</p><button onClick={()=>{setProfileOpen(false);if(!apiAuth){toast.info('Sign in with your institution account to manage profile settings.');navigate('/institution/login');return}navigate('/settings/profile')}}>Profile settings</button><button className="profile-signout" onClick={()=>setConfirmLogout(true)}>Sign out</button></div>}</div></div></header>
   {confirmLogout&&<div className="modal-backdrop" onClick={()=>setConfirmLogout(false)}><section className="modal logout-confirm" role="alertdialog" aria-modal="true" aria-labelledby="logout-title" aria-describedby="logout-description" onClick={event=>event.stopPropagation()}><div className="modal-head"><div><h2 id="logout-title">Sign out?</h2><p id="logout-description">Are you sure you want to sign out of CESMAS?</p></div><button className="icon-button" aria-label="Close confirmation" onClick={()=>setConfirmLogout(false)}>×</button></div><div className="modal-actions"><button className="button secondary" onClick={()=>setConfirmLogout(false)}>Cancel</button><button className="button danger" onClick={onSignOut}>Sign out</button></div></section></div>}
    <RouteErrorBoundary key={location.pathname}>{!routeAllowed ? <RoleRestrictedPage onNavigate={navigate}/> : <Routes><Route path="/" element={<Dashboard role={role} actorName={profileName} institutionName={institutionName} onNavigate={navigate}/>}/><Route path="/calendar" element={<Suspense fallback={<LoadingState label="Loading academic calendar..."/>}><CalendarPage role={role} actorName={profileName}/></Suspense>}/><Route path="/teaching-staff" element={<Suspense fallback={<LoadingState label="Loading teaching staff..."/>}><TeachingStaffPage canManageDirectory={canManageTeachingDirectory} canSchedule={canScheduleTeaching}/></Suspense>}/><Route path="/academics" element={<Suspense fallback={<LoadingState label="Loading academic structure..."/>}><AcademicStructurePage role={role} actorName={profileName} canManage={canManageAcademics}/></Suspense>}/><Route path="/registration" element={<Suspense fallback={<LoadingState label="Loading course registration..."/>}><RegistrationPage role={role} actorName={profileName}/></Suspense>}/><Route path="/attendance" element={<Suspense fallback={<LoadingState label="Loading attendance..."/>}><AttendancePage role={role} actorName={profileName}/></Suspense>}/><Route path="/grading" element={<Suspense fallback={<LoadingState label="Loading grading system..."/>}><GradingPage role={role} actorName={profileName}/></Suspense>}/><Route path="/results" element={<Suspense fallback={<LoadingState label="Loading results..."/>}><ResultsPage role={role} actorName={profileName}/></Suspense>}/><Route path="/deferments" element={<Suspense fallback={<LoadingState label="Loading deferment requests..."/>}><DefermentsPage key={apiAuth.user.id} role={role} userId={apiAuth.user.id}/></Suspense>}/><Route path="/my-application" element={<Suspense fallback={<LoadingState label="Loading your application..."/>}><ApplicantOwnApplicationPage/></Suspense>}/><Route path="/students/:studentId" element={<Suspense fallback={<LoadingState label="Loading student record..."/>}><StudentDetailPage role={role} actorName={profileName} canManage={canManageStudents}/></Suspense>}/><Route path="/students" element={<Suspense fallback={<LoadingState label="Loading students..."/>}><StudentsPage role={role} actorName={profileName}/></Suspense>}/><Route path="/admissions/application/:applicantId" element={<Suspense fallback={<LoadingState label="Loading application..."/>}><ApplicationDetailPage/></Suspense>}/><Route path="/admissions" element={<Suspense fallback={<LoadingState label="Loading admissions..."/>}><AdmissionsPage/></Suspense>}/><Route path="/finance/transaction/:transactionId" element={<Suspense fallback={<LoadingState label="Loading transaction..."/>}><TransactionDetailPage/></Suspense>}/><Route path="/finance" element={<Suspense fallback={<LoadingState label="Loading finance..."/>}><FinancePage/></Suspense>}/><Route path="/reports/saved/:reportId" element={<Suspense fallback={<LoadingState label="Loading report details..."/>}><SavedReportDetailPage/></Suspense>}/><Route path="/reports" element={<Suspense fallback={<LoadingState label="Loading reports..."/>}><ReportsPage/></Suspense>}/><Route path="/settings/profile" element={<ProfileSettingsPage/>}/><Route path="/administration" element={<Suspense fallback={<LoadingState label="Loading administration..."/>}><AdministrationPage/></Suspense>}/><Route path="/save" element={<Navigate to="/" replace/>}/><Route path="/simulations" element={<Navigate to="/" replace/>}/><Route path="*" element={<ModulePage title={current} path={location.pathname} role={role} actorName={profileName}/>}/></Routes>}</RouteErrorBoundary>
   <footer className="footer"><span>© 2026 Cephas Education</span><span><i className="online-dot"/> All systems operational</span><span>2026/2027 Academic Session</span></footer>
  </main><Toaster position="bottom-right" richColors/></div>
}
function PageHeading({eyebrow,title,description,actions}:{eyebrow?:string;title:string;description:string;actions?:React.ReactNode}){return <div className="page-heading"><div>{eyebrow&&<div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1><p>{description}</p></div><div className="heading-actions">{actions}</div></div>}
function Dashboard({role,actorName,institutionName,onNavigate}:{role:Role;actorName:string;institutionName:string;onNavigate:(path:string)=>void}){return role==='Institution Administrator'?<InstitutionDashboard actorName={actorName} institutionName={institutionName} onNavigate={onNavigate}/>:<Suspense fallback={<LoadingState label="Loading your dashboard..."/>}><RoleDashboard role={role} actorName={actorName} onNavigate={onNavigate}/></Suspense>}
function useAcademicStructureSnapshot(){const [structure,setStructure]=useState(getAcademicStructure);useEffect(()=>{const refresh=(event:StorageEvent)=>{if(event.key===academicStructureStorageKey)setStructure(getAcademicStructure())};const changed=()=>setStructure(getAcademicStructure());window.addEventListener('storage',refresh);window.addEventListener(academicStructureChangedEvent,changed);return()=>{window.removeEventListener('storage',refresh);window.removeEventListener(academicStructureChangedEvent,changed)}},[]);return structure}
function useCalendarEventsSnapshot(){
 const [events,setEvents]=useState<CalendarEvent[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState(false);
 useEffect(()=>{
  let active=true;
  let inFlight=false;
  const refresh=()=>{
   if(inFlight)return;
   inFlight=true;
   setLoading(true);
   void loadCalendarEvents()
    .then((result)=>{if(active){setEvents(result.events);setError(false)}})
    .catch(()=>{if(active)setError(true)})
    .finally(()=>{inFlight=false;if(active)setLoading(false)});
  };
  refresh();
  const interval=window.setInterval(refresh,60_000);
  window.addEventListener('cesmas-calendar-changed',refresh);
  return()=>{
   active=false;
   window.clearInterval(interval);
   window.removeEventListener('cesmas-calendar-changed',refresh);
  };
 },[]);
 return {events,loading,error};
}

function RoleRestrictedPage({onNavigate}:{onNavigate:(path:string)=>void}){return <div className="page"><PageHeading eyebrow="ROLE PREVIEW" title="This workspace is not available for this role" description="Choose a workspace from your role menu or return to your dashboard." actions={<button className="button primary" onClick={()=>onNavigate('/')}>Return to dashboard <ArrowRight size={14}/></button>}/><section className="card module-main"><div className="module-icon"><ShieldCheck size={18}/></div><h2>Access is limited in this preview</h2><p>The current role only shows the pages needed for its work. Change the role preview in the sidebar to explore another workspace.</p></section></div>}
function InstitutionDashboard({actorName,institutionName,onNavigate}:{actorName:string;institutionName:string;onNavigate:(path:string)=>void}){
 const [todayLabel] = useState(() => format(new Date(`${getInstitutionToday()}T12:00:00`), 'EEEE, d MMMM yyyy').toUpperCase());
 const [session,setSession]=useState<AcademicSession>('');
 const [sessions,setSessions]=useState<string[]>([]);
 const [sessionsLoaded,setSessionsLoaded]=useState(false);
 const [sessionsError,setSessionsError]=useState(false);
 useEffect(()=>{let active=true;void loadReportSessions().then((available)=>{if(!active)return;setSessions(available);setSessionsLoaded(true);setSession((current)=>available.includes(current)?current:available[0]??'')}).catch(()=>{if(active){setSessionsError(true);setSessionsLoaded(true)}});return()=>{active=false}},[]);
 const calendarSnapshot=useCalendarEventsSnapshot();
 const calendarEvents=calendarSnapshot.events;
 const [financeSummary,setFinanceSummary]=useState<FinanceDashboard|null>(null);
 const [recentPayments,setRecentPayments]=useState<FinanceTransaction[]>([]);
 const [paymentError,setPaymentError]=useState(false);const [paymentLoading,setPaymentLoading]=useState(true);const [financeLoading,setFinanceLoading]=useState(true);const [admissionLoading,setAdmissionLoading]=useState(false);const [enrollmentSessionLoaded,setEnrollmentSessionLoaded]=useState('');
 const [admissionSummary,setAdmissionSummary]=useState<AdmissionSummary|null>(null);
 const [admissionError,setAdmissionError]=useState(false);
 const [dashboardError,setDashboardError]=useState(false);
 useEffect(()=>{
  let active=true;
  let inFlight=false;
  const refresh=()=>{
   if(inFlight)return;
   inFlight=true;
   setPaymentLoading(true);
   setFinanceLoading(true);
   setAdmissionLoading(Boolean(session));
   const summaryRequest=loadFinanceDashboard();
   const paymentsRequest=loadFinanceTransactions({status:'SUCCESSFUL',page:1,pageSize:5});
   const admissionRequest=session?loadAdmissionSummary(session):Promise.resolve(null);
   void summaryRequest
    .then((summary)=>{if(active)setFinanceSummary(summary)})
    .catch(()=>{if(active)setFinanceSummary(null)})
    .finally(()=>{if(active)setFinanceLoading(false)});
   void paymentsRequest
    .then((result)=>{if(active){setRecentPayments(result.transactions);setPaymentError(false)}})
    .catch(()=>{if(active){setRecentPayments([]);setPaymentError(true)}})
    .finally(()=>{if(active)setPaymentLoading(false)});
   void admissionRequest
    .then((summary)=>{if(active){setAdmissionSummary(summary);setAdmissionError(false)}})
    .catch(()=>{if(active){setAdmissionSummary(null);setAdmissionError(true)}})
    .finally(()=>{if(active)setAdmissionLoading(false)});
   void Promise.allSettled([summaryRequest,paymentsRequest,admissionRequest]).then(([summary,payments,admission])=>{
    if(active)setDashboardError(summary.status==='rejected'&&payments.status==='rejected'&&(!session||admission.status==='rejected'));
    inFlight=false;
   });
  };
  refresh();
  const interval=window.setInterval(refresh,60_000);
  for(const event of ['cesmas-finance-changed','cesmas-admissions-changed','cesmas-students-changed'])window.addEventListener(event,refresh);
  return()=>{
   active=false;
   window.clearInterval(interval);
   for(const event of ['cesmas-finance-changed','cesmas-admissions-changed','cesmas-students-changed'])window.removeEventListener(event,refresh);
  };
 },[session]);
 const scheduledEvents=calendarEvents.filter(event=>event.status==='Published'&&event.endDate>=getInstitutionToday()).slice(0,3);
 const dashboardActivities=scheduledEvents.map(event=>({title:event.title,detail:`${event.scopeType}: ${event.scopeName}${event.location?` \u00b7 ${event.location}`:''}`,date:format(new Date(`${event.startDate}T12:00:00`),'d MMM')}));
 const sessionAdmissions=admissionSummary?.session===session?admissionSummary:null;
 const currentApplications=sessionAdmissions?.applications;
 return <div className="page"><PageHeading eyebrow={todayLabel} title={`Good morning, ${actorName.split(' ')[0]}`} description={`Here’s what’s happening across ${institutionName} today.`} actions={<><button className="button secondary" onClick={()=>onNavigate('/reports')}><Download size={15}/> View reports</button><button className="button primary" onClick={()=>onNavigate('/admissions')}><ArrowDownLeft size={16}/> Review admissions</button></>}/>
 <div className="session-bar"><div className="session-icon"><CalendarDays size={17}/></div><span><b>Academic session &middot; {session|| (sessionsError?'Unavailable':'Loading…')}</b><small>Published dates and deadlines are on the academic calendar.</small></span><Link to="/calendar">Academic calendar <ArrowRight size={14}/></Link></div>
 <section className="metric-grid">
  <Metric busy={financeLoading} title="Total students" value={financeSummary?financeSummary.studentCount.toLocaleString('en-NG'):'\u2014'} change={financeSummary?'Live':'Unavailable'} detail="student records" icon={<Users size={17}/>} tone="blue"/>
  <Metric title="Human resources" value="Connected" change="Cephas HR" detail="workforce management" icon={<Building2 size={17}/>} tone="purple"/>
  <Metric busy={admissionLoading || !sessionsLoaded} title="Applications" value={currentApplications?.toLocaleString('en-NG')??'\u2014'} change={sessionAdmissions?'Live':admissionError||sessionsError||sessionsLoaded&&!session?'Unavailable':'Loading'} detail={`${session||'Current'} admission cycle`} icon={<ArrowDownLeft size={17}/>} tone="amber"/>
  <Metric busy={financeLoading} title="Fee collection" value={financeSummary?`₦${financeSummary.collected.toLocaleString('en-NG')}`:'—'} change={financeSummary?String(financeSummary.successfulPayments):'Live'} detail={financeSummary?'confirmed payments':'from the finance ledger'} icon={<Wallet size={17}/>} tone="green"/>
 </section>
 <AcademicOverview onNavigate={onNavigate}/>
 <section className="main-grid"><div className="card enrollment-card" aria-busy={!sessionsLoaded || Boolean(session && enrollmentSessionLoaded !== session)}><div className="card-head"><div><h2>Student enrolment</h2><p>Enrolment by faculty for the selected entry session</p></div><select className="select-small" aria-label="Enrollment period" value={session} disabled={!sessions.length} onChange={event=>setSession(event.target.value)}>{sessions.length?sessions.map(availableSession=><option key={availableSession} value={availableSession}>{availableSession}</option>):<option value="">{sessionsError?'Sessions unavailable':'Loading sessions…'}</option>}</select></div><Suspense fallback={<div className="chart" aria-label="Loading enrolment data"/>}><EnrollmentChart key={session} session={session} loadingSession={!sessionsLoaded} onLoaded={setEnrollmentSessionLoaded}/></Suspense><div className="chart-foot"><span><i className="legend-dot"/> Student enrolment</span><span>{session||'Academic session unavailable'}</span></div></div>
  <div className="card activity-card" aria-busy={calendarSnapshot.loading}><div className="card-head"><div><h2>Upcoming activity</h2><p>{calendarSnapshot.error?'Calendar unavailable':'Published calendar events'}</p></div><button className="icon-button" onClick={()=>onNavigate('/calendar')} aria-label="View calendar"><ArrowRight size={17}/></button></div><div className="activity-list">{dashboardActivities.length?dashboardActivities.map((a,i)=><div className="activity-item" key={a.title}><div className={`activity-marker marker-${i}`}>{i===0?<CalendarDays size={15}/>:i===1?<Users size={15}/>:<ArrowDownLeft size={15}/>}</div><div className="activity-content"><b>{a.title}</b><small>{a.detail}</small><span>{a.date}</span></div></div>):<div className="empty">{calendarSnapshot.loading?'Loading published events?':calendarSnapshot.error?'Calendar events could not be loaded.':'No upcoming published events.'}</div>}</div><button className="text-link" onClick={()=>onNavigate('/calendar')}>View full calendar <ArrowRight size={14}/></button></div></section>
 <section className="lower-grid"><div className="card transactions-card" aria-busy={paymentLoading}><div className="card-head"><div><h2>Recent transactions</h2><p>Latest confirmed payments from the finance ledger</p></div><button className="text-link" onClick={()=>onNavigate('/finance')}>View all <ArrowRight size={14}/></button></div><div className="table-scroll"><table><thead><tr><th>STUDENT / APPLICANT</th><th>PAYMENT FOR</th><th>AMOUNT</th><th>STATUS</th><th>TIME</th></tr></thead><tbody>{recentPayments.map(t=><tr key={t.id}><td><b>{t.name}</b><small>{t.studentId??t.reference}</small></td><td>{t.purpose}</td><td className="amount">{t.currency==='NGN'?"₦":`${t.currency} `}{t.amount.toLocaleString('en-NG')}</td><td><span className={`badge ${t.status==='Successful'?'success':'pending'}`}>{t.status}</span></td><td className="muted">{new Intl.DateTimeFormat('en-NG',{dateStyle:'medium',timeStyle:'short'}).format(new Date(t.time))}</td></tr>)}</tbody></table>{recentPayments.length===0&&<div className="empty">{paymentError?'Recent payments could not be loaded.':financeSummary?'No confirmed payments recorded yet.':'Finance ledger is unavailable.'}</div>}</div></div><div className="card approvals-card" aria-busy={financeLoading || admissionLoading}><div className="card-head"><div><h2>Needs your attention</h2><p>{dashboardError?'Some dashboard services are unavailable':'Live pending items'}</p></div><span className="count-pill">{((sessionAdmissions?.awaitingReview??0)+(financeSummary?.pendingPayments??0)).toLocaleString('en-NG')}</span></div><Attention icon={<Users size={16}/>} title="Applications for review" detail="Admissions · awaiting decision" count={sessionAdmissions?.awaitingReview.toLocaleString('en-NG')??'—'} onClick={()=>onNavigate('/admissions')}/><Attention icon={<CreditCard size={16}/>} title="Pending payments" detail="Finance · requiring follow-up" count={financeSummary?.pendingPayments.toLocaleString('en-NG')??'—'} onClick={()=>onNavigate('/finance')}/></div></section>
 </div>
}
function AcademicOverview({onNavigate}:{onNavigate:(path:string)=>void}){const structure=useAcademicStructureSnapshot();const faculties=structure.units.filter(unit=>unit.type.trim().toLowerCase()==='faculty').length;return <section className="academic-overview card"><div className="academic-overview-heading"><div><span className="eyebrow">ACADEMIC STRUCTURE</span><h2>Institution organization</h2></div><button className="button secondary small" onClick={()=>onNavigate('/academics')}>Manage structure <ArrowRight size={14}/></button></div><div className="academic-overview-stats"><div><span>Faculties</span><b>{faculties}</b></div><div><span>Departments</span><b>{structure.departments.length}</b></div><div><span>Programmes</span><b>{structure.programmes.length}</b></div><div><span>Other units</span><b>{structure.units.length-faculties}</b></div></div></section>}
function Metric({title,value,change,detail,icon,tone,busy=false}:{title:string;value:string;change:string;detail:string;icon:React.ReactNode;tone:string;busy?:boolean}){return <div className="metric-card" aria-busy={busy}><div className="metric-top"><span>{title}</span><i className={`metric-icon ${tone}`}>{icon}</i></div><div className="metric-value">{value}</div><div className="metric-foot"><span className="positive"><ArrowUpRight size={13}/>{change}</span><span>{detail}</span></div></div>}
function Attention({icon,title,detail,count,onClick}:{icon:React.ReactNode;title:string;detail:string;count:string;onClick:()=>void}){return <button className="attention-row" onClick={onClick}><i>{icon}</i><span><b>{title}</b><small>{detail}</small></span><strong>{count}</strong><ChevronRight size={15}/></button>}
const moduleInfo:Record<string,{desc:string;icon:React.ReactNode;items:string[]}>={
 '/admissions':{desc:'Review applications, verify documents and manage admission offers for the 2025/2026 cycle.',icon:<ArrowDownLeft/>,items:['2,840 applications received','12 applications awaiting review','1,206 offers issued']},
 '/academics':{desc:'Configure faculties, departments, programmes, courses and the academic calendar.',icon:<GraduationCap/>,items:['8 faculties and schools','42 departments','186 active programmes']},
 '/attendance':{desc:'Track class attendance and follow up on students who need support.',icon:<Check/>,items:['92.4% average attendance','34 classes scheduled today','18 registers awaiting submission']},
 '/examinations':{desc:'Coordinate examination timetables, result entry and approval workflows.',icon:<BookOpen/>,items:['Results entry: First semester','3 course results awaiting approval','Senate review: 2 Dec']},
 '/calendar':{desc:'A unified view of academic deadlines, examinations and institutional events.',icon:<CalendarDays/>,items:['Course registration closes today','Senate results review tomorrow','JAMB list import · 3 Dec']},
 '/library':{desc:'Manage learning resources, catalogue records and student borrowing.',icon:<Library/>,items:['24,680 catalogue records','1,284 digital resources','38 overdue returns']},
 '/hr':{desc:'Manage CESMAS workforce operations in the connected Cephas HR system.',icon:<Building2/>,items:['Staff records and employee services','Leave, payroll and performance','Recruitment and workforce reports']},
 '/research':{desc:'Track research projects, publications, grants and supervisor assignments.',icon:<Sparkles/>,items:['146 active research projects','28 grant applications','12 publications this session']},
 '/reports':{desc:'Explore institutional performance and prepare operational reports.',icon:<Activity/>,items:['Student enrolment report','Fee collection summary','Admissions funnel']},
 '/administration':{desc:'Manage institution settings, roles, workflows and audit activity.',icon:<Settings2/>,items:['Institution profile','Role and access preview','Academic configuration']},
 '/ai':{desc:'Choose an AI assistant to explore a guided, simulated workflow.',icon:<Sparkles/>,items:['AI Student Adviser','AI Lecturer Assistant','AI Registrar Assistant','AI Executive Assistant']},
};
function ModulePage({title,path,role,actorName}:{title:string;path:string;role:Role;actorName?:string}){const navigate=useNavigate();if(path==="/research")return <Suspense fallback={<LoadingState label="Loading research records..."/>}><ResearchPage/></Suspense>;if(path==="/office-hours")return <Suspense fallback={<LoadingState label="Loading office hours..."/>}><OfficeHoursPage/></Suspense>;if(path==="/teaching")return <div className="page"><PageHeading eyebrow="ACADEMIC SERVICES" title="Teaching & learning" description="Coordinate course spaces, teaching materials, assignments and student submissions." actions={<button className="button secondary" onClick={()=>navigate('/')}><ChevronLeft size={15}/> Dashboard</button>}/><section className="card teaching-coming-soon"><span className="teaching-coming-soon-icon"><BookOpen size={22}/></span><div><span className="badge neutral">Coming soon</span><h2>Teaching & learning is on its way</h2><p>This workspace is being prepared for your institution. Course spaces and learning tools will appear here when it is ready.</p></div></section></div>;if(path==="/communication")return <Suspense fallback={<LoadingState label="Loading announcements..."/>}><CommunicationPage/></Suspense>;if(path==="/library")return <Suspense fallback={<LoadingState label="Loading e-library..."/>}><LibraryPage role={role}/></Suspense>;if(path==="/hr")return <Suspense fallback={<LoadingState label="Loading Cephas HR..."/>}><HumanResourcesPage/></Suspense>;if(path==='/examinations')return <Suspense fallback={<LoadingState label="Loading examination schedule..."/>}><ExaminationsPage role={role}/></Suspense>;if(path==="/counselling")return <Suspense fallback={<LoadingState label="Loading counselling workspace..."/>}><GuidanceCounsellingPage role={role} actorName={actorName ?? role}/></Suspense>;if(path==="/ai")return <Suspense fallback={<LoadingState label="Loading assistants..."/>}><AiAssistantsPage/></Suspense>;const definition=workspaceByPath[path];if(definition)return <Suspense fallback={<LoadingState label="Loading workspace..."/>}><WorkspacePage key={definition.path} definition={definition}/></Suspense>;const info=moduleInfo[path];return <div className="page"><PageHeading eyebrow="CEPHAS HIGHERED" title={title} description={info?.desc??'This workspace is being prepared for your institution.'} actions={<button className="button secondary" onClick={()=>navigate('/')}><ChevronLeft size={15}/> Dashboard</button>}/><div className="module-layout"><div className="card module-main"><div className="module-icon">{info?.icon??<Sparkles/>}</div><h2>{info?'Workspace overview':'Coming soon'}</h2><p>{info?'A snapshot of the current '+title.toLowerCase()+' workspace.':'This module is part of the Cephas HigherEd platform roadmap. The navigation is ready and this workspace will be added in a future product milestone.'}</p>{info&&<div className="module-list">{info.items.map((item,i)=><div key={item}><span className="module-bullet">{i+1}</span><span>{item}</span><ChevronRight size={15}/></div>)}</div>}<button className="button primary" onClick={()=>toast.info(info?'This workflow is coming in the next milestone.':'Module queued for a future milestone.')}>{info?'Open workspace':'Explore dashboard'} <ArrowRight size={15}/></button></div><aside className="card module-aside"><div className="aside-badge"><Sparkles size={16}/></div><h3>Built for your institution</h3><p>Cephas HigherEd adapts to your campus structure, academic calendar and approval workflows.</p><button className="text-link" onClick={()=>toast.info('Contact your institution administrator for configuration access.')}>Learn about configuration <ArrowRight size={14}/></button></aside></div></div>}
export default App;
