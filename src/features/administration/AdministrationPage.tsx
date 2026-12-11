import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Download, Ellipsis, Eye, Pencil, Plus, RefreshCw, Search, ShieldCheck, Settings2, Trash2, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import { roles as availableRoles } from '@/mocks/data'
import type { Role } from '@/types'
import { PageHeading } from '@/shared/PageHeading'
import ActionDialog from '@/shared/ActionDialog'
import { useConfirmDialog } from '@/shared/ConfirmDialog'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { inviteInstitutionMember, loadInstitutionDirectory, resendInstitutionInvitation, updateInstitutionMember, type InstitutionInvitation } from '@/features/auth/institution-members'
import { loadRolePermissions, saveRolePermissions } from './role-permissions-api'
import { systemModules, type ModulePermission } from './system-modules'
import { getApiAuth } from '@/features/auth/api-auth'
import { createInstitutionRole, deleteInstitutionRole, loadInstitutionRoles, renameInstitutionRole, type ManagedRole } from './institution-roles-api'
import { loadInstitutionSettings, saveInstitutionSettings, type InstitutionSettings } from './institution-settings-api'
import { loadAuditEvents, recordAuditExport, type AuditEvent } from './audit-log-api'
import './audit-log.css'

type AdminTab = 'Users' | 'Roles' | 'Roles & permissions' | 'Settings' | 'Audit log'
type Account = { id: string; name: string; email: string; role: string; status: 'Active' | 'Disabled' }
const permissionNames = [{ label: 'View', key: 'view' }, { label: 'Create', key: 'create' }, { label: 'Approve', key: 'approve' }, { label: 'Export', key: 'export' }] as const
const humanizeAuditField = (field: string) => field.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[._-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
const humanizeAuditOutcome = (outcome: string) => outcome === 'Success' ? 'Completed' : outcome === 'Blocked' ? 'Not allowed' : 'Failed'
const auditChangeText = (event: AuditEvent) => event.details?.changedFields?.length ? `Updated: ${event.details.changedFields.map(humanizeAuditField).join(', ')}` : 'No extra details'
const truncateAuditChanges = (text: string, limit = 68) => text.length > limit ? `${text.slice(0, limit - 1).trimEnd()}…` : text
const humanizeAuditTarget = (target: string) => {
  if (!target.startsWith('/')) return target
  const path = target.replace(/^\/api\/v\d+/, '').replace(/\/[^/]*-[0-9a-f-]{20,}$/i, '')
  const knownTargets: Record<string, string> = {
    '/auth/institution-settings': 'Institution settings',
    '/auth/role-permissions': 'Role permissions',
    '/auth/institution-members': 'Institution member',
    '/auth/institution-roles': 'Institution role',
    '/admissions/applications': 'Admission application',
    '/admissions/cycles': 'Admission cycle',
  }
  if (knownTargets[path]) return knownTargets[path]
  return path.split('/').filter(Boolean).slice(-1)[0]?.replace(/[-_]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) || 'Institution record'
}

export default function AdministrationPage() {
  const { confirm, dialog: confirmDialog } = useConfirmDialog()
  const navigate = useNavigate()
  const signedIn = Boolean(getApiAuth())
  const pageSize = 10
  const [tab, setTab] = useState<AdminTab>('Users')
  const [accounts, setAccounts] = useState<Account[]>([])
  const [accountsTotal, setAccountsTotal] = useState(0)
  const [activeAccountTotal, setActiveAccountTotal] = useState(0)
  const [accountsPages, setAccountsPages] = useState(1)
  const [invitations, setInvitations] = useState<InstitutionInvitation[]>([])
  const [invitationsTotal, setInvitationsTotal] = useState(0)
  const [invitationsPages, setInvitationsPages] = useState(1)
  const [resendingInvitationId, setResendingInvitationId] = useState<string | null>(null)
  const [directoryLoading, setDirectoryLoading] = useState(true)
  const [directoryError, setDirectoryError] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [invitationPage, setInvitationPage] = useState(1)
  const [viewingAccount, setViewingAccount] = useState<Account | null>(null)
  const [actionAccount, setActionAccount] = useState<Account | null>(null)
  const [role, setRole] = useState('Institution Administrator')
  const [managedRoles, setManagedRoles] = useState<ManagedRole[]>([])
  const [rolesLoading, setRolesLoading] = useState(true)
  const [rolesError, setRolesError] = useState('')
  const [expandedRole, setExpandedRole] = useState<string | null>(null)
  const [roleDialog, setRoleDialog] = useState<'create' | 'rename' | null>(null)
  const [roleBeingEdited, setRoleBeingEdited] = useState<ManagedRole | null>(null)
  const [roleName, setRoleName] = useState('')
  const [roleSaving, setRoleSaving] = useState(false)
  const [roleModules, setRoleModules] = useState<ModulePermission[]>([])
  const [permissionsLoading, setPermissionsLoading] = useState(false)
  const [permissionsSaving, setPermissionsSaving] = useState(false)
  const [permissionsDirty, setPermissionsDirty] = useState(false)
  const [permissionsError, setPermissionsError] = useState('')
  const [settings, setSettings] = useState<InstitutionSettings>({ institution: '', academicSession: '', currency: 'NGN', timezone: 'Africa/Lagos', auditRetentionDays: 30 })
  const [savedSettings, setSavedSettings] = useState(settings)
  const [settingsLoading, setSettingsLoading] = useState(false)
  const [settingsSaving, setSettingsSaving] = useState(false)
  const [settingsError, setSettingsError] = useState('')
  const [settingsReload, setSettingsReload] = useState(0)
  const [audit, setAudit] = useState<AuditEvent[]>([])
  const [auditTotal, setAuditTotal] = useState(0)
  const [auditPages, setAuditPages] = useState(0)
  const [auditLoading, setAuditLoading] = useState(false)
  const [auditError, setAuditError] = useState('')
  const [auditExporting, setAuditExporting] = useState(false)
  const [selectedAuditEvent, setSelectedAuditEvent] = useState<AuditEvent | null>(null)
  const [auditFilter, setAuditFilter] = useState('All events')
  const [addOpen, setAddOpen] = useState(false)
  const dialogRef = useDialogAccessibility(addOpen || viewingAccount !== null || roleDialog !== null || selectedAuditEvent !== null, () => { setAddOpen(false); setViewingAccount(null); setRoleDialog(null); setSelectedAuditEvent(null) })
  const auditLoadSequence = useRef(0)
  const directoryLoadSequence = useRef(0)
  const [email, setEmail] = useState('')
  const [newRole, setNewRole] = useState('Lecturer')
  const roleDefinitions = useMemo(() => managedRoles.length ? managedRoles : availableRoles.map((name) => ({ id: `system:${name}`, key: name, name, builtIn: true, users: [] })), [managedRoles])
  const assignableRoles = useMemo(() => roleDefinitions.filter((item) => !['Applicant', 'Student', 'Parent / Sponsor', 'Alumnus'].includes(item.key)).map((item) => item.key), [roleDefinitions])
  const refreshDirectory = useCallback(async () => {
    const requestSequence = ++directoryLoadSequence.current
    setDirectoryLoading(true)
    try {
      const directory = await loadInstitutionDirectory({ page, pageSize, search: query, invitationPage })
      if (requestSequence !== directoryLoadSequence.current) return
      setAccounts(directory.members.map((member) => ({ id: member.id, name: member.name, email: member.email, role: member.role, status: member.active ? 'Active' : 'Disabled' })))
      setInvitations(directory.invitations)
      setAccountsTotal(directory.totalMembers ?? directory.members.length)
      setActiveAccountTotal(directory.activeCount ?? directory.members.filter((item) => item.active).length)
      setAccountsPages(Math.max(1, directory.totalPages ?? 1))
      setInvitationsTotal(directory.totalInvitations ?? directory.invitations.length)
      setInvitationsPages(Math.max(1, directory.invitationTotalPages ?? 1))
      setDirectoryError('')
    } catch (error) { if (requestSequence === directoryLoadSequence.current) setDirectoryError(error instanceof Error ? error.message : 'Could not load institution users.') }
    finally { if (requestSequence === directoryLoadSequence.current) setDirectoryLoading(false) }
  }, [page, pageSize, query, invitationPage])
  useEffect(() => { if (!signedIn) { setDirectoryLoading(false); setRolesLoading(false); return }; if (tab !== 'Users') return; void refreshDirectory(); return () => { directoryLoadSequence.current += 1 } }, [signedIn, tab, refreshDirectory])
  useEffect(() => { let active = true; if (!signedIn) return () => { active = false }; loadInstitutionRoles().then((items) => { if (active) { setManagedRoles(items); setRolesError('') } }).catch((error: unknown) => { if (active) setRolesError(error instanceof Error ? error.message : 'Could not load institution roles.') }).finally(() => { if (active) setRolesLoading(false) }); return () => { active = false } }, [signedIn])
  useEffect(() => { let active = true; if (!signedIn || tab !== 'Settings') return () => { active = false }; setSettingsLoading(true); setSettingsError(''); loadInstitutionSettings().then((result) => { if (active) { setSettings(result); setSavedSettings(result) } }).catch((error: unknown) => { if (active) setSettingsError(error instanceof Error ? error.message : 'Could not load institution settings.') }).finally(() => { if (active) setSettingsLoading(false) }); return () => { active = false } }, [signedIn, settingsReload, tab])
  useEffect(() => {
    if (!signedIn || tab !== 'Audit log') return
    let active = true
    const refresh = () => {
      const requestSequence = ++auditLoadSequence.current
      setAuditLoading(true)
      setAuditError('')
      void loadAuditEvents({ page, pageSize, search: query, outcome: auditFilter }).then((result) => {
        if (!active || requestSequence !== auditLoadSequence.current) return
        setAudit(result.events); setAuditTotal(result.total); setAuditPages(result.pages)
      }).catch((error: unknown) => {
        if (active && requestSequence === auditLoadSequence.current) setAuditError(error instanceof Error ? error.message : 'Could not load activity records.')
      }).finally(() => { if (active && requestSequence === auditLoadSequence.current) setAuditLoading(false) })
    }
    const initialTimer = window.setTimeout(refresh, query ? 250 : 0)
    const interval = window.setInterval(refresh, 30_000)
    const onMutation = () => { window.setTimeout(refresh, 300) }
    window.addEventListener('cesmas:api-mutation-complete', onMutation)
    return () => { active = false; auditLoadSequence.current += 1; window.clearTimeout(initialTimer); window.clearInterval(interval); window.removeEventListener('cesmas:api-mutation-complete', onMutation) }
  }, [signedIn, tab, page, pageSize, query, auditFilter])
  useEffect(() => { let active = true; if (!signedIn) return () => { active = false }; setPermissionsLoading(true); setPermissionsError(''); setPermissionsDirty(false); loadRolePermissions(role).then((result) => { if (active) setRoleModules(result.modules) }).catch((error: unknown) => { if (active) { setRoleModules([]); setPermissionsError(error instanceof Error ? error.message : 'Could not load role permissions.') } }).finally(() => { if (active) setPermissionsLoading(false) }); return () => { active = false } }, [role, signedIn])

  const visibleAccounts = accounts
  const pageCount = accountsPages
  const visibleAccountsPage = accounts
  const moduleGroups = useMemo(() => [...new Set(systemModules.map((module) => module.group))].map((group) => ({ group, modules: systemModules.filter((module) => module.group === group) })), [])

  const downloadCsv = (filename: string, rows: string[][]) => {
    const csv = rows.map((row) => row.map((cell) => {
      const safeCell = /^[\s]*[=+@\-\t\r]/.test(cell) ? `'${cell}` : cell
      return `"${safeCell.replaceAll('"', '""')}"`
    }).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast.success('CSV downloaded')
  }
  const addUser = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { toast.error('Enter a valid email address'); return }
    try { const invite = await inviteInstitutionMember(email, newRole); setInvitationPage(1); setEmail(''); setAddOpen(false); toast.success(`Invitation sent to ${invite.email}. They appear as a member once they accept.`) }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Could not send invitation.') }
  }
  const resendInvite = async (invitation: InstitutionInvitation) => {
    setResendingInvitationId(invitation.id)
    try {
      const refreshed = await resendInstitutionInvitation(invitation.id)
      setInvitations((items) => items.map((item) => item.id === refreshed.id ? refreshed : item))
      toast.success(`A new seven-day invitation was sent to ${refreshed.email}.`)
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not resend invitation.') }
    finally { setResendingInvitationId(null) }
  }
  const changeStatus = async (account: Account) => {
    const status = account.status === 'Active' ? 'Disabled' : 'Active'
    try { await updateInstitutionMember(account.id, { active: status === 'Active' }); setAccounts((current) => current.map((item) => item.id === account.id ? { ...item, status } : item)); toast.success(`Account ${status.toLowerCase()}`) }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Could not update account status.') }
  }
  const changeMemberRole = async (account: Account, nextRole: string) => { try { await updateInstitutionMember(account.id, { role: nextRole }); setAccounts((current) => current.map((item) => item.id === account.id ? { ...item, role: nextRole } : item)); setManagedRoles(await loadInstitutionRoles()); toast.success('User role updated') } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not update role.') } }
  const openCreateRole = () => { setRoleBeingEdited(null); setRoleName(''); setRoleDialog('create') }
  const openRenameRole = (item: ManagedRole) => { setRoleBeingEdited(item); setRoleName(item.name); setRoleDialog('rename') }
  const saveRole = async () => {
    setRoleSaving(true)
    try {
      if (roleDialog === 'rename' && roleBeingEdited?.id) await renameInstitutionRole(roleBeingEdited.id, roleName)
      else await createInstitutionRole(roleName)
      setManagedRoles(await loadInstitutionRoles()); setRoleDialog(null); toast.success(roleDialog === 'rename' ? 'Role renamed' : 'Role created')
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save role.') }
    finally { setRoleSaving(false) }
  }
  const removeRole = async (item: ManagedRole) => {
    if (item.builtIn && item.key === 'Institution Administrator') { toast.error('The Institution Administrator role is protected.'); return }
    if (!await confirm({ title: 'Delete institution role?', description: `Delete the "${item.name}" role? Reassign its members and cancel pending invitations first.`, confirmLabel: 'Delete role', destructive: true })) return
    try { await deleteInstitutionRole(item.id); const updatedRoles = await loadInstitutionRoles(); setManagedRoles(updatedRoles); if (role === item.key) setRole('Institution Administrator'); toast.success('Role deleted') }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Could not delete role.') }
  }
  const showRolePermissions = (name: string) => { setRole(name); setTab('Roles & permissions') }
  const togglePermission = (path: string, permission: typeof permissionNames[number]['key']) => {
    setRoleModules((current) => current.map((module) => {
      if (module.path !== path) return module
      const granted = !module[permission]
      if (permission === 'view' && !granted) return { ...module, view: false, create: false, approve: false, export: false }
      return { ...module, [permission]: granted }
    }))
    setPermissionsDirty(true)
  }
  const persistPermissions = async () => {
    if (permissionsLoading || permissionsSaving || permissionsError || roleModules.length !== systemModules.length) return
    setPermissionsSaving(true)
    try { const saved = await saveRolePermissions(role, roleModules); setRoleModules(saved.modules); setPermissionsDirty(false); toast.success(`${role} access permissions saved.`) }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save role permissions.') }
    finally { setPermissionsSaving(false) }
  }
  const saveSettings = async () => {
    setSettingsSaving(true)
    try { const saved = await saveInstitutionSettings(settings); setSettings(saved); setSavedSettings(saved); toast.success('Institution settings saved.') }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save institution settings.') }
    finally { setSettingsSaving(false) }
  }
  const exportAudit = async () => {
    setAuditExporting(true)
    try {
      await recordAuditExport()
      const first = await loadAuditEvents({ page: 1, pageSize: 100, search: query, outcome: auditFilter })
      const events = [...first.events]
      for (let exportPage = 2; exportPage <= first.pages; exportPage += 1) {
        const result = await loadAuditEvents({ page: exportPage, pageSize: 100, search: query, outcome: auditFilter })
        events.push(...result.events)
      }
      downloadCsv('audit-log.csv', [['Person', 'Email', 'Activity', 'Record', 'Changes', 'Date and time', 'Result', 'IP address'], ...events.map((event) => [event.actorName, event.actorEmail, event.action, humanizeAuditTarget(event.target), event.details?.changedFields?.map(humanizeAuditField).join('; ') ?? '', event.createdAt, humanizeAuditOutcome(event.outcome), event.ipAddress ?? ''])])
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not export audit events.') }
    finally { setAuditExporting(false) }
  }

  if (!signedIn) return <div className="page"><PageHeading eyebrow="PLATFORM" title="Administration" description="Manage institution members and role access."/><section className="card admin-panel"><div className="admin-section-head"><div><div className="admin-icon"><ShieldCheck size={18}/></div><h2>Sign in to manage access</h2><p>Your institution session has expired or is not available in this browser tab. Sign in again to manage users and roles.</p></div></div><button className="button primary" onClick={() => navigate('/institution/login',{state:{from:'/administration'}})}>Sign in to institution</button></section></div>

  return <div className="page" aria-busy={tab === 'Users' ? directoryLoading : tab === 'Roles' ? rolesLoading : tab === 'Roles & permissions' ? permissionsLoading : tab === 'Settings' ? settingsLoading : auditLoading}>{confirmDialog}<ActionDialog open={Boolean(actionAccount)} title="User account actions" description={actionAccount ? `${actionAccount.name} Â· ${actionAccount.email}` : undefined} onClose={() => setActionAccount(null)} actions={actionAccount ? [{ label: 'View account details', icon: <Eye size={15}/>, onSelect: () => setViewingAccount(actionAccount) }, { label: actionAccount.status === 'Active' ? 'Disable account' : 'Enable account', icon: <ShieldCheck size={15}/>, destructive: actionAccount.status === 'Active', onSelect: () => void changeStatus(actionAccount) }] : []}/>
    <PageHeading eyebrow="PLATFORM" title="Administration" description="Manage institution members, role definitions, access, settings and administrative activity." actions={tab === 'Users' ? <button className="button primary" onClick={() => setAddOpen(true)}><Plus size={16}/> Add user</button> : tab === 'Roles' ? <button className="button primary" onClick={openCreateRole}><Plus size={16}/> Add role</button> : tab === 'Audit log' ? <button className="button secondary" disabled={auditExporting || auditLoading} onClick={() => void exportAudit()}><Download size={15}/> {auditExporting ? 'Preparing exportÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¦' : 'Export log'}</button> : undefined} />
    <div className="admin-tabs" role="tablist" aria-label="Administration sections">{(['Users', 'Roles', 'Roles & permissions', 'Settings', 'Audit log'] as const).map((item) => <button key={item} role="tab" aria-selected={tab === item} className={tab === item ? 'active' : ''} onClick={() => { setTab(item); setQuery(''); setPage(1) }}>{item}</button>)}</div>

    {tab === 'Users' && <section className="card directory admin-panel"><div className="directory-head"><div><h2>User management</h2><p>Institution members and invitations, shared with teaching staff and tutor assignments.</p></div><span className="badge neutral">{activeAccountTotal} active</span></div><div className="directory-controls"><label className="searchbox directory-search"><Search size={16}/><input aria-label="Search users" placeholder="Search name, email or role" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); setInvitationPage(1) }}/></label><button className="button secondary" onClick={async () => { const first = await loadInstitutionDirectory({ page: 1, pageSize: 100, search: query, invitationPage: 1 }); const rows: Account[] = first.members.map((member) => ({ id: member.id, name: member.name, email: member.email, role: member.role, status: member.active ? 'Active' as const : 'Disabled' as const })); for (let exportPage = 2; exportPage <= (first.totalPages ?? 1); exportPage++) rows.push(...(await loadInstitutionDirectory({ page: exportPage, pageSize: 100, search: query, invitationPage: 1 })).members.map((member) => ({ id: member.id, name: member.name, email: member.email, role: member.role, status: member.active ? 'Active' as const : 'Disabled' as const }))); downloadCsv('users.csv', [['Name', 'Email', 'Role', 'Status'], ...rows.map((account) => [account.name, account.email, account.role, account.status])]) }}><Download size={15}/> Export</button></div>{directoryError && <div className="empty" role="alert">{directoryError}<button className="button secondary small" onClick={() => void refreshDirectory()}>Retry</button></div>}{directoryLoading ? <div className="empty">Loading institution members...</div> : <><div className="table-scroll"><table><thead><tr><th>USER</th><th>EMAIL</th><th>ROLE</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{visibleAccountsPage.map((account) => <tr key={account.id}><td><b>{account.name}</b></td><td>{account.email}</td><td><select className="select-small" aria-label={`Role for ${account.name}`} value={account.role} onChange={(event) => void changeMemberRole(account, event.target.value as Role)}>{assignableRoles.map((item) => <option key={item}>{item}</option>)}</select></td><td><span className={`badge ${account.status === 'Active' ? 'success' : 'neutral'}`}>{account.status}</span></td><td><button className="button secondary small" aria-label={`Actions for ${account.name}`} onClick={() => setActionAccount(account)}><Ellipsis size={14}/> Actions</button></td></tr>)}</tbody></table>{visibleAccounts.length === 0 && <div className="empty">No users match your search.</div>}</div><div className="pagination"><span>Showing {visibleAccountsPage.length ? (page - 1) * pageSize + 1 : 0}-{Math.min(page * pageSize, accountsTotal)} of {accountsTotal} users</span><div><button className="button secondary small" disabled={page <= 1 || directoryLoading} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= pageCount || directoryLoading} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next <ChevronRight size={15}/></button></div></div></>}</section>}
    {tab === 'Users' && invitationsTotal > 0 && <section className="card admin-panel"><div className="directory-head"><div><h2>Unaccepted invitations</h2><p>Resend an invitation to issue a fresh link that remains valid for seven days.</p></div><span className="badge neutral">{invitationsTotal} outstanding</span></div><div className="table-scroll"><table><thead><tr><th>EMAIL</th><th>ROLE</th><th>EXPIRES</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{invitations.map((invite) => { const expired = new Date(invite.expiresAt).getTime() <= Date.now(); return <tr key={invite.id}><td>{invite.email}</td><td>{invite.role}</td><td>{new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' }).format(new Date(invite.expiresAt))}</td><td><span className={`badge ${expired ? 'pending' : 'success'}`}>{expired ? 'Expired' : 'Active'}</span></td><td><button className="button secondary small" disabled={resendingInvitationId !== null} onClick={() => void resendInvite(invite)}><RefreshCw size={13}/>{resendingInvitationId === invite.id ? 'Sending...' : 'Resend invite'}</button></td></tr> })}</tbody></table></div><div className="pagination"><span>Showing {invitations.length ? (invitationPage - 1) * pageSize + 1 : 0}-{Math.min(invitationPage * pageSize, invitationsTotal)} of {invitationsTotal} invitations</span><div><button className="button secondary small" disabled={invitationPage <= 1 || directoryLoading} onClick={() => setInvitationPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={invitationPage >= invitationsPages || directoryLoading} onClick={() => setInvitationPage((current) => Math.min(invitationsPages, current + 1))}>Next <ChevronRight size={15}/></button></div></div></section>}

    {tab === 'Roles' && <section className="card admin-panel"><div className="directory-head"><div><h2>Institution roles</h2><p>View members by role, configure access, and manage institution specific roles.</p></div><span className="badge neutral">{managedRoles.length} roles</span></div>{rolesError && <div className="empty" role="alert">{rolesError}<button className="button secondary small" onClick={() => { setRolesLoading(true); loadInstitutionRoles().then(setManagedRoles).catch((error: unknown) => setRolesError(error instanceof Error ? error.message : 'Could not load institution roles.')).finally(() => setRolesLoading(false)) }}>Retry</button></div>}{rolesLoading ? <div className="empty" role="status">Loading roles...</div> : <div className="managed-role-list">{managedRoles.map((item) => <article className="managed-role-card" key={item.id}><div className="managed-role-header"><button className="managed-role-toggle" aria-expanded={expandedRole === item.key} onClick={() => setExpandedRole((current) => current === item.key ? null : item.key)}><span><b>{item.name}</b><small>{item.builtIn ? 'System role' : 'Custom role'}  - {item.users.length} {item.users.length === 1 ? 'member' : 'members'}</small></span><ChevronRight size={17}/></button><div className="managed-role-actions"><button className="button secondary small" onClick={() => showRolePermissions(item.key)}>Permissions</button><button className="icon-button" aria-label={`Rename ${item.name}`} onClick={() => openRenameRole(item)}><Pencil size={15}/></button>{(!item.builtIn || item.key !== 'Institution Administrator') && <button className="icon-button danger-icon" aria-label={`Delete ${item.name}`} onClick={() => void removeRole(item)}><Trash2 size={15}/></button>}</div></div>{expandedRole === item.key && <div className="managed-role-members">{item.users.length ? item.users.map((member) => <div className="managed-role-member" key={member.id}><span><b>{member.name}</b><small>{member.email}</small></span><span className={`badge ${member.active ? 'success' : 'neutral'}`}>{member.active ? 'Active' : 'Disabled'}</span></div>) : <div className="empty">No users currently have this role.</div>}</div>}</article>)}</div>}</section>}
    {tab === 'Roles & permissions' && <section className="card admin-panel"><div className="admin-section-head"><div><div className="admin-icon"><ShieldCheck size={18}/></div><h2>System tab permissions</h2><p>Control which workspaces each role can open and which actions are allowed. Saved rules update navigation and supported server operations.</p></div><label className="form-label admin-role-select">Selected role<select className="select-small" value={role} onChange={(event) => setRole(event.target.value as Role)}>{roleDefinitions.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}</select></label></div>{permissionsError && <div className="admin-permission-error" role="alert">{permissionsError}</div>}{permissionsLoading ? <div className="empty" role="status">Loading {role} permissions...</div> : <div className="table-scroll"><table className="role-permissions-table"><thead><tr><th>WORKSPACE TAB</th>{permissionNames.map((permission) => <th key={permission.key}>{permission.label.toUpperCase()}</th>)}</tr></thead>{moduleGroups.map(({ group, modules }) => <tbody key={group}><tr className="role-permission-group"><th colSpan={5}>{group}</th></tr>{modules.map((item) => { const value = roleModules.find((module) => module.path === item.path); return <tr key={item.path}><td><b>{item.label}</b></td>{permissionNames.map((permission) => <td key={permission.key}><input type="checkbox" aria-label={`${permission.label} ${item.label} permission for ${role}`} checked={value?.[permission.key] ?? false} disabled={!value || (permission.key !== 'view' && !value.view)} onChange={() => togglePermission(item.path, permission.key)}/></td>)}</tr> })}</tbody>)}</table></div>}<div className="admin-permission-actions"><p className="admin-footnote"><ShieldCheck size={14}/> Hiding a tab also removes its create, approve and export permissions. Changes only take effect after saving.</p><button className="button primary" disabled={!permissionsDirty || permissionsLoading || permissionsSaving || Boolean(permissionsError)} onClick={() => void persistPermissions()}>{permissionsSaving ? 'Saving permissions...' : 'Save permissions'}</button></div></section>}

    {tab === 'Settings' && <section className="card admin-panel settings-panel"><div className="admin-section-head"><div><div className="admin-icon"><Settings2 size={18}/></div><h2>Institution settings</h2><p>Configure institution details and how long activity records are kept.</p></div><span className="badge success">Saved to institution</span></div>{settingsLoading ? <div className="empty" role="status">Loading institution settings...</div> : settingsError ? <div className="admin-permission-error" role="alert">{settingsError}<button className="button secondary small" onClick={() => setSettingsReload((value) => value + 1)}>Try again</button></div> : <><div className="settings-grid"><label className="form-label">Institution name<input maxLength={160} value={settings.institution} onChange={(event) => setSettings((current) => ({ ...current, institution: event.target.value }))}/></label><label className="form-label">Academic session<select value={settings.academicSession} onChange={(event) => setSettings((current) => ({ ...current, academicSession: event.target.value }))}>{Array.from({ length: 5 }, (_, index) => Number(settings.academicSession.slice(0, 4)) - 2 + index).map((start) => <option key={start} value={`${start}/${start + 1}`}>{start}/{start + 1}</option>)}</select></label><label className="form-label">Currency<select value={settings.currency} onChange={(event) => setSettings((current) => ({ ...current, currency: event.target.value as InstitutionSettings['currency'] }))}>{!['NGN', 'GHS', 'KES'].includes(settings.currency) && <option value={settings.currency}>{settings.currency}</option>}<option value="NGN">NGN</option><option value="GHS">GHS</option><option value="KES">KES (KSh)</option></select></label><label className="form-label">Timezone<select value={settings.timezone} onChange={(event) => setSettings((current) => ({ ...current, timezone: event.target.value }))}>{!['Africa/Lagos', 'Africa/Accra', 'Africa/Nairobi', 'UTC'].includes(settings.timezone) && <option value={settings.timezone}>{settings.timezone}</option>}<option>Africa/Lagos</option><option>Africa/Accra</option><option>Africa/Nairobi</option><option>UTC</option></select></label><label className="form-label">Activity record retention (days)<input type="number" inputMode="numeric" min={15} max={90} step={1} required value={settings.auditRetentionDays} onChange={(event) => setSettings((current) => ({ ...current, auditRetentionDays: Number(event.target.value) }))}/><small>Records older than this are deleted automatically. Choose 15 to 90 days.</small></label></div><div className="settings-actions"><button className="button secondary" disabled={settingsSaving} onClick={() => setSettings(savedSettings)}>Discard changes</button><button className="button primary" disabled={settingsSaving || !settings.institution.trim() || !Number.isInteger(settings.auditRetentionDays) || settings.auditRetentionDays < 15 || settings.auditRetentionDays > 90 || JSON.stringify(settings) === JSON.stringify(savedSettings)} onClick={() => void saveSettings()}>{settingsSaving ? 'Saving...' : 'Save settings'}</button></div></>}</section>}

    {tab === 'Audit log' && <section className="card directory admin-panel"><div className="directory-head"><div><h2>Audit log</h2><p>A record of changes and sign-in activity for this institution.</p></div><span className="badge neutral">{auditTotal} records</span></div><div className="directory-controls"><label className="searchbox directory-search"><Search size={16}/><input aria-label="Search activity records" placeholder="Search person, activity or record" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }}/></label><select className="select-small" aria-label="Filter by result" value={auditFilter} onChange={(event) => { setAuditFilter(event.target.value); setPage(1) }}><option value="All events">All activity</option><option value="Success">Completed</option><option value="Blocked">Not allowed</option><option value="Failed">Failed</option></select></div>{auditError && <div className="admin-permission-error" role="alert">{auditError}<button className="button secondary small" onClick={() => { setAuditLoading(true); void loadAuditEvents({ page, pageSize, search: query, outcome: auditFilter }).then((result) => { setAudit(result.events); setAuditTotal(result.total); setAuditPages(result.pages); setAuditError('') }).catch((error: unknown) => setAuditError(error instanceof Error ? error.message : 'Could not load activity records.')).finally(() => setAuditLoading(false)) }}>Retry</button></div>}<div className="table-scroll"><table><thead><tr><th>PERSON</th><th>ACTIVITY</th><th>RECORD</th><th>CHANGES</th><th>DATE & TIME</th><th>RESULT</th></tr></thead><tbody>{audit.map((event) => <tr key={event.id}><td><b>{event.actorName}</b><small className="audit-actor-email">{event.actorEmail}</small></td><td >{event.action}</td><td>{humanizeAuditTarget(event.target)}</td><td>{event.details?.changedFields?.length ? <button type="button" className="audit-change-preview" title={auditChangeText(event)} aria-label={`Read all changes for ${humanizeAuditTarget(event.target)}`} onClick={() => setSelectedAuditEvent(event)}>{truncateAuditChanges(auditChangeText(event))}</button> : 'No extra details'}</td><td>{new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(event.createdAt))}</td><td><span className={`badge ${event.outcome === 'Success' ? 'success' : 'pending'}`}>{humanizeAuditOutcome(event.outcome)}</span></td></tr>)}</tbody></table>{auditLoading && <div className="empty" role="status">Loading activity records...</div>}{!auditLoading && !auditError && audit.length === 0 && <div className="empty">No activity records match these filters.</div>}</div><div className="pagination"><span>Showing {audit.length ? (page - 1) * pageSize + 1 : 0}-{Math.min(page * pageSize, auditTotal)} of {auditTotal} activity records</span><div><button className="button secondary small" disabled={page <= 1 || auditLoading} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= auditPages || auditLoading} onClick={() => setPage((current) => Math.min(auditPages, current + 1))}>Next <ChevronRight size={15}/></button></div></div></section>}

    {selectedAuditEvent && <div className="modal-backdrop" onClick={() => setSelectedAuditEvent(null)}><section ref={dialogRef} className="modal audit-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="audit-detail-title" aria-describedby="audit-detail-description" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="audit-detail-title">Activity details</h2><p id="audit-detail-description">Full information recorded for this audit event.</p></div><button className="icon-button" onClick={() => setSelectedAuditEvent(null)} aria-label="Close activity details"><X size={18}/></button></div><dl className="record-details"><div><dt>Person</dt><dd>{selectedAuditEvent.actorName}</dd></div><div><dt>Email</dt><dd>{selectedAuditEvent.actorEmail}</dd></div><div><dt>Activity</dt><dd>{selectedAuditEvent.action}</dd></div><div><dt>Record</dt><dd>{humanizeAuditTarget(selectedAuditEvent.target)}</dd></div><div><dt>Date and time</dt><dd>{new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'medium' }).format(new Date(selectedAuditEvent.createdAt))}</dd></div><div><dt>Result</dt><dd>{humanizeAuditOutcome(selectedAuditEvent.outcome)} · HTTP {selectedAuditEvent.httpStatus}</dd></div>{selectedAuditEvent.ipAddress && <div><dt>IP address</dt><dd>{selectedAuditEvent.ipAddress}</dd></div>}{selectedAuditEvent.requestId && <div><dt>Request ID</dt><dd>{selectedAuditEvent.requestId}</dd></div>}{selectedAuditEvent.userAgent && <div className="audit-detail-wide"><dt>Device / browser</dt><dd>{selectedAuditEvent.userAgent}</dd></div>}</dl><div className="audit-detail-changes"><h3>Changes</h3>{selectedAuditEvent.details?.changedFields?.length ? <ul>{selectedAuditEvent.details.changedFields.map((field) => <li key={field}>{humanizeAuditField(field)}</li>)}</ul> : <p>No field-level changes were recorded for this event.</p>}</div><div className="modal-actions"><button className="button secondary" onClick={() => setSelectedAuditEvent(null)}>Close</button></div></section></div>}    {viewingAccount && <div className="modal-backdrop" onClick={() => setViewingAccount(null)}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="account-view-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="account-view-title">Institution user</h2><p>Account and access summary.</p></div><button className="icon-button" onClick={() => setViewingAccount(null)} aria-label="Close user details"><X size={18}/></button></div><dl className="record-details"><div><dt>Name</dt><dd>{viewingAccount.name}</dd></div><div><dt>User ID</dt><dd>{viewingAccount.id}</dd></div><div><dt>Email</dt><dd>{viewingAccount.email}</dd></div><div><dt>Role</dt><dd>{viewingAccount.role}</dd></div><div><dt>Status</dt><dd>{viewingAccount.status}</dd></div></dl><div className="modal-actions"><button className="button secondary" onClick={() => setViewingAccount(null)}>Close</button></div></section></div>}
        {roleDialog && <div className="modal-backdrop" onClick={() => setRoleDialog(null)}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="role-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="role-dialog-title">{roleDialog === 'create' ? 'Add institution role' : 'Rename role'}</h2><p>{roleDialog === 'create' ? 'Custom roles can be assigned to members and given system tab permissions.' : roleBeingEdited?.builtIn ? 'Change the display name for this system role. Its access rules and member assignments stay connected.' : 'Update the name shown for this custom role.'}</p></div><button className="icon-button" aria-label="Close dialog" onClick={() => setRoleDialog(null)}><X size={18}/></button></div><label className="form-label">Role name<input autoFocus maxLength={60} value={roleName} onChange={(event) => setRoleName(event.target.value)} placeholder="e.g. Student Affairs Officer"/></label><div className="modal-actions"><button className="button secondary" onClick={() => setRoleDialog(null)}>Cancel</button><button className="button primary" disabled={roleSaving || roleName.trim().length < 2} onClick={() => void saveRole()}>{roleSaving ? 'Saving...' : roleDialog === 'create' ? 'Add role' : 'Save changes'}</button></div></section></div>}
        {addOpen && <div className="modal-backdrop" onClick={() => setAddOpen(false)}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="add-user-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="add-user-title">Invite institution member</h2><p>They receive a secure link to create their institution account. They will appear in the directory after accepting.</p></div><button className="icon-button" aria-label="Close dialog" onClick={() => setAddOpen(false)}><X size={18}/></button></div><label className="form-label">Email address<input autoFocus type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@institution.edu.ng"/></label><label className="form-label">Institution role<select value={newRole} onChange={(event) => setNewRole(event.target.value as Role)}>{assignableRoles.map((item) => <option key={item} value={item}>{roleDefinitions.find((definition) => definition.key === item)?.name ?? item}</option>)}</select></label><div className="modal-actions"><button className="button secondary" onClick={() => setAddOpen(false)}>Cancel</button><button className="button primary" onClick={() => void addUser()}>Send invitation</button></div></section></div>}
    <span className="admin-footer"><Users size={14}/> {savedSettings.institution || 'Institution'}  - Institution members, roles and security activity.</span>
  </div>
}

